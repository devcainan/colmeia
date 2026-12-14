import { Crown, GitBranch, ListChecks, Network, Server, StickyNote, Terminal as IconeTerminal } from 'lucide-react'
import { STATUS } from '@/lib/formato'
import { t } from '@/lib/idioma'
import type { StatusTerminal, Terminal, TipoTerminal } from '@/lib/tipos'
import { LogoClaude, LogoCodex, type Icone } from './logos'

/** Uma cor por papel no canvas (a borda e a barra do nó); o status vai no ponto pequeno. */
export const COR = {
  lider: 'var(--lider)',
  trabalhador: 'var(--trabalhador)',
  claude: 'var(--claude)',
  codex: 'var(--codex)',
  shell: 'var(--ev-leitura)',
  git: 'var(--ev-comando)',
  putty: 'var(--putty)',
  sessao: 'var(--fechada)',
  subagente: 'var(--ev-subagente)',
  nota: 'var(--ev-web)',
  checklist: 'var(--ev-edicao)',
} as const

export const ROTULO_TIPO: Record<TipoTerminal, string> = { claude: 'Claude', codex: 'Codex', shell: 'PowerShell', git: 'Git', putty: 'PuTTY' }

/** Nome do terminal: o que o usuário deu; senão o título da conversa do Claude nele; senão o tipo. */
export const nomeDoTerminal = (t: Pick<Terminal, 'titulo' | 'tipo'>, s?: { titulo: string | null } | null) =>
  t.titulo || s?.titulo || ROTULO_TIPO[t.tipo]

export const corDoTerminal = (t: Pick<Terminal, 'papel' | 'tipo'>) =>
  t.papel === 'lider' ? COR.lider : t.papel === 'trabalhador' ? COR.trabalhador : COR[t.tipo]

export const iconeDoTerminal = (t: Pick<Terminal, 'papel' | 'tipo'>): Icone =>
  t.papel === 'lider' ? Crown : t.tipo === 'git' ? GitBranch : t.tipo === 'putty' ? Server : t.tipo === 'shell' ? IconeTerminal : t.tipo === 'codex' ? LogoCodex : LogoClaude

// o nome é lido na hora de desenhar (getter no índice 0), para seguir o idioma da tela
const traduzido = (nome: () => string, cor: string, Icone: Icone) =>
  Object.defineProperty(['', cor, Icone], 0, { get: nome, enumerable: true }) as [string, string, Icone]

export const LEGENDA: [string, string, Icone][] = [
  traduzido(() => t('Líder'), COR.lider, Crown),
  traduzido(() => t('Trabalhador'), COR.trabalhador, LogoClaude),
  ['Claude', COR.claude, LogoClaude],
  ['Codex', COR.codex, LogoCodex],
  ['PowerShell', COR.shell, IconeTerminal],
  ['Git', COR.git, GitBranch],
  ['PuTTY', COR.putty, Server],
  traduzido(() => t('Subagente'), COR.subagente, Network),
  traduzido(() => t('Nota'), COR.nota, StickyNote),
  ['Checklist', COR.checklist, ListChecks],
]

export const ST: Record<StatusTerminal, { rotulo: string; cor: string }> = {
  trabalhando: { get rotulo() { return t('trabalhando') }, cor: STATUS.trabalhando.cor },
  parada: { get rotulo() { return t('parado') }, cor: STATUS.parada.cor },
  aguardando: { get rotulo() { return t('pedindo permissão') }, cor: 'var(--ev-erro)' },
  encerrado: { get rotulo() { return t('encerrado') }, cor: STATUS.fechada.cor },
}
