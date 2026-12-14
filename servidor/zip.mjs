// Zip pequeno, feito aqui: o Node não traz zip pronto e o backup não justifica uma dependência.
// Só o básico que o Windows abre e que volta: métodos "guardado" (0) e "deflate" (8), sem senha e sem zip64 (até 4 GB).
// A leitura confere tudo antes de entregar um byte: nomes, tamanhos, método e CRC.
import fs from 'node:fs'
import zlib from 'node:zlib'
import { once } from 'node:events'

const LOCAL = 0x04034b50
const CENTRAL = 0x02014b50
const FIM = 0x06054b50
const UTF8 = 0x800 // nome em UTF-8
const MAX_ZIP = 0xffffffff

const erro = (msg) => { throw new Error(msg) }

function dos(d = new Date()) {
  const hora = (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1)
  const data = ((Math.max(d.getFullYear(), 1980) - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate()
  return [hora, data]
}

/**
 * Escreve um zip em `saida` (stream de arquivo ou resposta HTTP), um item de cada vez.
 * itens: { nome, dados: Buffer | () => Buffer, guardar?: true para não comprimir (imagem e vídeo já vêm comprimidos) }
 */
export async function escreverZip(saida, itens) {
  const central = []
  let pos = 0
  const escrever = async (b) => { pos += b.length; if (!saida.write(b)) await once(saida, 'drain') }
  const [hora, data] = dos()
  for (const it of itens) {
    const dados = typeof it.dados === 'function' ? it.dados() : it.dados
    const metodo = it.guardar ? 0 : 8
    const comp = metodo ? zlib.deflateRawSync(dados) : dados
    const nome = Buffer.from(it.nome, 'utf8')
    if (pos + 30 + nome.length + comp.length > MAX_ZIP) erro('o backup passa de 4 GB: desmarque as imagens e vídeos')
    const c = { nome, metodo, crc: zlib.crc32(dados), csize: comp.length, usize: dados.length, pos }
    const h = Buffer.alloc(30)
    h.writeUInt32LE(LOCAL, 0); h.writeUInt16LE(20, 4); h.writeUInt16LE(UTF8, 6); h.writeUInt16LE(metodo, 8)
    h.writeUInt16LE(hora, 10); h.writeUInt16LE(data, 12); h.writeUInt32LE(c.crc, 14); h.writeUInt32LE(c.csize, 18)
    h.writeUInt32LE(c.usize, 22); h.writeUInt16LE(nome.length, 26)
    central.push(c)
    await escrever(h); await escrever(nome); await escrever(comp)
  }
  const inicio = pos
  for (const c of central) {
    const h = Buffer.alloc(46)
    h.writeUInt32LE(CENTRAL, 0); h.writeUInt16LE(20, 4); h.writeUInt16LE(20, 6); h.writeUInt16LE(UTF8, 8); h.writeUInt16LE(c.metodo, 10)
    h.writeUInt16LE(hora, 12); h.writeUInt16LE(data, 14); h.writeUInt32LE(c.crc, 16); h.writeUInt32LE(c.csize, 20)
    h.writeUInt32LE(c.usize, 24); h.writeUInt16LE(c.nome.length, 28); h.writeUInt32LE(c.pos, 42)
    await escrever(h); await escrever(c.nome)
  }
  const f = Buffer.alloc(22)
  f.writeUInt32LE(FIM, 0); f.writeUInt16LE(central.length, 8); f.writeUInt16LE(central.length, 10)
  f.writeUInt32LE(pos - inicio, 12); f.writeUInt32LE(inicio, 16)
  await escrever(f)
}

/**
 * Abre um zip no disco, confere o índice e espera `usar(itens, ler)` (pode ser async); fecha o arquivo no fim.
 * maxDe(nome) diz o tamanho máximo do item, ou 0 se o nome não pode estar no zip (o zip todo é recusado).
 * ler(item) devolve os bytes já conferidos (tamanho e CRC).
 */
export async function lerZip(arq, { maxDe, maxTotal, maxItens = 10000 }, usar) {
  const fd = fs.openSync(arq, 'r')
  try {
    const tam = fs.fstatSync(fd).size
    const ler = (pos, n) => {
      if (pos < 0 || pos + n > tam) erro('arquivo .zip cortado ou estragado')
      const b = Buffer.alloc(n)
      if (n && fs.readSync(fd, b, 0, n, pos) !== n) erro('arquivo .zip cortado ou estragado')
      return b
    }
    // o fim do índice fica nos últimos 22 bytes, mais um comentário de até 64 KB
    const n = Math.min(tam, 22 + 0xffff)
    const cauda = ler(tam - n, n)
    let i = cauda.length - 22
    while (i >= 0 && cauda.readUInt32LE(i) !== FIM) i--
    if (i < 0) erro('não é um arquivo .zip')
    const qtd = cauda.readUInt16LE(i + 10)
    const tamIndice = cauda.readUInt32LE(i + 12)
    const posIndice = cauda.readUInt32LE(i + 16)
    if (cauda.readUInt16LE(i + 4) || cauda.readUInt16LE(i + 6) || cauda.readUInt16LE(i + 8) !== qtd) erro('zip dividido em partes não é aceito')
    if (qtd === 0xffff || posIndice === MAX_ZIP) erro('zip64 não é aceito')
    if (qtd > maxItens) erro(`o zip tem itens demais (${qtd})`)
    const ind = ler(posIndice, tamIndice)
    const itens = []
    const nomes = new Set()
    let total = 0
    for (let k = 0, p = 0; k < qtd; k++) {
      if (p + 46 > ind.length || ind.readUInt32LE(p) !== CENTRAL) erro('índice do zip estragado')
      const flags = ind.readUInt16LE(p + 8)
      const metodo = ind.readUInt16LE(p + 10)
      const crc = ind.readUInt32LE(p + 16)
      const csize = ind.readUInt32LE(p + 20)
      const usize = ind.readUInt32LE(p + 24)
      const nl = ind.readUInt16LE(p + 28)
      const pos = ind.readUInt32LE(p + 42)
      if (p + 46 + nl > ind.length) erro('índice do zip estragado')
      const nome = ind.toString('utf8', p + 46, p + 46 + nl)
      p += 46 + nl + ind.readUInt16LE(p + 30) + ind.readUInt16LE(p + 32)
      // pasta simples (o Explorador do Windows grava "imagens/" ao recomprimir): nada é criado a partir dela, só é pulada
      if (/^[a-z]+\/$/.test(nome) && usize === 0) continue
      const max = maxDe(nome)
      if (!max) erro(`arquivo que não é de um backup da Colmeia: ${JSON.stringify(nome.slice(0, 80))}`)
      if (nomes.has(nome)) erro(`arquivo repetido no zip: ${nome}`)
      if (flags & 1) erro('zip com senha não é aceito')
      if (metodo !== 0 && metodo !== 8) erro('zip com compressão desconhecida')
      if (usize > max || (metodo === 0 && csize !== usize)) erro(`${nome} é grande demais`)
      total += usize
      if (total > maxTotal) erro('o conteúdo do zip é grande demais')
      nomes.add(nome)
      itens.push({ nome, metodo, crc, csize, usize, pos })
    }
    const lerItem = (it) => {
      const h = ler(it.pos, 30)
      if (h.readUInt32LE(0) !== LOCAL) erro('arquivo .zip estragado')
      const comp = ler(it.pos + 30 + h.readUInt16LE(26) + h.readUInt16LE(28), it.csize)
      let dados
      try { dados = it.metodo ? zlib.inflateRawSync(comp, { maxOutputLength: Math.max(1, it.usize) }) : comp } catch { erro(`${it.nome} está estragado no zip`) }
      if (dados.length !== it.usize || zlib.crc32(dados) !== it.crc) erro(`${it.nome} está estragado no zip`)
      return dados
    }
    return await usar(itens, lerItem)
  } finally { fs.closeSync(fd) }
}
