import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { RotateCcw } from 'lucide-react'
import { cx, ESTADO, Lista, Marca, Palco, Ponto, Terminal, useReduzido, useRoteiro, useVisivel, type Estado, type Linha } from './pecas'

/* ---------- 1. Como funciona ---------- */

// fases: 0 nada · 1 menu · 2 abriu · 3 vai ao ponto · 4 arrasta · 5 ligado · 6 pede · 7 permitido · 8 fim
const DUR = [900, 1300, 1600, 900, 1100, 2100, 2600, 1900, 1700] as const
const PASSO_DA_FASE = [0, 0, 0, 1, 1, 1, 2, 2, 2]
const FASE_DO_PASSO = [2, 5, 6]
const CURSOR: [number, number][] = [[600, 300], [612, 271], [520, 360], [282, 236], [404, 196], [640, 420], [462, 344], [462, 344], [640, 420]]

const LINHAS: Linha[] = [
  { t: 'Claude pronto em loja-web', tom: 'meta' },
  { t: '> execute a checklist "Frete"', tom: 'pedido' },
  { t: '● Separando o cálculo do frete' },
  { t: '  ⎿ checklist: 1 de 3', tom: 'meta' },
  { t: '✓ Permitido. Editando frete.ts', tom: 'ok' },
  { t: '  ⎿ 12 testes passaram', tom: 'ok' },
]
const N_LINHAS = [0, 0, 1, 1, 1, 4, 4, 6, 6]
const estadoDaFase = (f: number): Estado => (f === 6 ? 'esperando' : f === 8 ? 'parada' : 'trabalhando')
const itensDaFase = (f: number) => [
  { t: 'Separar o frete', feito: f >= 5 },
  { t: 'Rodar os testes', feito: f >= 7 },
  { t: 'Conferir no celular', validar: true },
]

const PASSOS = [
  ['Abra um Claude ou Codex', 'Botão direito no canvas e escolha o agente. É um terminal de verdade.'],
  ['Arraste e ligue', 'Do ponto da nota ou da checklist até o terminal, como no n8n.'],
  ['Responda no âmbar', 'Quando o agente pede algo, o terminal acende e o topo avisa.'],
] as const

function Cursor({ x, y, clicou }: { x: number; y: number; clicou: boolean }) {
  return (
    <div className="pointer-events-none absolute top-0 left-0 z-20 transition-transform duration-[900ms] ease-suave" style={{ transform: `translate(${x}px, ${y}px)` }}>
      <svg width="26" height="26" viewBox="0 0 26 26" className="drop-shadow-[0_4px_6px_#0009]" aria-hidden>
        <path d="M3 2 L3 21 L8.5 16.2 L12.2 24 L15.6 22.4 L12 14.8 L19.5 14.6 Z" fill="var(--color-fg)" stroke="var(--color-ink)" strokeWidth="1.5" strokeLinejoin="round" />
      </svg>
      {clicou && <span key={`${x}-${y}`} className="ping" style={{ left: 4, top: 4 }} />}
    </div>
  )
}

function TopoDoApp({ estado }: { estado: Estado | null }) {
  return (
    <div className="flex h-11 items-center gap-1 border-b border-line bg-surface px-3 text-[12.5px]">
      <Marca className="mr-1 size-4" />
      <span className="mr-3 font-semibold">Colmeia</span>
      {['Ao vivo', 'Canvas', 'Uso', 'Histórico'].map((a) => (
        <span key={a} className={cx('rounded-md px-2.5 py-1', a === 'Canvas' ? 'bg-well text-fg' : 'text-soft')}>{a}</span>
      ))}
      <span className="ml-auto flex items-center gap-1.5 font-mono text-[11.5px]" style={{ color: estado ? ESTADO[estado].cor : 'var(--color-soft)' }}>
        {estado === 'esperando' ? <><Ponto estado="esperando" />1 esperando você</> : estado === 'trabalhando' ? <><Ponto estado="trabalhando" />1 trabalhando</> : 'Nada esperando você'}
      </span>
    </div>
  )
}

function DemoCanvas({ fase, auto }: { fase: number; auto: boolean }) {
  const terminal = fase >= 2
  const estado = estadoDaFase(fase)
  const [x, y] = CURSOR[fase]
  return (
    <div className="absolute inset-0 overflow-hidden rounded-[22px] bg-ink text-fg shadow-[0_50px_90px_-40px_#3a1400a6] ring-1 ring-ink/40">
      <TopoDoApp estado={terminal ? estado : null} />
      <div className="pontos absolute inset-x-0 top-11 bottom-0">
        <Lista titulo="Checklist · Frete" itens={itensDaFase(fase)} className="absolute top-[110px] left-12 w-[230px]" />
        <svg className="pointer-events-none absolute inset-0" width="960" height="430" aria-hidden>
          {fase >= 3 && <circle cx="282" cy="160" r="5" fill="var(--color-ink)" stroke="var(--color-lista)" strokeWidth="2" />}
          {fase >= 4 && (
            <>
              <path d="M282 160 C 340 160, 350 120, 410 120" fill="none" stroke="oklch(1 0 0 / 45%)" strokeWidth="2" strokeDasharray="200" className={cx(fase === 4 && auto && 'desenha')} />
              <circle cx="410" cy="120" r="5" fill="var(--color-ink)" stroke="oklch(1 0 0 / 60%)" strokeWidth="2" />
            </>
          )}
        </svg>
        {terminal && (
          <Terminal
            agente="claude" titulo="Novo aqui" projeto="loja-web" estado={estado} linhas={LINHAS.slice(0, N_LINHAS[fase])} digitando={auto}
            pergunta={fase === 6 ? 'Editar src/checkout/frete.ts?' : undefined}
            className="surge absolute top-[60px] left-[410px] w-[380px]"
          />
        )}
        {fase === 1 && (
          <div className="surge absolute top-[214px] left-[600px] w-[190px] rounded-xl bg-raised p-1.5 text-[12.5px] shadow-[0_18px_30px_-14px_#000] ring-1 ring-line">
            {[['Claude', 'var(--color-claude)'], ['Codex', 'var(--color-codex)'], ['PowerShell', 'var(--color-soft)'], ['Janela do Git', 'var(--color-git)'], ['PuTTY', 'var(--color-soft)'], ['Nota', 'var(--color-nota)'], ['Checklist', 'var(--color-lista)']].map(([n, c], i) => (
              <div key={n} className={cx('flex items-center gap-2 rounded-md px-2 py-1', i === 0 && 'bg-well')}>
                <span className="size-2 rounded-full" style={{ background: c }} />{n}
              </div>
            ))}
          </div>
        )}
      </div>
      {auto && <Cursor x={x} y={y} clicou={fase === 2 || fase === 7} />}
    </div>
  )
}

/** No celular: sem cursor, a checklist ligada ao terminal, com o mesmo roteiro. */
function DemoEmPe({ fase, auto }: { fase: number; auto: boolean }) {
  const estado = estadoDaFase(fase)
  return (
    <div className="overflow-hidden rounded-[22px] bg-ink pb-5 text-fg ring-1 ring-ink/40">
      <div className="flex h-10 items-center gap-2 border-b border-line bg-surface px-3 text-[12px]">
        <Marca className="size-4" /><span className="font-semibold">Colmeia</span>
        <span className="ml-auto font-mono text-[11px]" style={{ color: fase >= 2 ? ESTADO[estado].cor : 'var(--color-soft)' }}>
          {fase < 2 ? 'Nada esperando você' : estado === 'esperando' ? '1 esperando você' : estado === 'parada' ? 'Nada esperando você' : '1 trabalhando'}
        </span>
      </div>
      <div className="pontos flex flex-col items-center gap-0 px-4 pt-5">
        <Lista titulo="Checklist · Frete" itens={itensDaFase(fase)} className="w-full max-w-[300px]" />
        <span className={cx('h-7 w-0.5 transition-colors', fase >= 5 ? 'bg-fg/45' : 'bg-fg/10')} aria-hidden />
        {fase >= 2 ? (
          <Terminal
            agente="claude" titulo="Novo aqui" projeto="loja-web" estado={estado} linhas={LINHAS.slice(0, N_LINHAS[fase]).slice(-3)} digitando={auto}
            pergunta={fase === 6 ? 'Editar src/checkout/frete.ts?' : undefined} className="w-full"
          />
        ) : (
          <div className="grid h-[120px] w-full place-items-center rounded-[18px] text-[13px] text-soft ring-1 ring-fg/20 ring-dashed outline-dashed outline-1 outline-fg/25">
            Botão direito › Claude
          </div>
        )}
      </div>
    </div>
  )
}

export function ComoFunciona() {
  const reduzido = useReduzido()
  const ref = useRef<HTMLDivElement>(null)
  const visivel = useVisivel(ref, 0.4)
  const [manual, setManual] = useState(reduzido)
  const [fase, setFase] = useRoteiro(DUR, visivel && !manual, reduzido ? 7 : 0)
  const passo = PASSO_DA_FASE[fase]
  const auto = !manual
  return (
    <section id="como-funciona" aria-labelledby="t-como" className="faixa-cor bg-claude text-ink">
      <div className="mx-auto max-w-[1360px] px-4 py-[clamp(80px,10vw,144px)] lg:px-11">
        <div className="flex flex-col gap-10 lg:flex-row lg:items-end lg:justify-between">
          <h2 id="t-como" className="max-w-[9ch] text-h2 font-bold">Abra. Arraste. Responda.</h2>
          <ol className="grid gap-4 sm:grid-cols-3 lg:max-w-[780px] lg:flex-1">
            {PASSOS.map(([titulo, texto], i) => (
              <li key={titulo} className="adesivo rounded-[18px] bg-paper" style={{ '--r': `${[-1.6, 1.2, -0.8][i]}deg` } as CSSProperties}>
                <button
                  type="button"
                  aria-pressed={passo === i}
                  onClick={() => { setManual(true); setFase(FASE_DO_PASSO[i]) }}
                  className="flex h-full w-full flex-col gap-1.5 rounded-[18px] p-4 text-left"
                >
                  <span className="flex items-center gap-2.5 text-[16px] font-semibold">
                    <span className={cx('grid size-7 shrink-0 place-items-center rounded-full text-[13px] font-bold transition-colors duration-300', passo === i ? 'bg-ink text-claude' : 'bg-ink/12 text-ink')}>{i + 1}</span>
                    {titulo}
                  </span>
                  <span className="text-[14px] leading-snug text-ink/70">{texto}</span>
                </button>
              </li>
            ))}
          </ol>
        </div>

        <div ref={ref} className="relative mt-[clamp(44px,5vw,72px)]">
          <Palco largura={960} altura={474} max={1.25} className="hidden sm:block">
            <DemoCanvas fase={fase} auto={auto} />
          </Palco>
          <div className="sm:hidden"><DemoEmPe fase={fase} auto={auto} /></div>
          {manual && !reduzido && (
            <button type="button" onClick={() => { setFase(0); setManual(false) }} className="botao mx-auto mt-5 flex h-10 items-center gap-2 rounded-full bg-ink px-4 text-[14px] font-semibold text-fg">
              <RotateCcw className="size-4" aria-hidden /> Rodar de novo
            </button>
          )}
        </div>
      </div>
    </section>
  )
}

/* ---------- 2. O porquê: o agente que espera calado ---------- */

function fmtEspera(s: number) {
  const m = Math.floor(s / 60)
  return m ? `${m} min ${String(s % 60).padStart(2, '0')} s` : `${s} s`
}

function useDesdeQueAbriu(ativo: boolean) {
  const [t0] = useState(() => Date.now())
  const [s, setS] = useState(0)
  useEffect(() => {
    if (!ativo) return
    const tick = () => setS(Math.floor((Date.now() - t0) / 1000))
    tick()
    const i = setInterval(tick, 1000)
    return () => clearInterval(i)
  }, [ativo, t0])
  return s
}

const CASOS = [
  ['Pedindo permissão', 'O agente parou numa pergunta. No topo da Colmeia ele aparece em âmbar, e um clique leva até o terminal dele.', 'var(--color-espera)', -1.4],
  ['Tarefa para validar', 'Item de checklist com [validar] espera você conferir, e entra na conta de quem espera você.', 'var(--color-lista)', 1],
  ['Subagente sumido', 'Subagentes aparecem embaixo de quem os abriu e vão junto quando ele é movido no canvas.', 'var(--color-sub)', -0.6],
] as const

export function Insight() {
  const ref = useRef<HTMLDivElement>(null)
  const visivel = useVisivel(ref, 0.1)
  const s = useDesdeQueAbriu(visivel)
  return (
    <section ref={ref} aria-labelledby="t-porque" className="bg-ink">
      <div className="mx-auto max-w-[1360px] px-4 py-[clamp(80px,10vw,144px)] lg:px-11">
        <h2 id="t-porque" className="text-h2 font-bold">
          Pediu um teste. <span className="block text-espera">Ficou esperando você.</span>
        </h2>
        <div className="mt-[clamp(40px,4vw,64px)] grid items-center gap-12 lg:grid-cols-[1fr_1.05fr]">
          <div>
            <p className="max-w-[40ch] text-lede text-fg/75">
              Agente que para numa pergunta não faz barulho. Ele fica lá, parado, até você voltar na aba certa.
            </p>
            <p className="mt-6 max-w-[42ch] text-[16px] leading-relaxed text-fg/75">
              Esta página está aberta há <strong className="font-mono font-semibold text-espera tabular-nums">{fmtEspera(s)}</strong>. Se um agente tivesse parado quando você chegou, ele estaria esperando esse tempo todo.
            </p>
          </div>
          <div className="pontos relative rounded-[26px] bg-surface/60 p-5 ring-1 ring-line sm:p-8" aria-label="Exemplo de sessões abertas">
            <div className="space-y-3">
              <Sessao agente="claude" titulo="Refatorar o checkout" projeto="loja-web" estado="trabalhando" quando="agora" />
              <Sessao agente="codex" titulo="Corrigir o login" projeto="api-pedidos" estado="esperando" quando={`há ${fmtEspera(s)}`} destaque />
              <Sessao agente="claude" titulo="Atualizar dependências" projeto="painel-admin" estado="parada" quando="há 2 h" className="opacity-60 [--r:1.5deg] rotate-(--r)" />
            </div>
          </div>
        </div>

        <ul className="mt-[clamp(56px,6vw,88px)] grid gap-8 md:grid-cols-3 md:gap-6">
          {CASOS.map(([t, d, cor, r]) => (
            <li key={t} className="adesivo adesivo-hover rounded-[22px] p-6 text-ink" style={{ background: cor, '--r': `${r}deg` } as CSSProperties}>
              <h3 className="text-[20px] font-semibold tracking-tight">{t}</h3>
              <p className="mt-2 text-[15px] leading-snug text-ink/80">{d}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}

function Sessao({ agente, titulo, projeto, estado, quando, destaque, className }: {
  agente: 'claude' | 'codex'; titulo: string; projeto: string; estado: Estado; quando: string; destaque?: boolean; className?: string
}) {
  return (
    <div
      className={cx('flex items-center gap-3 rounded-[16px] bg-raised p-4 transition-transform', destaque && 'anel-espera relative z-10 -translate-y-1 scale-[1.03]', className)}
      style={{ boxShadow: destaque ? 'inset 0 0 0 2px var(--color-espera), 0 30px 50px -24px #000' : 'inset 0 0 0 1px var(--color-line)' }}
    >
      <span className="size-3.5 shrink-0 rounded-[5px]" style={{ background: agente === 'claude' ? 'var(--color-claude)' : 'var(--color-codex)' }} aria-hidden />
      <div className="min-w-0 flex-1">
        <p className="truncate text-[15px] font-medium">{titulo}</p>
        <p className="truncate font-mono text-[12px] text-soft">{agente} · {projeto}</p>
      </div>
      <div className="shrink-0 text-right">
        <p className="flex items-center justify-end gap-1.5 font-mono text-[12px]" style={{ color: ESTADO[estado].cor }}><Ponto estado={estado} />{ESTADO[estado].rotulo}</p>
        <p className="font-mono text-[12px] text-soft tabular-nums">{quando}</p>
      </div>
    </div>
  )
}
