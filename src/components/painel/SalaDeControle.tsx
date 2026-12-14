// Aba Ao vivo, "Sala de controle" (proposta 4, aprovada em 11/12): o plano num anel grande, o gasto do dia em destaque
// e um bloco grande por sessão aberta, com quem espera você primeiro.
import type { ReactNode } from 'react'
import { ClipboardCheck, Hand, MessageCircleQuestionMark, type LucideIcon } from 'lucide-react'
import { Card } from '@/components/ui/card'
import { AnelPlano, hora } from '@/components/topo/pecas'
import { AGENTES, corContexto, evento, fmtPlano, fmtReais, fmtTokens, mistura, nomeModelo, statusDaTarefa } from '@/lib/formato'
import { t, tj } from '@/lib/idioma'
import type { EventoFeed, Retrato, Sessao, SubResumo } from '@/lib/tipos'
import { cn } from '@/lib/utils'
import { Atividade } from './Atividade'
import { Checklists } from './Checklists'
import { Digitando, Faisca, HaQuanto, IrCanvas, Numero, TagPlano } from './comum'
import { ExcluirSessao } from './ExcluirSessao'

type Estado = 'esperando' | 'trabalhando' | 'parada'
interface Linha { s: Sessao; estado: Estado; motivo: string | null }
const COR: Record<Estado, string> = { esperando: 'var(--espera)', trabalhando: 'var(--ok)', parada: 'var(--fechada)' }
const ROTULO: Record<Estado, string> = {
  get esperando() { return t('Esperando você') }, get trabalhando() { return t('Trabalhando') }, get parada() { return t('Parada') },
}
const ORDEM: Record<Estado, number> = { esperando: 0, trabalhando: 1, parada: 2 }
const ESPERA = 'var(--espera)'
// as grades de uma coluna da Atividade e das Checklists crescem até o texto sem quebra (truncate): no celular passavam de 390 px
const UMA_COLUNA = '[&_.grid]:grid-cols-1'

const aValidar = (s: Sessao) => s.checklist.filter((x) => statusDaTarefa(x) === 'validar').length
const titulo = (s: { titulo: string | null; nome: string | null; id: string }) => s.titulo || s.nome || s.id.slice(0, 8)
const pctCtx = (s: Sessao) => (s.janela ? (s.contexto / s.janela) * 100 : 0)
const IconeMotivo = (m: string | null): LucideIcon => (/validar/i.test(m || '') ? ClipboardCheck : /permiss/i.test(m || '') ? Hand : MessageCircleQuestionMark)
const estadoSub = (x: SubResumo): Estado | 'fechada' => (x.esperando ? 'esperando' : x.status === 'trabalhando' ? 'trabalhando' : x.status === 'parada' ? 'parada' : 'fechada')
const subsAbertos = (s: Sessao) => s.subagentes.filter((x) => x.status !== 'fechada')

/** O mesmo critério do topo: terminal do canvas pedindo permissão, pergunta do Claude ou tarefa [validar]. */
function linhas(d: Retrato, sessoes: Sessao[]): Linha[] {
  const aguardando = new Set((d.canvas?.terminais || []).filter((t) => t.vivo && t.status === 'aguardando').map((t) => t.sessao))
  return sessoes
    .filter((s) => s.status !== 'fechada')
    .map((s): Linha => {
      const espera = aguardando.has(s.id) || !!s.esperando || aValidar(s) > 0
      return {
        s, estado: espera ? 'esperando' : s.status === 'trabalhando' ? 'trabalhando' : 'parada',
        // fica em português: o IconeMotivo escolhe o ícone pelo texto; o Motivo traduz ao mostrar
        motivo: s.esperando || (aValidar(s) ? 'Tarefa para validar' : aguardando.has(s.id) ? 'Pedindo permissão' : null),
      }
    })
    .sort((a, b) => ORDEM[a.estado] - ORDEM[b.estado] || (b.s.ultima || 0) - (a.s.ultima || 0))
}

function Ponto({ estado, className }: { estado: Estado | 'fechada'; className?: string }) {
  const cor = estado === 'fechada' ? 'var(--fechada)' : COR[estado]
  return <span className={cn('inline-block size-2 shrink-0 rounded-full', (estado === 'trabalhando' || estado === 'esperando') && 'ponto-vivo', className)} style={{ color: cor, background: cor }} />
}

function AnelGrande({ pct, children }: { pct: number | null; children: ReactNode }) {
  const c = 2 * Math.PI * 52
  const p = Math.min(100, pct ?? 0)
  return (
    <span className="relative grid size-36 shrink-0 place-items-center">
      <svg viewBox="0 0 120 120" className="absolute inset-0 -rotate-90" aria-hidden>
        <circle cx="60" cy="60" r="52" fill="none" strokeWidth="10" style={{ stroke: 'var(--muted)' }} />
        <circle cx="60" cy="60" r="52" fill="none" strokeWidth="10" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - p / 100)} style={{ stroke: corContexto(p), transition: 'stroke-dashoffset .8s' }} />
      </svg>
      <span className="grid justify-items-center">{children}</span>
    </span>
  )
}

type Props = {
  dados: Retrato
  /** já filtradas pelo agente e pelo projeto do topo */
  sessoes: Sessao[]
  feed: EventoFeed[]
  terminalDe: Map<string, string>
  aoAbrir: (id: string) => void
  aoIrCanvas: (id: string) => void
}

export function SalaDeControle({ dados: d, sessoes, feed, terminalDe, aoAbrir, aoIrCanvas }: Props) {
  const abertas = linhas(d, sessoes)
  const encerradas = sessoes.filter((s) => s.status === 'fechada')
  const conta = (e: Estado) => abertas.filter((l) => l.estado === e).length
  const sessao = d.planoClaude?.limites.find((l) => l.nome.startsWith('Sessão'))
  const semana = d.planoClaude?.limites.find((l) => l.nome === 'Semana, todos os modelos')
  const plano = sessao?.pct ?? null
  const detalhePlano = sessao
    ? [sessao.renova ? t('sessão até {hora}', { hora: hora(sessao.renova) }) : t('sessão'), semana && t('semana {pct}%', { pct: semana.pct })].filter(Boolean).join(' · ')
    : d.planoClaude?.erro || t('lendo o /usage…')
  const contadores: [string, number, string][] = [[t('Esperando você'), conta('esperando'), ESPERA], [t('Trabalhando'), conta('trabalhando'), 'var(--ok)'], [t('Paradas'), conta('parada'), 'var(--fechada)']]

  return (
    <div className="grid gap-5">
      <Card className="grid items-center gap-6 px-5 py-5 sm:px-6 lg:grid-cols-[auto_minmax(0,1fr)_auto]">
        <div className="flex items-center gap-5" title={detalhePlano}>
          <AnelGrande pct={plano}>
            <span className="font-mono text-3xl font-semibold tabular-nums">{plano != null ? `${Math.round(plano)}%` : '-'}</span>
            <span className="text-[11px] text-muted-foreground">{t('do plano')}</span>
          </AnelGrande>
          <div className="grid min-w-0 gap-1">
            <span className="flex items-center gap-2 text-xs text-muted-foreground">{t('Plano do Claude')}<TagPlano tipo={d.planoClaude?.tipo} /></span>
            <span className="text-sm">{detalhePlano}</span>
          </div>
        </div>
        <div className="grid min-w-0 gap-1 lg:border-l lg:pl-8">
          <span className="text-xs text-muted-foreground">{t('Gasto de hoje, em valor de API')}</span>
          <Numero valor={d.resumo.custoHoje} formatar={fmtReais} className="font-mono text-4xl font-semibold tracking-tight sm:text-5xl" />
          <span className="text-xs text-muted-foreground">
            {d.plano?.valorMensalReais
              ? t('{tokens} tokens · {dias} dias {total} · custo real {valor}/mês', { tokens: fmtTokens(d.resumo.tokensHoje), dias: d.dias, total: fmtReais(d.resumo.custoTotal), valor: fmtPlano(d.plano.valorMensalReais) })
              : t('{tokens} tokens · {dias} dias {total}', { tokens: fmtTokens(d.resumo.tokensHoje), dias: d.dias, total: fmtReais(d.resumo.custoTotal) })}
          </span>
        </div>
        <div className="grid grid-cols-3 gap-2 lg:w-[360px]">
          {contadores.map(([r, n, cor]) => (
            <span key={r} className="grid justify-items-center gap-1 rounded-xl px-2 py-3 text-center" style={{ background: mistura(cor, n ? 14 : 6) }}>
              <span className="font-mono text-4xl font-semibold tabular-nums" style={{ color: n ? cor : 'var(--muted-foreground)' }}>{n}</span>
              <span className="text-[11px] leading-tight text-muted-foreground">{r}</span>
            </span>
          ))}
        </div>
      </Card>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {abertas.map((l) => {
          const { s } = l
          const cor = AGENTES[s.agente].cor
          const ev = s.fazendo ? evento(s.fazendo.tipo) : null
          return (
            <Card key={s.id} role="button" tabIndex={0} onClick={() => aoAbrir(s.id)} onKeyDown={(e) => e.key === 'Enter' && aoAbrir(s.id)}
              className={cn('cursor-pointer gap-0 py-0 transition-colors hover:bg-accent/30', l.estado !== 'parada' && 'borda-viva')}
              style={{ ['--cor-viva' as string]: l.estado === 'esperando' ? ESPERA : cor }}>
              <div className="flex items-center gap-2 py-1.5 pr-2 pl-4 text-[11px] font-semibold tracking-wider uppercase" style={{ color: COR[l.estado], background: mistura(COR[l.estado], l.estado === 'parada' ? 8 : 16) }}>
                <Ponto estado={l.estado} />{ROTULO[l.estado]}
                {l.estado !== 'trabalhando' && <HaQuanto t={s.ultima} className="font-normal tracking-normal normal-case opacity-80" />}
                <span className="ml-auto" style={{ color: cor }}>{AGENTES[s.agente].rotulo}</span>
                <IrCanvas id={s.id} aoIr={aoIrCanvas} icone className="size-6" />
              </div>
              <div className="grid gap-3 px-4 py-4">
                <div className="grid gap-0.5">
                  <h3 className="line-clamp-2 text-lg leading-snug font-semibold tracking-tight">{titulo(s)}</h3>
                  <span className="truncate text-xs text-muted-foreground">{[s.projeto, s.branch, nomeModelo(s.modelo)].filter(Boolean).join(' · ')}</span>
                </div>
                <div className="grid min-h-[68px] content-start gap-1 rounded-lg bg-muted/50 px-3 py-2.5">
                  {l.estado === 'esperando' ? (
                    <>
                      <Motivo l={l} />
                      {s.fazendo && <span className="line-clamp-2 font-mono text-xs break-all">{s.fazendo.texto}</span>}
                    </>
                  ) : s.fazendo && ev ? (
                    <>
                      <span className="flex items-center gap-1.5 text-[11px] text-muted-foreground"><ev.Icone className="size-3.5" style={{ color: ev.cor }} />{s.fazendo.ferramenta.replace(/^mcp__/, '')}{s.status === 'trabalhando' && <Digitando />}</span>
                      <span className="line-clamp-2 font-mono text-sm break-all">{s.fazendo.texto}</span>
                    </>
                  ) : <span className="text-xs text-muted-foreground">{t('Sem atividade ainda')}</span>}
                </div>
                {s.faisca && <Faisca valores={s.faisca} cor={l.estado === 'esperando' ? ESPERA : cor} className="h-12" />}
                <div className="grid grid-cols-3 items-center gap-3 border-t border-border/60 pt-3">
                  <span className="flex items-center gap-2" title={t('Contexto usado')}><AnelPlano pct={pctCtx(s)} tamanho={36} /><span className="text-[11px] leading-tight text-muted-foreground">{t('contexto')}</span></span>
                  <span className="grid text-center"><span className="font-mono text-base font-medium">{fmtReais(s.custoHoje)}</span><span className="text-[11px] text-muted-foreground">{t('hoje')}</span></span>
                  <span className="grid justify-items-end gap-1" title={t('Subagentes: cada ponto é um, na cor do estado')}>
                    <span className="flex max-w-full flex-wrap justify-end gap-1">
                      {s.subagentes.slice(0, 12).map((x) => <Ponto key={x.id} estado={estadoSub(x)} className="size-1.5" />)}
                    </span>
                    <span className="text-[11px] text-muted-foreground">{s.subagentes.length ? t('{n} de {total} sub', { n: subsAbertos(s).length, total: s.subagentes.length }) : t('sem subagentes')}</span>
                  </span>
                </div>
              </div>
            </Card>
          )
        })}
        {!abertas.length && <p className="col-span-full rounded-lg border border-dashed px-4 py-6 text-center text-xs text-muted-foreground">{t('Nenhuma sessão aberta agora.')}</p>}
      </div>

      <section className="grid gap-2">
        <h2 className="text-xs font-medium text-muted-foreground">{tj('Encerradas nas últimas 24 h {n}', { n: <span className="font-mono tabular-nums">· {encerradas.length}</span> })}</h2>
        <div className="flex flex-wrap gap-2">
          {encerradas.map((s) => (
            <span key={s.id} className="flex max-w-full items-center gap-2 rounded-full border bg-card py-1 pr-1 pl-3 text-xs">
              <button type="button" onClick={() => aoAbrir(s.id)} className="flex min-w-0 items-center gap-2">
                <span className="size-1.5 shrink-0 rounded-full" style={{ background: AGENTES[s.agente].cor }} />
                <span className="max-w-[200px] truncate">{titulo(s)}</span>
                <span className="font-mono text-muted-foreground">{fmtReais(s.custoComSub)}</span>
              </button>
              <ExcluirSessao s={s} icone className="size-6" />
            </span>
          ))}
          {!encerradas.length && <span className="text-xs text-muted-foreground">{t('Nenhuma.')}</span>}
        </div>
      </section>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="gap-2 py-3"><h2 className="px-4 text-xs font-medium text-muted-foreground">{t('Atividade')}</h2><div className={cn('h-[380px] overflow-y-auto overscroll-contain', UMA_COLUNA)}><Atividade feed={feed} aoAbrir={aoAbrir} /></div></Card>
        <Card className="gap-2 py-3"><h2 className="px-4 text-xs font-medium text-muted-foreground">Checklists</h2><div className={cn('h-[380px] overflow-y-auto overscroll-contain', UMA_COLUNA)}><Checklists sessoes={sessoes} aoAbrir={aoAbrir} terminalDe={terminalDe} /></div></Card>
      </div>
    </div>
  )
}

function Motivo({ l }: { l: Linha }) {
  const Icone = IconeMotivo(l.motivo)
  return (
    <span className="flex min-w-0 items-center gap-1.5 text-sm font-medium" style={{ color: ESPERA }}>
      <Icone className="size-3.5 shrink-0" /><span className="truncate">{({ 'Tarefa para validar': t('Tarefa para validar'), 'Pedindo permissão': t('Pedindo permissão'), resposta: t('resposta') } as Record<string, string>)[l.motivo ?? ''] ?? (l.motivo || t('Esperando você'))}</span>
    </span>
  )
}
