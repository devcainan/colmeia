// Ajustes da Colmeia que valem para todo aparelho (os de cada aparelho ficam no localStorage do navegador).
// Ficam em .ajustes.json, junto do .canvas.json: a Colmeia de teste (outra pasta) não pisa nos da de verdade.
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

export const ARQ_AJUSTES = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '.ajustes.json')

export const PADRAO = {
  nome: { nome: '', cor: 'padrao' },
  agentes: { padrao: 'claude', modeloClaude: 'padrao', modeloCodex: 'padrao', permissoes: 'default', pasta: '', caminhos: { claude: '', codex: '', plink: '' } },
  // português fixo como sempre foi: a detecção automática erra em áudio curto de WhatsApp
  audio: { modelo: 'preciso', idioma: 'pt' },
  acesso: { quem: 'rede', chaveLocal: false, porta: 5190, dominio: '' },
  dados: { dias: 30, claude: true, codex: true, projetos: [], sessoes: [] },
  // claude/codex null = o valor do plano que está no servidor/precos.json
  custo: { claude: null, codex: null, moeda: 'BRL', cotacao: 'auto', dolar: 5.5, lerUso: true, intervalo: 3 },
  backup: { auto: 'nunca', guardar: 7, imagens: false },
  idioma: { tela: 'pt', agentes: 'igual' },
}

const erro = (v) => { throw new Error(`valor inválido: ${JSON.stringify(v)}`) }
const um = (...ops) => (v) => (ops.includes(v) ? v : erro(v))
const sim = (v) => (typeof v === 'boolean' ? v : erro(v))
// texto sem caractere de controle (nada de quebra de linha num caminho ou nome)
const texto = (max, re) => (v) => (typeof v === 'string' && v.length <= max && !/[\0-\x1f]/.test(v) && (!re || !v || re.test(v)) ? v.trim() : erro(v))
const inteiro = (min, max) => (v) => (Number.isInteger(v) && v >= min && v <= max ? v : erro(v))
const numero = (min, max) => (v) => (typeof v === 'number' && Number.isFinite(v) && v >= min && v <= max ? v : erro(v))
const ouNulo = (f) => (v) => (v === null ? null : f(v))
const lista = (max, item) => (v) => (Array.isArray(v) && v.length <= max ? [...new Set(v.map(item))] : erro(v))

const VALIDA = {
  nome: { nome: texto(30), cor: (v) => (v === 'padrao' || /^#[0-9a-f]{6}$/i.test(v) ? v : erro(v)) },
  agentes: {
    // o id do modelo do Codex vai depois do -m: começar com letra ou número impede que vire outra opção
    padrao: um('claude', 'codex'), modeloClaude: um('padrao', 'opus', 'sonnet', 'haiku'), modeloCodex: texto(40, /^[a-z0-9][\w.-]*$/i),
    // caminho completo; programa só .exe ou .js (roda pelo node): .cmd e .bat passam os argumentos pelo cmd, que os reinterpreta
    permissoes: um('default', 'acceptEdits'), pasta: texto(260, /^[a-z]:[\\/]/i),
    caminhos: { claude: texto(260, /^[a-z]:[\\/][^"<>|?*]*\.(exe|js)$/i), codex: texto(260, /^[a-z]:[\\/][^"<>|?*]*\.(exe|js)$/i), plink: texto(260, /^[a-z]:[\\/][^"<>|?*]*\.exe$/i) },
  },
  audio: { modelo: um('rapido', 'equilibrado', 'preciso'), idioma: um('auto', 'pt', 'en', 'es') },
  acesso: { quem: um('rede', 'pc'), chaveLocal: sim, porta: inteiro(1024, 65535), dominio: (v) => (v === '' || (typeof v === 'string' && NOME_DNS.test(v) && !/(^|\.)localhost$/.test(v)) ? v : erro(v)) },
  dados: { dias: um(7, 14, 30, 60, 90), claude: sim, codex: sim, projetos: lista(200, texto(200)), sessoes: lista(5000, texto(100, /^[\w.-]+$/)) },
  custo: {
    claude: ouNulo(numero(0, 100000)), codex: ouNulo(numero(0, 100000)), moeda: um('BRL', 'USD', 'EUR'),
    cotacao: um('auto', 'fixa'), dolar: numero(0.5, 50), lerUso: sim, intervalo: um(1, 3, 10),
  },
  backup: { auto: um('nunca', 'dia', 'semana'), guardar: inteiro(1, 30), imagens: sim },
  idioma: { tela: um('pt', 'en', 'es'), agentes: um('igual', 'pt', 'en', 'es') },
}

const NOME_DNS = /^(?=.{4,253}$)([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]([a-z0-9-]{0,61}[a-z0-9])$/

const ehObjeto = (v) => v && typeof v === 'object' && !Array.isArray(v)

/** Junta `parcial` em `base` conferindo cada folha pelo validador; chave desconhecida é erro. */
export function juntar(base, parcial, valida = VALIDA, onde = '') {
  if (!ehObjeto(parcial)) erro(parcial)
  const r = { ...base }
  for (const [k, v] of Object.entries(parcial)) {
    const f = valida[k]
    if (!f) throw new Error(`ajuste desconhecido: ${onde}${k}`)
    r[k] = typeof f === 'function' ? f(v) : juntar(base?.[k] ?? {}, v, f, `${onde}${k}.`)
  }
  return r
}

let atual = null
const ouvintes = new Set()

/** Os ajustes de agora, com o padrão onde o arquivo não diz nada. Arquivo estragado volta ao padrão. */
export function ajustes() {
  if (atual) return atual
  let salvo = {}
  try { salvo = JSON.parse(fs.readFileSync(ARQ_AJUSTES, 'utf8')) } catch { /* primeira vez */ }
  try { atual = juntar(PADRAO, salvo) } catch { atual = PADRAO }
  return atual
}

/** Valida e grava uma parte dos ajustes; avisa quem ouve com (novos, antigos). */
export function mudarAjustes(parcial) {
  const antes = ajustes()
  const novo = juntar(antes, parcial)
  const tmp = `${ARQ_AJUSTES}.${process.pid}`
  fs.writeFileSync(tmp, JSON.stringify(novo, null, 2))
  fs.renameSync(tmp, ARQ_AJUSTES)
  atual = novo
  for (const f of ouvintes) { try { f(novo, antes) } catch (e) { console.error('[ajustes]', e) } }
  return novo
}

export function aoMudarAjustes(f) {
  ouvintes.add(f)
  return () => ouvintes.delete(f)
}

/** Idioma do que a Colmeia escreve aos agentes (Configurações > Idioma): "igual" segue o da tela. */
export const linguaDosAgentes = (a = ajustes()) => (a.idioma.agentes === 'igual' ? a.idioma.tela : a.idioma.agentes)
/** O texto no idioma dos agentes: naLingua('Olá', 'Hello', 'Hola'). */
export const naLingua = (pt, en, es, l = linguaDosAgentes()) => (l === 'en' ? en : l === 'es' ? es : pt)
