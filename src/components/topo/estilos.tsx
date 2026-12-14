// Os estilos do topo da Colmeia. Cada aparelho escolhe o seu em Configurações > Aparência (fica no localStorage).
import { useEffect, useState, type CSSProperties, type KeyboardEvent as TeclaReact, type ReactNode } from 'react'
import { motion } from 'motion/react'
import { Bot, Check, ChevronDown, CircleCheck, Folder, Funnel, Hand, ListChecks, Moon, Search, Settings, Sun, TriangleAlert, Users, X, type LucideIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Popover, PopoverAnchor, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { TabsList, TabsTrigger } from '@/components/ui/tabs'
import { AgenteBadge, TagPlano } from '@/components/painel/comum'
import { AGENTES, mistura, opaco } from '@/lib/formato'
import { t, tj } from '@/lib/idioma'
import { cn } from '@/lib/utils'
import { usePreferencia } from '@/lib/ajustes'
import { PREF_ATALHOS, mapaDeAtalhos, teclaDe, type Salvos } from '@/lib/atalhos'
import type { Agente } from '@/lib/tipos'
import {
  ABAS, AnelPlano, Atencao, BarraPlano, BotaoAtualizar, BotaoConfig, BotaoTema, Contagem, Filtros, Marca, NOME_ABA, PontoTrabalhando, PontoVivo, TextoConexao,
  dicaConexao, dicaPlano, hora, resumoAtencao, type EstadoAgente, type NoAr, type Topo as DadosTopo,
} from './pecas'

export type Estilo = 'classico' | 'comando' | 'trilho' | 'duas' | 'pilula' | 'sala'
export const ESTILOS: { id: Estilo; nome: string; ideia: string }[] = [
  { id: 'classico', get nome() { return t('Clássico') }, get ideia() { return t('Uma linha com as abas, o aviso de quem trabalha e de quem espera você, os filtros e o plano.') } },
  { id: 'comando', get nome() { return t('Barra de comando') }, get ideia() { return t('Uma barra no meio (ou Ctrl+K) para ir a qualquer aba, filtrar e trocar o tema.') } },
  { id: 'trilho', get nome() { return t('Trilho lateral') }, get ideia() { return t('As abas numa coluna à esquerda; o Canvas ganha a altura toda.') } },
  { id: 'duas', get nome() { return t('Duas linhas') }, get ideia() { return t('Uma faixa fina embaixo mostra ao vivo quem trabalha, quem espera você e o plano.') } },
  { id: 'pilula', get nome() { return t('Pílula flutuante') }, get ideia() { return t('Sem barra: três pílulas soltas; o estado, o tema e as configurações ficam num menu.') } },
  { id: 'sala', get nome() { return t('Sala de controle') }, get ideia() { return t('Cada agente aberto vira uma bolinha no topo, girando quando trabalha e âmbar quando espera.') } },
]
export function lerEstilo(): Estilo {
  try { const e = localStorage.getItem('painel-topo'); return ESTILOS.some((x) => x.id === e) ? (e as Estilo) : 'classico' } catch { return 'classico' }
}

/** Onde fica o canvas (fixo) e o recuo da página em cada estilo. */
export const LAYOUT: Record<Estilo, { canvas: string; pagina: string }> = {
  classico: { canvas: 'inset-x-0 top-12', pagina: '' },
  comando: { canvas: 'inset-x-0 top-12', pagina: '' },
  trilho: { canvas: 'top-0 right-0 left-14 xl:left-56', pagina: 'pl-14 xl:pl-56' },
  duas: { canvas: 'inset-x-0 top-[85px]', pagina: '' },
  // as pílulas flutuam sobre a página e o canvas, sem faixa atrás; os botões do alto do canvas descem (index.css)
  pilula: { canvas: 'inset-x-0 top-0 topo-flutuante', pagina: 'pt-12' },
  sala: { canvas: 'inset-x-0 top-14', pagina: '' },
}

const ESPERA = 'var(--espera)'
const corEspera = { color: ESPERA, background: mistura(ESPERA, 14) }

export function Topo({ estilo, tp }: { estilo: Estilo; tp: DadosTopo }) {
  const Componente = { classico: Classico, comando: Comando, trilho: Trilho, duas: DuasLinhas, pilula: Pilula, sala: Sala }[estilo]
  return <Componente tp={tp} />
}

// ---------------------------------------------------------------- Clássico (o de antes)
function Classico({ tp }: { tp: DadosTopo }) {
  return (
    <header className="sticky top-0 z-30 h-12 border-b border-border/60 bg-background/80 backdrop-blur">
      <div className={cn('mx-auto flex h-full items-center gap-2 px-3 sm:px-5', tp.aba !== 'canvas' && 'max-w-[1480px]')}>
        <div className="flex shrink-0 items-center gap-2 pr-1" title={dicaConexao(tp)}>
          <Marca />
          <h1 className="text-sm font-semibold max-w-40 truncate tracking-tight">{tp.nome}</h1>
          <PontoVivo conectado={tp.conectado} />
          <span className="hidden text-xs text-muted-foreground lg:inline"><TextoConexao tp={tp} /></span>
        </div>
        <TabsList variant="line" className="h-full min-w-0 overflow-x-auto overflow-y-hidden">
          {ABAS.map((a) => <TabsTrigger key={a.id} value={a.id}><a.Icone />{a.rotulo}<Contagem n={tp.contagem(a.id)} /></TabsTrigger>)}
        </TabsList>
        <Atencao tp={tp} className="hidden sm:flex" />
        <div className="ml-auto flex shrink-0 items-center gap-1">
          {tp.comFiltro && <Filtros tp={tp} className="hidden md:flex" />}
          {tp.plano && (
            <span className="hidden items-center gap-2 px-2 text-xs text-muted-foreground xl:flex" title={dicaPlano(tp.plano)}>
              {t('Plano')}<TagPlano tipo={tp.tipoPlano} /><BarraPlano pct={tp.plano.pct} /><span className="tabular-nums">{Math.round(tp.plano.pct)}%</span>
            </span>
          )}
          <BotaoTema tp={tp} />
          <BotaoConfig tp={tp} />
          <BotaoAtualizar tp={tp} />
        </div>
      </div>
    </header>
  )
}

// ---------------------------------------------------------------- Barra de comando
interface Comando { grupo: string; rotulo: string; Icone: LucideIcon; fazer: () => void; detalhe?: string; ativo?: boolean; cor?: string }
const semAcento = (s: string) => s.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase()

function Etiqueta({ children, tirar, cor }: { children: ReactNode; tirar: () => void; cor?: string }) {
  return (
    <span className="flex h-6 shrink-0 items-center gap-1 rounded-md bg-background pr-0.5 pl-2 text-xs text-foreground ring-1 ring-border" style={cor ? { color: cor } : undefined}>
      {children}
      <button type="button" onClick={tirar} className="grid size-5 place-items-center rounded text-muted-foreground hover:bg-muted hover:text-foreground" aria-label={t('Tirar filtro')}><X className="size-3" /></button>
    </span>
  )
}

function Comando({ tp }: { tp: DadosTopo }) {
  const [aberto, setAberto] = useState(false)
  const [busca, setBusca] = useState('')
  const [marcado, setMarcado] = useState(0)
  // Ctrl+K, ou a tecla trocada em Configurações > Atalhos
  const [atalhosSalvos] = usePreferencia<Salvos>(PREF_ATALHOS, {})
  const atalho = mapaDeAtalhos(atalhosSalvos).comando
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      if (teclaDe(e) !== atalho) return
      // dentro de um terminal ou campo de texto o Ctrl+K é de quem está lá (no terminal, apaga até o fim da linha)
      if ((e.target as HTMLElement | null)?.closest?.('.xterm, input, textarea, [contenteditable="true"]')) return
      e.preventDefault()
      setAberto((a) => !a)
    }
    addEventListener('keydown', tecla)
    return () => removeEventListener('keydown', tecla)
  }, [atalho])
  const comandos: Comando[] = [
    ...ABAS.map((a) => ({ grupo: t('Ir para'), rotulo: a.rotulo, Icone: a.Icone, fazer: () => tp.setAba(a.id), detalhe: tp.contagem(a.id) ? String(tp.contagem(a.id)) : undefined, ativo: tp.aba === a.id })),
    { grupo: t('Ir para'), rotulo: t('Configurações'), Icone: Settings, fazer: () => tp.setAba('config'), ativo: tp.aba === 'config' },
    ...(tp.comFiltro ? [
      { grupo: t('Filtrar'), rotulo: t('Todos agentes'), Icone: Users, fazer: () => tp.setAgente('todos'), ativo: tp.agente === 'todos' },
      ...(['claude', 'codex'] as const).map((a) => ({ grupo: t('Filtrar'), rotulo: t('Só {agente}', { agente: AGENTES[a].rotulo }), Icone: Bot, cor: AGENTES[a].cor, fazer: () => tp.setAgente(a), ativo: tp.agente === a })),
      { grupo: t('Filtrar'), rotulo: t('Todos projetos'), Icone: Folder, fazer: () => tp.setProjeto('todos'), ativo: tp.projeto === 'todos' },
      ...tp.projetos.map((x) => ({ grupo: t('Filtrar'), rotulo: t('Projeto {projeto}', { projeto: x }), Icone: Folder, fazer: () => tp.setProjeto(x), ativo: tp.projeto === x })),
    ] : []),
    ...(tp.esperando ? [{ grupo: t('Fazer'), rotulo: t('Ver quem espera você'), Icone: TriangleAlert, cor: ESPERA, detalhe: String(tp.esperando), fazer: () => tp.setAba('canvas') }] : []),
    { grupo: t('Fazer'), rotulo: tp.tema === 'dark' ? t('Tema claro') : t('Tema escuro'), Icone: tp.tema === 'dark' ? Sun : Moon, fazer: tp.trocarTema },
  ]
  const q = semAcento(busca.trim())
  const lista = q ? comandos.filter((c) => semAcento(`${c.grupo} ${c.rotulo}`).includes(q)) : comandos
  const grupos = [...new Set(lista.map((c) => c.grupo))]
  const rodar = (c?: Comando) => { if (!c) return; c.fazer(); setAberto(false); setBusca(''); setMarcado(0) }
  const teclas = (e: TeclaReact) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setMarcado((i) => Math.min(lista.length - 1, i + 1)) }
    if (e.key === 'ArrowUp') { e.preventDefault(); setMarcado((i) => Math.max(0, i - 1)) }
    if (e.key === 'Enter') rodar(lista[marcado])
  }
  const etiquetas = tp.comFiltro && tp.filtrando
  return (
    <header className="sticky top-0 z-30 flex h-12 items-center gap-3 border-b border-border/60 bg-background/80 px-3 backdrop-blur sm:px-5">
      <div className="flex shrink-0 items-center gap-2" title={dicaConexao(tp)}>
        <Marca />
        <h1 className="hidden text-sm font-semibold max-w-40 truncate tracking-tight sm:block">{tp.nome}</h1>
        <PontoVivo conectado={tp.conectado} />
      </div>
      <nav className="flex shrink-0 items-center rounded-lg bg-muted p-[3px]">
        {ABAS.map((a) => (
          <button key={a.id} type="button" onClick={() => tp.setAba(a.id)} title={a.rotulo} aria-pressed={tp.aba === a.id}
            className={cn('flex h-7 items-center gap-1.5 rounded-md px-2 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground',
              tp.aba === a.id && 'bg-background text-foreground shadow-sm dark:bg-input/40')}>
            <a.Icone className="size-4" /><span className="hidden lg:inline">{a.rotulo}</span>
            <Contagem n={tp.contagem(a.id)} className={cn('hidden sm:inline', tp.aba === a.id ? 'bg-muted' : 'bg-background/60')} />
          </button>
        ))}
      </nav>
      <Popover open={aberto} onOpenChange={(v) => { setAberto(v); if (!v) setBusca('') }}>
        <PopoverAnchor asChild>
          <div className="mx-auto flex h-8 max-w-lg min-w-0 flex-1 items-center gap-1.5 rounded-lg border border-input bg-muted/40 pr-1 pl-2.5 text-sm text-muted-foreground transition-colors hover:bg-muted/70 dark:bg-input/20">
            <button type="button" onClick={() => setAberto(true)} className="flex h-full min-w-0 flex-1 items-center gap-2 text-left outline-none" aria-label={t('Abrir a barra de comando')}>
              <Search className="size-4 shrink-0" />
              <span className="hidden truncate sm:inline">{etiquetas ? t('Filtro:') : t('Ir para, filtrar ou fazer…')}</span>
            </button>
            {etiquetas && tp.agente !== 'todos' && <Etiqueta cor={AGENTES[tp.agente].cor} tirar={() => tp.setAgente('todos')}>{AGENTES[tp.agente].rotulo}</Etiqueta>}
            {etiquetas && tp.projeto !== 'todos' && <Etiqueta tirar={() => tp.setProjeto('todos')}><span className="max-w-28 truncate">{tp.projeto}</span></Etiqueta>}
            <kbd className="hidden shrink-0 rounded border border-border bg-background px-1.5 font-mono text-[10px] leading-5 md:block">{atalho.replaceAll('+', ' ')}</kbd>
          </div>
        </PopoverAnchor>
        <PopoverContent align="center" className="w-(--radix-popover-trigger-width) min-w-80 gap-0 p-0">
          <div className="flex items-center gap-2 border-b border-border px-3">
            <Search className="size-4 text-muted-foreground" />
            <input autoFocus value={busca} onChange={(e) => { setBusca(e.target.value); setMarcado(0) }} onKeyDown={teclas}
              placeholder={t('Digite: canvas, claude, tema…')} className="h-10 flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground" />
          </div>
          <div className="max-h-80 overflow-y-auto p-1">
            {grupos.map((g) => (
              <div key={g}>
                <p className="px-2 pt-2 pb-1 text-[11px] text-muted-foreground">{g}</p>
                {lista.filter((c) => c.grupo === g).map((c) => {
                  const i = lista.indexOf(c)
                  return (
                    <button key={c.rotulo} type="button" onClick={() => rodar(c)} onMouseEnter={() => setMarcado(i)}
                      className={cn('flex h-8 w-full items-center gap-2.5 rounded-md px-2 text-left text-sm', i === marcado && 'bg-muted')}>
                      <c.Icone className="size-4 shrink-0 text-muted-foreground" style={c.cor ? { color: c.cor } : undefined} />
                      <span className="flex-1 truncate">{c.rotulo}</span>
                      {c.detalhe && <span className="text-xs text-muted-foreground tabular-nums">{c.detalhe}</span>}
                      {c.ativo && <Check className="size-3.5 text-muted-foreground" />}
                    </button>
                  )
                })}
              </div>
            ))}
            {lista.length === 0 && <p className="p-4 text-center text-sm text-muted-foreground">{t('Nada com “{busca}”.', { busca })}</p>}
          </div>
          <div className="flex items-center justify-between gap-3 border-t border-border px-3 py-2 text-[11px] text-muted-foreground">
            <span>{t('↑↓ escolher · Enter fazer · Esc fechar')}</span>
            <span className="flex items-center gap-1.5"><PontoVivo conectado={tp.conectado} /><TextoConexao tp={tp} /></span>
          </div>
        </PopoverContent>
      </Popover>
      <div className="flex shrink-0 items-center gap-1">
        <Atencao tp={tp} curta className="hidden sm:flex" />
        {tp.plano && (
          <span className="hidden items-center gap-1.5 px-1.5 text-xs text-muted-foreground sm:flex" title={dicaPlano(tp.plano)}>
            <AnelPlano pct={tp.plano.pct} /><span className="hidden xl:inline">{t('Plano')}</span><TagPlano tipo={tp.tipoPlano} className="hidden lg:inline-flex" />
          </span>
        )}
        <BotaoConfig tp={tp} />
        <BotaoAtualizar tp={tp} className="hidden xl:inline-flex" />
        <BotaoAtualizar tp={tp} soIcone className="xl:hidden" />
      </div>
    </header>
  )
}

// ---------------------------------------------------------------- Trilho lateral
function Trilho({ tp }: { tp: DadosTopo }) {
  const item = (id: string, rotulo: string, Icone: LucideIcon, n = 0) => {
    const ativo = tp.aba === id
    return (
      <button key={id} type="button" onClick={() => tp.setAba(id)} title={rotulo} aria-pressed={ativo}
        className={cn('relative flex h-9 w-full items-center justify-center gap-2.5 rounded-lg px-2.5 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted/60 hover:text-foreground xl:justify-start',
          ativo && 'bg-muted text-foreground hover:bg-muted')}>
        {ativo && <span className="absolute inset-y-2 -left-2 w-0.5 rounded-full bg-foreground" />}
        <span className="relative">
          <Icone className="size-4" />
          {n > 0 && <span className="absolute -top-1.5 -right-2.5 min-w-4 rounded-full bg-secondary px-1 text-center text-[9px] leading-4 font-semibold text-foreground tabular-nums ring-2 ring-card xl:hidden">{n}</span>}
        </span>
        <span className="hidden flex-1 text-left xl:inline">{rotulo}</span>
        <Contagem n={n} className="hidden xl:inline" />
      </button>
    )
  }
  return (
    <aside className="fixed inset-y-0 left-0 z-30 flex w-14 flex-col gap-3 overflow-y-auto border-r border-border/60 bg-card/50 px-2 py-3 backdrop-blur xl:w-56 xl:px-3">
      <div className="flex h-8 shrink-0 items-center justify-center gap-2 xl:justify-start xl:px-1" title={dicaConexao(tp)}>
        <span className="relative"><Marca className="size-6" /><span className="absolute -right-0.5 -bottom-0.5 flex rounded-full ring-2 ring-card xl:hidden"><PontoVivo conectado={tp.conectado} /></span></span>
        <h1 className="hidden text-sm font-semibold max-w-40 truncate tracking-tight xl:block">{tp.nome}</h1>
        <span className="hidden items-center gap-1.5 text-[11px] text-muted-foreground xl:ml-auto xl:flex"><PontoVivo conectado={tp.conectado} /><TextoConexao tp={tp} /></span>
      </div>
      <nav className="grid gap-0.5">{ABAS.map((a) => item(a.id, a.rotulo, a.Icone, tp.contagem(a.id)))}</nav>
      <div className="mt-auto grid gap-2.5">
        {(tp.trabalhando > 0 || tp.esperando > 0) && (
          <button type="button" onClick={() => tp.setAba('canvas')} title={resumoAtencao(tp)}
            className="grid justify-items-center gap-1.5 rounded-lg border border-border/70 py-2 text-xs transition-colors hover:bg-muted xl:justify-items-start xl:px-2.5">
            {tp.esperando > 0 && <span className="flex items-center gap-1.5 font-medium" style={{ color: ESPERA }}><TriangleAlert className="size-3.5" /><span className="tabular-nums">{tp.esperando}</span><span className="hidden xl:inline">{t('esperando você')}</span></span>}
            {tp.trabalhando > 0 && <span className="flex items-center gap-1.5 text-muted-foreground"><PontoTrabalhando /><span className="tabular-nums">{tp.trabalhando}</span><span className="hidden xl:inline">{t('trabalhando')}</span></span>}
          </button>
        )}
        {tp.plano && (
          <div title={dicaPlano(tp.plano)} className="grid justify-items-center xl:justify-items-stretch xl:px-1">
            <AnelPlano pct={tp.plano.pct} className="xl:hidden" />
            <div className="hidden gap-1.5 text-xs xl:grid">
              <div className="flex items-center justify-between gap-2 text-muted-foreground"><span className="flex items-center gap-1.5">{t('Plano do Claude')}<TagPlano tipo={tp.tipoPlano} /></span><span className="font-medium text-foreground tabular-nums">{Math.round(tp.plano.pct)}%</span></div>
              <BarraPlano pct={tp.plano.pct} className="w-full" />
              {tp.plano.renova && <span className="text-[11px] text-muted-foreground">{t('renova às {hora}', { hora: hora(tp.plano.renova) })}</span>}
            </div>
          </div>
        )}
        <BotaoAtualizar tp={tp} className="hidden w-full xl:inline-flex" />
        <BotaoAtualizar tp={tp} soIcone className="mx-auto xl:hidden" />
        <div className="flex flex-col items-center gap-0.5 border-t border-border/60 pt-2 xl:flex-row-reverse">
          {item('config', t('Configurações'), Settings)}
          <BotaoTema tp={tp} className="shrink-0" />
        </div>
      </div>
    </aside>
  )
}

/** No trilho, as páginas (menos o Canvas) ganham uma faixa com o nome da aba e os filtros. */
export function TituloTrilho({ tp }: { tp: DadosTopo }) {
  return (
    <div className="sticky top-0 z-20 border-b border-border/60 bg-background/80 backdrop-blur">
      <div className="mx-auto flex h-12 max-w-[1480px] items-center gap-3 px-4 sm:px-6">
        <h2 className="text-sm font-semibold">{NOME_ABA[tp.aba]}</h2>
        {tp.aba === 'vivo' && <span className="hidden text-xs text-muted-foreground sm:inline">{t('{n} sessões abertas', { n: tp.abertas })}</span>}
        {tp.comFiltro && <Filtros tp={tp} className="ml-auto" gatilho="w-auto max-w-40" />}
      </div>
    </div>
  )
}

// ---------------------------------------------------------------- Duas linhas
function BotaoEspera({ icone: Icone, children, onClick, className }: { icone: LucideIcon; children: ReactNode; onClick: () => void; className?: string }) {
  return (
    <button type="button" onClick={onClick} className={cn('flex h-6 shrink-0 items-center gap-1.5 rounded-md px-2 font-medium transition-opacity hover:opacity-80', className)} style={corEspera}>
      <Icone className="size-3.5" />{children}
    </button>
  )
}
const Divisor = () => <span className="mx-2 h-4 w-px shrink-0 bg-border" />

function DuasLinhas({ tp }: { tp: DadosTopo }) {
  return (
    <header className="sticky top-0 z-30 border-b border-border/60 bg-background/80 backdrop-blur">
      <div className="flex h-12 items-center gap-2 px-3 sm:px-5">
        <div className="flex shrink-0 items-center gap-2 pr-1"><Marca /><h1 className="hidden text-sm font-semibold max-w-40 truncate tracking-tight sm:block">{tp.nome}</h1></div>
        <TabsList variant="line" className="h-full min-w-0 overflow-x-auto overflow-y-hidden">
          {ABAS.map((a) => <TabsTrigger key={a.id} value={a.id}><a.Icone /><span className="hidden sm:inline">{a.rotulo}</span><Contagem n={tp.contagem(a.id)} /></TabsTrigger>)}
        </TabsList>
        <div className="ml-auto flex shrink-0 items-center gap-1">
          <BotaoAtualizar tp={tp} className="mr-1 hidden sm:inline-flex" />
          <BotaoAtualizar tp={tp} soIcone className="sm:hidden" />
          <BotaoTema tp={tp} />
          <BotaoConfig tp={tp} />
        </div>
      </div>
      <div className="flex h-9 items-center overflow-x-auto border-t border-border/60 bg-muted/40 px-3 text-xs whitespace-nowrap sm:px-5 dark:bg-muted/25">
        <span className="flex shrink-0 items-center gap-1.5" title={dicaConexao(tp)}>
          <PontoVivo conectado={tp.conectado} />{tp.conectado ? t('Ao vivo') : t('Reconectando')}
          {tp.conectado && <span className="hidden text-muted-foreground lg:inline">{tj('· atualizado {quando}', { quando: <TextoConexao tp={tp} /> })}</span>}
        </span>
        <Divisor />
        {tp.trabalhando > 0
          ? <button type="button" onClick={() => tp.setAba('canvas')} className="flex shrink-0 items-center gap-1.5 hover:underline"><PontoTrabalhando />{tj('{n} trabalhando', { n: <b className="font-medium tabular-nums">{tp.trabalhando}</b> })}</button>
          : <span className="shrink-0 text-muted-foreground">{t('Ninguém trabalhando')}</span>}
        <span className="w-3 shrink-0" />
        {tp.esperando > 0 ? (
          <span className="flex shrink-0 items-center gap-1.5">
            <BotaoEspera icone={TriangleAlert} onClick={() => tp.setAba('canvas')} className="xl:hidden">{t('{n} esperando você', { n: tp.esperando })}</BotaoEspera>
            {tp.pedindo > 0 && <BotaoEspera icone={Hand} onClick={() => tp.setAba('canvas')} className="hidden xl:flex">{t('{n} pedindo permissão', { n: tp.pedindo })}</BotaoEspera>}
            {tp.validar > 0 && <BotaoEspera icone={ListChecks} onClick={() => tp.setAba('vivo')} className="hidden xl:flex">{t('{n} para validar', { n: tp.validar })}</BotaoEspera>}
          </span>
        ) : <span className="flex shrink-0 items-center gap-1.5 text-muted-foreground"><CircleCheck className="size-3.5" />{t('Nada esperando você')}</span>}
        {tp.plano && (
          <>
            <Divisor />
            <span className="flex shrink-0 items-center gap-2" title={dicaPlano(tp.plano)}>
              <span className="text-muted-foreground">{t('Plano')}</span>
              <TagPlano tipo={tp.tipoPlano} />
              <BarraPlano pct={tp.plano.pct} className="w-20" />
              <span className="font-medium tabular-nums">{Math.round(tp.plano.pct)}%</span>
              {tp.plano.renova && <span className="hidden text-muted-foreground lg:inline">· {t('renova às {hora}', { hora: hora(tp.plano.renova) })}</span>}
            </span>
          </>
        )}
        {tp.comFiltro && (
          <span className="ml-auto flex shrink-0 items-center pl-4">
            <Funnel className="size-3.5 text-muted-foreground" />
            <Filtros tp={tp} gatilho="h-6 w-auto gap-1 px-2 text-xs data-[size=sm]:h-6" />
          </span>
        )}
      </div>
    </header>
  )
}

// ---------------------------------------------------------------- Pílula flutuante
const VIDRO = 'border border-border/70 bg-background/75 shadow-lg shadow-black/5 backdrop-blur-md dark:shadow-black/40'

function LinhaMenu({ icone: Icone, cor, children, onClick }: { icone: LucideIcon; cor?: string; children: ReactNode; onClick?: () => void }) {
  return (
    <button type="button" onClick={onClick} disabled={!onClick} className="flex h-8 w-full items-center gap-2.5 rounded-md px-2 text-left text-sm enabled:hover:bg-muted" style={cor ? { color: cor } : undefined}>
      <Icone className="size-4 shrink-0" />{children}
    </button>
  )
}

function Pilula({ tp }: { tp: DadosTopo }) {
  const [menu, setMenu] = useState(false)
  const ir = (a: string) => { tp.setAba(a); setMenu(false) }
  return (
    <div className="pointer-events-none fixed inset-x-0 top-0 z-30 grid grid-cols-[1fr_auto_1fr] items-start gap-2 p-2 sm:gap-3 sm:p-3">
      <div className={cn('pointer-events-auto flex h-10 items-center gap-2 justify-self-start rounded-full px-3', VIDRO)} title={dicaConexao(tp)}>
        <Marca className="size-[18px]" /><h1 className="hidden text-sm font-semibold max-w-40 truncate tracking-tight sm:block">{tp.nome}</h1><PontoVivo conectado={tp.conectado} />
      </div>
      <nav className={cn('pointer-events-auto flex h-10 items-center gap-0.5 rounded-full p-1', VIDRO)}>
        {ABAS.map((a) => {
          const ativo = tp.aba === a.id
          const n = tp.contagem(a.id)
          return (
            <button key={a.id} type="button" onClick={() => tp.setAba(a.id)} title={a.rotulo} aria-pressed={ativo}
              className={cn('relative flex h-8 items-center rounded-full px-2.5 text-sm font-medium transition-colors sm:px-3', ativo ? 'text-background' : 'text-muted-foreground hover:text-foreground')}>
              {ativo && <motion.span layoutId="topo-pilula-ativa" className="absolute inset-0 rounded-full bg-foreground" transition={{ type: 'spring', bounce: 0.2, duration: 0.4 }} />}
              <span className="relative flex items-center gap-1.5">
                <a.Icone className="size-4" /><span className="hidden md:inline">{a.rotulo}</span>
                {n > 0 && <span className="hidden text-[11px] tabular-nums opacity-60 sm:inline">{n}</span>}
              </span>
            </button>
          )
        })}
        {tp.comFiltro && (
          <>
            <span className="mx-1 hidden h-5 w-px bg-border sm:block" />
            <Popover>
              <PopoverTrigger asChild>
                <button type="button" title={t('Filtrar')} aria-label={t('Filtrar')} className="relative hidden size-8 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground aria-expanded:bg-muted sm:grid">
                  <Funnel className="size-4" />
                  {tp.filtrando && <span className="absolute top-1.5 right-1.5 size-1.5 rounded-full" style={{ background: 'var(--selecao)' }} />}
                </button>
              </PopoverTrigger>
              <PopoverContent align="center" sideOffset={10} className="w-64">
                <p className="text-xs text-muted-foreground">{t('Filtrar {aba}', { aba: NOME_ABA[tp.aba] })}</p>
                <Filtros tp={tp} className="flex-col items-stretch gap-1.5" gatilho="w-full border border-input bg-transparent" />
                {tp.filtrando && <Button variant="ghost" size="sm" onClick={() => { tp.setAgente('todos'); tp.setProjeto('todos') }}>{t('Tirar os filtros')}</Button>}
              </PopoverContent>
            </Popover>
          </>
        )}
      </nav>
      <Popover open={menu} onOpenChange={setMenu}>
        <PopoverTrigger asChild>
          <button type="button" aria-label={t('Estado e ajustes')} title={resumoAtencao(tp) || t('Estado e ajustes')}
            className={cn('pointer-events-auto flex h-10 items-center gap-2 justify-self-end rounded-full pr-2.5 pl-1.5 transition-colors hover:bg-muted', VIDRO)}>
            {tp.esperando > 0 && <span className="flex h-7 items-center gap-1 rounded-full px-2 text-xs font-semibold tabular-nums" style={corEspera}><TriangleAlert className="size-3.5" />{tp.esperando}</span>}
            {tp.trabalhando > 0 && <span className={cn('hidden items-center gap-1.5 text-xs tabular-nums sm:flex', !tp.esperando && 'pl-1.5')}><PontoTrabalhando />{tp.trabalhando}</span>}
            {tp.plano && <AnelPlano pct={tp.plano.pct} tamanho={26} />}
            {tp.atualizacao && <span className="size-2 rounded-full" style={{ background: 'var(--selecao)' }} title={t('Tem atualização')} />}
            <ChevronDown className="size-3.5 text-muted-foreground" />
          </button>
        </PopoverTrigger>
        <PopoverContent align="end" sideOffset={8} className="w-80 gap-0 p-0">
          <div className="flex items-center gap-2 border-b border-border px-3 py-2.5 text-sm">
            <Marca className="size-4" /><span className="max-w-40 truncate font-medium">{tp.nome}</span>
            <span className="ml-auto flex items-center gap-1.5 text-xs text-muted-foreground"><PontoVivo conectado={tp.conectado} />{tp.conectado ? tj('ao vivo · {quando}', { quando: <TextoConexao tp={tp} /> }) : t('reconectando')}</span>
          </div>
          <div className="grid gap-0.5 p-1.5">
            {tp.pedindo > 0 && <LinhaMenu icone={Hand} cor={ESPERA} onClick={() => ir('canvas')}>{t('{n} pedindo permissão', { n: tp.pedindo })}</LinhaMenu>}
            {tp.validar > 0 && <LinhaMenu icone={ListChecks} cor={ESPERA} onClick={() => ir('vivo')}>{t('{n} para validar', { n: tp.validar })}</LinhaMenu>}
            {!tp.esperando && <LinhaMenu icone={CircleCheck}>{t('Nada esperando você')}</LinhaMenu>}
            <div className="flex h-8 items-center gap-2.5 px-2 text-sm text-muted-foreground">
              <span className="grid size-4 place-items-center"><PontoTrabalhando /></span>{tp.trabalhando ? t('{n} trabalhando', { n: tp.trabalhando }) : t('Ninguém trabalhando')}
              <Button variant="outline" size="xs" className="ml-auto" onClick={() => ir('canvas')}>{t('Ver no canvas')}</Button>
            </div>
          </div>
          {tp.plano && (
            <div className="grid gap-1.5 border-t border-border px-3 py-2.5 text-xs" title={dicaPlano(tp.plano)}>
              <div className="flex items-center justify-between gap-2"><span className="flex items-center gap-1.5 text-muted-foreground">{t('Plano do Claude')}<TagPlano tipo={tp.tipoPlano} /></span><span className="font-medium tabular-nums">{Math.round(tp.plano.pct)}%</span></div>
              <BarraPlano pct={tp.plano.pct} className="h-2 w-full" />
              {tp.plano.renova && <span className="text-muted-foreground">{t('renova às {hora}', { hora: hora(tp.plano.renova) })}</span>}
            </div>
          )}
          {tp.atualizacao && (
            <div className="flex items-center gap-3 border-t border-border px-3 py-2.5 text-xs">
              <span className="flex-1 text-muted-foreground">{tp.atualizacao.atras === 1 ? t('1 atualização no GitHub: {titulo}', { titulo: tp.atualizacao.titulo }) : t('{n} atualizações no GitHub: {titulo}', { n: tp.atualizacao.atras, titulo: tp.atualizacao.titulo })}</span>
              <BotaoAtualizar tp={tp} />
            </div>
          )}
          {tp.comFiltro && (
            <div className="grid gap-1 border-t border-border p-1.5 sm:hidden">
              <Filtros tp={tp} className="flex-col items-stretch" gatilho="w-full" />
            </div>
          )}
          <div className="grid grid-cols-2 gap-1 border-t border-border p-1.5">
            <Button variant="ghost" size="sm" className="justify-start" onClick={tp.trocarTema}>{tp.tema === 'dark' ? <Sun /> : <Moon />}{tp.tema === 'dark' ? t('Tema claro') : t('Tema escuro')}</Button>
            <Button variant="ghost" size="sm" className="justify-start" onClick={() => ir('config')}><Settings />{t('Configurações')}</Button>
          </div>
        </PopoverContent>
      </Popover>
    </div>
  )
}

// ---------------------------------------------------------------- Sala de controle
const COR_ESTADO: Record<EstadoAgente, string> = { esperando: ESPERA, trabalhando: 'var(--ok)', parada: 'var(--fechada)' }
const ROTULO_ESTADO: Record<EstadoAgente, string> = {
  get esperando() { return t('Esperando você') }, get trabalhando() { return t('Trabalhando') }, get parada() { return t('Parada') },
}

function Bolinha({ s, tp, apagada, className }: { s: NoAr; tp: DadosTopo; apagada: boolean; className?: string }) {
  const cor = AGENTES[s.agente].cor
  return (
    <Popover>
      <PopoverTrigger asChild>
        <button type="button" title={`${s.titulo} · ${ROTULO_ESTADO[s.estado]}`} aria-label={`${s.titulo}: ${ROTULO_ESTADO[s.estado]}`}
          className={cn('anel-sub relative grid size-7 shrink-0 place-items-center rounded-full text-[11px] font-semibold transition-opacity', s.estado === 'trabalhando' && 'girando', apagada && 'opacity-25', className)}
          style={{ '--cor-anel': COR_ESTADO[s.estado], color: cor, background: opaco(cor, 20, 'var(--background)') } as CSSProperties}>
          {s.titulo.trim()[0]?.toUpperCase()}
          {s.estado === 'esperando' && <span className="absolute -top-1 -right-1 flex rounded-full ring-2 ring-background"><span className="ponto-vivo size-2 rounded-full" style={{ color: ESPERA, background: ESPERA }} /></span>}
        </button>
      </PopoverTrigger>
      <PopoverContent align="center" sideOffset={8} className="w-64">
        <div className="flex items-center gap-2">
          <AgenteBadge agente={s.agente} />
          <span className="text-xs font-medium" style={{ color: COR_ESTADO[s.estado] }}>{ROTULO_ESTADO[s.estado]}</span>
        </div>
        <p className="leading-snug font-medium break-words">{s.titulo}</p>
        <p className="text-xs break-words text-muted-foreground">{s.projeto}{s.motivo && ` · ${s.motivo}`}</p>
        <Button size="sm" variant="outline" onClick={() => tp.setAba('canvas')}>{t('Ir para o canvas')}</Button>
      </PopoverContent>
    </Popover>
  )
}

function Mais({ resto, tp, className }: { resto: NoAr[]; tp: DadosTopo; className?: string }) {
  if (!resto.length) return null
  return (
    <Popover>
      <PopoverTrigger asChild>
        <button type="button" className={cn('h-6 shrink-0 rounded-full bg-muted px-1.5 text-[11px] font-medium text-muted-foreground tabular-nums hover:text-foreground', className)}>+{resto.length}</button>
      </PopoverTrigger>
      <PopoverContent align="center" sideOffset={8} className="w-64 gap-0.5 p-1.5">
        {resto.map((s) => (
          <button key={s.id} type="button" onClick={() => tp.setAba('canvas')} className="flex h-8 items-center gap-2 rounded-md px-2 text-left text-sm hover:bg-muted">
            <span className="size-2 shrink-0 rounded-full" style={{ background: COR_ESTADO[s.estado] }} /><span className="flex-1 truncate">{s.titulo}</span>
          </button>
        ))}
      </PopoverContent>
    </Popover>
  )
}

function Sala({ tp }: { tp: DadosTopo }) {
  const grupos = (['claude', 'codex'] as Agente[]).map((a) => ({ a, lista: tp.noAr.filter((s) => s.agente === a) })).filter((g) => g.lista.length)
  const POUCOS = 2, MUITOS = 6 // bolinhas por agente abaixo e acima de 1280 px
  return (
    <header className="sticky top-0 z-30 flex h-14 items-center gap-2 border-b border-border/60 bg-background/80 px-3 backdrop-blur sm:px-5">
      <div className="flex shrink-0 items-center gap-2" title={dicaConexao(tp)}>
        <Marca /><h1 className="hidden text-sm font-semibold max-w-40 truncate tracking-tight lg:block">{tp.nome}</h1><PontoVivo conectado={tp.conectado} />
      </div>
      <nav className="flex shrink-0 items-center gap-0.5">
        {ABAS.map((a) => (
          <button key={a.id} type="button" onClick={() => tp.setAba(a.id)} title={a.rotulo} aria-pressed={tp.aba === a.id}
            className={cn('flex h-8 items-center gap-1.5 rounded-lg px-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted/60 hover:text-foreground', tp.aba === a.id && 'bg-muted text-foreground hover:bg-muted')}>
            <a.Icone className="size-4" /><span className="hidden 2xl:inline">{a.rotulo}</span><Contagem n={tp.contagem(a.id)} className={cn('hidden sm:inline', tp.aba === a.id && 'bg-background/60')} />
          </button>
        ))}
      </nav>
      <div className="flex h-10 min-w-0 flex-1 items-center gap-2 overflow-hidden rounded-xl border border-border/60 bg-muted/30 px-1.5" title={resumoAtencao(tp)}>
        {tp.esperando > 0 && (
          <button type="button" onClick={() => tp.setAba('canvas')} className="flex h-7 shrink-0 items-center gap-1.5 rounded-lg px-2 text-xs font-semibold tabular-nums transition-opacity hover:opacity-80" style={corEspera}>
            <TriangleAlert className="size-3.5" />{tp.esperando}<span className="hidden xl:inline">{t('esperando você')}</span>
          </button>
        )}
        {grupos.map(({ a, lista }) => {
          const ag = AGENTES[a]
          const so = tp.agente === a
          return (
            <div key={a} className="flex shrink-0 items-center gap-1.5">
              <button type="button" disabled={!tp.comFiltro} onClick={() => tp.setAgente(so ? 'todos' : a)} aria-pressed={so}
                title={tp.comFiltro ? (so ? t('Mostrar todos os agentes') : t('Mostrar só {agente}', { agente: ag.rotulo })) : undefined}
                className="h-6 rounded-md px-1 text-[10px] font-semibold tracking-wide uppercase transition-colors enabled:hover:bg-muted"
                style={{ color: ag.cor, ...(so && tp.comFiltro ? { background: mistura(ag.cor, 14), boxShadow: `inset 0 0 0 1px ${mistura(ag.cor, 35)}` } : {}) }}>
                {ag.rotulo}
              </button>
              {lista.map((s, i) => (
                <Bolinha key={s.id} s={s} tp={tp} apagada={tp.comFiltro && !tp.passa(s.agente, s.projeto)}
                  className={i >= MUITOS ? 'hidden' : i >= POUCOS ? 'hidden xl:grid' : undefined} />
              ))}
              <Mais resto={lista.slice(POUCOS)} tp={tp} className="xl:hidden" />
              <Mais resto={lista.slice(MUITOS)} tp={tp} className="hidden xl:block" />
            </div>
          )
        })}
        {!grupos.length && <span className="truncate px-2 text-xs text-muted-foreground">{t('Nenhum agente no ar')}</span>}
      </div>
      <div className="flex shrink-0 items-center gap-1">
        {tp.comFiltro && (
          <Select value={tp.projeto} onValueChange={tp.setProjeto}>
            <SelectTrigger size="sm" className="hidden max-w-44 border-none bg-transparent shadow-none sm:flex" aria-label={t('Projeto')} title={t('Projeto')}>
              <Folder className="size-4 text-muted-foreground" /><span className="hidden xl:inline"><SelectValue /></span>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="todos">{t('Todos projetos')}</SelectItem>
              {tp.projetos.map((x) => <SelectItem key={x} value={x}>{x}</SelectItem>)}
            </SelectContent>
          </Select>
        )}
        {tp.plano && (
          <span className="hidden items-center gap-2 px-1 text-xs sm:flex" title={dicaPlano(tp.plano)}>
            <AnelPlano pct={tp.plano.pct} tamanho={30} />
            <span className="hidden leading-tight xl:grid"><span className="flex items-center gap-1.5 text-muted-foreground">{t('Plano')}<TagPlano tipo={tp.tipoPlano} /></span>{tp.plano.renova && <span className="text-[11px] text-muted-foreground">{t('até {hora}', { hora: hora(tp.plano.renova) })}</span>}</span>
          </span>
        )}
        <BotaoTema tp={tp} className="hidden sm:inline-flex" />
        <BotaoConfig tp={tp} />
        <BotaoAtualizar tp={tp} className="hidden xl:inline-flex" />
        <BotaoAtualizar tp={tp} soIcone className="xl:hidden" />
      </div>
    </header>
  )
}
