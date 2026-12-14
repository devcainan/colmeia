// Backup: o zip vai e volta igual, zip estranho é recusado antes de qualquer coisa, rodízio e horário das cópias.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import zlib from 'node:zlib'
import { escreverZip, lerZip } from './zip.mjs'
import { devido, maxDe, montarCanvas, rodizio } from './backup.mjs'

const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'colmeia-backup-'))
test.after(() => fs.rmSync(pasta, { recursive: true, force: true }))

async function gravar(nome, itens) {
  const arq = path.join(pasta, nome)
  const s = fs.createWriteStream(arq)
  await escreverZip(s, itens)
  s.end()
  await new Promise((ok) => s.on('close', ok))
  return arq
}
const abrir = (arq, opcoes = {}) => lerZip(arq, { maxDe, maxTotal: 1e9, ...opcoes }, (itens, ler) => Object.fromEntries(itens.map((i) => [i.nome, ler(i)])))

/** Zip à mão, com o nome e os tamanhos que quiser (para imitar um zip malicioso). */
function zipCru(nome, dados, { usize = dados.length, flags = 0 } = {}) {
  const n = Buffer.from(nome)
  const crc = zlib.crc32(dados)
  const local = Buffer.alloc(30)
  local.writeUInt32LE(0x04034b50, 0); local.writeUInt16LE(flags, 6); local.writeUInt32LE(crc, 14)
  local.writeUInt32LE(dados.length, 18); local.writeUInt32LE(usize, 22); local.writeUInt16LE(n.length, 26)
  const cen = Buffer.alloc(46)
  cen.writeUInt32LE(0x02014b50, 0); cen.writeUInt16LE(flags, 8); cen.writeUInt32LE(crc, 16)
  cen.writeUInt32LE(dados.length, 20); cen.writeUInt32LE(usize, 24); cen.writeUInt16LE(n.length, 28)
  const fim = Buffer.alloc(22)
  const ini = 30 + n.length + dados.length
  fim.writeUInt32LE(0x06054b50, 0); fim.writeUInt16LE(1, 8); fim.writeUInt16LE(1, 10); fim.writeUInt32LE(46 + n.length, 12); fim.writeUInt32LE(ini, 16)
  return Buffer.concat([local, n, dados, cen, n, fim])
}

test('zip vai e volta igual, comprimido ou guardado', async () => {
  const canvas = Buffer.from(JSON.stringify({ blocos: [{ id: 'b1', texto: 'olá, ção' }] }).repeat(50))
  const img = Buffer.from(Array.from({ length: 5000 }, (_, i) => i % 251))
  const arq = await gravar('ida.zip', [
    { nome: 'canvas.json', dados: canvas },
    { nome: 'regras.md', dados: () => Buffer.from('# regras') },
    { nome: 'imagens/0123456789abcdef.png', dados: img, guardar: true },
  ])
  const r = await abrir(arq)
  assert.deepEqual(Object.keys(r), ['canvas.json', 'regras.md', 'imagens/0123456789abcdef.png'])
  assert.ok(r['canvas.json'].equals(canvas))
  assert.equal(r['regras.md'].toString(), '# regras')
  assert.ok(r['imagens/0123456789abcdef.png'].equals(img))
  assert.ok(fs.statSync(arq).size < canvas.length / 2 + img.length + 300, 'o texto vai comprimido')
})

test('zip malicioso ou estranho é recusado', async () => {
  const ruim = async (nome, buf, re, opcoes) => {
    const arq = path.join(pasta, nome)
    fs.writeFileSync(arq, buf)
    await assert.rejects(abrir(arq, opcoes), re)
  }
  const x = Buffer.from('x')
  await ruim('sobe.zip', zipCru('../.chave', x), /não é de um backup/)
  await ruim('sobe2.zip', zipCru('imagens/../../.chave', x), /não é de um backup/)
  await ruim('absoluto.zip', zipCru('/etc/passwd', x), /não é de um backup/)
  await ruim('drive.zip', zipCru('C:/Windows/x.png', x), /não é de um backup/)
  await ruim('barra.zip', zipCru('imagens\\0123456789abcdef.png', x), /não é de um backup/)
  await ruim('outro.zip', zipCru('.ajustes.json', x), /não é de um backup/)
  await ruim('senha.zip', zipCru('canvas.json', x, { flags: 1 }), /senha/)
  await ruim('bomba.zip', zipCru('regras.md', x, { usize: 50e6 }), /grande demais/)
  await ruim('total.zip', zipCru('canvas.json', Buffer.alloc(2000)), /grande demais/, { maxTotal: 1000 })
  await ruim('nada.zip', Buffer.from('isto não é um zip'), /não é um arquivo \.zip/)
  // CRC errado: o conteúdo foi trocado depois de comprimido
  const z = zipCru('canvas.json', Buffer.from('{"a":1}'))
  z[30 + 'canvas.json'.length] ^= 0xff
  await ruim('crc.zip', z, /estragado/)
})

test('nomes aceitos no backup', () => {
  assert.ok(maxDe('canvas.json') && maxDe('regras.md') && maxDe('imagens/0123456789abcdef.mp4'))
  for (const n of ['.chave', 'canvas.json/', 'imagens/x.png', 'imagens/0123456789abcdef.exe', 'imagens/sub/0123456789abcdef.png', 'putty/chave.ppk'])
    assert.equal(maxDe(n), 0, n)
})

test('rodízio guarda as N mais novas de cada tipo e ignora o resto da pasta', () => {
  const nomes = ['auto-2026-12-01-030000.zip', 'auto-2026-12-03-030000.zip', 'auto-2026-12-02-030000.zip', 'antes-2026-12-02-101010.zip', 'antes-2026-12-01-101010.zip', 'outro.zip']
  assert.deepEqual(rodizio(nomes, 2), ['auto-2026-12-01-030000.zip'])
  assert.deepEqual(rodizio(nomes, 1).sort(), ['antes-2026-12-01-101010.zip', 'auto-2026-12-01-030000.zip', 'auto-2026-12-02-030000.zip'])
  assert.deepEqual(rodizio(nomes, 30), [])
})

test('cópia automática: todo dia ou toda semana às 3h, e logo que der se o PC estava desligado', () => {
  const t = (s) => new Date(s).getTime()
  assert.equal(devido(t('2026-12-12T10:00'), null, 'dia'), true)
  assert.equal(devido(t('2026-12-12T10:00'), t('2026-12-12T03:05'), 'dia'), false)
  assert.equal(devido(t('2026-12-12T02:59'), t('2026-12-11T03:05'), 'dia'), false)
  assert.equal(devido(t('2026-12-12T03:00'), t('2026-12-11T03:05'), 'dia'), true)
  assert.equal(devido(t('2026-12-12T10:00'), t('2026-12-06T03:05'), 'semana'), false)
  assert.equal(devido(t('2026-12-13T03:01'), t('2026-12-06T03:05'), 'semana'), true)
  assert.equal(devido(t('2026-12-12T10:00'), null, 'nunca'), false)
})

test('restaurar troca o canvas e mantém os terminais abertos, com posição e ligações deles', () => {
  const atual = {
    terminais: [{ id: 'T1' }], donos: { s9: 'T1' }, regras: 'velha',
    posicoes: { 't:T1': { x: 1, y: 1 }, 'b:novo': { x: 2, y: 2 }, 's:abc': { x: 3, y: 3 } },
    blocos: [{ id: 'novo' }], ligacoes: [{ id: 'l1', de: 'b:novo', para: 't:T1' }, { id: 'l2', de: 's:abc', para: 't:T1' }],
  }
  const salvo = {
    posicoes: { 'b:velho': { x: 9, y: 9 }, 't:T0': { x: 8, y: 8 } }, blocos: [{ id: 'velho' }], formas: [], widgets: [{ id: 'w1' }],
    ligacoes: [{ id: 'l3', de: 'b:velho', para: 't:T1' }, { id: 'l4', de: 'b:velho', para: 't:T0' }, { id: 'l5', de: 'w:w1', para: 'b:velho' }],
    handoff: { ligado: false, limite: 100000 },
  }
  const r = montarCanvas(atual, salvo, null, new Set(['T1']))
  assert.deepEqual(r.terminais, [{ id: 'T1' }])
  assert.deepEqual(r.donos, { s9: 'T1' })
  assert.equal(r.regras, null)
  assert.deepEqual(r.blocos, [{ id: 'velho' }])
  assert.deepEqual(Object.keys(r.posicoes).sort(), ['b:velho', 's:abc', 't:T1'])
  assert.deepEqual(r.ligacoes.map((l) => l.id), ['l3', 'l5', 'l2'], 'sai ligação para terminal que não existe e para nota que não voltou')
  assert.equal(r.handoff.ligado, false)
  assert.equal(Object.getPrototypeOf(Object.assign({}, montarCanvas(atual, JSON.parse('{"__proto__":{"x":1}}'), null, new Set()))), Object.prototype)
  assert.throws(() => montarCanvas(atual, [], null, new Set()), /não é de um canvas/)
  assert.throws(() => montarCanvas(atual, { blocos: 'x' }, null, new Set()), /não é de um canvas/)
})
