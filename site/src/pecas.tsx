import { useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode, type RefObject } from 'react'
import { ArrowUpRight, Check, Copy } from 'lucide-react'

export const GITHUB = 'https://github.com/devcainan/colmeia'
export const COMANDO = 'irm https://raw.githubusercontent.com/devcainan/colmeia/main/install.ps1 | iex'
const MANUAL = ['git clone https://github.com/devcainan/colmeia.git', 'cd colmeia', 'npm install', 'npm run dev']

export const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(' ')

/* ---------- ganchos ---------- */

const MQ = '(prefers-reduced-motion: reduce)'
export function useReduzido() {
  const [r, setR] = useState(() => matchMedia(MQ).matches)
  useEffect(() => {
    const m = matchMedia(MQ)
    const f = () => setR(m.matches)
    m.addEventListener('change', f)
    return () => m.removeEventListener('change', f)
  }, [])
  return r
}

export function useVisivel(ref: RefObject<Element | null>, limiar = 0.15) {
  const [v, setV] = useState(false)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const io = new IntersectionObserver(([e]) => setV(e.isIntersecting), { threshold: limiar })
    io.observe(el)
    return () => io.disconnect()
  }, [ref, limiar])
  return v
}

/** Passo 0..n-1 de um roteiro em volta, com a duração de cada passo; para quando `rodando` é falso. */
export function useRoteiro(duracoes: readonly number[], rodando: boolean, inicio = 0) {
  const [passo, setPasso] = useState(inicio)
  useEffect(() => {
    if (!rodando) return
    const t = setTimeout(() => setPasso((p) => (p + 1) % duracoes.length), duracoes[passo])
    return () => clearTimeout(t)
  }, [passo, rodando, duracoes])
  return [passo, setPasso] as const
}

/** Palco de tamanho fixo que encolhe para caber na largura (as maquetes com coordenadas em px). */
export function Palco({ largura, altura, max = 1, className, children }: { largura: number; altura: number; max?: number; className?: string; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null)
  const [s, setS] = useState(1)
  useLayoutEffect(() => {
    const el = ref.current!
    const ro = new ResizeObserver(() => setS(Math.min(max, el.clientWidth / largura)))
    ro.observe(el)
    return () => ro.disconnect()
  }, [largura, max])
  return (
    <div ref={ref} className={cx('relative', className)} style={{ height: altura * s }}>
      <div className="absolute top-0 left-1/2" style={{ width: largura, height: altura, transform: `translateX(-50%) scale(${s})`, transformOrigin: 'top center' }}>
        {children}
      </div>
    </div>
  )
}

/** Setas, Home e End numa lista de abas (role=tab). */
export function teclasAbas(e: KeyboardEvent<HTMLElement>) {
  const abas = [...e.currentTarget.querySelectorAll<HTMLElement>('[role=tab]')]
  const i = abas.indexOf(document.activeElement as HTMLElement)
  if (i < 0) return
  const n = abas.length
  const j = { ArrowRight: (i + 1) % n, ArrowLeft: (i - 1 + n) % n, Home: 0, End: n - 1 }[e.key]
  if (j === undefined) return
  e.preventDefault()
  abas[j].focus()
  abas[j].click()
}

export async function copiarTexto(texto: string) {
  try {
    await navigator.clipboard.writeText(texto)
    return true
  } catch {
    // sem permissão da área de transferência: o jeito antigo
    const t = document.createElement('textarea')
    t.value = texto
    t.style.cssText = 'position:fixed;opacity:0'
    document.body.append(t)
    t.select()
    const ok = document.execCommand('copy')
    t.remove()
    return ok
  }
}

/* ---------- marca e estados ---------- */

export function Marca({ className }: { className?: string }) {
  const id = useId()
  return (
    <svg viewBox="0 0 24 24" className={cx('size-6 shrink-0', className)} aria-hidden>
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="var(--color-claude)" />
          <stop offset="1" stopColor="var(--color-codex)" />
        </linearGradient>
      </defs>
      <path d="M12 2 20.66 7v10L12 22l-8.66-5V7Z" fill={`url(#${id})`} />
      <path d="M12 8.2 15.3 10.1v3.8L12 15.8l-3.3-1.9v-3.8Z" fill="var(--color-ink)" />
    </svg>
  )
}

export type Estado = 'trabalhando' | 'esperando' | 'parada'
export const ESTADO: Record<Estado, { rotulo: string; cor: string }> = {
  trabalhando: { rotulo: 'trabalhando', cor: 'var(--color-ok)' },
  esperando: { rotulo: 'esperando você', cor: 'var(--color-espera)' },
  parada: { rotulo: 'parado', cor: 'var(--color-parada)' },
}
export type Agente = 'claude' | 'codex'
export const AGENTE: Record<Agente, { nome: string; cor: string }> = {
  claude: { nome: 'Claude', cor: 'var(--color-claude)' },
  codex: { nome: 'Codex', cor: 'var(--color-codex)' },
}

export function Ponto({ estado, className }: { estado: Estado; className?: string }) {
  return (
    <span
      className={cx('inline-block size-2 shrink-0 rounded-full', estado === 'trabalhando' && 'ponto-onda', estado === 'esperando' && 'respira', className)}
      style={{ color: ESTADO[estado].cor, background: 'currentColor' }}
    />
  )
}

/* ---------- peças do canvas ---------- */

export type Linha = { t: string; tom?: 'pedido' | 'ok' | 'meta' | 'erro' }
const TOM = { pedido: 'text-fg', ok: 'text-ok', meta: 'text-soft', erro: 'text-erro' }

export function Terminal({
  agente, titulo, projeto, estado, linhas, pergunta, onPermitir, sub, className, style, digitando = true,
}: {
  agente: Agente; titulo: string; projeto: string; estado: Estado; linhas: Linha[]
  pergunta?: string; onPermitir?: () => void; sub?: boolean; className?: string; style?: CSSProperties; digitando?: boolean
}) {
  const esp = estado === 'esperando'
  return (
    <div
      className={cx('overflow-hidden rounded-[18px] bg-surface text-left text-fg transition-[box-shadow] duration-300', esp ? 'anel-espera' : '', className)}
      style={{ boxShadow: `0 24px 40px -20px #000c, inset 0 0 0 ${esp ? 2 : 1}px ${esp ? 'var(--color-espera)' : 'var(--color-line)'}`, ...style }}
    >
      <div className="flex h-10 items-center gap-2 border-b border-line bg-well/50 px-3.5">
        <span className={cx('size-3 shrink-0', sub ? 'rounded-full' : 'rounded-[4px]')} style={{ background: sub ? 'var(--color-sub)' : AGENTE[agente].cor }} aria-hidden />
        <span className="truncate text-[13px] font-medium">{titulo}</span>
        <span className="hidden truncate font-mono text-[11px] text-soft sm:inline">
          {sub ? 'subagente' : AGENTE[agente].nome.toLowerCase()}{projeto && ` · ${projeto}`}
        </span>
        <span className="ml-auto flex shrink-0 items-center gap-1.5 font-mono text-[11px]" style={{ color: ESTADO[estado].cor }}>
          <Ponto estado={estado} />
          {ESTADO[estado].rotulo}
        </span>
      </div>
      <div className="px-3.5 py-3 font-mono text-[12.5px] leading-[1.7] text-fg/80">
        {linhas.map((l, i) => (
          <div key={i} className={cx('truncate', l.tom && TOM[l.tom], digitando && i === linhas.length - 1 && 'linha-nova', !pergunta && estado === 'trabalhando' && i === linhas.length - 1 && 'caret')}>
            {l.t}
          </div>
        ))}
        {pergunta && (
          <div className="surge mt-2 rounded-xl bg-espera/12 p-2.5 ring-1 ring-espera/45">
            <p className="font-sans text-[13px] font-medium text-fg">{pergunta}</p>
            <div className="mt-2 flex gap-2 font-sans text-[12px]">
              <button type="button" onClick={onPermitir} className="botao rounded-full bg-espera px-3 py-1 font-semibold text-ink">
                Permitir <kbd className="ml-1 font-mono text-[10px] opacity-70">Enter</kbd>
              </button>
              <span className="rounded-full px-3 py-1 text-soft ring-1 ring-line">Recusar <kbd className="ml-1 font-mono text-[10px] opacity-70">Esc</kbd></span>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

export type Item = { t: string; feito?: boolean; validar?: boolean }
export function Lista({ titulo, itens, className, style }: { titulo: string; itens: Item[]; className?: string; style?: CSSProperties }) {
  const feitos = itens.filter((i) => i.feito).length
  return (
    <div className={cx('rounded-[16px] p-3.5 text-left text-ink', className)} style={{ background: 'color-mix(in oklab, var(--color-lista) 88%, white)', boxShadow: '0 24px 40px -20px #000c', ...style }}>
      <div className="flex items-center justify-between text-[12px] font-semibold">
        <span>{titulo}</span>
        <span className="font-mono text-[11px] opacity-70">{feitos} de {itens.length}</span>
      </div>
      <ul className="mt-2 space-y-1.5 text-[13px]">
        {itens.map((i) => (
          <li key={i.t} className="flex items-start gap-2">
            <span className={cx('mt-0.5 grid size-4 shrink-0 place-items-center rounded-[5px] ring-1 ring-ink/40 transition-colors', i.feito && 'bg-ink text-lista')}>
              {i.feito && <Check className="size-3" strokeWidth={3} />}
            </span>
            <span className={cx(i.feito && 'line-through opacity-55')}>
              {i.validar && <span className="mr-1 rounded bg-ink/85 px-1 font-mono text-[10px] text-espera">[validar]</span>}
              {i.t}
            </span>
          </li>
        ))}
      </ul>
    </div>
  )
}

/* ---------- chamadas ---------- */

export function LinkGitHub({ className, claro }: { className?: string; claro?: boolean }) {
  return (
    <a
      href={GITHUB}
      className={cx('botao inline-flex h-12 items-center gap-2 rounded-full px-5 text-[15px] font-semibold', claro ? 'bg-ink text-fg' : 'bg-fg text-ink', className)}
    >
      Ver no GitHub <ArrowUpRight className="size-4" aria-hidden />
    </a>
  )
}

function BotaoCopiar({ texto, claro }: { texto: string; claro?: boolean }) {
  const [ok, setOk] = useState(false)
  useEffect(() => {
    if (!ok) return
    const t = setTimeout(() => setOk(false), 2200)
    return () => clearTimeout(t)
  }, [ok])
  return (
    <button
      type="button"
      onClick={async () => setOk(await copiarTexto(texto))}
      data-copiado={ok || undefined}
      className={cx('botao inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full px-3.5 text-[13px] font-semibold', ok ? 'bg-ok text-ink' : claro ? 'bg-ink text-fg' : 'bg-fg text-ink')}
    >
      {ok ? <Check className="size-3.5" aria-hidden /> : <Copy className="size-3.5" aria-hidden />}
      <span aria-live="polite">{ok ? 'Copiado' : 'Copiar'}</span>
    </button>
  )
}

const SISTEMAS = [
  { id: 'windows', nome: 'Windows' },
  { id: 'macos', nome: 'macOS' },
  { id: 'linux', nome: 'Linux' },
] as const

/** O comando de instalação, com abas por sistema. Só o Windows tem instalador; os outros mostram o caminho à mão. */
export function Comando({ className, nota = true }: { className?: string; nota?: boolean }) {
  const [so, setSo] = useState<(typeof SISTEMAS)[number]['id']>('windows')
  const id = useId()
  const win = so === 'windows'
  return (
    <div className={cx('w-full min-w-0 rounded-[22px] bg-raised p-2 text-left elevado', className)}>
      <div role="tablist" aria-label="Sistema" className="flex gap-1 p-1" onKeyDown={teclasAbas}>
        {SISTEMAS.map((s) => (
          <button
            key={s.id}
            type="button"
            role="tab"
            id={`${id}-${s.id}`}
            aria-selected={so === s.id}
            aria-controls={`${id}-painel`}
            tabIndex={so === s.id ? 0 : -1}
            onClick={() => setSo(s.id)}
            className={cx('flex h-8 items-center gap-1.5 rounded-full px-3 text-[13px] font-medium transition-colors', so === s.id ? 'bg-well text-fg ring-1 ring-line' : 'text-soft hover:text-fg')}
          >
            {s.nome}
            {s.id !== 'windows' && <span className="rounded-full bg-espera/15 px-1.5 text-[10.5px] font-semibold whitespace-nowrap text-espera">em breve</span>}
          </button>
        ))}
      </div>
      <div role="tabpanel" id={`${id}-painel`} aria-labelledby={`${id}-${so}`} className="rounded-[16px] bg-ink/70 p-3 ring-1 ring-line">
        {win ? (
          <div className="flex items-center gap-3">
            <code className="min-w-0 flex-1 overflow-x-auto font-mono text-[13px] leading-6 whitespace-nowrap text-fg [scrollbar-width:thin]">
              <span className="text-soft select-none" aria-hidden>PS&gt; </span>
              {COMANDO}
            </code>
            <BotaoCopiar texto={COMANDO} />
          </div>
        ) : (
          <div>
            <div className="flex items-start gap-3">
              <pre className="min-w-0 flex-1 overflow-x-auto font-mono text-[13px] leading-6 text-fg">{MANUAL.join('\n')}</pre>
              <BotaoCopiar texto={MANUAL.join('\n')} />
            </div>
            <p className="mt-2 text-[13px] text-soft">
              Instalador para o {so === 'macos' ? 'macOS' : 'Linux'} em breve. Por enquanto, à mão, com o Node 22.12 ou mais novo;{' '}
              <a href={GITHUB} className="font-medium text-fg underline decoration-fg/30 underline-offset-4 hover:decoration-fg">passo a passo no GitHub</a>.
            </p>
          </div>
        )}
      </div>
      {nota && win && (
        <p className="px-2 pt-2.5 pb-1 text-[13px] leading-5 text-soft">
          Cole no PowerShell. Ele instala o que faltar, deixa a Colmeia rodando e abre o painel.
        </p>
      )}
    </div>
  )
}
