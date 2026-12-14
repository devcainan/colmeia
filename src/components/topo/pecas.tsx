// Peças comuns dos estilos do topo: o estado que todos mostram (contado como sempre foi no App) e os botões pequenos.
import { useId, useMemo } from 'react'
import { ChartColumn, History, LayoutGrid, Moon, Radio, Settings, Sun, TriangleAlert, type LucideIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Atualizar } from '@/components/painel/Atualizar'
import { HaQuanto } from '@/components/painel/comum'
import { corContexto, statusDaTarefa } from '@/lib/formato'
import { local, t } from '@/lib/idioma'
import { cn } from '@/lib/utils'
import type { Agente, Retrato, Sessao } from '@/lib/tipos'

export type Aba = 'vivo' | 'canvas' | 'uso' | 'historico' | 'config'
export const ABAS: { id: Exclude<Aba, 'config'>; rotulo: string; Icone: LucideIcon }[] = [
  { id: 'vivo', get rotulo() { return t('Ao vivo') }, Icone: Radio },
  { id: 'canvas', rotulo: 'Canvas', Icone: LayoutGrid },
  { id: 'uso', get rotulo() { return t('Uso') }, Icone: ChartColumn },
  { id: 'historico', get rotulo() { return t('Histórico') }, Icone: History },
]
export const NOME_ABA: Record<string, string> = {
  get vivo() { return t('Ao vivo') }, canvas: 'Canvas', get uso() { return t('Uso') }, get historico() { return t('Histórico') }, get config() { return t('Configurações') },
}

export type EstadoAgente = 'esperando' | 'trabalhando' | 'parada'
export interface NoAr { id: string; agente: Agente; projeto: string; titulo: string; estado: EstadoAgente; motivo: string | null }

type Entrada = {
  dados: Retrato | null; conectado: boolean
  aba: string; setAba: (a: string) => void
  agente: Agente | 'todos'; setAgente: (a: Agente | 'todos') => void
  projeto: string; setProjeto: (p: string) => void; projetos: string[]
  /** sessões abertas que passam nos filtros (a contagem da aba Ao vivo) */
  abertas: number
  tema: string; trocarTema: () => void
}

const aValidar = (s: Sessao) => s.checklist.filter((x) => statusDaTarefa(x) === 'validar').length

export function useTopo(e: Entrada) {
  const { dados } = e
  const terminais = dados?.canvas?.terminais || []
  // o que precisa do usuário: agente do canvas parado pedindo permissão e tarefa [validar] em sessão aberta
  const pedindo = terminais.filter((t) => t.vivo && t.status === 'aguardando' && (t.tipo === 'claude' || t.tipo === 'codex')).length
  const validar = (dados?.sessoes || []).filter((s) => s.status !== 'fechada').reduce((n, s) => n + aValidar(s), 0)
  // sala de controle: cada sessão principal aberta, quem espera você primeiro
  const noAr = useMemo(() => {
    const aguardando = new Set((dados?.canvas?.terminais || []).filter((t) => t.vivo && t.status === 'aguardando').map((t) => t.sessao))
    const ordem: Record<EstadoAgente, number> = { esperando: 0, trabalhando: 1, parada: 2 }
    return (dados?.sessoes || [])
      .filter((s) => s.status !== 'fechada' && s.papel === 'principal')
      .map((s): NoAr => {
        const espera = aguardando.has(s.id) || !!s.esperando || aValidar(s) > 0
        return {
          id: s.id, agente: s.agente, projeto: s.projeto, titulo: s.titulo || s.nome || s.projeto,
          estado: espera ? 'esperando' : s.status === 'trabalhando' ? 'trabalhando' : 'parada',
          motivo: (s.esperando === 'resposta' ? t('resposta') : s.esperando) || (aValidar(s) ? t('Tarefa para validar') : aguardando.has(s.id) ? t('Pedindo permissão') : null),
        }
      })
      .sort((a, b) => ordem[a.estado] - ordem[b.estado])
  }, [dados])
  const nTerminais = terminais.filter((t) => t.vivo).length
  return {
    ...e,
    geradoEm: dados?.geradoEm ?? null,
    // Configurações > Aparência > Nome desta Colmeia (vale para todo aparelho)
    nome: dados?.ajustes?.nome.nome || 'Colmeia',
    nTerminais, pedindo, validar, esperando: pedindo + validar,
    trabalhando: dados?.resumo.trabalhando || 0,
    plano: dados?.planoClaude?.limites.find((l) => l.nome.startsWith('Sessão')) || null,
    tipoPlano: dados?.planoClaude?.tipo || null,
    atualizacao: dados?.atualizacao ?? null,
    noAr,
    comFiltro: e.aba === 'vivo' || e.aba === 'uso' || e.aba === 'historico',
    filtrando: e.agente !== 'todos' || e.projeto !== 'todos',
    passa: (a: Agente, p: string) => (e.agente === 'todos' || a === e.agente) && (e.projeto === 'todos' || p === e.projeto),
    contagem: (id: string) => (id === 'vivo' ? e.abertas : id === 'canvas' ? nTerminais : 0),
  }
}
export type Topo = ReturnType<typeof useTopo>

export const resumoAtencao = (tp: Topo) =>
  [
    tp.trabalhando && t('{n} sessão(ões) trabalhando', { n: tp.trabalhando }),
    tp.pedindo && t('{n} agente(s) pedindo permissão', { n: tp.pedindo }),
    tp.validar && t('{n} tarefa(s) para validar', { n: tp.validar }),
  ].filter(Boolean).join(' · ')
export const hora = (quando: number) => new Date(quando).toLocaleTimeString(local(), { hour: '2-digit', minute: '2-digit' })
export const dicaPlano = (pl: NonNullable<Topo['plano']>) =>
  pl.renova ? t('Sessão do plano do Claude, como no /usage; renova às {hora}', { hora: hora(pl.renova) }) : t('Sessão do plano do Claude, como no /usage')
export const dicaConexao = (tp: Topo) => (tp.conectado ? t('Ao vivo: os dados chegam sozinhos') : t('Sem conexão com o painel: tentando de novo'))
export const TextoConexao = ({ tp }: { tp: Topo }) => (tp.conectado ? (tp.geradoEm ? <HaQuanto t={tp.geradoEm} /> : <>{t('ao vivo')}</>) : <>{t('reconectando')}</>)

/** Favo da Colmeia nas cores dos dois agentes, ou na cor do ícone escolhida na Aparência (--marca-a/b).
 *  O id do degradê é único: o trilho e o menu podem mostrar dois. */
export function Marca({ className }: { className?: string }) {
  const id = useId()
  return (
    <svg viewBox="0 0 24 24" className={cn('size-5 shrink-0', className)} aria-hidden>
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" style={{ stopColor: 'var(--marca-a, var(--claude))' }} />
          <stop offset="1" style={{ stopColor: 'var(--marca-b, var(--codex))' }} />
        </linearGradient>
      </defs>
      <path d="M12 2 20.66 7v10L12 22l-8.66-5V7Z" fill={`url(#${id})`} />
      <path d="M12 8.2 15.3 10.1v3.8L12 15.8l-3.3-1.9v-3.8Z" style={{ fill: 'var(--background)' }} />
    </svg>
  )
}

export const Contagem = ({ n, className }: { n: number; className?: string }) =>
  n ? <span className={cn('rounded-full bg-muted px-1.5 text-[10px] leading-4 font-medium tabular-nums text-muted-foreground', className)}>{n}</span> : null

export function PontoVivo({ conectado, className }: { conectado: boolean; className?: string }) {
  return <span className={cn('inline-block size-1.5 shrink-0 rounded-full', conectado && 'ponto-vivo', className)} style={{ color: conectado ? 'var(--ok)' : 'var(--ev-erro)', background: 'currentColor' }} />
}
export const PontoTrabalhando = () => <span className="ponto-vivo size-1.5 shrink-0 rounded-full" style={{ color: 'var(--ok)', background: 'var(--ok)' }} />

export function Filtros({ tp, className, gatilho }: { tp: Topo; className?: string; gatilho?: string }) {
  return (
    <div className={cn('flex items-center', className)}>
      <Select value={tp.agente} onValueChange={(v) => tp.setAgente(v as Agente | 'todos')}>
        <SelectTrigger size="sm" className={cn('w-36 border-none bg-transparent shadow-none', gatilho)} aria-label={t('Agente')}><SelectValue /></SelectTrigger>
        <SelectContent>
          <SelectItem value="todos">{t('Todos agentes')}</SelectItem>
          <SelectItem value="claude">Claude</SelectItem>
          <SelectItem value="codex">Codex</SelectItem>
        </SelectContent>
      </Select>
      <Select value={tp.projeto} onValueChange={tp.setProjeto}>
        <SelectTrigger size="sm" className={cn('w-40 border-none bg-transparent shadow-none', gatilho)} aria-label={t('Projeto')}><SelectValue /></SelectTrigger>
        <SelectContent>
          <SelectItem value="todos">{t('Todos projetos')}</SelectItem>
          {tp.projetos.map((x) => <SelectItem key={x} value={x}>{x}</SelectItem>)}
        </SelectContent>
      </Select>
    </div>
  )
}

export function BarraPlano({ pct, className }: { pct: number; className?: string }) {
  return (
    <span className={cn('block h-1.5 w-12 overflow-hidden rounded-full bg-muted', className)}>
      <span className="block h-full rounded-full" style={{ width: `${Math.min(100, pct)}%`, background: corContexto(pct) }} />
    </span>
  )
}

/** O plano em anel, para os lugares sem espaço para a barra. */
export function AnelPlano({ pct, tamanho = 28, className }: { pct: number; tamanho?: number; className?: string }) {
  const c = 2 * Math.PI * 9.5
  return (
    <span className={cn('relative grid shrink-0 place-items-center', className)} style={{ width: tamanho, height: tamanho }}>
      <svg viewBox="0 0 24 24" className="absolute inset-0 -rotate-90" aria-hidden>
        <circle cx="12" cy="12" r="9.5" fill="none" strokeWidth="2.5" style={{ stroke: 'var(--muted)' }} />
        <circle cx="12" cy="12" r="9.5" fill="none" strokeWidth="2.5" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - Math.min(100, pct) / 100)} style={{ stroke: corContexto(pct) }} />
      </svg>
      <span className="text-[9px] leading-none font-semibold tabular-nums">{Math.round(pct)}</span>
    </span>
  )
}

export function BotaoTema({ tp, className }: { tp: Topo; className?: string }) {
  return (
    <Button variant="ghost" size="icon" className={cn('size-8', className)} onClick={tp.trocarTema} aria-label={t('Trocar tema')} title={tp.tema === 'dark' ? t('Tema claro') : t('Tema escuro')}>
      {tp.tema === 'dark' ? <Sun className="size-4" /> : <Moon className="size-4" />}
    </Button>
  )
}

export function BotaoConfig({ tp, className }: { tp: Topo; className?: string }) {
  return (
    <Button variant="ghost" size="icon" className={cn('size-8', tp.aba === 'config' && 'bg-muted text-foreground', className)} onClick={() => tp.setAba('config')}
      aria-label={t('Configurações')} aria-pressed={tp.aba === 'config'} title={t('Configurações')}>
      <Settings className="size-4" />
    </Button>
  )
}

export function BotaoAtualizar({ tp, className, soIcone }: { tp: Topo; className?: string; soIcone?: boolean }) {
  return tp.atualizacao ? <Atualizar a={tp.atualizacao} soIcone={soIcone} className={className} /> : null
}

/** Pílula "N trabalhando · N esperando você": leva ao canvas, onde estão os agentes. */
export function Atencao({ tp, className, curta }: { tp: Topo; className?: string; curta?: boolean }) {
  if (!tp.trabalhando && !tp.esperando) return null
  const rotulo = curta ? 'hidden xl:inline' : undefined
  return (
    <button type="button" onClick={() => tp.setAba('canvas')} title={resumoAtencao(tp)}
      className={cn('flex shrink-0 items-center gap-2.5 rounded-full border border-border/70 px-2.5 py-1 text-xs transition-colors hover:bg-muted', className)}>
      {tp.trabalhando > 0 && <span className="flex items-center gap-1.5"><PontoTrabalhando />{tp.trabalhando}<span className={rotulo}>{t('trabalhando')}</span></span>}
      {tp.esperando > 0 && <span className="flex items-center gap-1.5 font-medium" style={{ color: 'var(--espera)' }}><TriangleAlert className="size-3.5" />{tp.esperando}<span className={rotulo}>{t('esperando você')}</span></span>}
    </button>
  )
}
