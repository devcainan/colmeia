import { useMemo, useState, type CSSProperties } from 'react'
import { FileText, GitBranch, MessageSquare, Network, Search } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { useJson } from '@/lib/dados'
import { AGENTES, dataHora, duracao, fmtInteiro, fmtReais, fmtTokens, nomeModelo } from '@/lib/formato'
import { t, tj } from '@/lib/idioma'
import type { Agente, Sessao } from '@/lib/tipos'
import { cn } from '@/lib/utils'
import { AgenteBadge, BarraTokens, HaQuanto, IrCanvas, LegendaTokens, PontoStatus, StatusBadge } from './comum'
import { ExcluirSessao } from './ExcluirSessao'

// Caixa de entrada: lista enxuta à esquerda e, à direita, tudo da sessão escolhida (proposta 5, aprovada em 11/12)

type Filtro = 'todas' | 'abertas' | 'subagentes' | 'erros'
const FILTROS = (): [Filtro, string][] => [['todas', t('Todas')], ['abertas', t('Abertas')], ['subagentes', t('Com subagentes')], ['erros', t('Com erros')]]
const PALETA = ['var(--tk-entrada)', 'var(--ev-edicao)', 'var(--tk-escrita)', 'var(--espera)', 'var(--tk-saida)', 'var(--codex)']
const DIA = 86400000
const titulo = (s: Sessao) => s.titulo || s.nome || s.id.slice(0, 8)

function Projeto({ nome, cor }: { nome: string; cor: string }) {
  return <span className="inline-flex min-w-0 items-center gap-1.5"><span className="size-2 shrink-0 rounded-sm" style={{ background: cor }} /><span className="truncate">{nome}</span></span>
}

export function Historico({ agente, projeto, aoAbrir, aoIrCanvas }: { agente: Agente | 'todos'; projeto: string; aoAbrir: (id: string) => void; aoIrCanvas?: (id: string) => void }) {
  const lista = useJson<Sessao[]>('/api/historico', 20000)
  const [busca, setBusca] = useState('')
  const [filtro, setFiltro] = useState<Filtro>('todas')
  const [sel, setSel] = useState<string | null>(null)
  // excluídas aqui somem na hora; a lista do servidor só volta no próximo ciclo
  const [excluidas, setExcluidas] = useState<Set<string>>(() => new Set())

  // cor de cada projeto: o que mais gastou fica com a primeira
  const cor = useMemo(() => {
    const total = new Map<string, number>()
    for (const s of lista || []) total.set(s.projeto, (total.get(s.projeto) || 0) + s.custoComSub)
    const m = new Map([...total].sort((a, b) => b[1] - a[1]).map(([p], i) => [p, PALETA[i % PALETA.length]]))
    return (p: string) => m.get(p) || 'var(--fechada)'
  }, [lista])

  const linhas = useMemo(() => {
    const q = busca.trim().toLowerCase()
    return (lista || []).filter((s) => !excluidas.has(s.id) &&
      (agente === 'todos' || s.agente === agente) &&
      (projeto === 'todos' || s.projeto === projeto) &&
      (filtro === 'todas' || (filtro === 'abertas' ? s.status !== 'fechada' : filtro === 'subagentes' ? s.subagentes.length > 0 : s.erros > 0)) &&
      (!q || [s.titulo, s.projeto, s.modelo, s.branch, s.nome, s.ultimoPedido].some((x) => x?.toLowerCase().includes(q))))
      .sort((a, b) => (b.ultima || 0) - (a.ultima || 0))
  }, [lista, busca, filtro, agente, projeto, excluidas])

  const hoje = new Date().setHours(0, 0, 0, 0)
  const grupo = (quando: number) => (quando >= hoje ? t('Hoje') : quando >= hoje - DIA ? t('Ontem') : quando >= hoje - 6 * DIA ? t('Esta semana') : t('Mais antigas'))
  const s = linhas.find((x) => x.id === sel) || linhas[0]
  const maxFerr = Math.max(1, ...(s?.ferramentasTop.map(([, n]) => n) || []))
  // no celular não cabe o detalhe ao lado: o clique abre a conversa direto
  const escolher = (id: string) => (matchMedia('(max-width: 767px)').matches ? aoAbrir(id) : setSel(id))

  return (
    <Card className="grid h-[calc(100vh-120px)] min-h-[560px] grid-cols-[minmax(0,1fr)] gap-0 overflow-hidden p-0 md:grid-cols-[minmax(300px,380px)_minmax(0,1fr)]">
      <div className="flex min-h-0 flex-col border-border/60 md:border-r">
        <div className="grid gap-2 border-b border-border/60 p-3">
          <div className="relative">
            <Search className="absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input value={busca} onChange={(e) => setBusca(e.target.value)} placeholder={t('Buscar por título, projeto, branch, pedido')} className="pl-8" />
          </div>
          <div className="flex flex-wrap gap-1">
            {FILTROS().map(([k, r]) => (
              <button key={k} type="button" onClick={() => setFiltro(k)} aria-pressed={filtro === k}
                className={cn('rounded-full border px-2.5 py-0.5 text-xs transition-colors', filtro === k ? 'border-foreground bg-foreground text-background' : 'border-border text-muted-foreground hover:text-foreground')}>{r}</button>
            ))}
          </div>
          <span className="text-[11px] text-muted-foreground">
            {tj('{n} sessões · {tokens} tokens · {custo} em valor de API', {
              n: linhas.length,
              tokens: <span className="font-mono">{fmtTokens(linhas.reduce((a, x) => a + x.totalComSub, 0))}</span>,
              custo: <span className="font-mono text-foreground">{fmtReais(linhas.reduce((a, x) => a + x.custoComSub, 0))}</span>,
            })}
          </span>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto">
          {!lista ? (
            <div className="grid gap-2 p-3">{Array.from({ length: 8 }, (_, i) => <Skeleton key={i} className="h-11" />)}</div>
          ) : linhas.map((x, i) => (
            <div key={x.id}>
              {(i === 0 || grupo(linhas[i - 1].ultima || 0) !== grupo(x.ultima || 0)) && <h4 className="sticky top-0 z-[1] bg-card/95 px-4 pt-3 pb-1 text-[11px] font-medium text-muted-foreground backdrop-blur">{grupo(x.ultima || 0)}</h4>}
              <button type="button" onClick={() => escolher(x.id)} aria-current={s?.id === x.id || undefined}
                className={cn('grid w-full gap-0.5 border-l-2 border-transparent px-4 py-2 text-left transition-colors', s?.id === x.id ? 'md:border-[var(--cor)] md:bg-muted/70' : 'hover:bg-muted/40')}
                style={{ '--cor': cor(x.projeto) } as CSSProperties}>
                <span className="flex items-center gap-2"><PontoStatus status={x.status} /><span className="truncate text-sm font-medium">{titulo(x)}</span><span className="ml-auto shrink-0 font-mono text-xs">{fmtReais(x.custoComSub)}</span></span>
                <span className="flex min-w-0 items-center gap-2 pl-4 text-xs text-muted-foreground"><span className="truncate">{x.projeto}</span><span>·</span><span className="shrink-0"><HaQuanto t={x.ultima} /></span></span>
              </button>
            </div>
          ))}
          {lista && !linhas.length && <p className="p-4 text-sm text-muted-foreground">{t('Nenhuma sessão com esses filtros.')}</p>}
        </div>
      </div>

      {s ? (
        <div className="hidden min-h-0 content-start gap-5 overflow-y-auto p-6 md:grid">
          <div className="grid gap-2">
            <span className="flex flex-wrap items-center gap-2"><AgenteBadge agente={s.agente} /><StatusBadge status={s.status} /></span>
            <h3 className="text-xl font-semibold tracking-tight">{titulo(s)}</h3>
            <span className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
              <Projeto nome={s.projeto} cor={cor(s.projeto)} />
              {s.branch && <span className="flex items-center gap-1"><GitBranch className="size-3.5" />{s.branch}</span>}
              <span className="font-mono text-xs">{nomeModelo(s.modelo)}</span>
            </span>
          </div>
          <div className="grid grid-cols-2 gap-2 xl:grid-cols-4">
            {[[t('Uso'), fmtReais(s.custoComSub)], [t('Duração'), duracao((s.ultima || 0) - (s.inicio || 0))], [t('Respostas'), fmtInteiro(s.respostas)], [t('Arquivos'), fmtInteiro(s.nArquivos)]].map(([r, v]) => (
              <div key={r} className="grid gap-0.5 rounded-lg bg-muted/50 px-3 py-2"><span className="text-[11px] text-muted-foreground">{r}</span><span className="font-mono text-base whitespace-nowrap">{v}</span></div>
            ))}
          </div>
          <p className="text-xs text-muted-foreground">{t('De {inicio} a {fim}', { inicio: dataHora(s.inicio), fim: dataHora(s.ultima) })}{s.erros > 0 && <> · <span style={{ color: 'var(--ev-erro)' }}>{t('{n} erro(s)', { n: s.erros })}</span></>}</p>
          {s.ultimoPedido && (
            <div className="grid gap-1.5">
              <span className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground"><MessageSquare className="size-3.5" />{t('Último pedido')}</span>
              <blockquote className="line-clamp-6 rounded-lg border-l-2 bg-muted/40 px-3 py-2 text-sm whitespace-pre-wrap" style={{ borderColor: AGENTES[s.agente].cor }}>{s.ultimoPedido}</blockquote>
            </div>
          )}
          <div className="grid gap-2">
            <span className="flex items-center text-xs font-medium text-muted-foreground">Tokens<span className="ml-auto font-mono">{fmtTokens(s.totalComSub)}</span></span>
            <BarraTokens tokens={s.tokens} /><LegendaTokens />
          </div>
          {s.ferramentasTop.length > 0 && (
            <div className="grid gap-1.5">
              <span className="text-xs font-medium text-muted-foreground">{t('Ferramentas mais usadas')}</span>
              {s.ferramentasTop.slice(0, 6).map(([f, n]) => (
                <span key={f} className="grid grid-cols-[minmax(0,180px)_minmax(0,1fr)_40px] items-center gap-2 text-xs">
                  <span className="truncate font-mono" title={f}>{f.replace(/^mcp__/, '')}</span>
                  <span className="h-1.5 rounded-full bg-muted"><span className="block h-full rounded-full" style={{ width: `${(n / maxFerr) * 100}%`, background: AGENTES[s.agente].cor }} /></span>
                  <span className="text-right font-mono text-muted-foreground">{n}</span>
                </span>
              ))}
            </div>
          )}
          {s.subagentes.length > 0 && (
            <div className="grid gap-1">
              <span className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground"><Network className="size-3.5" />{t('Subagentes · {n}', { n: s.subagentes.length })}</span>
              {s.subagentes.slice(0, 8).map((x) => <span key={x.id} className="flex items-center gap-2 text-sm"><PontoStatus status={x.status} /><span className="truncate">{x.titulo || x.nome || x.id.slice(0, 8)}</span><span className="ml-auto font-mono text-xs text-muted-foreground">{fmtReais(x.custo)}</span></span>)}
              {s.subagentes.length > 8 && <span className="text-xs text-muted-foreground">{t('e mais {n}; abra a conversa para ver todos', { n: s.subagentes.length - 8 })}</span>}
            </div>
          )}
          <div className="flex flex-wrap gap-2">
            <Button size="sm" onClick={() => aoAbrir(s.id)}><FileText />{t('Abrir a conversa')}</Button>
            {aoIrCanvas && s.status !== 'fechada' && <IrCanvas id={s.id} aoIr={aoIrCanvas} />}
            <ExcluirSessao s={s} aoExcluir={(id) => setExcluidas((x) => new Set(x).add(id))} />
          </div>
        </div>
      ) : (
        <p className="hidden p-6 text-sm text-muted-foreground md:block">{lista ? t('Nenhuma sessão.') : ''}</p>
      )}
    </Card>
  )
}
