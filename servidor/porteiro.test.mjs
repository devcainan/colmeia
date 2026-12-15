import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import http from 'node:http'
import { fileURLToPath, pathToFileURL } from 'node:url'

// Uma Colmeia só com a portaria, numa pasta temporária e com um Postgres só dela (os dados da de verdade não são tocados)
const DIR = path.dirname(fileURLToPath(import.meta.url))
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'colmeia-porteiro-'))
fs.mkdirSync(path.join(tmp, 'servidor'))
for (const f of ['acesso', 'ajustes', 'banco', 'contas', 'porteiro']) fs.copyFileSync(path.join(DIR, `${f}.mjs`), path.join(tmp, 'servidor', `${f}.mjs`))
fs.symlinkSync(path.join(DIR, '..', 'node_modules'), path.join(tmp, 'node_modules'), 'junction')
delete process.env.PAINEL_CHAVE
delete process.env.COLMEIA_BANCO
const de = (f) => import(pathToFileURL(path.join(tmp, 'servidor', `${f}.mjs`)).href)
const A = await de('acesso'), B = await de('banco'), C = await de('contas'), P = await de('porteiro'), { mudarAjustes } = await de('ajustes')

const json = (res, corpo, status = 200) => { res.statusCode = status; res.end(JSON.stringify(corpo)) }
const lerCorpo = async (req) => { let s = ''; for await (const c of req) s += c; return s ? JSON.parse(s) : {} }
const srv = http.createServer(async (req, res) => {
  const q = await P.quemPede(req)
  const u = new URL(req.url, 'http://painel')
  if (u.pathname === '/quem') return json(res, { via: q.via, entra: q.entra, dono: q.dono, semChave: P.leSemChave(q) })
  if (u.pathname === '/aberta') return res.write('aberta') // como o /api/eventos e os terminais: não termina
  return P.rotasEntrada(req, res, u, q, { json, lerCorpo })
})
await new Promise((ok) => srv.listen(0, '0.0.0.0', ok))
const porta = srv.address().port
const ipDaRede = Object.values(os.networkInterfaces()).flat().find((i) => i && i.family === 'IPv4' && !i.internal)?.address
test.after(async () => {
  srv.close()
  srv.closeAllConnections()
  await B.desligarBanco()
  fs.rmSync(path.join(tmp, 'node_modules')) // só a ligação, antes do apagar recursivo
  fs.rmSync(tmp, { recursive: true, force: true })
})

/** Um pedido como o navegador faria. `por`: direto neste PC, pela rede, ou pelo proxy do HTTPS com o domínio. */
function pedir(rota, { por = 'pc', metodo = 'GET', corpo, cookies, headers = {}, host } = {}) {
  const h = {
    pc: { host: `127.0.0.1:${porta}` }, rede: { host: `${ipDaRede}:${porta}` },
    dominio: { host: 'colmeia.exemplo.com', 'x-forwarded-for': '203.0.113.9', 'x-forwarded-proto': 'https' },
  }[por]
  return new Promise((ok, falha) => {
    const r = http.request({
      host: host ?? (por === 'rede' ? ipDaRede : '127.0.0.1'), port: porta, path: rota, method: metodo, agent: false,
      headers: { ...h, ...(cookies ? { cookie: cookies } : {}), ...headers },
    }, async (res) => {
      let s = ''
      for await (const c of res) s += c
      ok({ status: res.statusCode, ...JSON.parse(s), cookies: (res.headers['set-cookie'] || []).map((c) => c.split(';')[0]).join('; '), inteiro: (res.headers['set-cookie'] || []).join('\n') })
    }).on('error', falha)
    r.end(corpo ? JSON.stringify(corpo) : undefined)
  })
}
/** Conexão que fica aberta; caiu() espera até 2 s por ela cair. */
const abrirConexao = (cookies) => new Promise((ok, falha) => {
  const r = http.request({ host: '127.0.0.1', port: porta, path: '/aberta', agent: false, headers: { host: 'colmeia.exemplo.com', 'x-forwarded-proto': 'https', cookie: cookies } }, (res) => {
    const fim = new Promise((f) => res.once('close', () => f(true)))
    res.on('error', () => {}).once('data', () => ok({ caiu: () => Promise.race([fim, new Promise((f) => setTimeout(f, 2000, false))]), fechar: () => r.destroy() }))
  }).on('error', falha)
  r.end()
})
const entrar = (login, codigo, extra = {}) => pedir('/api/entrar', { por: 'dominio', metodo: 'POST', corpo: { login, codigo }, ...extra })
const chave = A.chaveAtual()

test('código do autenticador: os exemplos da RFC 6238', () => {
  const segredo = C.base32(Buffer.from('12345678901234567890'))
  assert.equal(segredo, 'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ')
  for (const [s, codigo] of [[59, '287082'], [1111111109, '081804'], [1234567890, '005924'], [20000000000, '353130']]) assert.equal(C.codigoDe(segredo, C.passoDe(s * 1000)), codigo)
})

test('errar bloqueia 15 min na 5ª vez, dobra a cada 5 e para em 24 h', () => {
  const agora = Date.now()
  const espera = (n) => { for (let i = 0; i < n; i++) C.contarErro('teste', 5, agora); return C.minutosDeEspera('teste', agora) }
  assert.equal(espera(4), 0)
  assert.equal(espera(1), 15)
  assert.equal(espera(5), 30)
  assert.equal(espera(5), 60)
  assert.equal(espera(100), 24 * 60)
})

test('sem conta e sem domínio, tudo continua como era', async () => {
  assert.deepEqual(await pedir('/quem').then(({ via, entra, semChave }) => ({ via, entra, semChave })), { via: 'pc', entra: false, semChave: true })
  assert.ok((await pedir(`/quem?chave=${chave}`)).dono)
  if (ipDaRede) {
    assert.ok(!(await pedir('/quem', { por: 'rede' })).semChave)
    assert.ok((await pedir(`/quem?chave=${chave}`, { por: 'rede' })).entra)
  }
  assert.equal((await pedir('/quem', { por: 'dominio' })).via, null, 'domínio que ninguém cadastrou')
  assert.equal((await pedir('/quem', { headers: { host: 'site-alheio.com' } })).via, null, 'nome de outro site apontado para cá')
})

test('a internet que chega pelo proxy deste PC não passa por "este PC"', async () => {
  const proxy = { 'x-forwarded-for': '203.0.113.9' }
  assert.equal((await pedir('/quem', { headers: proxy })).via, 'rede', 'proxy que troca o Host por 127.0.0.1')
  assert.equal((await pedir('/quem', { headers: { host: '203.0.113.5' } })).via, 'rede', 'proxy que mantém o Host')
  mudarAjustes({ acesso: { dominio: 'colmeia.exemplo.com' } })
  const r = await pedir(`/quem?chave=${chave}`, { por: 'dominio' })
  assert.deepEqual([r.via, r.entra, r.semChave], ['dominio', false, false], 'pelo domínio nem a chave abre: só o login')
  assert.equal((await pedir('/quem')).semChave, false, 'com domínio, nem este PC lê sem chave')
  mudarAjustes({ acesso: { quem: 'pc' } })
  assert.equal((await pedir('/quem', { headers: proxy })).via, null)
  assert.equal((await pedir('/quem', { por: 'dominio' })).via, 'dominio')
  mudarAjustes({ acesso: { quem: 'rede' } })
})

test('do primeiro dono à pessoa removida', async (t) => {
  let convite, dono, codigos, segredo
  await t.test('a conta do dono só nasce com a chave', async () => {
    const corpo = { nome: 'Dona', login: 'Dona@Exemplo.com' }
    assert.equal((await pedir('/api/pessoas/dono', { metodo: 'POST', corpo })).status, 401)
    assert.equal((await pedir('/api/pessoas/dono', { por: 'dominio', metodo: 'POST', corpo })).status, 401)
    assert.ok((await pedir(`/api/pessoas/dono?chave=${chave}`, { metodo: 'POST', corpo })).convite)
    const r = await pedir(`/api/pessoas/dono?chave=${chave}`, { por: 'dominio', metodo: 'POST', corpo })
    assert.ok(r.convite, 'cadastro começado e não terminado pode recomeçar')
    convite = r.convite
    assert.equal(C.temContas(), false, 'sem confirmar o código, a chave ainda abre')
  })
  await t.test('o código certo liga o autenticador, dá os de recuperação e entra', async () => {
    const c = await pedir('/api/convite', { por: 'dominio', metodo: 'POST', corpo: { convite } })
    segredo = c.segredo
    assert.equal((await pedir('/api/convite', { por: 'dominio', metodo: 'POST', corpo: { convite } })).segredo, segredo)
    assert.match(c.uri, /^otpauth:\/\/totp\/Colmeia%3Adona%40exemplo\.com\?secret=[A-Z2-7]{32}&issuer=Colmeia$/)
    assert.equal((await pedir('/api/convite/confirmar', { por: 'dominio', metodo: 'POST', corpo: { convite, codigo: '000' } })).status, 401)
    const r = await pedir('/api/convite/confirmar', { por: 'dominio', metodo: 'POST', corpo: { convite, codigo: C.codigoDe(segredo, C.passoDe()) } })
    assert.equal(r.codigos.length, 8)
    assert.match(r.inteiro, /HttpOnly; SameSite=Strict; Secure/)
    codigos = r.codigos
    dono = r.cookies
    assert.ok((await pedir('/quem', { por: 'dominio', cookies: dono })).dono)
    assert.equal((await pedir('/api/convite', { por: 'dominio', metodo: 'POST', corpo: { convite } })).status, 404, 'convite usado não serve mais')
  })
  await t.test('com conta, a chave só vale neste PC', async () => {
    assert.ok((await pedir(`/quem?chave=${chave}`)).dono)
    assert.equal((await pedir('/quem')).semChave, false)
    if (ipDaRede) assert.equal((await pedir(`/quem?chave=${chave}`, { por: 'rede' })).entra, false)
    assert.equal((await pedir(`/api/pessoas/dono?chave=${chave}`, { metodo: 'POST', corpo: { nome: 'X', login: 'xis' } })).status, 409)
  })
  await t.test('o mesmo código não entra duas vezes; o de recuperação entra uma', async () => {
    assert.equal((await entrar('dona@exemplo.com', C.codigoDe(segredo, C.passoDe() - 1))).status, 401)
    assert.equal((await entrar(' DONA@exemplo.com ', codigos[0].toUpperCase())).status, 200)
    assert.equal((await entrar('dona@exemplo.com', codigos[0])).status, 401)
  })
  await t.test('sem https, de outro site ou sem origem certa, o login não anda', async () => {
    assert.equal((await entrar('dona@exemplo.com', codigos[1], { headers: { 'x-forwarded-proto': 'http' } })).status, 403)
    assert.equal((await entrar('dona@exemplo.com', codigos[1], { headers: { origin: 'https://outro.com' } })).status, 403)
    assert.equal((await pedir('/quem', { por: 'dominio', metodo: 'POST', cookies: dono, headers: { origin: 'https://outro.com' } })).entra, false)
    assert.equal((await pedir('/quem', { por: 'dominio', metodo: 'POST', cookies: dono, headers: { origin: 'https://colmeia.exemplo.com' } })).entra, true)
    const ws = { connection: 'keep-alive', upgrade: 'websocket', origin: 'https://outro.com' }
    assert.equal((await pedir('/quem', { por: 'dominio', cookies: dono, headers: ws })).entra, false, 'terminal aberto por outro site')
  })
  await t.test('pessoa comum entra, não mexe nas pessoas, e removida cai na hora', async () => {
    const novo = await pedir('/api/pessoas', { por: 'dominio', metodo: 'POST', cookies: dono, corpo: { nome: 'Ana', login: 'ana' } })
    assert.equal((await pedir('/api/pessoas', { por: 'dominio', metodo: 'POST', cookies: dono, corpo: { nome: 'Ana', login: 'ANA' } })).status, 409)
    const c = await pedir('/api/convite', { por: 'dominio', metodo: 'POST', corpo: { convite: novo.convite } })
    const ana = (await pedir('/api/convite/confirmar', { por: 'dominio', metodo: 'POST', corpo: { convite: novo.convite, codigo: C.codigoDe(c.segredo, C.passoDe()) } })).cookies
    const q = await pedir('/quem', { por: 'dominio', cookies: ana })
    assert.deepEqual([q.entra, q.dono], [true, false])
    assert.equal((await pedir('/api/pessoas', { por: 'dominio', cookies: ana })).status, 403)
    assert.equal((await pedir('/api/pessoas', { por: 'dominio' })).status, 401)
    const { pessoas } = await pedir('/api/pessoas', { por: 'dominio', cookies: dono })
    assert.deepEqual(pessoas.map((p) => [p.login, p.dono, p.ativa]), [['dona@exemplo.com', true, true], ['ana', false, true]])
    assert.ok(!JSON.stringify(pessoas).includes(c.segredo))
    assert.equal((await pedir(`/api/pessoas/${pessoas[0].id}`, { por: 'dominio', metodo: 'DELETE', cookies: dono })).status, 400)
    assert.equal((await pedir(`/api/pessoas/${pessoas[1].id}`, { por: 'dominio', metodo: 'DELETE', cookies: dono })).status, 200)
    assert.equal((await pedir('/quem', { por: 'dominio', cookies: ana })).entra, false)
  })
  await t.test('sair encerra a entrada', async () => {
    const { cookies } = await entrar('dona@exemplo.com', codigos[2])
    assert.ok((await pedir('/quem', { por: 'dominio', cookies })).entra)
    const daqui = await abrirConexao(cookies), outroAparelho = await abrirConexao(dono)
    assert.equal((await pedir('/api/sair', { por: 'dominio', metodo: 'POST', cookies })).status, 200)
    assert.equal((await pedir('/quem', { por: 'dominio', cookies })).entra, false)
    assert.ok(await daqui.caiu(), 'o terminal que estava aberto neste aparelho cai')
    assert.equal(await outroAparelho.caiu(), false, 'o outro aparelho da mesma pessoa continua')
    outroAparelho.fechar()
  })
  await t.test('errar bloqueia quem é de fora, mas não o aparelho que já entrou', async () => {
    const aparelho = dono.split('; ').find((c) => c.startsWith('colmeia-aparelho='))
    for (let i = 0; i < 5; i++) assert.equal((await entrar('dona@exemplo.com', '000000', { headers: { 'x-forwarded-for': `198.51.100.${i}` } })).status, 401)
    const outro = { headers: { 'x-forwarded-for': '198.51.100.77' } }
    assert.equal((await entrar('dona@exemplo.com', codigos[3], outro)).status, 429, 'nem o código certo, de aparelho desconhecido')
    assert.equal((await entrar('dona@exemplo.com', codigos[3], { ...outro, cookies: `${aparelho}x` })).status, 429, 'aparelho com selo falso')
    assert.equal((await entrar('dona@exemplo.com', codigos[3], { ...outro, cookies: aparelho })).status, 200)
    // o mesmo aparelho com um enfeite no fim do cookie não ganha um contador novo a cada pedido
    for (let i = 0; i < 5; i++) await entrar('dona@exemplo.com', '000000', { headers: { 'x-forwarded-for': `192.0.2.${i}` }, cookies: `${aparelho}.${i}` })
    assert.equal((await entrar('dona@exemplo.com', '000000', { headers: { 'x-forwarded-for': '192.0.2.99' }, cookies: `${aparelho}.99` })).status, 429)
  })
  await t.test('o Postgres caiu: de fora ninguém entra pela chave, e o login volta sozinho', async () => {
    await B.desligarBanco()
    if (ipDaRede) assert.equal((await pedir(`/quem?chave=${chave}`, { por: 'rede' })).entra, false)
    assert.ok((await pedir(`/quem?chave=${chave}`)).entra, 'este PC continua entrando')
    assert.ok((await pedir('/quem', { por: 'dominio', cookies: dono })).entra)
  })
})
