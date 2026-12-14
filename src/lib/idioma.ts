// Idioma da tela (Configurações > Idioma). O texto em português é a própria chave: o que faltar no dicionário
// aparece em português em vez de quebrar. Variáveis vão entre chaves: t('há {n} min', { n }).
import { Fragment, createContext, createElement, useContext, type ReactNode } from 'react'
import en from './idioma.en.ts'
import es from './idioma.es.ts'

export type Lingua = 'pt' | 'en' | 'es'
export const LOCAIS: Record<Lingua, string> = { pt: 'pt-BR', en: 'en-US', es: 'es-ES' }
const DICIONARIOS: Record<Lingua, Record<string, string>> = { pt: {}, en, es }
const GUARDADA = 'painel-idioma'
const valida = (l: unknown): l is Lingua => l === 'pt' || l === 'en' || l === 'es'

// a última escolhida fica neste aparelho: a tela já abre no idioma certo antes de o servidor responder
let tela: Lingua = (() => { try { const l = localStorage.getItem(GUARDADA); return valida(l) ? l : 'pt' } catch { return 'pt' } })()
let agentes: Lingua = tela

/** Troca o idioma da tela (e o lang do <html>) e o das mensagens aos agentes; "igual" segue a tela. */
export function definirLingua(nova: string, dosAgentes = 'igual') {
  const antes = tela
  tela = valida(nova) ? nova : 'pt'
  agentes = valida(dosAgentes) ? dosAgentes : tela
  if (tela === antes) return
  try { localStorage.setItem(GUARDADA, tela) } catch { /* sem armazenamento */ }
  if (typeof document !== 'undefined') document.documentElement.lang = LOCAIS[tela]
}
if (typeof document !== 'undefined') document.documentElement.lang = LOCAIS[tela]

export const lingua = () => tela
/** pt-BR, en-US ou es-ES: o formato de número e data do idioma da tela. */
export const local = () => LOCAIS[tela]

type Vars = Record<string, string | number>
const encaixar = (s: string, vars?: Vars) => (vars ? s.replace(/\{(\w+)\}/g, (m, k: string) => (k in vars ? String(vars[k]) : m)) : s)
const traduzir = (l: Lingua, pt: string) => DICIONARIOS[l][pt] ?? pt

/** O texto no idioma da tela. A chave é sempre o texto em português, escrito por extenso (o teste confere os dicionários). */
export const t = (pt: string, vars?: Vars) => encaixar(traduzir(tela, pt), vars)
/** Igual ao t(), no idioma dos agentes: para texto que a tela manda a um agente (ex.: a resposta de uma validação). */
export const tAgente = (pt: string, vars?: Vars) => encaixar(traduzir(agentes, pt), vars)
/** Igual ao t(), com pedaços de JSX nas variáveis: tj('Plano {nome}, lido do login', { nome: <b>Max</b> }). */
export const tj = (pt: string, vars: Record<string, ReactNode>) =>
  createElement(Fragment, null, ...traduzir(tela, pt).split(/\{(\w+)\}/).map((p, i) => (i % 2 ? (p in vars ? vars[p] : `{${p}}`) : p)))

// os nós do canvas (React Flow) não redesenham sozinhos quando a página redesenha: useLingua() os faz acompanhar a troca
export const LinguaAtual = createContext<Lingua>('pt')
export const useLingua = () => useContext(LinguaAtual)
