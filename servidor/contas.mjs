// Contas de quem abre a Colmeia de fora deste PC: e-mail ou usuário + código do aplicativo autenticador (TOTP, RFC 6238).
// Não há senha, então o código é a única prova: cada um vale uma vez e errar bloqueia por um tempo que dobra.
import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import { DIR_BANCO, consultar } from './banco.mjs'

// existe desde que o dono confirmou o autenticador: com o banco fora do ar, a Colmeia continua sabendo que precisa de login
const ARQ_CONTAS = path.join(DIR_BANCO, 'tem-contas')
const ARQ_SELO = path.join(DIR_BANCO, 'selo')
const DIAS_ENTRADA = 30
const HORAS_CONVITE = 48

const resumo = (s) => crypto.createHash('sha256').update(String(s)).digest('hex')
const sortear = (n = 32) => crypto.randomBytes(n).toString('base64url')

let comContas = null
/** Já há uma conta de dono: de fora deste PC só se entra com login. */
export const temContas = () => (comContas ??= fs.existsSync(ARQ_CONTAS))

// ---------- código do autenticador ----------

const BASE32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'
export function base32(buf) {
  let bits = ''
  for (const b of buf) bits += b.toString(2).padStart(8, '0')
  return bits.match(/.{1,5}/g).map((x) => BASE32[parseInt(x.padEnd(5, '0'), 2)]).join('')
}
const deBase32 = (s) => Buffer.from([...s].map((c) => BASE32.indexOf(c).toString(2).padStart(5, '0')).join('').match(/.{8}/g).map((b) => parseInt(b, 2)))

export const passoDe = (ms = Date.now()) => Math.floor(ms / 30000)

/** O código de 6 dígitos de um passo de 30 segundos. */
export function codigoDe(segredo, passo) {
  const msg = Buffer.alloc(8)
  msg.writeBigUInt64BE(BigInt(passo))
  const h = crypto.createHmac('sha1', deBase32(segredo)).update(msg).digest()
  return String((h.readUInt32BE(h[19] & 15) & 0x7fffffff) % 1e6).padStart(6, '0')
}

/** O passo em que o código vale (o de agora, o anterior ou o próximo, por causa do relógio do celular), ou null. */
function passoDoCodigo(segredo, codigo, agora = passoDe()) {
  const c = Buffer.from(codigo)
  if (c.length !== 6) return null
  return [agora, agora - 1, agora + 1].find((p) => crypto.timingSafeEqual(Buffer.from(codigoDe(segredo, p)), c)) ?? null
}

// ---------- bloqueio de quem erra ----------

const erros = new Map() // chave -> { n, ate }
const LIMITE = 5

/** Depois de 5 erros espera 15 min; a cada 5 seguintes o tempo dobra, até 24 h. Acertar zera. */
export function contarErro(chave, limite = LIMITE, agora = Date.now()) {
  const e = erros.get(chave) ?? { n: 0, ate: 0 }
  e.n++
  if (e.n % limite === 0) e.ate = agora + Math.min(24 * 60, 15 * 2 ** (e.n / limite - 1)) * 60e3
  erros.set(chave, e)
  // quem inventa nomes não enche a memória; o contador de conta que existe nunca sai
  if (erros.size > 5000) for (const k of erros.keys()) { if (erros.size <= 4000) break; if (!k.startsWith('conta:')) erros.delete(k) }
}
export const minutosDeEspera = (chave, agora = Date.now()) => Math.max(0, Math.ceil(((erros.get(chave)?.ate ?? 0) - agora) / 60e3))

// ---------- aparelho que já entrou ----------
// Tem contador próprio: sem isto, quem soubesse o e-mail do dono o deixaria bloqueado só errando o código de propósito.

let selo = null
function assinar(texto) {
  if (!selo) {
    try { selo = fs.readFileSync(ARQ_SELO, 'utf8') } catch { selo = sortear(); fs.writeFileSync(ARQ_SELO, selo, { mode: 0o600 }) }
  }
  return crypto.createHmac('sha256', selo).update(texto).digest('base64url')
}
const novoAparelho = (id) => { const t = `${id}.${sortear(9)}`; return `${t}.${assinar(t)}` }
function aparelhoDe(id, valor = '') {
  const [dono, n, ass] = String(valor).split('.')
  return dono === String(id) && ass && resumo(ass) === resumo(assinar(`${dono}.${n}`)) ? resumo(`${dono}.${n}`) : null
}

// ---------- pessoas ----------

class Recusa extends Error { constructor(msg, status = 400) { super(msg); this.status = status } }
const recusar = (msg, status) => { throw new Recusa(msg, status) }

const limparNome = (v) => { const s = String(v ?? '').trim(); return s && s.length <= 60 && !/[\0-\x1f]/.test(s) ? s : recusar('escreva o nome (até 60 letras)') }
const limparLogin = (v) => {
  const s = String(v ?? '').trim().toLowerCase()
  return s.length <= 120 && /^([a-z0-9][a-z0-9._-]{1,29}|[^\s@]+@[^\s@]+\.[^\s@]+)$/.test(s) ? s
    : recusar('o login é um e-mail ou um usuário de 2 a 30 letras, números, ponto, traço ou sublinhado')
}

const novoConvite = () => { const convite = sortear(); return { convite, guardar: resumo(convite) } }
const VENCE_CONVITE = `now() + interval '${HORAS_CONVITE} hours'`

/** Cria a pessoa sem autenticador e devolve o convite: é com ele que ela liga o celular. A primeira é a dona. */
export async function criarPessoa({ nome, login }, dono = false) {
  const n = limparNome(nome), l = limparLogin(login)
  if (dono) {
    if (temContas()) recusar('a conta do dono já existe', 409)
    await consultar('delete from pessoas where dono and segredo is null') // cadastro começado e não terminado
  }
  const { convite, guardar } = novoConvite()
  try {
    await consultar(`insert into pessoas (nome, login, dono, convite, convite_vence) values ($1, $2, $3, $4, ${VENCE_CONVITE})`, [n, l, dono, guardar])
  } catch (e) {
    if (e.code === '23505') recusar(dono && e.constraint !== 'pessoas_login_key' ? 'a conta do dono já existe' : 'já existe uma pessoa com esse login', 409)
    throw e
  }
  return { convite }
}

/** Link novo para a pessoa ligar outro celular. O autenticador antigo e as entradas dela param de valer na hora. */
export async function refazerConvite(id) {
  const { convite, guardar } = novoConvite()
  const r = await consultar(`update pessoas set convite = $2, convite_vence = ${VENCE_CONVITE}, segredo_novo = null, segredo = null where id = $1 returning id`, [id, guardar])
  if (!r.length) recusar('pessoa não encontrada', 404)
  await consultar('delete from recuperacao where pessoa = $1', [id])
  await derrubar(id)
  return { convite }
}

export async function listarPessoas() {
  return (await consultar(`select id, nome, login, dono, segredo is not null as ativa, convite_vence > now() as convite_vale, criada_em, ultimo_acesso,
    (select count(*)::int from recuperacao r where r.pessoa = p.id) as codigos from pessoas p order by dono desc, nome`))
    .map((p) => ({ id: p.id, nome: p.nome, login: p.login, dono: p.dono, ativa: p.ativa, conviteVale: !!p.convite_vale, codigos: p.codigos, ultimoAcesso: p.ultimo_acesso?.getTime() ?? null }))
}

export async function removerPessoa(id) {
  const r = await consultar('delete from pessoas where id = $1 and not dono returning id', [id])
  if (!r.length) recusar('a conta do dono não pode ser removida', 400)
  await derrubar(id)
}

// ---------- convite: ligar o autenticador ----------

const doConvite = async (convite) => (await consultar('select id, nome, login, dono, segredo_novo from pessoas where convite = $1 and convite_vence > now()', [resumo(convite)]))[0]
  ?? recusar('este convite venceu ou já foi usado: peça outro ao dono da Colmeia', 404)

/** O que a tela do convite mostra: o segredo para o QR. Abrir de novo mostra o mesmo, até confirmar. */
export async function abrirConvite(convite) {
  const p = await doConvite(convite)
  const [{ segredo_novo: segredo }] = await consultar('update pessoas set segredo_novo = coalesce(segredo_novo, $2) where id = $1 returning segredo_novo', [p.id, base32(crypto.randomBytes(20))])
  const rotulo = encodeURIComponent(`Colmeia:${p.login}`)
  return { nome: p.nome, login: p.login, segredo, uri: `otpauth://totp/${rotulo}?secret=${segredo}&issuer=Colmeia` }
}

/** O primeiro código certo liga o autenticador, gasta o convite, dá 8 códigos de recuperação e já entra. */
export async function confirmarConvite(convite, codigo) {
  const p = await doConvite(convite)
  esperar(`convite:${p.id}`)
  contarErro(`convite:${p.id}`)
  const passo = p.segredo_novo && passoDoCodigo(p.segredo_novo, soDigitos(codigo))
  if (!passo) recusar('código errado: confira se o relógio do celular está no automático e use o código que aparece agora', 401)
  erros.delete(`convite:${p.id}`)
  const r = await consultar('update pessoas set segredo = segredo_novo, segredo_novo = null, convite = null, convite_vence = null, passo = $2 where id = $1 and convite = $3 returning id', [p.id, passo, resumo(convite)])
  if (!r.length) recusar('este convite já foi usado', 409)
  if (p.dono) { fs.writeFileSync(ARQ_CONTAS, ''); comContas = true }
  return { ...(await abrirEntrada(p.id)), codigos: await novosCodigos(p.id) }
}

/** 8 códigos de recuperação (cada um entra uma vez, sem o celular). Os anteriores param de valer. */
export async function novosCodigos(id) {
  const codigos = Array.from({ length: 8 }, () => base32(crypto.randomBytes(10)).toLowerCase().replace(/(.{4})(?=.)/g, '$1-'))
  await consultar('delete from recuperacao where pessoa = $1', [id])
  await consultar('insert into recuperacao (resumo, pessoa) select unnest($1::text[]), $2', [codigos.map((c) => resumo(semTracos(c))), id])
  return codigos
}

// ---------- entrar e sair ----------

const soDigitos = (v) => String(v ?? '').replace(/\D/g, '')
const semTracos = (v) => String(v ?? '').toLowerCase().replace(/[^a-z2-7]/g, '')
const tempo = (min) => (min < 60 ? `${min} min` : `${Math.ceil(min / 60)} h`)
const esperar = (...chaves) => { const m = Math.max(...chaves.map((c) => minutosDeEspera(c))); if (m) recusar(`muitos códigos errados: tente de novo em ${tempo(m)}`, 429) }

async function abrirEntrada(id) {
  const token = sortear()
  await consultar('delete from entradas where vence_em < now()')
  await consultar(`insert into entradas (resumo, pessoa, vence_em) values ($1, $2, now() + interval '${DIAS_ENTRADA} days')`, [resumo(token), id])
  await consultar('update pessoas set ultimo_acesso = now() where id = $1', [id])
  return { token, aparelho: novoAparelho(id) }
}

/** Login + código do autenticador (ou um de recuperação). O erro é o mesmo para login que não existe. */
export async function entrar({ login, codigo }, ip, aparelho) {
  const l = String(login ?? '').trim().toLowerCase().slice(0, 120)
  const p = (await consultar('select id, segredo from pessoas where login = $1 and segredo is not null', [l]))[0]
  const conhecido = p && aparelhoDe(p.id, aparelho)
  const conta = conhecido ? `conta:aparelho:${conhecido}` : p ? `conta:${p.id}` : `nome:${resumo(l)}`
  esperar(conta, `ip:${ip}`)
  // conta antes de conferir: pedidos ao mesmo tempo não ganham tentativas a mais
  contarErro(conta); contarErro(`ip:${ip}`, 20)
  let certo = false
  if (p) {
    const passo = passoDoCodigo(p.segredo, soDigitos(codigo))
    // o update é a trava: o mesmo código, ou um mais velho, não entra de novo
    if (passo) certo = !!(await consultar('update pessoas set passo = $2 where id = $1 and passo < $2 returning id', [p.id, passo])).length
    else if (semTracos(codigo).length === 16) certo = !!(await consultar('delete from recuperacao where resumo = $1 and pessoa = $2 returning pessoa', [resumo(semTracos(codigo)), p.id])).length
  }
  if (!certo) recusar('login ou código errado', 401)
  erros.delete(conta); erros.delete(`ip:${ip}`)
  return abrirEntrada(p.id)
}

const lidas = new Map() // resumo -> { pessoa, ate }: a página pede a toda hora, e o banco não precisa responder sempre

/** Quem é o dono deste cookie de entrada, ou null. */
export async function quemEntrou(token) {
  if (!token || !temContas()) return null
  const r = resumo(token)
  const l = lidas.get(r)
  if (l && l.ate > Date.now()) return l.pessoa
  const p = (await consultar('select p.id, p.nome, p.login, p.dono from entradas e join pessoas p on p.id = e.pessoa where e.resumo = $1 and e.vence_em > now()', [r]))[0] ?? null
  if (p) { if (lidas.size > 500) lidas.clear(); lidas.set(r, { pessoa: p, ate: Date.now() + 60e3 }) }
  return p
}

export async function sair(token) {
  lidas.delete(resumo(token))
  await consultar('delete from entradas where resumo = $1', [resumo(token)])
}

const aoDerrubar = new Set()
/** Avisa quando as entradas de uma pessoa param de valer, para as conexões dela caírem. */
export const aoDerrubarPessoa = (f) => aoDerrubar.add(f)
async function derrubar(id) {
  await consultar('delete from entradas where pessoa = $1', [id])
  lidas.clear()
  for (const f of aoDerrubar) f(String(id))
}
