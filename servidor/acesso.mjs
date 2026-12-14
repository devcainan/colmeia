// Quem pode abrir a Colmeia (Configurações > Acesso e segurança): a chave, trocada na hora; "só este PC", que corta
// qualquer conexão de fora; e os últimos acessos de fora deste PC, num arquivo junto do .canvas.json.
import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import { fileURLToPath } from 'node:url'
import { ajustes, aoMudarAjustes } from './ajustes.mjs'

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..')
const ARQ_CHAVE = path.join(RAIZ, '.chave')
export const ARQ_ACESSOS = path.join(RAIZ, '.acessos.json')
const MAX_ACESSOS = 30

/** O próprio PC (127.x ou ::1). O IP deste PC na rede não conta: só o endereço de loopback. */
export const ehLocal = (ip = '') => /^(::ffff:)?127\./.test(ip) || ip === '::1'

// ---------- chave ----------

let chave = null
// chaves trocadas nesta execução: valem só do próprio PC, para os agentes já abertos que guardaram a antiga
const antigas = []

export const chaveDoAmbiente = () => !!process.env.PAINEL_CHAVE

function gravarChave(c) {
  const tmp = `${ARQ_CHAVE}.${process.pid}`
  fs.writeFileSync(tmp, c)
  fs.renameSync(tmp, ARQ_CHAVE)
  chave = c
}

/** A chave de agora: a da variável PAINEL_CHAVE, a do arquivo .chave ou uma nova (arquivo vazio também ganha uma). */
export function chaveAtual() {
  if (chave) return chave
  if (process.env.PAINEL_CHAVE) return (chave = process.env.PAINEL_CHAVE)
  try { chave = fs.readFileSync(ARQ_CHAVE, 'utf8').trim() } catch { /* primeira vez */ }
  if (!chave) gravarChave(crypto.randomBytes(9).toString('base64url'))
  return chave
}

// compara pelo resumo: mesmo tamanho sempre, e o tempo não diz quantas letras acertou
const resumo = (s) => crypto.createHash('sha256').update(String(s)).digest()
const igual = (a, b) => typeof a === 'string' && !!a && crypto.timingSafeEqual(resumo(a), resumo(b))

/** Só a chave de agora (mostrar e trocar a chave pedem esta). */
export const chaveCerta = (c) => igual(c, chaveAtual())

/** A chave do pedido vale? A de agora vale de qualquer lugar; uma trocada nesta execução, só do próprio PC. */
export const chaveValida = (c, ip) => chaveCerta(c) || (ehLocal(ip) && antigas.some((a) => igual(c, a)))

/**
 * Gera e grava a chave nova; a antiga continua valendo só do próprio PC até a Colmeia reiniciar. As conexões de fora
 * abertas com a antiga (página e terminais por WebSocket) caem e só voltam com a nova; menos a de quem pediu a troca.
 */
export function gerarChaveNova(quemPediu = null) {
  if (chaveDoAmbiente()) throw new Error('a chave vem da variável PAINEL_CHAVE: troque lá e reinicie a Colmeia')
  antigas.push(chaveAtual())
  gravarChave(crypto.randomBytes(9).toString('base64url'))
  for (const s of deFora) if (s !== quemPediu) s.destroy()
  return chave
}

// ---------- últimos acessos de fora ----------

/** "Chrome no Android", tirado do user-agent. */
export function deOnde(ua = '') {
  const s = String(ua)
  const nav = /Edg(e|A|iOS)?\//.test(s) ? 'Edge' : /OPR\/|Opera/.test(s) ? 'Opera' : /SamsungBrowser/.test(s) ? 'Samsung Internet'
    : /Firefox\/|FxiOS/.test(s) ? 'Firefox' : /Chrome\/|CriOS/.test(s) ? 'Chrome' : /Safari\//.test(s) ? 'Safari'
      : /^curl\//.test(s) ? 'curl' : /node|undici/i.test(s) ? 'Node' : ''
  const so = /Android/.test(s) ? 'Android' : /iPhone|iPad|iPod/.test(s) ? 'iOS' : /Windows/.test(s) ? 'Windows'
    : /Mac OS X|Macintosh/.test(s) ? 'macOS' : /CrOS/.test(s) ? 'ChromeOS' : /Linux/.test(s) ? 'Linux' : ''
  return nav && so ? `${nav} no ${so}` : nav || so || 'Programa desconhecido'
}

let lista = null
function lerAcessos() {
  if (lista) return lista
  try { lista = JSON.parse(fs.readFileSync(ARQ_ACESSOS, 'utf8')) } catch { /* primeira vez */ }
  if (!Array.isArray(lista)) lista = []
  return lista
}

let gravando = null
function gravarDepois() {
  // um aparelho de fora pede a toda hora: grava no máximo a cada 10 s
  gravando ??= setTimeout(() => {
    gravando = null
    fs.writeFile(ARQ_ACESSOS, JSON.stringify(lista), () => {})
  }, 10e3)
  gravando.unref?.()
}

/** Anota um acesso de fora: o mesmo aparelho com o mesmo resultado vira uma linha só, com a última vez e quantas. */
export function anotarAcesso(ip, ua, ok, motivo = ok ? null : 'chave') {
  if (ehLocal(ip)) return
  const l = lerAcessos()
  const a = { ip: String(ip || '?').replace(/^::ffff:/, ''), onde: motivo === 'pc' ? '' : deOnde(ua), ok: !!ok, motivo }
  const i = l.findIndex((x) => x.ip === a.ip && x.onde === a.onde && x.ok === a.ok && x.motivo === a.motivo)
  const vezes = i >= 0 ? (Number(l[i].vezes) || 0) + 1 : 1
  if (i >= 0) l.splice(i, 1)
  l.unshift({ ...a, vezes, quando: Date.now() })
  l.length = Math.min(l.length, MAX_ACESSOS)
  gravarDepois()
}

export const ultimosAcessos = () => lerAcessos()

// ---------- só este PC ----------

const soEstePc = () => ajustes().acesso.quem === 'pc'
const deFora = new Set() // conexões de fora abertas agora

/** "Só este PC": conexão de fora (página, API, WebSocket) cai antes de qualquer coisa, e as abertas caem ao escolher. */
export function vigiarConexoes(httpServer) {
  httpServer.prependListener('connection', (s) => {
    if (ehLocal(s.remoteAddress)) return
    if (soEstePc()) { anotarAcesso(s.remoteAddress, null, false, 'pc'); s.destroy(); return }
    deFora.add(s)
    s.once('close', () => deFora.delete(s))
  })
  aoMudarAjustes((novo) => { if (novo.acesso.quem === 'pc') for (const s of deFora) s.destroy() })
}

// ---------- arquivos que a página não serve ----------

/**
 * O Vite serve qualquer arquivo da pasta: sem isto, /.chave entregava a chave a quem estivesse na rede. Fica de fora
 * todo nome que começa com ponto (.chave, .canvas.json, .ajustes.json, .acessos.json, .git...) menos o .vite das
 * dependências, e os logs (o endereço com a chave sai neles).
 */
export function arquivoProibido(url = '') {
  let p
  try { p = decodeURIComponent(new URL(url, 'http://painel').pathname) } catch { return true }
  // .md também: DEMANDAS.md e os planos de docs/planos ficam só neste PC
  return p.split(/[\\/]/).some((s) => (s.startsWith('.') && s !== '.vite') || /\.(log|md)($|[^a-z0-9])/i.test(s))
}
