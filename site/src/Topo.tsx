import { useRef, useState } from 'react'
import { ArrowUpRight } from 'lucide-react'
import { Comando, cx, ESTADO, GITHUB, Lista, Marca, Palco, Ponto, Terminal, useReduzido, useRoteiro, useVisivel, type Estado, type Linha } from './pecas'

export const NAV = [
  ['Como funciona', '#como-funciona'],
  ['Canvas', '#canvas'],
  ['Uso', '#uso'],
  ['Histórico', '#historico'],
  ['Acesso', '#acesso'],
  ['Perguntas', '#perguntas'],
] as const

/* ---------- o roteiro do canvas vivo ---------- */

const A: Linha[] = [
  { t: '> separe o cálculo do frete num módulo', tom: 'pedido' },
  { t: '● Lendo src/checkout/Carrinho.tsx' },
  { t: '● Criando src/checkout/frete.ts' },
  { t: '  ⎿ 48 linhas', tom: 'meta' },
  { t: '● Rodando npm test' },
  { t: '  ⎿ 12 testes passaram', tom: 'ok' },
]
const B: Linha[] = [
  { t: '> o login expira cedo demais, veja por quê', tom: 'pedido' },
  { t: '• Lendo src/auth/sessao.ts' },
  { t: '• O token vence em 15 min, não em 15 h' },
  { t: '• Ajuste pronto em src/auth/sessao.ts' },
  { t: '✓ Permitido: npm test', tom: 'ok' },
  { t: '  8 testes passaram', tom: 'ok' },
]
const SUB: Linha[] = [{ t: '● Revisou 6 componentes' }, { t: '  ⎿ relatório pronto', tom: 'meta' }]

const DUR = [700, 900, 900, 900, 5200, 1100, 1400, 2600] as const
const ESPERA = 4
const LA = [1, 2, 3, 4, 5, 6, 6, 6]
const LB = [1, 2, 3, 4, 4, 5, 6, 6]

function useColmeiaViva() {
  const reduzido = useReduzido()
  const [pausado, setPausado] = useState(false)
  const [passo, setPasso] = useRoteiro(DUR, !reduzido && !pausado, reduzido ? ESPERA : 0)
  const b: Estado = passo === ESPERA ? 'esperando' : 'trabalhando'
  const lista = [
    { t: 'Separar o frete', feito: LA[passo] >= 3 },
    { t: 'Rodar os testes', feito: LA[passo] >= 6 },
    { t: 'Conferir no celular', validar: true },
  ]
  return {
    passo, b, lista, reduzido, setPausado,
    permitir: () => setPasso(ESPERA + 1),
    contagem: { trabalhando: b === 'trabalhando' ? 2 : 1, esperando: b === 'esperando' ? 1 : 0 },
  }
}
type Viva = ReturnType<typeof useColmeiaViva>

function Etiqueta({ estado, children, acesa, className }: { estado: Estado; children: string; acesa?: boolean; className?: string }) {
  return (
    <span
      className={cx(
        'absolute flex items-center gap-2 rounded-full px-3 py-1.5 text-[13px] font-medium whitespace-nowrap transition-all duration-300',
        acesa ? 'bg-espera text-ink shadow-[0_10px_24px_-10px_var(--color-espera)]' : 'bg-fg/7 text-fg/90 ring-1 ring-fg/18',
        className,
      )}
    >
      {!acesa && <Ponto estado={estado} />}
      {children}
    </span>
  )
}

/** Linha-guia vertical de uma etiqueta até a peça. */
const Guia = ({ x, y, h, acesa }: { x: number; y: number; h: number; acesa?: boolean }) => (
  <span className={cx('absolute w-px transition-colors duration-300', acesa ? 'bg-espera' : 'bg-fg/25')} style={{ left: x, top: y, height: h }} />
)

function CanvasVivo({ v }: { v: Viva }) {
  const { passo, b } = v
  const esp = b === 'esperando'
  const linhasB = B.slice(0, LB[passo])
  return (
    <>
      {/* computador: o canvas com coordenadas fixas e etiquetas com linha-guia */}
      <Palco largura={1180} altura={600} className="hidden lg:block">
        <svg className="absolute inset-0" width="1180" height="600" aria-hidden>
          <g fill="none" stroke="oklch(1 0 0 / 30%)" strokeWidth="1.5">
            <path d="M232 330 C 266 330, 268 262, 300 262" />
            <path d="M500 392 C 500 430, 560 420, 560 452" />
          </g>
          <g fill="var(--color-ink)" stroke="oklch(1 0 0 / 55%)" strokeWidth="1.5">
            <circle cx="232" cy="330" r="4" /><circle cx="300" cy="262" r="4" /><circle cx="500" cy="392" r="4" /><circle cx="560" cy="452" r="4" />
          </g>
        </svg>
        <Lista titulo="Checklist · Checkout" itens={v.lista} className="absolute top-[262px] left-0 w-[232px]" />
        <Terminal agente="claude" titulo="Refatorar o checkout" projeto="loja-web" estado="trabalhando" linhas={A.slice(0, LA[passo])} digitando={!v.reduzido} className="absolute top-[150px] left-[300px] min-h-[242px] w-[400px]" />
        <Terminal agente="claude" sub titulo="Revisar acessibilidade" projeto="" estado="parada" linhas={SUB} digitando={false} className="absolute top-[452px] left-[440px] w-[350px]" />
        <Terminal
          agente="codex" titulo="Corrigir o login" projeto="api-pedidos" estado={b} linhas={linhasB} digitando={!v.reduzido}
          pergunta={esp ? 'Rodar npm test em api-pedidos?' : undefined} onPermitir={v.permitir}
          className="absolute top-[96px] left-[770px] min-h-[220px] w-[410px]"
        />
        <Etiqueta estado="parada" className="top-[204px] left-[16px]">Checklist · 1 [validar]</Etiqueta>
        <Guia x={60} y={236} h={26} />
        <Etiqueta estado="trabalhando" className="top-[86px] left-[330px]">Claude Code · trabalhando</Etiqueta>
        <Guia x={380} y={118} h={32} />
        <Etiqueta estado={b} acesa={esp} className="top-[30px] left-[830px]">{`Codex · ${ESTADO[b].rotulo}`}</Etiqueta>
        <Guia x={880} y={62} h={34} acesa={esp} />
        <Etiqueta estado="parada" className="top-[500px] left-[840px]">subagente · parado</Etiqueta>
        <span className="absolute top-[517px] left-[790px] h-px w-[50px] bg-fg/25" />
      </Palco>

      {/* celular e tablet: a barra do topo e os dois agentes empilhados */}
      <div className="mx-auto flex max-w-[520px] flex-col gap-4 lg:hidden">
        <div className="flex items-center justify-center gap-4 rounded-full bg-raised px-4 py-2 font-mono text-[12px] ring-1 ring-line">
          <span className="flex items-center gap-1.5 text-ok"><Ponto estado="trabalhando" />{v.contagem.trabalhando} trabalhando</span>
          <span className={cx('flex items-center gap-1.5', esp ? 'text-espera' : 'text-soft')}><Ponto estado={esp ? 'esperando' : 'parada'} />{esp ? '1 esperando você' : 'nada esperando'}</span>
        </div>
        <Terminal
          agente="codex" titulo="Corrigir o login" projeto="api-pedidos" estado={b} linhas={linhasB.slice(-3)} digitando={!v.reduzido}
          pergunta={esp ? 'Rodar npm test em api-pedidos?' : undefined} onPermitir={v.permitir}
        />
        <Terminal agente="claude" titulo="Refatorar o checkout" projeto="loja-web" estado="trabalhando" linhas={A.slice(0, LA[passo]).slice(-3)} digitando={!v.reduzido} />
      </div>
    </>
  )
}

/** A pílula fixa embaixo: a contagem ao vivo do canvas do topo, como o topo do app. */
function Pilula({ v, escondida }: { v: Viva; escondida: boolean }) {
  const esp = v.contagem.esperando > 0
  return (
    <div
      className={cx(
        'fixed bottom-5 left-1/2 z-40 hidden -translate-x-1/2 items-center gap-1 rounded-full bg-[#101012f0] p-1.5 pl-4 text-[13px] shadow-[0_18px_30px_-14px_#000c] ring-1 ring-fg/8 backdrop-blur transition-[opacity,translate] duration-300 md:flex',
        escondida && 'pointer-events-none translate-y-4 opacity-0',
      )}
      aria-hidden={escondida || undefined}
    >
      <Marca className="mr-1 size-4" />
      <span className="flex items-center gap-1.5 pr-3 font-medium text-ok"><Ponto estado="trabalhando" />{v.contagem.trabalhando} trabalhando</span>
      <a href="#topo" tabIndex={escondida ? -1 : 0} className={cx('flex items-center gap-1.5 rounded-full px-3 py-1.5 font-medium transition-colors', esp ? 'bg-espera/14 text-espera hover:bg-espera/22' : 'text-soft')}>
        <Ponto estado={esp ? 'esperando' : 'parada'} />
        {esp ? '1 esperando você' : 'nada esperando você'}
      </a>
      <a href="#instalar" tabIndex={escondida ? -1 : 0} className="ml-1 rounded-full bg-fg/12 px-3.5 py-1.5 font-semibold text-fg transition-colors hover:bg-fg/20">Instalar</a>
    </div>
  )
}

export function Topo({ pilulaEscondida }: { pilulaEscondida: boolean }) {
  const v = useColmeiaViva()
  const ref = useRef<HTMLDivElement>(null)
  const naTela = useVisivel(ref, 0.05)
  const esp = v.b === 'esperando'
  return (
    <header id="topo" className="relative isolate overflow-hidden pontos pb-[7vw]">
      <div className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_50%_0%,transparent_30%,var(--color-ink)_78%)]" />
      <nav aria-label="Principal" className="mx-auto flex h-20 max-w-[1360px] items-center gap-6 px-4 lg:px-11">
        <a href="#topo" className="flex items-center gap-2.5 text-[19px] font-semibold tracking-tight">
          <Marca className="size-7" /> Colmeia
        </a>
        <ul className="ml-auto hidden items-center gap-1 xl:flex">
          {NAV.map(([n, h]) => (
            <li key={h}><a href={h} className="rounded-full px-3.5 py-2 text-[15px] font-medium text-fg/85 transition-colors hover:bg-fg/10 hover:text-fg">{n}</a></li>
          ))}
        </ul>
        <a href={GITHUB} className="botao ml-auto inline-flex h-10 items-center gap-1.5 rounded-full bg-fg px-4 text-[14px] font-semibold text-ink xl:ml-2">
          GitHub <ArrowUpRight className="size-4" aria-hidden />
        </a>
      </nav>

      <div className="mx-auto max-w-[1360px] px-4 pt-10 text-center lg:px-11 lg:pt-16">
        <h1 className="mx-auto max-w-[14ch] text-display font-bold">
          Quem está esperando{' '}
          <span
            className="inline-block rounded-[12px] px-[0.04em] pb-[0.02em] font-mono leading-[0.86] font-medium text-espera outline-[2.5px] outline-offset-4 outline-dashed transition-[outline-color] duration-300 [font-size:0.94em]"
            style={{ outlineColor: esp ? 'var(--color-espera)' : 'transparent' }}
          >
            você
          </span>
          ?
        </h1>
        <p className="mx-auto mt-7 max-w-[44ch] text-lede text-fg/75">
          A Colmeia mostra ao vivo o Claude Code e o Codex que rodam no seu PC, num canvas no estilo n8n. Quem parou esperando você fica em âmbar.
        </p>
        <div className="mx-auto mt-9 flex max-w-[820px] flex-col items-stretch gap-3">
          <Comando />
          <p className="text-[13.5px] text-soft">
            Grátis. Para Windows 10 ou 11, com o Claude Code e/ou o Codex instalados. O código está{' '}
            <a href={GITHUB} className="font-medium text-fg underline decoration-fg/30 underline-offset-4 hover:decoration-fg">no GitHub</a>.
          </p>
        </div>
      </div>

      <div
        ref={ref}
        data-parado={!naTela || undefined}
        className="mx-auto mt-14 max-w-[1272px] px-4 lg:mt-16"
        onPointerEnter={() => v.setPausado(true)}
        onPointerLeave={() => v.setPausado(false)}
        onFocus={() => v.setPausado(true)}
        onBlur={() => v.setPausado(false)}
      >
        <p className="sr-only">Exemplo: um Claude trabalhando ligado a uma checklist, um subagente parado e um Codex que para pedindo permissão para rodar os testes.</p>
        <CanvasVivo v={v} />
      </div>
      <Pilula v={v} escondida={pilulaEscondida} />
      {/* corte diagonal para a faixa laranja */}
      <div className="absolute inset-x-0 bottom-0 h-[3vw] bg-claude [clip-path:polygon(0_100%,100%_0,100%_100%)]" aria-hidden />
    </header>
  )
}
