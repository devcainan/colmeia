import { createContext, memo, useContext, useEffect, useRef, useState, type CSSProperties } from 'react'
import { Handle, NodeResizer, Position, useStore, type Node, type NodeProps } from '@xyflow/react'
import { ArrowDown, ArrowUp, Bot, Check, Circle, CircleCheck, CircleDot, ExternalLink, Eye, Film, Globe, ListChecks, Maximize2, MousePointerClick, Network, Plus, RotateCcw, RotateCw, Search, Send, StickyNote, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { cn } from '@/lib/utils'
import { t, useLingua } from '@/lib/idioma'
import { api, enviar, useTique } from '@/lib/dados'
import { AGENTES, STATUS, corContexto, fmtPct, fmtReais, fmtTokens, haQuanto, mistura, nomeModelo, opaco, statusDaTarefa, tarefa } from '@/lib/formato'
import type { AbaNota, Bloco, EstadoGit, EstadoItem, Forma, Posicao, Sessao, SubResumo, Terminal } from '@/lib/tipos'
import { ProgressoChecklist } from '@/components/painel/CartaoSessao'
import { Validar } from '@/components/painel/Validar'
import { TerminalXterm } from './TerminalXterm'
import { COR, ST, corDoTerminal, iconeDoTerminal, nomeDoTerminal } from './cores'
import { Encaixe, useAcoplamento } from './ligacao'

export type AcoesCanvas = {
  ampliar: (id: string) => void
  redimensionar: (no: string, p: Posicao) => void
  inicioRedimensionar: () => void
  abrirSessao: (id: string) => void
  editando: string | null
  setEditando: (no: string | null) => void
  migrar: (sessao: string) => Promise<void>
  /** avisa o agente da versão escolhida e tira do canvas as versões do mesmo grupo (A1..A5) */
  escolherVideo: (f: Forma) => Promise<{ resultados: { resultado: string }[]; saiu: number }>
}
export const Acoes = createContext<AcoesCanvas>(null!)

/** Traz a sessão de fora para um terminal do canvas (fecha a de fora e continua a mesma conversa aqui). */
function BotaoMigrar({ s }: { s: Sessao }) {
  const { migrar } = useContext(Acoes)
  const [confirmar, setConfirmar] = useState(false)
  const [estado, setEstado] = useState<string | null>(null)
  useEffect(() => { if (!confirmar) return; const x = setTimeout(() => setConfirmar(false), 4000); return () => clearTimeout(x) }, [confirmar])
  if (s.agente !== 'claude') return null
  const ir = async () => {
    if (!confirmar) { setConfirmar(true); return }
    setConfirmar(false)
    setEstado(t('migrando…'))
    try { await migrar(s.id); setEstado(null) } catch (e) { setEstado((e as Error).message) }
  }
  return (
    <div className="nodrag flex items-center gap-2">
      {estado && <span className="min-w-0 flex-1 truncate text-[10px] text-muted-foreground" title={estado}>{estado}</span>}
      <button onClick={(e) => { e.stopPropagation(); void ir() }} onDoubleClick={(e) => e.stopPropagation()}
        className={cn('ml-auto flex shrink-0 items-center gap-1 rounded-md border px-2 py-1 text-[11px] font-medium transition-colors',
          confirmar ? 'border-transparent bg-[var(--espera)] text-background' : 'border-border hover:bg-accent')}
        title={t('Fecha a sessão de fora e continua a mesma conversa num terminal do canvas (se estava trabalhando, continua)')}>
        <ArrowDown className="size-3 -rotate-90" />{confirmar ? t('Fechar a de fora e migrar?') : t('Migrar para o canvas')}
      </button>
    </div>
  )
}

export type DadosTerminal = { t: Terminal; sessao: Sessao | null; git: EstadoGit | null; ligados: number }
export type DadosSessao = { s: Sessao }
/** sessao: é uma sessão de fora presa ao agente (aberta por ele), não um subagente do Claude */
export type DadosSub = { sub: SubResumo; agente: 'claude' | 'codex'; sessao?: boolean }
export type DadosBloco = { b: Bloco; ligados: number }

const JANELA_CLAUDE = 1_000_000

export function Ponto({ cor, vivo }: { cor: string; vivo?: boolean }) {
  return <span className={cn('size-2 shrink-0 rounded-full', vivo && 'ponto-vivo')} style={{ background: cor, color: cor }} />
}

// Pontos de ligação dos dois lados: qualquer um liga a qualquer outro (o canvas usa o modo solto) e a
// linha sai do lado virado para o outro nó.
export function Lados({ cor, className }: { cor: string; className?: string }) {
  return (
    <>
      <Handle id="esq" type="source" position={Position.Left} className={cn('!size-3 !border-2 !border-background', className)} style={{ background: cor }} />
      <Handle id="dir" type="source" position={Position.Right} className={cn('!size-3 !border-2 !border-background', className)} style={{ background: cor }} />
    </>
  )
}
// Hierarquia: o pai (líder, sessão) sai por baixo e o filho (trabalhador, subagente) entra por cima.
function Cima({ cor }: { cor: string }) {
  return <Handle id="cima" type="target" position={Position.Top} isConnectable={false} className="!size-2 !min-h-0 !min-w-0 !border-none" style={{ background: cor }} />
}
function Baixo({ cor }: { cor: string }) {
  return <Handle id="baixo" type="source" position={Position.Bottom} isConnectable={false} className="!size-2 !min-h-0 !min-w-0 !border-none" style={{ background: cor }} />
}

/** visivel = selecionado (mostra a borda fina); sempre = bordas e cantos pegam mesmo sem selecionar (nós grandes). */
export function Redimensionar({ id, visivel, sempre, minW, minH, proporcao, alcas }: { id: string; visivel: boolean; sempre?: boolean; minW: number; minH: number; proporcao?: boolean; alcas?: string }) {
  const { redimensionar, inicioRedimensionar } = useContext(Acoes)
  // a área de pegar tem o mesmo tamanho na tela em qualquer zoom: o CSS (index.css) divide pelo --zoom
  const zoom = useStore((s) => s.transform[2])
  const estilo = { '--zoom': zoom } as CSSProperties
  return (
    // sem bolinha à vista: as alças são transparentes; selecionado, a borda ganha a linha fina
    <NodeResizer isVisible={visivel || !!sempre} minWidth={minW} minHeight={minH} keepAspectRatio={proporcao} lineClassName={visivel ? 'redim-sel' : undefined}
      lineStyle={estilo} handleStyle={estilo} handleClassName={cn('!rounded-none !border-none !bg-transparent', alcas)}
      onResizeStart={() => inicioRedimensionar()} onResizeEnd={(_, p) => redimensionar(id, { x: p.x, y: p.y, w: p.width, h: p.height })} />
  )
}

/** Título que vira campo de texto ao renomear (duplo clique ou menu do botão direito). */
export function Titulo({ no, valor, aoSalvar, className }: { no: string; valor: string; aoSalvar: (v: string) => void; className?: string }) {
  const { editando, setEditando } = useContext(Acoes)
  const [texto, setTexto] = useState(valor)
  useEffect(() => setTexto(valor), [valor])
  if (editando !== no) return <span className={cn('min-w-0 flex-1 truncate', className)} onDoubleClick={(e) => { e.stopPropagation(); setEditando(no) }}>{valor}</span>
  const salvar = () => { setEditando(null); if (texto.trim() !== valor) aoSalvar(texto.trim()) }
  return (
    <input autoFocus value={texto} onChange={(e) => setTexto(e.target.value)} onBlur={salvar}
      onKeyDown={(e) => { if (e.key === 'Enter') salvar(); if (e.key === 'Escape') { setTexto(valor); setEditando(null) } }}
      className={cn('nodrag min-w-0 flex-1 rounded bg-background px-1 outline-none ring-1 ring-ring', className)} />
  )
}

// ---------- terminal ----------

function ComandoRapido({ t: term }: { t: Terminal }) {
  const [texto, setTexto] = useState('')
  const [aviso, setAviso] = useState<string | null>(null)
  const agente = term.tipo === 'claude' || term.tipo === 'codex'
  const mandar = async () => {
    const v = texto.trim()
    if (!v) return
    try {
      const r = await enviar<{ resultado: string }>('POST', `/api/terminais/${term.id}/entrada`, { texto: v })
      setTexto('')
      setAviso(r.resultado === 'entregue' ? null : r.resultado)
    } catch (e) { setAviso((e as Error).message) }
  }
  return (
    <form className="nodrag flex items-center gap-1.5 border-t border-border/60 px-2 py-1.5" onSubmit={(e) => { e.preventDefault(); void mandar() }}>
      <input value={texto} onChange={(e) => setTexto(e.target.value)} disabled={!term.vivo}
        placeholder={!term.vivo ? t('Terminal encerrado') : agente ? t('Mensagem para o agente…') : t('Comando…')}
        className="h-7 min-w-0 flex-1 rounded-md bg-muted/50 px-2 font-mono text-xs outline-none focus:ring-1 focus:ring-ring" />
      {aviso && <span className="text-[10px] text-muted-foreground">{aviso}</span>}
      <Button type="submit" size="icon" variant="ghost" className="size-7" disabled={!term.vivo || !texto.trim()} title={t('Enviar')}><Send className="size-3.5" /></Button>
    </form>
  )
}

const COMANDOS_GIT: [string, string][] = [['status', 'git status -sb'], ['diff', 'git diff --stat'], ['log', 'git log --oneline -15'], ['fetch', 'git fetch --prune'], ['branches', 'git branch -vv']]

function PainelGit({ t: term, g }: { t: Terminal; g: EstadoGit | null }) {
  const digitar = (c: string) => void enviar('POST', `/api/terminais/${term.id}/entrada`, { texto: c }).catch(() => {})
  if (!g) return <div className="border-b border-border/60 px-3 py-2 text-[11px] text-muted-foreground">{t('Lendo o git…')}</div>
  if (g.erro) return <div className="border-b border-border/60 px-3 py-2 text-[11px] text-destructive">{g.erro}</div>
  return (
    <div className="nodrag nowheel grid gap-2 border-b border-border/60 px-3 py-2 text-[11px]">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <span className="font-mono font-medium" style={{ color: COR.git }}>{g.branch}</span>
        {g.remoto && <span className="font-mono text-muted-foreground">→ {g.remoto}</span>}
        <span className={cn('flex items-center gap-0.5', g.frente ? 'text-foreground' : 'text-muted-foreground')} title={t('Commits para enviar')}><ArrowUp className="size-3" />{g.frente}</span>
        <span className={cn('flex items-center gap-0.5', g.atras ? 'text-[var(--espera)]' : 'text-muted-foreground')} title={t('Commits para baixar')}><ArrowDown className="size-3" />{g.atras}</span>
        <span style={{ color: g.totalAlterados ? 'var(--espera)' : 'var(--ok)' }}>{g.totalAlterados ? t('{n} alterados', { n: g.totalAlterados }) : t('árvore limpa')}</span>
      </div>
      {!!g.alterados?.length && (
        <ul className="grid max-h-20 overflow-y-auto font-mono">
          {g.alterados.slice(0, 40).map((a) => (
            <li key={a.arq} className="flex gap-2 truncate"><span className="w-5 shrink-0" style={{ color: a.st.includes('?') ? 'var(--ok)' : a.st.includes('D') ? 'var(--ev-erro)' : 'var(--espera)' }}>{a.st.trim()}</span><span className="truncate text-muted-foreground">{a.arq}</span></li>
          ))}
        </ul>
      )}
      <ul className="grid gap-0.5">
        {g.commits?.slice(0, 4).map((c) => (
          <li key={c.h} className="flex gap-2 truncate"><span className="font-mono" style={{ color: COR.git }}>{c.h}</span><span className="truncate">{c.msg}</span><span className="ml-auto shrink-0 text-muted-foreground">{c.quando}</span></li>
        ))}
      </ul>
      <div className="flex flex-wrap gap-1">
        {COMANDOS_GIT.map(([r, c]) => (
          <button key={r} disabled={!term.vivo} onClick={() => digitar(c)} className="rounded border border-border px-1.5 py-0.5 font-mono text-[10px] hover:bg-accent disabled:opacity-40" title={c}>{r}</button>
        ))}
      </div>
    </div>
  )
}

export const NoTerminal = memo(function NoTerminal({ id, data, selected }: NodeProps<Node<DadosTerminal>>) {
  useLingua()
  const { t: term, sessao, git } = data
  const { ampliar } = useContext(Acoes)
  const cor = corDoTerminal(term)
  const Icone = iconeDoTerminal(term)
  const st = ST[term.status]
  const pct = term.contexto ? (term.contexto / JANELA_CLAUDE) * 100 : 0
  const lista = sessao?.checklist || []
  const validar = lista.filter((x) => statusDaTarefa(x) === 'validar')
  const acop = useAcoplamento(id)

  return (
    <div {...acop.props} className={cn('flex h-full w-full flex-col overflow-hidden rounded-xl border-2 bg-card shadow-lg', selected && 'shadow-2xl', term.status === 'trabalhando' && 'borda-viva')}
      style={{ borderColor: mistura(cor, selected ? 90 : 55) }}>
      <Encaixe ativo={acop.ativo} />
      <Redimensionar id={id} visivel={selected} sempre minW={380} minH={280} />
      <Lados cor={cor} />
      <Cima cor={cor} />
      <Baixo cor={cor} />
      <header className="alca flex cursor-grab items-center gap-2 px-3 py-2 active:cursor-grabbing" style={{ background: mistura(cor, 14) }}>
        <span className="grid size-6 shrink-0 place-items-center rounded-md" style={{ background: mistura(cor, 25), color: cor }}><Icone className="size-3.5" /></span>
        <Titulo no={id} valor={nomeDoTerminal(term, sessao)} className="text-xs font-medium"
          aoSalvar={(v) => void enviar('PATCH', `/api/terminais/${term.id}`, { titulo: v }).catch(() => {})} />
        {term.handoff && <span className="rounded px-1.5 text-[10px]" style={{ background: mistura('var(--espera)', 20), color: 'var(--espera)' }}>{t('passando contexto…')}</span>}
        {term.chat > 1 && <span className="font-mono text-[10px] text-muted-foreground">chat {term.chat}</span>}
        {term.avisos > 0 && <span className="text-[10px] text-muted-foreground">{t('{n} na fila', { n: term.avisos })}</span>}
        {term.tipo === 'claude' && term.contexto > 0 && (
          <span className="font-mono text-[10px]" style={{ color: corContexto(pct) }} title={t('{n} mil tokens de contexto', { n: Math.round(term.contexto / 1000) })}>ctx {fmtPct(pct)}</span>
        )}
        <span className="flex items-center gap-1 text-[10px]" style={{ color: st.cor }}><Ponto cor={st.cor} vivo={term.status === 'trabalhando'} />{st.rotulo}</span>
        <span className="nodrag flex items-center">
          {!term.vivo && (
            <Button variant="ghost" size="icon" className="size-6" title={term.tipo === 'claude' && term.sessao ? t('Retomar a conversa') : t('Abrir de novo')}
              onClick={() => void enviar('POST', `/api/terminais/${term.id}/reabrir`).catch(() => {})}><RotateCcw className="size-3.5" /></Button>
          )}
          <Button variant="ghost" size="icon" className="size-6" title={t('Ampliar')} onClick={() => ampliar(term.id)}><Maximize2 className="size-3.5" /></Button>
        </span>
      </header>
      {term.tipo === 'git' && <PainelGit t={term} g={git} />}
      <TerminalXterm id={term.id} claude={term.tipo === 'claude'} className="nodrag nowheel nopan min-h-0 flex-1 bg-[#0c0c10] px-1.5 pt-1" />
      {/* Claude e Codex: só o chat do próprio terminal; o campo extra fica para PowerShell e Git */}
      {(term.tipo === 'shell' || term.tipo === 'git' || term.tipo === 'putty') && <ComandoRapido t={term} />}
      {lista.length > 0 && (
        <footer className="nodrag nowheel grid max-h-36 gap-1.5 overflow-y-auto border-t border-border/60 px-3 py-2">
          <div className="flex items-center gap-2 text-[11px] text-muted-foreground">
            <ListChecks className="size-3" /><span className="flex-1">{t('Checklist do agente')}</span>
            <span className="font-mono">{lista.filter((x) => x.status === 'completed').length}/{lista.length}</span>
          </div>
          <ProgressoChecklist fixa itens={lista} />
          {validar.map((x) => (
            <div key={x.id} className="grid gap-1.5 rounded-md p-2" style={{ background: mistura(tarefa('validar').cor, 12) }}>
              <p className="text-xs">{x.titulo}</p>
              <Validar terminal={term.id} titulo={x.titulo} />
            </div>
          ))}
        </footer>
      )}
    </div>
  )
})

// ---------- sessão de fora e subagente ----------

export const NoSessao = memo(function NoSessao({ id, data }: NodeProps<Node<DadosSessao>>) {
  useLingua()
  const { s } = data
  const { abrirSessao } = useContext(Acoes)
  const cor = AGENTES[s.agente].cor
  const pct = s.janela ? (s.contexto / s.janela) * 100 : 0
  const st = STATUS[s.status]
  const ativos = s.subagentes.filter((x) => x.status === 'trabalhando').length
  const acop = useAcoplamento(id)
  return (
    <div {...acop.props} onDoubleClick={() => abrirSessao(s.id)}
      // coluna presa na largura do cartão: sem isso o texto longo do "fazendo" alargava a coluna e tudo passava da borda direita
      className={cn('grid h-full w-full grid-cols-[minmax(0,1fr)] content-start gap-2 rounded-xl border-2 border-dashed bg-card/85 p-3 shadow-sm backdrop-blur', s.status === 'trabalhando' && 'borda-viva')}
      style={{ borderColor: mistura(cor, 45) }}>
      <Encaixe ativo={acop.ativo} />
      <Lados cor={cor} />
      <Baixo cor={cor} />
      <div className="flex items-center gap-2">
        <Ponto cor={cor} />
        <span className="min-w-0 flex-1 truncate text-xs font-medium">{s.nome || s.titulo || s.id.slice(0, 8)}</span>
        <span className="flex items-center gap-1 text-[10px]" style={{ color: st.cor }}><Ponto cor={st.cor} vivo={s.status === 'trabalhando'} />{st.rotulo}</span>
      </div>
      <p className="truncate text-[11px] text-muted-foreground">{s.projeto}{s.fazendo ? ` · ${s.fazendo.texto}` : ''}</p>
      <div className="h-1 overflow-hidden rounded-full bg-muted" title={t('contexto {pct}', { pct: fmtPct(pct) })}>
        <div className="h-full rounded-full" style={{ width: `${Math.min(pct, 100)}%`, background: corContexto(pct) }} />
      </div>
      {s.checklist.length > 0 && <ProgressoChecklist fixa itens={s.checklist} />}
      <p className="flex items-center gap-1.5 text-[10px] text-muted-foreground">
        {ativos > 0 && <><Network className="size-3" style={{ color: COR.subagente }} />{ativos === 1 ? t('1 subagente') : t('{n} subagentes', { n: ativos })} · </>}
        {t('Aberta fora do canvas · duplo clique para detalhes')}
      </p>
      <BotaoMigrar s={s} />
    </div>
  )
})

// tipo do subagente (agentType) -> ícone e cor: pesquisa azul, revisão rosa, plano amarelo, o resto violeta
function tipoDoSub(nome: string | null) {
  const n = nome || ''
  if (/explor|search|investig|find/i.test(n)) return { Icone: Search, cor: 'var(--ev-pedido)' }
  if (/review|audit|secur/i.test(n)) return { Icone: Eye, cor: 'var(--ev-subagente)' }
  if (/plan/i.test(n)) return { Icone: ListChecks, cor: 'var(--ev-plano)' }
  return { Icone: Bot, cor: 'var(--ev-comando)' }
}
const fmtTempo = (ms: number) => { const s = Math.max(0, Math.round(ms / 1000)); return s < 60 ? `${s}s` : `${Math.floor(s / 60)}m${String(s % 60).padStart(2, '0')}s` }

/** Pílula pendurada no agente: anel em volta do ícone (gira enquanto trabalha), título e tempo; o resto aparece no hover. */
export const NoSubagente = memo(function NoSubagente({ data }: NodeProps<Node<DadosSub>>) {
  useLingua()
  const { sub, sessao, agente } = data
  const { abrirSessao } = useContext(Acoes)
  const agora = useTique(1000)
  // o usuário não responde quem espera: o painel avisa o agente dono, que traz a sessão para o canvas e responde
  const st = sub.esperando ? 'espera' : sub.status
  const tipo = sessao ? { Icone: ExternalLink, cor: AGENTES[agente].cor } : tipoDoSub(sub.nome)
  const fim = st === 'fechada'
  const cor = fim ? 'var(--ok)' : tipo.cor
  const anel = st === 'espera' ? 'var(--espera)' : st === 'parada' ? 'var(--fechada)' : 'var(--ok)'
  const tempo = sub.inicio ? fmtTempo((st === 'trabalhando' ? agora : sub.ultima || agora) - sub.inicio) : null
  const titulo = sub.titulo || sub.nome || t('subagente')
  const linha = st === 'espera' ? <span style={{ color: 'var(--espera)' }}>{/permiss/i.test(sub.esperando || '') ? t('esperando permissão') : t('esperando resposta')}</span>
    : st === 'trabalhando' ? [tempo, sub.total && fmtTokens(sub.total)].filter(Boolean).join(' · ')
    : st === 'parada' ? (sessao ? t('sessão parada') : t('parado {quando}', { quando: haQuanto(sub.ultima, agora) })) : null
  const agoraTxt = st === 'trabalhando' ? sub.fazendo : null
  const detalhes = ([
    [sessao ? t('Agente · modelo') : t('Tipo · modelo'), [sessao ? t('{agente} (sessão de fora)', { agente: AGENTES[agente].rotulo }) : sub.nome || t('subagente'), sub.modelo && nomeModelo(sub.modelo)].filter(Boolean).join(' · ')],
    [t('Tempo · tokens'), `${tempo || '-'} · ${fmtTokens(sub.total)}`],
    [t('Custo'), fmtReais(sub.custo)],
  ].filter(Boolean) as [string, string][])
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        {/* nopan: o subagente não é arrastável, então o React Flow não põe essa classe sozinho; sem ela o zoom do
            d3 pega o clique duplo e para o evento, e o detalhe nunca abria */}
        <div onDoubleClick={() => abrirSessao(sub.id)}
          className={cn('nopan mx-auto flex h-full w-fit max-w-full items-center gap-2 rounded-full border bg-card pl-[5px] pr-3 shadow-md', fim && 'opacity-45', st === 'parada' && 'opacity-70')}
          style={st === 'espera' ? { borderColor: 'var(--espera)', background: opaco('var(--espera)', 10) } : undefined}>
          <Cima cor={anel} />
          <span className={cn('anel-sub relative grid size-[30px] shrink-0 place-items-center rounded-full', st === 'trabalhando' && 'girando')}
            style={{ ['--cor-anel' as string]: anel, background: mistura(cor, 20), color: cor }}>
            {fim ? <Check className="size-3.5" /> : <tipo.Icone className="size-3.5" />}
          </span>
          <span className="grid min-w-0">
            <span className="truncate text-xs font-medium">{titulo}</span>
            {linha && <span className="truncate font-mono text-[10px] text-muted-foreground">{linha}</span>}
          </span>
        </div>
      </TooltipTrigger>
      {/* texto longo quebra ou corta dentro do balão: sem o min-w-0 o valor não encolhia e vazava pela borda */}
      <TooltipContent side="bottom" sideOffset={8} className="grid w-80 grid-cols-[minmax(0,1fr)] gap-1.5 px-3.5 py-2.5 text-xs leading-snug">
        <p className="line-clamp-2 font-medium break-words">{titulo}</p>
        {agoraTxt && <p className="line-clamp-3 break-words"><span className="opacity-75">{t('Agora:')} </span>{agoraTxt}</p>}
        {detalhes.map(([r, v]) => <div key={r} className="flex min-w-0 justify-between gap-4"><span className="shrink-0 opacity-75">{r}</span><span className="min-w-0 truncate text-right" title={v}>{v}</span></div>)}
        <p className="mt-0.5 opacity-75">{t('duplo clique: ver a conversa')}</p>
      </TooltipContent>
    </Tooltip>
  )
})

// ---------- blocos: nota e checklist ----------

function useRascunho(valor: string, gravar: (v: string) => void) {
  const [texto, setTexto] = useState(valor)
  const editando = useRef(false)
  const timer = useRef(0)
  useEffect(() => { if (!editando.current) setTexto(valor) }, [valor])
  const mudar = (v: string) => {
    editando.current = true
    setTexto(v)
    clearTimeout(timer.current)
    timer.current = window.setTimeout(() => { gravar(v); editando.current = false }, 600)
  }
  return [texto, mudar] as const
}

function BotaoEnviar({ b, ligados, rotulo }: { b: Bloco; ligados: number; rotulo: string }) {
  const [aviso, setAviso] = useState<string | null>(null)
  useEffect(() => { if (!aviso) return; const x = setTimeout(() => setAviso(null), 4000); return () => clearTimeout(x) }, [aviso])
  const ir = async () => {
    try {
      const r = await enviar<{ resultados: { resultado: string }[] }>('POST', `/api/blocos/${b.id}/enviar`)
      const fila = r.resultados.filter((x) => x.resultado === 'na-fila').length
      setAviso(fila ? t('{entregues} entregue, {fila} na fila', { entregues: r.resultados.length - fila, fila }) : t('Entregue'))
    } catch (e) { setAviso((e as Error).message) }
  }
  return (
    <div className="nodrag flex items-center gap-2 border-t border-border/60 px-3 py-1.5">
      <span className="flex-1 truncate text-[10px] text-muted-foreground">{aviso || (ligados ? (ligados === 1 ? t('Ligado a 1 terminal') : t('Ligado a {n} terminais', { n: ligados })) : t('Arraste de um ponto do lado até um terminal'))}</span>
      <Button size="sm" variant="ghost" className="h-6 gap-1 px-2 text-[11px]" disabled={!ligados} onClick={() => void ir()}><Send className="size-3" />{rotulo}</Button>
    </div>
  )
}

// nota antiga (sem abas) vira uma aba só com o texto dela
const abasDe = (b: Bloco): AbaNota[] => (b.abas?.length ? b.abas : [{ id: '1', titulo: 'Aba 1', texto: b.texto }])
const lerAba = (k: string) => { try { return localStorage.getItem(k) } catch { return null } }
const guardarAba = (k: string, v: string) => { try { localStorage.setItem(k, v) } catch { /* sem armazenamento */ } }

/** Abas como no Bloco de Notas do Windows 11: + cria, duplo clique renomeia, x ou botão do meio fecha. */
function AbasDaNota({ cor, abas, ativa, escolher, nova, renomear, fechar }: {
  cor: string; abas: AbaNota[]; ativa: string; escolher: (id: string) => void; nova: () => void; renomear: (id: string, titulo: string) => void; fechar: (id: string) => void
}) {
  const [editando, setEditando] = useState<string | null>(null)
  const [confirmar, setConfirmar] = useState<string | null>(null)
  useEffect(() => { if (!confirmar) return; const x = setTimeout(() => setConfirmar(null), 3000); return () => clearTimeout(x) }, [confirmar])
  // aba com texto pede um segundo clique no x para não apagar sem querer
  const tentarFechar = (a: AbaNota) => {
    if (abas.length === 1) return
    if (a.texto.trim() && confirmar !== a.id) { setConfirmar(a.id); return }
    setConfirmar(null)
    fechar(a.id)
  }
  return (
    <div className="nodrag nowheel flex items-end gap-0.5 overflow-x-auto border-b border-border/60 px-1.5 pt-1" style={{ background: opaco(cor, 26) }}>
      {abas.map((a) => {
        const aqui = a.id === ativa
        return (
          <div key={a.id} title={a.titulo} onClick={() => escolher(a.id)} onDoubleClick={() => setEditando(a.id)}
            onAuxClick={(e) => { if (e.button === 1) { e.preventDefault(); tentarFechar(a) } }}
            className={cn('group flex max-w-36 shrink-0 cursor-pointer items-center gap-1 rounded-t-md border border-b-0 px-2 py-1 text-[11px]',
              aqui ? 'border-border/60 text-foreground' : 'border-transparent text-muted-foreground hover:bg-accent/60 hover:text-foreground')}
            style={aqui ? { background: opaco(cor, 18) } : undefined}>
            {editando === a.id ? (
              <input autoFocus defaultValue={a.titulo} onFocus={(e) => e.target.select()}
                onBlur={(e) => { renomear(a.id, e.target.value.trim() || a.titulo); setEditando(null) }}
                onKeyDown={(e) => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur(); if (e.key === 'Escape') setEditando(null) }}
                className="w-24 rounded bg-background px-1 outline-none ring-1 ring-ring" />
            ) : <span className="truncate">{a.titulo}</span>}
            {abas.length > 1 && (
              <button onClick={(e) => { e.stopPropagation(); tentarFechar(a) }}
                title={confirmar === a.id ? t('Clique de novo para fechar (o texto desta aba será apagado)') : t('Fechar aba')}
                className={cn('rounded p-px', confirmar === a.id ? 'bg-destructive/20 text-destructive opacity-100' : 'opacity-0 hover:bg-accent group-hover:opacity-100', aqui && 'opacity-60')}>
                <X className="size-2.5" />
              </button>
            )}
          </div>
        )
      })}
      <button onClick={nova} title={t('Nova aba')} className="mb-0.5 ml-0.5 grid size-5 shrink-0 place-items-center rounded text-muted-foreground hover:bg-accent hover:text-foreground">
        <Plus className="size-3" />
      </button>
    </div>
  )
}

export const NoNota = memo(function NoNota({ id, data, selected }: NodeProps<Node<DadosBloco>>) {
  useLingua()
  const { b, ligados } = data
  const [abas, setAbas] = useState(() => abasDe(b))
  const escrevendo = useRef(false)
  const timer = useRef(0)
  // o que chega do servidor só entra quando ninguém está digitando aqui
  useEffect(() => { if (!escrevendo.current) setAbas(abasDe(b)) }, [b])
  const chaveAba = `nota-aba-${b.id}`
  const [ativa, setAtiva] = useState(() => lerAba(chaveAba) || abasDe(b)[0].id)
  const atual = abas.find((a) => a.id === ativa) || abas[0]
  const escolher = (aid: string) => { setAtiva(aid); guardarAba(chaveAba, aid) }

  const gravar = (novas: AbaNota[], agora = false) => {
    setAbas(novas)
    escrevendo.current = true
    clearTimeout(timer.current)
    const ir = () => { void enviar('PATCH', `/api/blocos/${b.id}`, { abas: novas }).catch(() => {}); escrevendo.current = false }
    if (agora) ir()
    else timer.current = window.setTimeout(ir, 600)
  }
  const nova = () => {
    const usados = new Set(abas.map((a) => a.titulo))
    let n = abas.length + 1
    while (usados.has(`Aba ${n}`)) n++
    const a = { id: Math.random().toString(36).slice(2, 8), titulo: `Aba ${n}`, texto: '' }
    gravar([...abas, a], true)
    escolher(a.id)
  }
  const fechar = (aid: string) => {
    const i = abas.findIndex((a) => a.id === aid)
    const novas = abas.filter((a) => a.id !== aid)
    gravar(novas, true)
    if (aid === atual.id) escolher(novas[Math.min(i, novas.length - 1)].id)
  }
  const acop = useAcoplamento(id)
  const cor = b.cor || COR.nota
  return (
    <div {...acop.props} className="flex h-full w-full flex-col overflow-hidden rounded-xl border-2 shadow-md" style={{ borderColor: mistura(cor, selected ? 90 : 50), background: opaco(cor, 18) }}>
      <Encaixe ativo={acop.ativo} />
      <Redimensionar id={id} visivel={selected} sempre minW={220} minH={140} />
      <header className="alca flex cursor-grab items-center gap-2 px-3 py-2" style={{ background: opaco(cor, 32) }}>
        <StickyNote className="size-3.5 shrink-0" style={{ color: cor }} />
        <Titulo no={id} valor={b.titulo} className="text-xs font-medium" aoSalvar={(v) => void enviar('PATCH', `/api/blocos/${b.id}`, { titulo: v }).catch(() => {})} />
      </header>
      <AbasDaNota cor={cor} abas={abas} ativa={atual.id} escolher={escolher} nova={nova} fechar={fechar}
        renomear={(aid, titulo) => gravar(abas.map((a) => (a.id === aid ? { ...a, titulo } : a)), true)} />
      <textarea key={atual.id} value={atual.texto} onChange={(e) => gravar(abas.map((a) => (a.id === atual.id ? { ...a, texto: e.target.value } : a)))}
        placeholder={t('Escreva a nota. Ligue a um terminal e use Enviar para o agente receber (vão todas as abas).')}
        className="nodrag nowheel min-h-0 flex-1 resize-none bg-transparent px-3 py-2 text-xs leading-relaxed outline-none placeholder:text-muted-foreground/70" />
      <BotaoEnviar b={b} ligados={ligados} rotulo={t('Enviar')} />
      <Lados cor={cor} />
    </div>
  )
})

const ICONE_ITEM: Record<EstadoItem, typeof Circle> = { andamento: CircleDot, pendente: Circle, feito: CircleCheck }
const COR_ITEM: Record<EstadoItem, string> = { andamento: 'var(--ev-pedido)', pendente: 'var(--muted-foreground)', feito: 'var(--ok)' }
const ORDEM_ITEM: Record<EstadoItem, number> = { andamento: 0, pendente: 1, feito: 2 }

export const NoChecklist = memo(function NoChecklist({ id, data, selected }: NodeProps<Node<DadosBloco>>) {
  useLingua()
  const { b, ligados } = data
  const [novo, setNovo] = useState('')
  const itens = [...b.itens].sort((x, y) => ORDEM_ITEM[x.estado] - ORDEM_ITEM[y.estado] || x.id - y.id)
  const feitos = b.itens.filter((i) => i.estado === 'feito').length
  const gravar = (lista: Bloco['itens'] | { texto: string }[]) => void enviar('PATCH', `/api/blocos/${b.id}`, { itens: lista }).catch(() => {})
  const alternar = (i: Bloco['itens'][number]) =>
    void enviar('POST', `/api/blocos/${b.id}/marcar`, { item: i.id, estado: i.estado === 'feito' ? 'pendente' : 'feito', por: 'usuario' }).catch(() => {})
  const adicionar = () => { if (!novo.trim()) return; gravar([...b.itens, { texto: novo.trim() }]); setNovo('') }
  const acop = useAcoplamento(id)
  const cor = b.cor || COR.checklist

  return (
    <div {...acop.props} className="flex h-full w-full flex-col overflow-hidden rounded-xl border-2 shadow-md" style={{ borderColor: mistura(cor, selected ? 90 : 50), background: opaco(cor, 18) }}>
      <Encaixe ativo={acop.ativo} />
      <Redimensionar id={id} visivel={selected} sempre minW={240} minH={160} />
      <header className="alca flex cursor-grab items-center gap-2 px-3 py-2" style={{ background: opaco(cor, 32) }}>
        <ListChecks className="size-3.5 shrink-0" style={{ color: cor }} />
        <Titulo no={id} valor={b.titulo} className="text-xs font-medium" aoSalvar={(v) => void enviar('PATCH', `/api/blocos/${b.id}`, { titulo: v }).catch(() => {})} />
        <span className="font-mono text-[10px] text-muted-foreground">{feitos}/{b.itens.length}</span>
      </header>
      <div className="px-3 pt-2"><ProgressoChecklist fixa itens={b.itens.map((i) => ({ id: String(i.id), titulo: i.texto, status: i.estado === 'feito' ? 'completed' : i.estado === 'andamento' ? 'in_progress' : 'pending', mudou: i.mudou }))} /></div>
      <ul className="nodrag nowheel grid min-h-0 flex-1 content-start overflow-y-auto px-2 py-1">
        {itens.map((i) => {
          const Icone = ICONE_ITEM[i.estado]
          return (
            <li key={i.id} className="group flex items-start gap-2 rounded px-1 py-1 text-xs hover:bg-accent/50">
              <button onClick={() => alternar(i)} className="mt-px" title={i.estado === 'feito' ? t('Desmarcar') : t('Marcar como feito')}>
                <Icone className={cn('size-3.5', i.estado === 'andamento' && 'animate-pulse')} style={{ color: COR_ITEM[i.estado] }} />
              </button>
              <span className={cn('flex-1 leading-snug', i.estado === 'feito' && 'text-muted-foreground line-through decoration-muted-foreground/40')}>
                <span className="mr-1 font-mono text-[10px] text-muted-foreground">{i.id}</span>{i.texto}
                {i.por === 'agente' && i.estado !== 'pendente' && <span className="ml-1 text-[10px] text-muted-foreground">{t('· agente')}</span>}
              </span>
              <button onClick={() => gravar(b.itens.filter((x) => x.id !== i.id))} className="opacity-0 group-hover:opacity-100" title={t('Remover')}><X className="size-3 text-muted-foreground" /></button>
            </li>
          )
        })}
      </ul>
      <form className="nodrag flex items-center gap-1 px-2 pb-1.5" onSubmit={(e) => { e.preventDefault(); adicionar() }}>
        <input value={novo} onChange={(e) => setNovo(e.target.value)} placeholder={t('Novo item…')} className="h-7 min-w-0 flex-1 rounded-md bg-muted/50 px-2 text-xs outline-none focus:ring-1 focus:ring-ring" />
        <Button type="submit" size="icon" variant="ghost" className="size-7" disabled={!novo.trim()}><Plus className="size-3.5" /></Button>
      </form>
      <BotaoEnviar b={b} ligados={ligados} rotulo={t('Executar')} />
      <Lados cor={cor} />
    </div>
  )
})

// ---------- formas do quadro (como no Figma) ----------

export type DadosForma = { f: Forma }
const COR_PADRAO_FORMA = 'var(--muted-foreground)'
const editarForma = (f: Forma, dados: Partial<Forma>) => void enviar('PATCH', `/api/formas/${f.id}`, dados).catch(() => {})

/** O frame fica atrás de tudo e só pega o mouse pelo nome e pelas alças: dentro dele a seleção por arraste continua. */
export const NoFrame = memo(function NoFrame({ id, data, selected, width }: NodeProps<Node<DadosForma>>) {
  const { f } = data
  const cor = f.cor || COR_PADRAO_FORMA
  // o nome do frame fica do mesmo tamanho na tela em qualquer zoom: dá para ler com o canvas bem afastado.
  // Não passa da largura do frame na tela, para não cobrir o nome do vizinho (o nome inteiro fica no passar do mouse).
  const zoom = useStore((s) => s.transform[2])
  const largura = Math.max(70, ((width as number) || 480) * zoom)
  return (
    <div className="relative h-full w-full rounded-md" style={{ background: (f.opacidade ?? 12) ? opaco(cor, f.opacidade ?? 12, 'var(--background)') : undefined }}>
      <Redimensionar id={id} visivel={selected} minW={80} minH={60} alcas="!pointer-events-auto" />
      <div title={f.texto || 'Frame'} className="alca pointer-events-auto absolute bottom-full left-0 flex cursor-grab items-center overflow-hidden whitespace-nowrap pb-1 text-[13px] font-semibold active:cursor-grabbing [&_*]:truncate"
        style={{ color: `color-mix(in oklab, ${cor} 50%, var(--foreground))`, maxWidth: largura, transform: `scale(${1 / zoom})`, transformOrigin: 'bottom left' }}>
        <Titulo no={id} valor={f.texto || 'Frame'} aoSalvar={(v) => editarForma(f, { texto: v || 'Frame' })} />
      </div>
    </div>
  )
})

export const NoRetangulo = memo(function NoRetangulo({ id, data, selected }: NodeProps<Node<DadosForma>>) {
  const { f } = data
  const cor = f.cor || COR_PADRAO_FORMA
  return (
    <div className="h-full w-full rounded-md border-2 shadow-sm" style={{ borderColor: cor, background: cor }}>
      <Redimensionar id={id} visivel={selected} minW={8} minH={8} />
    </div>
  )
})

const TAMANHO_TEXTO = 18

/** Fontes do texto: as do app e as que já vêm no Windows (sem baixar nada; noutro sistema cai na genérica do fim). */
export const FONTES: { id: string; nome: string; css: string }[] = [
  { id: 'sans', get nome() { return t('Padrão') }, css: 'var(--font-sans)' },
  { id: 'serif', get nome() { return t('Serifa') }, css: "Georgia, 'Times New Roman', serif" },
  { id: 'mono', get nome() { return t('Código') }, css: 'var(--font-mono)' },
  { id: 'mao', get nome() { return t('Manuscrita') }, css: "'Segoe Print', 'Comic Sans MS', cursive" },
  { id: 'destaque', get nome() { return t('Destaque') }, css: "Impact, 'Arial Black', sans-serif" },
]
export const cssDaFonte = (id?: string) => (FONTES.find((x) => x.id === id) ?? FONTES[0]).css

export const NoTexto = memo(function NoTexto({ id, data, selected }: NodeProps<Node<DadosForma>>) {
  useLingua()
  const { f } = data
  const { editando, setEditando } = useContext(Acoes)
  const [texto, mudar] = useRascunho(f.texto, (v) => editarForma(f, { texto: v }))
  const estilo = {
    color: f.cor || 'var(--foreground)', fontSize: f.tamanho || TAMANHO_TEXTO, lineHeight: 1.3, fontFamily: cssDaFonte(f.fonte),
    fontWeight: f.negrito ? 700 : undefined, fontStyle: f.italico ? 'italic' : undefined, textAlign: f.alinhar,
  }
  const aqui = editando === id
  return (
    <div className={cn('h-full w-full rounded-sm', selected && !aqui && 'outline outline-1 outline-selecao')} onDoubleClick={() => setEditando(id)}>
      <Redimensionar id={id} visivel={selected && !aqui} minW={40} minH={20} />
      {aqui ? (
        <textarea autoFocus value={texto} onChange={(e) => mudar(e.target.value)} onBlur={() => setEditando(null)}
          onKeyDown={(e) => { if (e.key === 'Escape') (e.target as HTMLTextAreaElement).blur() }}
          onFocus={(e) => e.target.select()}
          className="nodrag nowheel h-full w-full resize-none overflow-hidden bg-transparent outline outline-1 outline-ring" style={estilo} />
      ) : (
        <div className="h-full w-full overflow-hidden whitespace-pre-wrap break-words" style={estilo}>
          {texto || <span className="text-muted-foreground">{t('Texto')}</span>}
        </div>
      )}
    </div>
  )
})

export const NoImagem = memo(function NoImagem({ id, data, selected }: NodeProps<Node<DadosForma>>) {
  const { f } = data
  return (
    <div className={cn('group h-full w-full', selected && 'outline outline-2 outline-selecao')}>
      <Redimensionar id={id} visivel={selected} minW={30} minH={30} proporcao />
      {f.url && <img src={api(f.url)} alt={f.texto} draggable={false} className="h-full w-full select-none object-contain" />}
      {/* ligada a um terminal, o agente vê a imagem pelo MCP (ver_imagens); os pontos só aparecem ao passar o mouse */}
      <Lados cor="var(--ev-plano)" className={cn(!selected && 'opacity-0 group-hover:opacity-100')} />
    </div>
  )
})

const COR_VIDEO = 'var(--ev-plano)'

/** Vídeo que um agente mostrou no canvas (MCP mostrar_video) ou que foi solto no quadro. "Escolher esta versão" avisa o terminal ligado. */
export const NoVideo = memo(function NoVideo({ id, data, selected }: NodeProps<Node<DadosForma>>) {
  useLingua()
  const { f } = data
  const { escolherVideo } = useContext(Acoes)
  const [aviso, setAviso] = useState<string | null>(null)
  useEffect(() => { if (!aviso) return; const x = setTimeout(() => setAviso(null), 4000); return () => clearTimeout(x) }, [aviso])
  // a versão é temporária: escolhida, o agente recebe e as versões do grupo saem do canvas
  const escolher = async () => {
    setAviso(t('Enviando a escolha…'))
    try { await escolherVideo(f) } catch (e) { setAviso((e as Error).message) }
  }
  return (
    <div className="flex h-full w-full flex-col overflow-hidden rounded-xl border-2 bg-card shadow-md" style={{ borderColor: mistura(COR_VIDEO, selected ? 90 : 50) }}>
      <Redimensionar id={id} visivel={selected} sempre minW={180} minH={160} />
      <header className="alca flex cursor-grab items-center gap-2 px-3 py-1.5" style={{ background: mistura(COR_VIDEO, 14) }}>
        <Film className="size-3.5 shrink-0" style={{ color: COR_VIDEO }} />
        <Titulo no={id} valor={f.texto || t('Vídeo')} className="text-xs font-medium" aoSalvar={(v) => editarForma(f, { texto: v || 'Vídeo' })} />
        {f.url && <a href={api(f.url)} target="_blank" rel="noreferrer" className="nodrag text-muted-foreground hover:text-foreground" title={t('Abrir em outra aba')}><ExternalLink className="size-3.5" /></a>}
      </header>
      {f.url && <video src={api(f.url)} controls loop muted playsInline preload="metadata" className="nodrag nowheel min-h-0 w-full flex-1 bg-black object-contain" />}
      <div className="nodrag flex items-center gap-2 border-t border-border/60 px-3 py-1.5">
        <span className="flex-1 truncate text-[10px] text-muted-foreground">{aviso || t('Assista e escolha a melhor')}</span>
        <Button size="sm" variant="ghost" className="h-6 gap-1 px-2 text-[11px]" onClick={() => void escolher()}
          title={t('Avisa o agente e tira do canvas as versões deste grupo (ex.: escolher a A2 tira da A1 à A5)')}><Check className="size-3" />{t('Escolher esta versão')}</Button>
      </div>
      <Lados cor={COR_VIDEO} />
    </div>
  )
})

const COR_PAGINA = 'var(--ev-plano)'

// Um arraste do canvas (nó, fundo, alça de redimensionar) que passa por cima de uma página embutida: o iframe engolia
// o soltar do botão e o nó ficava grudado no cursor. Com o botão apertado fora das páginas, elas não pegam o mouse.
let vigiandoArraste = false
function vigiarArraste() {
  if (vigiandoArraste) return
  vigiandoArraste = true
  const raiz = document.documentElement
  const soltar = () => raiz.classList.remove('arrastando-canvas')
  window.addEventListener('pointerdown', () => raiz.classList.add('arrastando-canvas'), true)
  window.addEventListener('pointerup', soltar, true)
  window.addEventListener('pointercancel', soltar, true)
  window.addEventListener('blur', soltar)
}
const LOCAL = /^(localhost|127\.0\.0\.1|\[::1\])$/

/**
 * Página que um agente abriu no canvas (MCP abrir_pagina) para o usuário testar: um navegador embutido.
 * Sem seleção, uma película por cima deixa arrastar e dar zoom no canvas; um clique seleciona e libera a página
 * (o iframe engole o mouse, então o arraste do canvas não pode passar por dentro dele).
 */
export const NoPagina = memo(function NoPagina({ id, data, selected }: NodeProps<Node<DadosForma>>) {
  useLingua()
  const { f } = data
  const [versao, setVersao] = useState(0)
  const [endereco, setEndereco] = useState(f.url || '')
  useEffect(() => setEndereco(f.url || ''), [f.url])
  useEffect(vigiarArraste, [])
  const ir = () => {
    const v = endereco.trim()
    if (!v || v === f.url) return void setVersao((n) => n + 1)
    editarForma(f, { url: /^https?:\/\//i.test(v) ? v : `http://${v}` })
  }
  let local = false
  try { local = !!f.url && LOCAL.test(new URL(f.url).hostname) && !LOCAL.test(location.hostname) } catch { /* endereço velho */ }
  return (
    <div className="flex h-full w-full flex-col overflow-hidden rounded-xl border-2 bg-card shadow-md" style={{ borderColor: mistura(COR_PAGINA, selected ? 90 : 50) }}>
      <Redimensionar id={id} visivel={selected} sempre minW={320} minH={240} />
      <header className="alca flex cursor-grab items-center gap-2 px-3 py-1.5" style={{ background: mistura(COR_PAGINA, 14) }}>
        <Globe className="size-3.5 shrink-0" style={{ color: COR_PAGINA }} />
        <span className="max-w-[40%] shrink-0"><Titulo no={id} valor={f.texto || t('Página')} className="text-xs font-medium" aoSalvar={(v) => editarForma(f, { texto: v || 'Página' })} /></span>
        <input value={endereco} onChange={(e) => setEndereco(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') ir(); if (e.key === 'Escape') setEndereco(f.url || '') }}
          spellCheck={false} title={t('Endereço: digite e aperte Enter')} className="nodrag min-w-0 flex-1 rounded-md border border-border/60 bg-background px-2 py-0.5 font-mono text-[11px] outline-none focus:ring-1 focus:ring-ring" />
        <button type="button" onClick={() => setVersao((n) => n + 1)} className="nodrag text-muted-foreground hover:text-foreground" title={t('Recarregar a página')}><RotateCw className="size-3.5" /></button>
        {f.url && <a href={f.url} target="_blank" rel="noreferrer" className="nodrag text-muted-foreground hover:text-foreground" title={t('Abrir em outra aba')}><ExternalLink className="size-3.5" /></a>}
      </header>
      <div className="relative min-h-0 flex-1 bg-white">
        {f.url && <iframe key={`${f.url}#${versao}`} src={f.url} title={f.texto || t('Página')} className="nodrag nowheel nopan h-full w-full border-0" allow="clipboard-read; clipboard-write; fullscreen" />}
        {!selected && (
          <div className="absolute inset-0 flex items-end justify-center bg-transparent pb-3 opacity-0 transition-opacity hover:opacity-100">
            <span className="flex items-center gap-1.5 rounded-full bg-foreground/80 px-3 py-1 text-[11px] text-background shadow"><MousePointerClick className="size-3.5" />{t('Clique para usar a página')}</span>
          </div>
        )}
      </div>
      {local && <div className="border-t border-border/60 px-3 py-1 text-[10px] text-muted-foreground">{t('Endereço local: só abre no navegador deste computador.')}</div>}
      <Lados cor={COR_PAGINA} />
    </div>
  )
})

/** Traço do lápis: pontos em 0..1, então o desenho estica junto com a caixa. */
export function caminhoDoTraco(pontos: [number, number][], escala = 1000) {
  if (!pontos.length) return ''
  const p = pontos.map(([x, y]) => [x * escala, y * escala])
  if (p.length < 3) return `M${p[0][0]},${p[0][1]} ${p.map(([x, y]) => `L${x},${y}`).join(' ')}`
  let d = `M${p[0][0]},${p[0][1]}`
  for (let i = 1; i < p.length - 1; i++) {
    const mx = (p[i][0] + p[i + 1][0]) / 2
    const my = (p[i][1] + p[i + 1][1]) / 2
    d += ` Q${p[i][0]},${p[i][1]} ${mx},${my}`
  }
  const u = p[p.length - 1]
  return `${d} L${u[0]},${u[1]}`
}

export const NoDesenho = memo(function NoDesenho({ id, data, selected }: NodeProps<Node<DadosForma>>) {
  const { f } = data
  return (
    <div className={cn('h-full w-full', selected && 'outline outline-1 outline-dashed outline-selecao')}>
      <Redimensionar id={id} visivel={selected} minW={4} minH={4} />
      <svg viewBox="0 0 1000 1000" preserveAspectRatio="none" className="h-full w-full overflow-visible">
        <path d={caminhoDoTraco(f.pontos || [])} fill="none" stroke={f.cor || 'var(--foreground)'} strokeWidth={f.espessura || 3} strokeOpacity={(f.opacidade ?? 100) / 100}
          strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
      </svg>
    </div>
  )
})

export const tiposDeNo = {
  terminal: NoTerminal, sessao: NoSessao, subagente: NoSubagente, nota: NoNota, checklist: NoChecklist,
  frame: NoFrame, retangulo: NoRetangulo, texto: NoTexto, imagem: NoImagem, desenho: NoDesenho, video: NoVideo, pagina: NoPagina,
}
