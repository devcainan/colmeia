import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import http from 'node:http'
import net from 'node:net'
import { fileURLToPath, pathToFileURL } from 'node:url'

// uma cópia do acesso.mjs (e do ajustes.mjs) numa pasta temporária: a .chave, o .ajustes.json e o .acessos.json
// do teste ficam lá, sem mexer nos da Colmeia que está rodando
const DIR = path.dirname(fileURLToPath(import.meta.url))
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'colmeia-acesso-'))
fs.mkdirSync(path.join(tmp, 'servidor'))
for (const f of ['acesso.mjs', 'ajustes.mjs']) fs.copyFileSync(path.join(DIR, f), path.join(tmp, 'servidor', f))
delete process.env.PAINEL_CHAVE
const A = await import(pathToFileURL(path.join(tmp, 'servidor', 'acesso.mjs')).href)
const { mudarAjustes } = await import(pathToFileURL(path.join(tmp, 'servidor', 'ajustes.mjs')).href)
test.after(() => fs.rmSync(tmp, { recursive: true, force: true }))

test('só o loopback é este PC', () => {
  for (const ip of ['127.0.0.1', '::1', '::ffff:127.0.0.1', '127.0.1.1']) assert.ok(A.ehLocal(ip), ip)
  for (const ip of ['192.168.0.10', '::ffff:192.168.0.10', '100.100.1.2', 'fe80::1', '', undefined]) assert.ok(!A.ehLocal(ip), String(ip))
})

test('chave: arquivo vazio ganha uma; a nova vale na hora; a antiga só do próprio PC e nunca para trocar a chave', () => {
  fs.writeFileSync(path.join(tmp, '.chave'), '')
  const antiga = A.chaveAtual()
  assert.match(antiga, /^[\w-]{12}$/)
  assert.equal(fs.readFileSync(path.join(tmp, '.chave'), 'utf8'), antiga)
  assert.ok(A.chaveValida(antiga, '192.168.0.10'))
  for (const errada of ['', null, undefined, 'x', `${antiga} `]) assert.ok(!A.chaveValida(errada, '127.0.0.1'), String(errada))

  const nova = A.gerarChaveNova()
  assert.notEqual(nova, antiga)
  assert.equal(fs.readFileSync(path.join(tmp, '.chave'), 'utf8'), nova)
  assert.equal(A.chaveAtual(), nova)
  assert.ok(A.chaveValida(nova, '192.168.0.10'))
  assert.ok(A.chaveValida(antiga, '127.0.0.1'))
  assert.ok(A.chaveValida(antiga, '::ffff:127.0.0.1'))
  assert.ok(!A.chaveValida(antiga, '192.168.0.10'), 'a antiga não abre de fora')
  assert.ok(!A.chaveCerta(antiga), 'a antiga não mostra nem troca a chave')
  assert.ok(A.chaveCerta(nova))
})

test('chave da variável PAINEL_CHAVE não se troca pela tela', () => {
  process.env.PAINEL_CHAVE = 'x'
  try { assert.throws(() => A.gerarChaveNova(), /PAINEL_CHAVE/) } finally { delete process.env.PAINEL_CHAVE }
})

test('a página não serve os arquivos da Colmeia: .chave, .canvas.json, logs...', () => {
  for (const u of ['/.chave', '/.chave?raw', '/%2Echave', '/.CHAVE', '/.chave::$DATA', '/.ajustes.json', '/.acessos.json', '/.canvas-imagens/a.png',
    '/@fs/C:/Users/x/colmeia/.chave', '/painel.log', '/teste-erro.log', '/PAINEL.LOG.', '/.git/config', '/%E0%A4%A', '/DEMANDAS.md', '/docs/planos/ux.md', '/README.MD.',
    // o Vite junta as barras repetidas; quem lê como URL acha que ".chave" é o nome do site
    '//.chave', '///.chave', '/\\.chave', '/\\/.chave', '//%2echave', '/\\%2epostgres/senha', '//painel.log', '//.postgres/dados/PG_VERSION', 'http://x//.chave']) assert.ok(A.arquivoProibido(u), u)
  for (const u of ['/', '/?chave=abc', '/src/main.tsx', '/node_modules/.vite/deps/react.js?v=1', '/@vite/client', '/src/lib/catalog.ts', '/favicon.svg']) assert.ok(!A.arquivoProibido(u), u)
})

test('navegador e sistema saem do user-agent', () => {
  assert.equal(A.deOnde('Mozilla/5.0 (Linux; Android 14; SM-S918B) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36'), 'Chrome no Android')
  assert.equal(A.deOnde('Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1'), 'Safari no iOS')
  assert.equal(A.deOnde('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 Edg/131.0.0.0'), 'Edge no Windows')
  assert.equal(A.deOnde('curl/8.9.1'), 'curl')
  assert.equal(A.deOnde(''), 'Programa desconhecido')
})

test('acessos: só os de fora, um por aparelho e resultado, os mais novos em cima, no máximo 30', () => {
  A.anotarAcesso('127.0.0.1', 'curl/8', true)
  A.anotarAcesso('::ffff:192.168.0.23', 'curl/8', true)
  A.anotarAcesso('192.168.0.23', 'curl/8', true)
  A.anotarAcesso('192.168.0.77', 'curl/8', false)
  A.anotarAcesso('192.168.0.77', 'curl/8', false)
  const l = A.ultimosAcessos()
  assert.ok(!l.some((a) => a.ip.startsWith('127')))
  assert.deepEqual(l.map(({ ip, ok, vezes, motivo }) => ({ ip, ok, vezes, motivo })), [
    { ip: '192.168.0.77', ok: false, vezes: 2, motivo: 'chave' },
    { ip: '192.168.0.23', ok: true, vezes: 2, motivo: null },
  ])
  for (let i = 0; i < 40; i++) A.anotarAcesso(`10.0.0.${i}`, 'curl/8', true)
  assert.equal(A.ultimosAcessos().length, 30)
})

// o IP deste PC na rede: conectar nele chega como "de fora", como um celular na mesma rede
const ipDaRede = Object.values(os.networkInterfaces()).flat().find((i) => i && i.family === 'IPv4' && !i.internal)?.address

test('só este PC: a conexão de fora cai, a do 127.0.0.1 passa, e as de fora abertas caem ao escolher', { skip: !ipDaRede && 'sem placa de rede' }, async () => {
  mudarAjustes({ acesso: { quem: 'rede' } })
  const srv = http.createServer((req, res) => res.end('ok'))
  A.vigiarConexoes(srv)
  await new Promise((ok) => srv.listen(0, '0.0.0.0', ok))
  const porta = srv.address().port
  const pedir = (host) => new Promise((ok) => http.get({ host, port: porta, agent: false }, (r) => { r.resume(); r.on('end', () => ok(r.statusCode)) }).on('error', () => ok('caiu')))
  try {
    assert.equal(await pedir(ipDaRede), 200, 'na rede, de fora abre')
    // uma conexão de fora já aberta cai quando o ajuste muda
    const aberta = net.connect(porta, ipDaRede)
    await new Promise((ok) => aberta.once('connect', ok))
    const caiu = new Promise((ok) => aberta.once('close', ok))
    mudarAjustes({ acesso: { quem: 'pc' } })
    await caiu
    assert.equal(await pedir(ipDaRede), 'caiu', 'só este PC: de fora não abre nem com chave')
    assert.equal(await pedir('127.0.0.1'), 200)
    assert.ok(A.ultimosAcessos().some((a) => a.ip === ipDaRede && a.motivo === 'pc'))
  } finally {
    mudarAjustes({ acesso: { quem: 'rede' } })
    srv.close()
  }
})

test('chave nova derruba as conexões de fora abertas com a antiga, menos a de quem pediu', { skip: !ipDaRede && 'sem placa de rede' }, async () => {
  const srv = http.createServer()
  const lados = []
  A.vigiarConexoes(srv)
  srv.on('connection', (s) => lados.push(s))
  await new Promise((ok) => srv.listen(0, '0.0.0.0', ok))
  const conectar = async () => { const c = net.connect(srv.address().port, ipDaRede); await new Promise((ok) => c.once('connect', ok)); return c }
  try {
    const outro = await conectar()
    const eu = await conectar()
    while (lados.length < 2) await new Promise((ok) => setTimeout(ok, 10))
    const caiu = new Promise((ok) => outro.once('close', ok))
    A.gerarChaveNova(lados[1])
    await caiu
    await new Promise((ok) => setTimeout(ok, 100))
    assert.equal(eu.readyState, 'open', 'quem pediu a troca recebe a resposta')
    eu.destroy()
  } finally { srv.close() }
})
