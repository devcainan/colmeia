// Quem entra na Colmeia. Neste PC vale a chave (a dos agentes e a desta tela). De fora vale a chave só até existir a
// conta do dono; depois, só o login. Pelo domínio, sempre o login.
import { ajustes } from './ajustes.mjs'
import { anotarAcesso, chaveAtual, chaveCerta, chaveValida, comHttps, deOndeVeio, derrubarConexoesDe, derrubarEntrada, ipDe, marcarConexao } from './acesso.mjs'
import * as C from './contas.mjs'
import { estadoDoBanco } from './banco.mjs'

C.aoDerrubarPessoa(derrubarConexoesDe)

const biscoito = (req, nome) => new RegExp(`(?:^|;\\s*)${nome}=([\\w.-]+)`).exec(req.headers.cookie || '')?.[1]
/** O navegador diz de que site partiu o pedido: o login de alguém não pode ser usado por outra página aberta. */
function mesmaOrigem(req) {
  const o = req.headers.origin
  if (!o) return true
  try { return new URL(o).host === req.headers.host } catch { return false }
}

/** { via, ip, entra, dono, pessoa, porChave }: via null é um endereço que esta Colmeia não atende. */
export async function quemPede(req) {
  const via = deOndeVeio(req)
  if (!via) return { via, entra: false, dono: false }
  const chave = new URL(req.url || '/', 'http://painel').searchParams.get('chave')
  const ip = ipDe(req)
  const porChave = via === 'pc' ? chaveValida(chave, ip) : via === 'rede' && !C.temContas() && chaveCerta(chave)
  let pessoa = null
  const entrada = biscoito(req, 'colmeia')
  // conexão de terminal (upgrade) é GET, mas manda comandos: também confere a origem
  if (['GET', 'HEAD'].includes(req.method) && !req.headers.upgrade || mesmaOrigem(req)) {
    pessoa = await C.quemEntrou(entrada).catch(() => null)
  }
  const entra = porChave || !!pessoa
  marcarConexao(req.socket, via, ...(pessoa && !porChave ? [String(pessoa.id), entrada] : []))
  // com contas, a visita que só abriu a tela de login não é tentativa: quem erra o código é anotado no login
  if (via !== 'pc' && (entra || (chave && !C.temContas()))) anotarAcesso(ip, req.headers['user-agent'], entra)
  return { via, ip, chave, porChave, pessoa, entra, dono: porChave || !!pessoa?.dono }
}

/** Neste PC a lista de sessões abre sem a chave, como sempre; com login ou domínio ligado, não mais. */
export const leSemChave = (q) => q.via === 'pc' && !C.temContas() && !ajustes().acesso.chaveLocal && !ajustes().acesso.dominio

const rota = (f) => async (...a) => {
  const [, res, , , { json }] = a
  try { return json(res, await f(...a)) } catch (e) { return json(res, { erro: e.message }, e.status ?? (estadoDoBanco().erro ? 503 : 400)) }
}
const recusar = (msg, status = 403) => { throw Object.assign(new Error(msg), { status }) }

function porCookies(req, res, { token, aparelho }) {
  const fim = `Path=/; HttpOnly; SameSite=Strict${comHttps(req) ? '; Secure' : ''}`
  res.setHeader('Set-Cookie', [`colmeia=${token}; ${fim}; Max-Age=${token ? 30 * 86400 : 0}`, ...(aparelho ? [`colmeia-aparelho=${aparelho}; ${fim}; Max-Age=${400 * 86400}`] : [])])
}
const soHttps = (req, q) => { if (q.via === 'dominio' && !comHttps(req)) recusar('entre pelo endereço com https:// (o programa do HTTPS precisa mandar o X-Forwarded-Proto)') }

/** Rotas abertas (login e convite) e as de pessoas, que são só do dono. */
export const rotasEntrada = rota(async (req, res, u, q, { lerCorpo }) => {
  const p = u.pathname, post = req.method === 'POST'
  if (p === '/api/entrar' && req.method === 'GET') {
    return { contas: C.temContas(), via: q.via, entra: q.entra, dono: q.dono, pessoa: q.pessoa && { id: q.pessoa.id, nome: q.pessoa.nome, login: q.pessoa.login }, banco: estadoDoBanco() }
  }
  if (!mesmaOrigem(req)) recusar('pedido de outro site')
  if (p === '/api/entrar' && post) {
    soHttps(req, q)
    const c = await lerCorpo(req)
    try { porCookies(req, res, await C.entrar(c, q.ip, biscoito(req, 'colmeia-aparelho'))) } catch (e) {
      if (e.status === 401) anotarAcesso(q.ip, req.headers['user-agent'], false, 'codigo')
      throw e
    }
    return { ok: true }
  }
  if (p === '/api/sair' && post) {
    const entrada = biscoito(req, 'colmeia') || ''
    await C.sair(entrada)
    derrubarEntrada(entrada, req.socket)
    porCookies(req, res, { token: '' })
    return { ok: true }
  }
  if (p === '/api/convite' && post) { soHttps(req, q); return C.abrirConvite(String((await lerCorpo(req)).convite || '')) }
  if (p === '/api/convite/confirmar' && post) {
    soHttps(req, q)
    const c = await lerCorpo(req)
    const { codigos, ...cookies } = await C.confirmarConvite(String(c.convite || ''), c.codigo)
    porCookies(req, res, cookies)
    return { codigos }
  }
  // a conta do dono: de onde a chave abre, ou pelo domínio com a chave (no VPS ninguém está na frente da máquina)
  if (p === '/api/pessoas/dono' && post) {
    soHttps(req, q)
    if (!q.porChave && !(q.via === 'dominio' && !C.temContas() && chaveAtual().length >= 12 && chaveCerta(q.chave))) recusar('chave inválida', 401)
    return C.criarPessoa(await lerCorpo(req), true)
  }
  if (p === '/api/pessoas/eu/codigos' && post) { if (!q.pessoa) recusar('entre com a sua conta', 401); return { codigos: await C.novosCodigos(q.pessoa.id) } }
  if (!q.entra) recusar('entre com a sua conta', 401)
  if (!q.dono) recusar('só o dono da Colmeia mexe nas pessoas')
  if (p === '/api/pessoas' && req.method === 'GET') return { pessoas: await C.listarPessoas() }
  if (p === '/api/pessoas' && post) { if (!C.temContas()) recusar('crie primeiro a conta do dono', 409); return C.criarPessoa(await lerCorpo(req)) }
  const m = /^\/api\/pessoas\/(\d{1,18})(\/convite)?$/.exec(p)
  if (m && m[2] && post) return C.refazerConvite(m[1])
  if (m && !m[2] && req.method === 'DELETE') { await C.removerPessoa(m[1]); return { ok: true } }
  return recusar('rota desconhecida', 404)
})
