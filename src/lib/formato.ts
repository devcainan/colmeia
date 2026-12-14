import {
  Bot, CircleAlert, CircleCheck, FilePen, FileText, Globe, ListTodo, MessageSquare,
  Network, Play, Plug, Search, Sparkles, SquareTerminal, TriangleAlert, Wrench,
  type LucideIcon,
} from 'lucide-react'
import type { Agente, Status, Tokens } from './tipos'
import { SIMBOLO, converter, dinheiro, type Cambio, type Moeda } from './moeda'
import { local, t } from './idioma'

export const AGENTES: Record<Agente, { rotulo: string; cor: string }> = {
  claude: { rotulo: 'Claude', cor: 'var(--claude)' },
  codex: { rotulo: 'Codex', cor: 'var(--codex)' },
}

export const STATUS: Record<Status, { rotulo: string; cor: string }> = {
  trabalhando: { get rotulo() { return t('Trabalhando') }, cor: 'var(--ok)' },
  parada: { get rotulo() { return t('Parada') }, cor: 'var(--espera)' },
  fechada: { get rotulo() { return t('Fechada') }, cor: 'var(--fechada)' },
}

export const TIPOS_TOKEN: { chave: keyof Tokens; rotulo: string; cor: string }[] = [
  { chave: 'entrada', get rotulo() { return t('Entrada') }, cor: 'var(--tk-entrada)' },
  { chave: 'saida', get rotulo() { return t('Saída') }, cor: 'var(--tk-saida)' },
  { chave: 'cacheEscrita', get rotulo() { return t('Cache gravado') }, cor: 'var(--tk-escrita)' },
  { chave: 'cacheLeitura', get rotulo() { return t('Cache lido') }, cor: 'var(--tk-leitura)' },
]

export const EVENTOS: Record<string, { rotulo: string; cor: string; Icone: LucideIcon }> = {
  pedido: { get rotulo() { return t('Pedido') }, cor: 'var(--ev-pedido)', Icone: MessageSquare },
  resposta: { get rotulo() { return t('Resposta') }, cor: 'var(--ev-resposta)', Icone: Bot },
  edicao: { get rotulo() { return t('Edição') }, cor: 'var(--ev-edicao)', Icone: FilePen },
  comando: { get rotulo() { return t('Comando') }, cor: 'var(--ev-comando)', Icone: SquareTerminal },
  leitura: { get rotulo() { return t('Leitura') }, cor: 'var(--ev-leitura)', Icone: FileText },
  busca: { get rotulo() { return t('Busca') }, cor: 'var(--ev-leitura)', Icone: Search },
  subagente: { get rotulo() { return t('Subagente') }, cor: 'var(--ev-subagente)', Icone: Network },
  web: { get rotulo() { return t('Web') }, cor: 'var(--ev-web)', Icone: Globe },
  mcp: { get rotulo() { return t('MCP') }, cor: 'var(--ev-web)', Icone: Plug },
  skill: { get rotulo() { return t('Skill') }, cor: 'var(--ev-web)', Icone: Sparkles },
  plano: { get rotulo() { return t('Plano') }, cor: 'var(--ev-plano)', Icone: ListTodo },
  ferramenta: { get rotulo() { return t('Ferramenta') }, cor: 'var(--ev-leitura)', Icone: Wrench },
  erro: { get rotulo() { return t('Erro') }, cor: 'var(--ev-erro)', Icone: CircleAlert },
  aviso: { get rotulo() { return t('Aviso') }, cor: 'var(--ev-aviso)', Icone: TriangleAlert },
  inicio: { get rotulo() { return t('Início') }, cor: 'var(--ev-fim)', Icone: Play },
  fim: { get rotulo() { return t('Concluída') }, cor: 'var(--ev-fim)', Icone: CircleCheck },
}

export const evento = (tipo: string) => EVENTOS[tipo] || EVENTOS.ferramenta

// checklist: a ordem também é a ordem das cores na tela
export const TAREFA: Record<string, { rotulo: string; cor: string; ordem: number }> = {
  validar: { get rotulo() { return t('Aguarda validação') }, cor: 'var(--espera)', ordem: 0 },
  in_progress: { get rotulo() { return t('Em andamento') }, cor: 'var(--tk-entrada)', ordem: 1 },
  pending: { get rotulo() { return t('Pendente') }, cor: 'var(--fechada)', ordem: 2 },
  completed: { get rotulo() { return t('Concluída') }, cor: 'var(--ok)', ordem: 3 },
}
// "[validar]" no título (regra geral do CLAUDE.md) vira o status de validação enquanto não termina
export const statusDaTarefa = (x: { titulo: string; status: string }) =>
  x.status !== 'completed' && /^\s*\[validar\]/i.test(x.titulo) ? 'validar' : x.status
export const tarefa = (status: string) => TAREFA[status] || TAREFA.pending

export const corContexto = (pct: number) => (pct >= 80 ? 'var(--ev-erro)' : pct >= 50 ? 'var(--espera)' : 'var(--ok)')

export const fmtPct = (v: number) => `${v < 1 && v > 0 ? v.toLocaleString(local(), { maximumFractionDigits: 1 }) : Math.round(v)}%`

export function tipoDaFerramenta(n: string) {
  if (/^(Edit|Write|MultiEdit|NotebookEdit|apply_patch)$/.test(n)) return 'edicao'
  if (n === 'Read') return 'leitura'
  if (/^(Grep|Glob)$/.test(n)) return 'busca'
  if (/^(Bash|PowerShell|exec_command|shell|exec)$/.test(n)) return 'comando'
  if (/^(Agent|Task|spawn_agent)$/.test(n)) return 'subagente'
  if (n.startsWith('Web')) return 'web'
  if (n.startsWith('mcp__')) return 'mcp'
  if (n === 'Skill') return 'skill'
  if (/Todo|Task(Create|Update)|Plan/.test(n)) return 'plano'
  return 'ferramenta'
}

export const mistura = (cor: string, pct: number) => `color-mix(in oklch, ${cor} ${pct}%, transparent)`
/** Igual a mistura, mas sobre uma base sólida: o fundo fica opaco e tingido da cor. */
// oklab, não oklch: o branco tem matiz 0 e puxava o azul e o verde para o rosa
export const opaco = (cor: string, pct: number, base = 'var(--card)') => `color-mix(in oklab, ${cor} ${pct}%, ${base})`

const nf = (n: number, casas: number) => n.toLocaleString(local(), { maximumFractionDigits: casas, minimumFractionDigits: 0 })

export function fmtTokens(n: number) {
  if (!n) return '0'
  if (n >= 1e9) return t('{n} bi', { n: nf(n / 1e9, 2) })
  if (n >= 1e6) return t('{n} mi', { n: nf(n / 1e6, n >= 1e8 ? 0 : 1) })
  if (n >= 1e3) return t('{n} mil', { n: nf(n / 1e3, n >= 1e5 ? 0 : 1) })
  return nf(n, 0)
}

export const fmtInteiro = (n: number) => nf(Math.round(n), 0)

// câmbio vindo do servidor (reais por dólar e por euro) e a moeda de Configurações > Plano e custo
let cambio: Cambio = { moeda: 'BRL', dolar: null, euro: null }
export function definirCotacao(dolar: number | null | undefined, moeda: Moeda = 'BRL', euro?: number | null) {
  cambio = { moeda, dolar: dolar || null, euro: euro || null }
}
export const temCotacao = () => cambio.dolar != null

/** Uso em valor de API (vem em dólar), na moeda escolhida. O nome ficou da época em que era sempre real. */
export const fmtReais = (usd: number | null | undefined) => dinheiro(converter(usd || 0, 'USD', cambio))
/** Assinatura (vem em reais), na moeda escolhida; de 100 para cima sem centavos, como era. */
export const fmtPlano = (brl: number | null | undefined) => dinheiro(converter(brl || 0, 'BRL', cambio), 100)
/** Como o uso aparece agora: R$, US$ ou €. */
export const simboloMoeda = () => SIMBOLO[converter(1, 'USD', cambio)[1]]

export function haQuanto(quando: number | null | undefined, agora = Date.now()) {
  if (!quando) return '-'
  const s = Math.max(0, Math.round((agora - quando) / 1000))
  if (s < 5) return t('agora')
  if (s < 60) return t('há {n} s', { n: s })
  if (s < 3600) return t('há {n} min', { n: Math.floor(s / 60) })
  if (s < 86400) return t('há {n} h', { n: Math.floor(s / 3600) })
  return new Date(quando).toLocaleString(local(), { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })
}

/** Nome de um limite do /usage do Claude: o servidor manda em português ("Sessão (5 h)", "Semana, Opus"). */
export function nomeLimite(n: string) {
  if (n === 'Sessão (5 h)') return t('Sessão (5 h)')
  if (n === 'Semana, todos os modelos') return t('Semana, todos os modelos')
  return n.startsWith('Semana, ') ? t('Semana, {modelo}', { modelo: n.slice(8) }) : n
}

export function duracao(ms: number) {
  if (!ms || ms < 0) return '-'
  const min = Math.round(ms / 60000)
  if (min < 60) return `${min} min`
  const h = Math.floor(min / 60)
  if (h < 48) return `${h} h ${min % 60} min`
  return `${Math.floor(h / 24)} d ${h % 24} h`
}

export function dataHora(quando: number | null) {
  if (!quando) return '-'
  return new Date(quando).toLocaleString(local(), { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })
}

export function nomeModelo(m: string | null) {
  if (!m) return '-'
  return m.replace(/^claude-/, '').replace(/-(\d+)-(\d+)$/, ' $1.$2').replace(/^gpt-/, 'GPT-')
}

export const corDoModelo = (m: string) => (/^gpt|^o\d|codex/i.test(m) ? 'var(--codex)' : 'var(--claude)')
