// Backup do canvas (Configurações > Backup): um .zip com o canvas, as regras e, se marcado, as imagens e vídeos do quadro.
// Só entra o que está na lista de NOMES: nunca a chave de acesso (.chave), a chave SSH do PuTTY, os ajustes ou senhas.
// As cópias automáticas ficam em .backups/, ao lado do .canvas.json (nunca em ~/.painel-agentes, dividida com outras Colmeias).
import fs from 'node:fs'
import path from 'node:path'
import { once } from 'node:events'
import { fileURLToPath } from 'node:url'
import { ajustes } from './ajustes.mjs'
import * as T from './terminais.mjs'
import { escreverZip, lerZip } from './zip.mjs'

export const DIR_COPIAS = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '.backups')
const MAX_TOTAL = 2 * 1024 ** 3 // o zip inteiro, para baixar e para restaurar
const DIA = 86400000
const IMAGEM = /^[0-9a-f]{16}\.(png|jpg|webp|gif|mp4|webm)$/ // os nomes que o guardarImagem cria
const COPIA = /^(auto|antes)-\d{4}-\d{2}-\d{2}-\d{6}\.zip$/

/** O que pode estar num backup e o tamanho máximo de cada coisa; 0 = não pode (o zip todo é recusado). */
export function maxDe(nome) {
  if (nome === 'canvas.json') return 100e6
  if (nome === 'regras.md') return 1e6
  const m = /^imagens\/(.+)$/.exec(nome)
  return m && IMAGEM.test(m[1]) ? 400e6 : 0
}

const ehObjeto = (v) => !!v && typeof v === 'object' && !Array.isArray(v)

/**
 * O canvas restaurado: notas, checklists, formas, widgets, posições e ligações do backup, mais o que é deste PC agora
 * (terminais abertos, sessões de fora e os donos delas, com posição e ligações). Ligação para o que não existe mais sai.
 */
export function montarCanvas(atual, salvo, regras, vivos) {
  if (!ehObjeto(salvo) || ['blocos', 'ligacoes', 'formas', 'widgets'].some((k) => salvo[k] !== undefined && !Array.isArray(salvo[k])) ||
    (salvo.posicoes !== undefined && !ehObjeto(salvo.posicoes))) throw new Error('o canvas.json do backup não é de um canvas da Colmeia')
  const daqui = (no) => /^[ts]:/.test(no)
  const posicoes = Object.fromEntries([
    ...Object.entries(salvo.posicoes || {}).filter(([k]) => !daqui(k)),
    ...Object.entries(atual.posicoes || {}).filter(([k]) => daqui(k)),
  ])
  const ids = (lista) => new Set((lista || []).map((x) => x?.id))
  const tem = { b: ids(salvo.blocos), f: ids(salvo.formas), w: ids(salvo.widgets) }
  const existe = (no) => {
    const [tipo, id] = [String(no).slice(0, 1), String(no).slice(2)]
    return tipo === 's' || (tipo === 't' ? vivos.has(id) : !!tem[tipo]?.has(id))
  }
  const ligacoes = []
  const vistas = new Set()
  for (const l of [...(salvo.ligacoes || []), ...(atual.ligacoes || []).filter((l) => daqui(l.de) || daqui(l.para))]) {
    const k = `${l?.de}>${l?.para}`
    if (!l?.id || vistas.has(k) || !existe(l.de) || !existe(l.para)) continue
    vistas.add(k)
    ligacoes.push(l)
  }
  // __proto__ no JSON viraria o protótipo do canvas no Object.assign do restaurarCanvas
  return {
    ...Object.fromEntries(Object.entries(salvo).filter(([k]) => k !== '__proto__')), posicoes, ligacoes, blocos: salvo.blocos || [], formas: salvo.formas || [], widgets: salvo.widgets || [],
    regras, terminais: atual.terminais || [], donos: atual.donos || {},
  }
}

/** Cópias velhas a apagar: guarda as `guardar` mais novas de cada tipo (automáticas e "antes de restaurar"). */
export function rodizio(nomes, guardar) {
  const fora = []
  for (const tipo of ['auto', 'antes']) fora.push(...nomes.filter((n) => COPIA.test(n) && n.startsWith(`${tipo}-`)).sort().reverse().slice(guardar))
  return fora
}

/** Hora de fazer a cópia automática? Todo dia ou toda semana às 3h; com o PC desligado às 3h, faz assim que der. */
export function devido(agora, ultima, modo) {
  if (modo === 'nunca') return false
  const b = new Date(agora); b.setHours(3, 0, 0, 0)
  if (b.getTime() > agora) b.setDate(b.getDate() - 1) // a última vez que deu 3h
  const marco = modo === 'semana' ? b.getTime() - 6 * DIA : b.getTime()
  return !ultima || ultima < marco
}

// ---------- disco ----------

function imagens() {
  let nomes = []
  try { nomes = fs.readdirSync(T.DIR_IMAGENS).filter((n) => IMAGEM.test(n)) } catch { /* sem imagens */ }
  return nomes.map((nome) => {
    const arq = path.join(T.DIR_IMAGENS, nome)
    try { return { nome, arq, bytes: fs.statSync(arq).size } } catch { return null }
  }).filter(Boolean)
}

function itensDoBackup(comImagens) {
  const { terminais: _t, donos: _d, regras, ...canvas } = T.fotoDoCanvas() // terminais e sessões de fora são deste PC
  const itens = [{ nome: 'canvas.json', dados: Buffer.from(JSON.stringify(canvas, null, 1)) }]
  if (regras != null) itens.push({ nome: 'regras.md', dados: Buffer.from(regras) }) // regras padrão não vão: seguem a versão da Colmeia
  if (comImagens) for (const im of imagens()) itens.push({ nome: `imagens/${im.nome}`, dados: () => fs.readFileSync(im.arq), guardar: true })
  return itens
}

export function copias() {
  let nomes = []
  try { nomes = fs.readdirSync(DIR_COPIAS).filter((n) => COPIA.test(n)) } catch { /* nenhuma ainda */ }
  return nomes.sort().reverse().map((nome) => {
    try { const st = fs.statSync(path.join(DIR_COPIAS, nome)); return { nome, tipo: nome.split('-')[0], em: st.mtimeMs, bytes: st.size } } catch { return null }
  }).filter(Boolean)
}

const carimbo = (d = new Date()) => {
  const p = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`
}

/** Grava uma cópia em .backups/ (primeiro com outro nome: cópia pela metade nunca aparece na lista). */
async function fazerCopia(tipo, comImagens) {
  fs.mkdirSync(DIR_COPIAS, { recursive: true })
  let nome = `${tipo}-${carimbo()}.zip`
  for (let i = 1; fs.existsSync(path.join(DIR_COPIAS, nome)); i++) nome = `${tipo}-${carimbo(new Date(Date.now() + i * 1000))}.zip`
  const arq = path.join(DIR_COPIAS, nome)
  const tmp = `${arq}.parcial`
  const saida = fs.createWriteStream(tmp)
  try {
    await escreverZip(saida, itensDoBackup(comImagens))
    saida.end()
    await once(saida, 'close')
    fs.renameSync(tmp, arq)
  } catch (e) {
    saida.destroy()
    try { fs.rmSync(tmp, { force: true }) } catch { /* fica o .parcial, que a lista ignora */ }
    throw e
  }
  return nome
}

// cópia presa por outro programa fica para a próxima vez
function limpar() {
  for (const n of rodizio(copias().map((c) => c.nome), ajustes().backup.guardar)) try { fs.rmSync(path.join(DIR_COPIAS, n), { force: true }) } catch { /* fica */ }
}

let ocupado = false
async function sozinho(f) {
  if (ocupado) throw new Error('já tem um backup ou uma restauração em andamento')
  ocupado = true
  try { return await f() } finally { ocupado = false }
}

/**
 * Restaura de um zip no disco. Confere tudo antes de mexer: nomes, tamanhos, CRC e o canvas.json.
 * O canvas de agora vira uma cópia "antes"; imagens só entram (nunca apagam nem trocam as que já existem); o canvas troca por último.
 */
function restaurarDe(arq) {
  return sozinho(async () => {
    const r = await lerZip(arq, { maxDe, maxTotal: MAX_TOTAL }, (itens, ler) => restaurarItens(itens, ler))
    limpar() // depois de fechar o zip: a cópia restaurada pode ser uma das que saem no rodízio
    return r
  })
}

async function restaurarItens(itens, ler) {
  const ic = itens.find((i) => i.nome === 'canvas.json')
  if (!ic) throw new Error('o zip não tem canvas.json: não é um backup da Colmeia')
  let salvo
  try { salvo = JSON.parse(ler(ic).toString('utf8')) } catch { throw new Error('o canvas.json do backup está estragado') }
  const ir = itens.find((i) => i.nome === 'regras.md')
  let regras = ir ? ler(ir).toString('utf8') : null
  if (regras != null && regras.length > 20000) throw new Error('as regras do backup passam de 20 mil caracteres')
  if (regras != null && (!regras.trim() || T.ehRegraPadrao(regras))) regras = null // mesma regra do salvarRegras
  montarCanvas(T.fotoDoCanvas(), salvo, regras, new Set()) // canvas.json estranho é recusado aqui, antes de mexer em algo
  const antes = await fazerCopia('antes', false) // as imagens não precisam: restaurar nunca apaga imagem
  fs.mkdirSync(T.DIR_IMAGENS, { recursive: true })
  let novas = 0
  for (const it of itens) {
    if (!it.nome.startsWith('imagens/')) continue
    const destino = path.join(T.DIR_IMAGENS, it.nome.slice('imagens/'.length))
    if (fs.existsSync(destino)) continue
    fs.writeFileSync(`${destino}.parcial`, ler(it))
    fs.renameSync(`${destino}.parcial`, destino)
    novas++
  }
  T.restaurarCanvas(montarCanvas(T.fotoDoCanvas(), salvo, regras, new Set(T.lista().terminais.map((t) => t.id))))
  return { ok: true, antes, imagens: novas }
}

async function copiaAutomatica() {
  const b = ajustes().backup
  const ultima = copias().find((c) => c.tipo === 'auto')?.em
  if (ocupado || !devido(Date.now(), ultima, b.auto)) return
  try {
    await sozinho(() => fazerCopia('auto', b.imagens))
    limpar()
  } catch (e) { console.error('[backup] cópia automática:', e.message) }
}

let iniciado = false
export function iniciarBackup() {
  if (iniciado) return
  iniciado = true
  setTimeout(copiaAutomatica, 60e3).unref()
  setInterval(copiaAutomatica, 10 * 60e3).unref()
}

// ---------- rotas (/api/canvas/backup*, com a chave, chamadas pelo plugin.mjs) ----------

function json(res, corpo, status = 200) {
  res.statusCode = status
  res.setHeader('Content-Type', 'application/json; charset=utf-8')
  res.setHeader('Cache-Control', 'no-store')
  res.end(JSON.stringify(corpo))
}

/** Grava o corpo do pedido num arquivo, sem segurar tudo na memória. */
async function receber(req, arq) {
  const saida = fs.createWriteStream(arq)
  let n = 0
  try {
    for await (const c of req) {
      n += c.length
      if (n > MAX_TOTAL) throw new Error('arquivo grande demais (até 2 GB)')
      if (!saida.write(c)) await once(saida, 'drain')
    }
  } finally {
    saida.end()
    await once(saida, 'close')
  }
}

export async function rotasBackup(req, res, u) {
  if (u.pathname === '/api/canvas/backup' && req.method === 'GET') {
    const im = imagens()
    return json(res, { copias: copias(), imagens: { qtd: im.length, bytes: im.reduce((a, x) => a + x.bytes, 0) } })
  }
  if (u.pathname === '/api/canvas/backup/baixar' && req.method === 'GET') {
    const itens = itensDoBackup(ajustes().backup.imagens)
    res.setHeader('Content-Type', 'application/zip')
    res.setHeader('Cache-Control', 'no-store')
    res.setHeader('Content-Disposition', `attachment; filename="colmeia-backup-${carimbo().slice(0, 10)}.zip"`)
    try { await escreverZip(res, itens); res.end() } catch (e) {
      console.error('[backup] baixar:', e.message)
      res.destroy() // o navegador mostra o download como falho, em vez de um zip pela metade
    }
    return
  }
  if (u.pathname === '/api/canvas/backup/restaurar' && req.method === 'POST') {
    fs.mkdirSync(DIR_COPIAS, { recursive: true })
    const tmp = path.join(DIR_COPIAS, `enviado-${process.pid}-${Date.now()}.zip.parcial`)
    try {
      await receber(req, tmp)
      return json(res, await restaurarDe(tmp))
    } finally { fs.rmSync(tmp, { force: true }) }
  }
  const c = u.pathname.match(/^\/api\/canvas\/backup\/copias\/([^/]+)\/restaurar$/)
  if (c && req.method === 'POST') {
    const nome = decodeURIComponent(c[1])
    if (!COPIA.test(nome) || !fs.existsSync(path.join(DIR_COPIAS, nome))) return json(res, { erro: 'cópia não encontrada' }, 404)
    return json(res, await restaurarDe(path.join(DIR_COPIAS, nome)))
  }
  return json(res, { erro: 'rota desconhecida' }, 404)
}
