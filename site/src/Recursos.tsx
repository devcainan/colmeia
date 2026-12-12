import { useMemo, useState, type CSSProperties, type ReactNode } from 'react'
import { ArrowRight, ArrowUpRight, ChevronLeft, GitBranch, RotateCw, Search } from 'lucide-react'
import { cx, Lista, Marca, teclasAbas, Terminal } from './pecas'

/* ---------- 3. Canvas: o varal de peças ---------- */

function Janela({ titulo, cor, children, className }: { titulo: string; cor: string; children: ReactNode; className?: string }) {
  return (
    <div className={cx('overflow-hidden rounded-[18px] bg-surface text-left elevado', className)}>
      <div className="flex h-10 items-center gap-2 border-b border-line bg-well/50 px-3.5 text-[13px] font-medium">
        <span className="size-3 rounded-[4px]" style={{ background: cor }} aria-hidden />
        {titulo}
      </div>
      {children}
    </div>
  )
}

const MAQUETES: Record<string, ReactNode> = {
  terminal: (
    <Terminal
      agente="claude" titulo="Testes do carrinho" projeto="loja-web" estado="trabalhando" digitando={false} className="w-[min(460px,100%)]"
      linhas={[
        { t: '> adicione testes ao carrinho', tom: 'pedido' },
        { t: '● Criando src/checkout/Carrinho.test.tsx' },
        { t: '  ⎿ 6 testes novos', tom: 'meta' },
        { t: '● Rodando npm test' },
        { t: '  ⎿ 18 testes passaram', tom: 'ok' },
      ]}
    />
  ),
  nota: (
    <div className="w-[min(400px,100%)] rounded-[16px] p-3.5 text-ink shadow-[0_24px_40px_-20px_#000c]" style={{ background: 'color-mix(in oklab, var(--color-nota) 80%, white)' }}>
      <div className="flex gap-1 text-[12px] font-medium">
        <span className="rounded-md bg-ink/85 px-2 py-0.5 text-fg">Ideias</span>
        <span className="rounded-md px-2 py-0.5 ring-1 ring-ink/25">Bugs</span>
        <span className="rounded-md px-2 py-0.5 ring-1 ring-ink/25">+</span>
      </div>
      <p className="mt-3 text-[14px] leading-snug">Trocar o texto do botão de compra para “Finalizar pedido”. Manter o frete grátis acima de R$ 199.</p>
      <div className="mt-3 flex justify-end"><span className="rounded-full bg-ink px-3 py-1 text-[12px] font-semibold text-fg">Enviar</span></div>
    </div>
  ),
  checklist: (
    <div className="w-[min(320px,100%)]">
      <Lista titulo="Checklist · Cupom" itens={[{ t: 'Criar a tabela de cupons', feito: true }, { t: 'Validar no checkout', feito: true }, { t: 'Testar cupom vencido' }, { t: 'Conferir no celular', validar: true }]} />
      <div className="mt-3 flex justify-end"><span className="rounded-full bg-lista px-3 py-1 text-[12px] font-semibold text-ink">Executar</span></div>
    </div>
  ),
  git: (
    <Janela titulo="Git · loja-web" cor="var(--color-git)" className="w-[min(440px,100%)]">
      <div className="space-y-3 p-3.5 font-mono text-[12.5px]">
        <div className="flex items-center gap-2">
          <span className="flex items-center gap-1 rounded-full bg-git/15 px-2 py-0.5 text-git"><GitBranch className="size-3.5" aria-hidden />feat/frete</span>
          <span className="text-soft">↑2 ↓0</span>
        </div>
        <ul className="space-y-0.5">
          <li><span className="text-espera">M</span> src/checkout/frete.ts</li>
          <li><span className="text-ok">A</span> src/checkout/frete.test.ts</li>
          <li><span className="text-espera">M</span> package.json</li>
        </ul>
        <ul className="space-y-0.5 border-t border-line pt-2.5 text-soft">
          <li><span className="text-fg/70">3f9c2a1</span> separa o cálculo do frete</li>
          <li><span className="text-fg/70">b71e04d</span> corrige o arredondamento</li>
        </ul>
      </div>
    </Janela>
  ),
  pagina: (
    <div className="w-[min(480px,100%)] overflow-hidden rounded-[18px] bg-surface elevado">
      <div className="flex h-10 items-center gap-2 border-b border-line bg-well/50 px-3 text-soft">
        <ChevronLeft className="size-4" aria-hidden /><RotateCw className="size-3.5" aria-hidden />
        <span className="min-w-0 flex-1 truncate rounded-full bg-ink/70 px-3 py-1 font-mono text-[12px] text-fg/80">localhost:3000/checkout</span>
        <ArrowUpRight className="size-4" aria-hidden />
      </div>
      <div className="space-y-2.5 bg-paper p-5 text-ink">
        <p className="text-[15px] font-semibold">Seu carrinho</p>
        <div className="h-2.5 w-3/4 rounded bg-ink/12" /><div className="h-2.5 w-1/2 rounded bg-ink/12" />
        <div className="flex items-center justify-between pt-1">
          <span className="text-[13px]">Frete grátis</span>
          <span className="rounded-full bg-ink px-3 py-1 text-[12px] font-semibold text-fg">Finalizar pedido</span>
        </div>
      </div>
    </div>
  ),
  putty: (
    <Janela titulo="PuTTY · servidor-teste" cor="var(--color-soft)" className="w-[min(440px,100%)]">
      <div className="p-3.5 font-mono text-[12.5px] leading-[1.7] text-fg/80">
        <div><span className="text-ok">deploy@servidor-teste</span>:~$ systemctl status app</div>
        <div className="text-ok">● app.service: active (running)</div>
        <div className="text-soft">  desde ontem, 3 processos</div>
        <div className="caret"><span className="text-ok">deploy@servidor-teste</span>:~$</div>
      </div>
    </Janela>
  ),
  widgets: (
    <div className="grid w-[min(460px,100%)] grid-cols-2 gap-3 text-left">
      <Janela titulo="Cronômetro" cor="var(--color-espera)"><p className="p-3.5 font-mono text-[24px] font-semibold tabular-nums">00:24:13</p></Janela>
      <Janela titulo="Calculadora" cor="var(--color-soft)"><p className="p-3.5 text-right font-mono text-[13px] text-soft">1.280 × 3<br /><span className="text-[20px] font-semibold text-fg">3.840</span></p></Janela>
      <Janela titulo="Deploy" cor="var(--color-git)"><p className="p-3.5 text-[13px]"><span className="text-ok">✓ concluído</span><br /><span className="text-soft">GitHub Actions · há 2 min</span></p></Janela>
      <Janela titulo="Produção" cor="var(--color-ok)"><p className="p-3.5 text-[13px]"><span className="text-ok">● no ar</span><br /><span className="font-mono text-soft">182 ms · 3f9c2a1</span></p></Janela>
    </div>
  ),
}

const PECAS = [
  ['terminal', 'Terminal', 'var(--color-claude)', 'Claude, Codex, PowerShell, Git e PuTTY de verdade. Dá para ler a resposta e digitar direto no terminal, em qualquer zoom.'],
  ['nota', 'Nota', 'var(--color-nota)', 'Nota com abas, como o Bloco de Notas do Windows 11. Ligada a um terminal, Enviar manda a nota para o agente.'],
  ['checklist', 'Checklist', 'var(--color-lista)', 'Executar manda a checklist para o agente, e ele marca cada item. Os agentes também criam as deles, pelo MCP painel.'],
  ['git', 'Git', 'var(--color-git)', 'Branch, à frente e atrás, arquivos alterados, últimos commits e um terminal na pasta.'],
  ['pagina', 'Página', 'var(--color-entrada)', 'O agente abre no canvas a página que quer que você teste, num navegador embutido ligado a ele.'],
  ['putty', 'PuTTY', 'var(--color-paper)', 'As sessões salvas no PuTTY deste PC abrem como terminal no canvas. Usuário e senha se digitam no próprio terminal.'],
  ['widgets', 'Widgets', 'var(--color-espera)', 'Cronômetro, calculadora, botões rápidos, validações pendentes, deploy pelo GitHub Actions e produção no ar.'],
] as const

export function CanvasPecas() {
  const [sel, setSel] = useState(0)
  const [id, nome, , texto] = PECAS[sel]
  return (
    <section id="canvas" aria-labelledby="t-canvas" className="faixa-clara bg-paper text-ink">
      <div className="mx-auto max-w-[1360px] px-4 py-[clamp(80px,10vw,144px)] lg:px-11">
        <div className="grid gap-8 lg:grid-cols-[1.2fr_1fr] lg:items-end">
          <h2 id="t-canvas" className="text-h2 font-bold">
            Monte{' '}
            <span className="inline-block -rotate-3 rounded-[0.12em] bg-ink px-[0.14em] pb-[0.06em] text-espera">qualquer</span>{' '}
            canvas.
          </h2>
          <p className="max-w-[42ch] text-lede text-ink/75">
            Terminais, notas, checklists, Git e páginas lado a lado, ligados por fios como no n8n. Os agentes também mexem no canvas sozinhos.
          </p>
        </div>

        <div className="pontos relative mx-auto mt-[clamp(44px,5vw,72px)] flex min-h-[400px] max-w-[1000px] flex-col items-center justify-center gap-6 rounded-[32px] bg-ink px-4 py-10 text-fg shadow-[0_40px_70px_-30px_#0b0b0c8c] sm:px-10">
          <span className="absolute top-4 left-5 font-mono text-[12px] text-soft">canvas · {nome.toLowerCase()}</span>
          <div key={id} className="surge flex w-full justify-center" role="tabpanel" id="peca-painel" aria-labelledby={`peca-${id}`}>{MAQUETES[id]}</div>
          <p className="max-w-[52ch] text-center text-[15px] leading-relaxed text-fg/75">{texto}</p>
        </div>

        <div className="relative mt-10">
          <div className="absolute inset-x-0 top-0 h-0.5 rounded bg-ink/25" aria-hidden />
          <div role="tablist" aria-label="Peças do canvas" onKeyDown={teclasAbas} className="-mx-4 flex gap-3 overflow-x-auto px-4 pt-0 pb-6 [scrollbar-width:none] sm:justify-center">
            {PECAS.map(([pid, pnome, cor], i) => (
              <button
                key={pid}
                type="button"
                role="tab"
                id={`peca-${pid}`}
                aria-selected={sel === i}
                aria-controls="peca-painel"
                tabIndex={sel === i ? 0 : -1}
                onClick={() => setSel(i)}
                className="group flex shrink-0 flex-col items-center pt-0"
                style={{ '--r': `${[-3, 2, -1.5, 3, -2.5, 1.5, -1][i]}deg` } as CSSProperties}
              >
                <span className="h-5 w-px bg-ink/40" aria-hidden />
                <span
                  className={cx(
                    'flex w-[104px] origin-top rotate-(--r) flex-col items-center gap-2 rounded-[14px] px-3 pt-2.5 pb-3 text-[14px] font-semibold shadow-[0_14px_20px_-12px_#0b0b0c99] transition-transform duration-300 ease-mola group-hover:rotate-0 group-hover:-translate-y-1',
                    sel === i ? 'bg-ink text-fg' : 'text-ink',
                  )}
                  style={sel === i ? undefined : { background: cor }}
                >
                  <span className={cx('size-2.5 rounded-full ring-2', sel === i ? 'bg-espera ring-espera/30' : 'bg-paper ring-ink/15')} aria-hidden />
                  {pnome}
                </span>
              </button>
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}

/* ---------- 4. Uso ---------- */

function Faisca({ pontos, cor }: { pontos: number[]; cor: string }) {
  const max = Math.max(...pontos)
  const d = pontos.map((p, i) => `${(i / (pontos.length - 1)) * 100},${28 - (p / max) * 26}`).join(' ')
  return (
    <svg viewBox="0 0 100 30" preserveAspectRatio="none" className="h-8 w-full" aria-hidden>
      <polyline points={d} fill="none" stroke={cor} strokeWidth="2" vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
    </svg>
  )
}

const Barra = ({ pct, cor, fundo = 'bg-ink/15' }: { pct: number; cor: string; fundo?: string }) => (
  <span className={cx('block h-1.5 overflow-hidden rounded-full', fundo)}><span className="block h-full rounded-full" style={{ width: `${pct}%`, background: cor }} /></span>
)

type CartaoSessao = { agente: string; titulo: string; projeto: string; custo: string; tokens: string; ctx: number; tempo: string; tom: string; r: number; faisca: number[] }
const SESSOES: CartaoSessao[] = [
  { agente: 'Claude', titulo: 'Refatorar o checkout', projeto: 'loja-web', custo: 'R$ 18,40', tokens: '1,2 mi', ctx: 38, tempo: '1 h 12 min', tom: 'var(--color-claude)', r: -1.5, faisca: [2, 4, 3, 6, 8, 7, 9, 12] },
  { agente: 'Codex', titulo: 'Corrigir o login', projeto: 'api-pedidos', custo: 'R$ 6,10', tokens: '640 mil', ctx: 22, tempo: '34 min', tom: 'var(--color-codex)', r: 1.2, faisca: [1, 3, 2, 2, 5, 4, 6, 6] },
  { agente: 'Codex', titulo: 'Migrar o banco', projeto: 'painel-admin', custo: 'R$ 9,75', tokens: '910 mil', ctx: 61, tempo: '52 min', tom: 'var(--color-codex)', r: -0.8, faisca: [3, 3, 5, 4, 7, 9, 8, 10] },
  { agente: 'Claude', titulo: 'Revisar acessibilidade', projeto: 'loja-web', custo: 'R$ 2,30', tokens: '180 mil', ctx: 14, tempo: '11 min', tom: 'var(--color-claude)', r: 1.6, faisca: [1, 2, 4, 3, 3, 5, 4, 5] },
]

export function Uso() {
  return (
    <section id="uso" aria-labelledby="t-uso" className="bg-ink">
      <div className="mx-auto max-w-[1360px] px-4 py-[clamp(80px,10vw,144px)] lg:px-11">
        <h2 id="t-uso" className="text-h2 font-bold">
          Quanto custou hoje? <span className="block text-claude">Veja por sessão.</span>
        </h2>
        <p className="mt-8 max-w-[46ch] text-lede text-fg/75">
          Contexto usado, tokens e o uso do dia de cada sessão, em reais, mais os mesmos limites do <code className="font-mono text-[0.9em]">/usage</code> do Claude Code. O custo é estimado pelo preço da API: quem usa assinatura não paga por token.
        </p>

        <ul className="mt-[clamp(44px,5vw,72px)] grid gap-7 sm:grid-cols-2 lg:grid-cols-3">
          {SESSOES.map((s) => (
            <li key={s.titulo} className="adesivo-hover flex flex-col gap-4 rounded-[26px] p-6 text-ink shadow-[0_30px_50px_-30px_#000c] [transform:rotate(var(--r))] [transition:transform_.4s_var(--ease-mola)]" style={{ background: s.tom, '--r': `${s.r}deg` } as CSSProperties}>
              <div className="flex items-center gap-2">
                <span className="rounded-full bg-ink px-2.5 py-0.5 text-[11px] font-bold tracking-[.06em] text-fg uppercase">{s.agente}</span>
                <span className="font-mono text-[12px] text-ink/70">{s.projeto}</span>
              </div>
              <p className="text-[21px] leading-tight font-semibold tracking-tight">{s.titulo}</p>
              <Faisca pontos={s.faisca} cor="var(--color-ink)" />
              <div className="space-y-1.5">
                <div className="flex justify-between text-[12.5px]"><span>Contexto</span><span className="font-mono">{s.ctx}%</span></div>
                <Barra pct={s.ctx} cor="var(--color-ink)" />
              </div>
              <dl className="grid grid-cols-3 gap-2 border-t-[1.5px] border-ink/18 pt-3 text-[12px]">
                <div><dt className="text-ink/65">Hoje</dt><dd className="font-mono text-[14px] font-semibold">{s.custo}</dd></div>
                <div><dt className="text-ink/65">Tokens</dt><dd className="font-mono text-[14px] font-semibold">{s.tokens}</dd></div>
                <div><dt className="text-ink/65">Tempo</dt><dd className="font-mono text-[14px] font-semibold">{s.tempo}</dd></div>
              </dl>
            </li>
          ))}
          <li className="adesivo-hover flex flex-col gap-4 rounded-[26px] bg-paper p-6 text-ink shadow-[0_30px_50px_-30px_#000c] [transform:rotate(var(--r))] [transition:transform_.4s_var(--ease-mola)]" style={{ '--r': '-1.2deg' } as CSSProperties}>
            <span className="w-fit rounded-full bg-ink px-2.5 py-0.5 text-[11px] font-bold tracking-[.06em] text-fg uppercase">Plano</span>
            <p className="text-[21px] leading-tight font-semibold tracking-tight">Limites, como no /usage</p>
            {[['Sessão de 5 h', 42, 'var(--color-claude-deep)'], ['Semana', 18, 'var(--color-claude-deep)'], ['Plano do Codex', 25, 'var(--color-codex-deep)']].map(([n, p, c]) => (
              <div key={n} className="space-y-1.5">
                <div className="flex justify-between text-[13px]"><span>{n}</span><span className="font-mono">{p}%</span></div>
                <Barra pct={p as number} cor={c as string} />
              </div>
            ))}
          </li>
          <li className="flex flex-col gap-4 rounded-[26px] bg-raised p-6 elevado sm:col-span-2 lg:col-span-1">
            <p className="text-[21px] leading-tight font-semibold tracking-tight">Tokens por tipo</p>
            <span className="flex h-3 overflow-hidden rounded-full" aria-hidden>
              <span className="bg-entrada" style={{ width: '12%' }} /><span className="bg-saida" style={{ width: '9%' }} /><span className="bg-escrita" style={{ width: '17%' }} /><span className="bg-leitura" style={{ width: '62%' }} />
            </span>
            <ul className="grid grid-cols-2 gap-2 text-[13px]">
              {[['Entrada', 'bg-entrada', '12%'], ['Saída', 'bg-saida', '9%'], ['Cache gravado', 'bg-escrita', '17%'], ['Cache lido', 'bg-leitura', '62%']].map(([n, c, p]) => (
                <li key={n} className="flex items-center gap-2"><span className={cx('size-2.5 rounded-sm', c)} />{n}<span className="ml-auto font-mono text-soft">{p}</span></li>
              ))}
            </ul>
            <a href="#historico" className="mt-auto inline-flex items-center gap-1.5 text-[14px] font-semibold text-fg hover:underline">
              Ver o histórico <ArrowRight className="size-4" aria-hidden />
            </a>
          </li>
        </ul>
      </div>
    </section>
  )
}

/* ---------- 5. Histórico, handoff e uso: o painel ---------- */

type Registro = { agente: 'claude' | 'codex'; titulo: string; projeto: string; modelo: string; branch: string; pedido: string; ha: number; min: number; tokens: number; custo: number }
const REGISTROS: Registro[] = [
  { agente: 'claude', titulo: 'Refatorar o checkout', projeto: 'loja-web', modelo: 'opus', branch: 'feat/frete', pedido: 'separe o cálculo do frete', ha: 4, min: 72, tokens: 1_200_000, custo: 18.4 },
  { agente: 'codex', titulo: 'Corrigir o login', projeto: 'api-pedidos', modelo: 'codex', branch: 'fix/login', pedido: 'o login expira cedo demais', ha: 12, min: 34, tokens: 640_000, custo: 6.1 },
  { agente: 'codex', titulo: 'Migrar o banco', projeto: 'painel-admin', modelo: 'codex', branch: 'main', pedido: 'migre para a tabela nova', ha: 95, min: 52, tokens: 910_000, custo: 9.75 },
  { agente: 'claude', titulo: 'Revisar acessibilidade', projeto: 'loja-web', modelo: 'sonnet', branch: 'feat/frete', pedido: 'revise o contraste dos botões', ha: 130, min: 11, tokens: 180_000, custo: 2.3 },
  { agente: 'claude', titulo: 'Cupom de desconto', projeto: 'loja-web', modelo: 'opus', branch: 'feat/cupom', pedido: 'crie o cupom de primeira compra', ha: 1440, min: 145, tokens: 2_400_000, custo: 31.2 },
  { agente: 'codex', titulo: 'Tela de pedidos no app', projeto: 'app-mobile', modelo: 'codex', branch: 'feat/pedidos', pedido: 'lista de pedidos com filtro', ha: 1600, min: 88, tokens: 1_050_000, custo: 11.9 },
  { agente: 'claude', titulo: 'Texto da página inicial', projeto: 'site-institucional', modelo: 'sonnet', branch: 'main', pedido: 'reescreva o texto do topo', ha: 2900, min: 9, tokens: 95_000, custo: 0.8 },
]
const ORDENS = [
  ['Recentes', (a: Registro, b: Registro) => a.ha - b.ha],
  ['Mais uso', (a: Registro, b: Registro) => b.custo - a.custo],
  ['Mais tokens', (a: Registro, b: Registro) => b.tokens - a.tokens],
  ['Mais longas', (a: Registro, b: Registro) => b.min - a.min],
] as const

const fmtTok = (n: number) => (n >= 1e6 ? `${(n / 1e6).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} mi` : `${Math.round(n / 1e3)} mil`)
const fmtHa = (m: number) => (m < 60 ? `há ${m} min` : m < 1440 ? `há ${Math.floor(m / 60)} h` : `há ${Math.floor(m / 1440)} d`)
const fmtMin = (m: number) => (m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${m % 60} min`)
const sem = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()

function Historico() {
  const [busca, setBusca] = useState('')
  const [ordem, setOrdem] = useState(0)
  const lista = useMemo(() => {
    const q = sem(busca.trim())
    return REGISTROS.filter((r) => !q || sem([r.titulo, r.projeto, r.modelo, r.branch, r.pedido].join(' ')).includes(q)).sort(ORDENS[ordem][1])
  }, [busca, ordem])
  return (
    <div>
      <div className="flex flex-col gap-3 md:flex-row md:items-center">
        <label className="flex h-10 flex-1 items-center gap-2 rounded-full bg-ink/70 px-4 ring-1 ring-line focus-within:ring-espera/60">
          <Search className="size-4 text-soft" aria-hidden />
          <span className="sr-only">Buscar sessões</span>
          <input value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Título, projeto, modelo, branch ou pedido" className="w-full min-w-0 bg-transparent text-[14px] outline-none placeholder:text-soft" />
        </label>
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Ordenar">
          {ORDENS.map(([n], i) => (
            <button key={n} type="button" aria-pressed={ordem === i} onClick={() => setOrdem(i)} className={cx('h-8 rounded-full px-3 text-[13px] font-medium transition-colors', ordem === i ? 'bg-fg text-ink' : 'text-soft ring-1 ring-line hover:text-fg')}>{n}</button>
          ))}
        </div>
      </div>
      <ul className="mt-4 divide-y divide-line">
        {lista.map((r) => (
          <li key={r.titulo} className="grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-1 py-3 md:grid-cols-[1.6fr_1fr_90px_80px_80px]">
            <div className="flex min-w-0 items-center gap-3">
              <span className="size-3 shrink-0 rounded-[4px]" style={{ background: r.agente === 'claude' ? 'var(--color-claude)' : 'var(--color-codex)' }} aria-hidden />
              <div className="min-w-0">
                <p className="truncate text-[14.5px] font-medium">{r.titulo}</p>
                <p className="truncate font-mono text-[12px] text-soft">{r.projeto} · {fmtHa(r.ha)}</p>
              </div>
            </div>
            <p className="hidden truncate font-mono text-[12px] text-soft md:block">{r.modelo} · {r.branch}</p>
            <p className="hidden font-mono text-[12.5px] text-soft md:block">{fmtMin(r.min)}</p>
            <p className="hidden font-mono text-[12.5px] md:block">{fmtTok(r.tokens)}</p>
            <p className="text-right font-mono text-[13px] font-semibold">R$ {r.custo.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</p>
          </li>
        ))}
        {!lista.length && <li className="py-8 text-center text-[14px] text-soft">Nenhuma sessão com “{busca}”.</li>}
      </ul>
    </div>
  )
}

function Handoff() {
  return (
    <div>
      <div className="flex flex-col items-center gap-4 lg:flex-row lg:gap-0">
        <div className="w-full rounded-[18px] bg-surface p-4 ring-1 ring-line lg:flex-1">
          <p className="flex items-center gap-2 text-[14px] font-medium"><span className="size-3 rounded-[4px] bg-claude" aria-hidden />Refatorar o checkout</p>
          <p className="mt-3 flex justify-between font-mono text-[12px] text-soft"><span>contexto</span><span className="text-erro">351 mil / 350 mil</span></p>
          <Barra pct={100} cor="var(--color-erro)" fundo="bg-fg/10" />
          <p className="mt-3 font-mono text-[12px] leading-relaxed text-fg/75">● Escrevendo o resumo da conversa…</p>
        </div>
        <svg viewBox="0 0 160 60" className="h-[60px] w-[160px] shrink-0 rotate-90 lg:rotate-0" aria-hidden>
          <defs>
            <linearGradient id="trilha" x1="0" x2="1"><stop offset="0" stopColor="var(--color-claude)" /><stop offset="1" stopColor="var(--color-codex)" /></linearGradient>
          </defs>
          <path d="M8 30 C 60 0, 100 60, 152 30" fill="none" stroke="url(#trilha)" strokeWidth="2.5" className="trilha" />
          <g className="pacote" style={{ offsetPath: "path('M8 30 C 60 0, 100 60, 152 30')" }}>
            <path d="M0 -7 6 -3.5v7L0 7l-6-3.5v-7Z" fill="var(--color-fg)" />
          </g>
        </svg>
        <div className="w-full rounded-[18px] bg-surface p-4 ring-1 ring-ok/50 lg:flex-1">
          <p className="flex items-center gap-2 text-[14px] font-medium"><span className="size-3 rounded-[4px] bg-claude" aria-hidden />Refatorar o checkout<span className="ml-auto font-mono text-[11px] text-ok">chat novo · mesmo nó</span></p>
          <p className="mt-3 font-mono text-[12px] leading-relaxed text-fg/75">● Lendo o handoff<br />  ⎿ frete separado; faltam os testes do cupom<br /><span className="text-ok">● Continuando de onde parou</span></p>
        </div>
      </div>
      <div className="mt-6 grid gap-4 text-[14px] leading-relaxed text-fg/75 md:grid-cols-2">
        <p><strong className="text-fg">Passagem de contexto.</strong> O Claude que passa do limite (350 mil tokens por padrão, ajustável) escreve um resumo e continua num chat novo, no mesmo nó.</p>
        <p><strong className="text-fg">Gerar handoff.</strong> Botão direito num terminal do Claude: o resumo sai em segundo plano, sem parar o agente. Copie e cole com Ctrl+V em outra Colmeia, junto com as notas e checklists ligadas.</p>
      </div>
    </div>
  )
}

function UsoPainel() {
  return (
    <div className="grid gap-6 md:grid-cols-2">
      <div className="space-y-4">
        <p className="text-[14px] font-semibold">Claude e Codex</p>
        <span className="flex h-3 overflow-hidden rounded-full" aria-hidden><span className="bg-claude" style={{ width: '68%' }} /><span className="bg-codex" style={{ width: '32%' }} /></span>
        <p className="flex justify-between font-mono text-[12.5px] text-soft"><span><span className="text-claude">■</span> Claude 68%</span><span><span className="text-codex">■</span> Codex 32%</span></p>
        <p className="pt-2 text-[14px] font-semibold">Por modelo</p>
        {[['opus', 54, 'var(--color-claude)'], ['codex', 32, 'var(--color-codex)'], ['sonnet', 14, 'var(--color-claude)']].map(([m, p, c]) => (
          <div key={m} className="grid grid-cols-[64px_1fr_40px] items-center gap-3 font-mono text-[12.5px]"><span className="text-soft">{m}</span><Barra pct={p as number} cor={c as string} fundo="bg-fg/10" /><span className="text-right">{p}%</span></div>
        ))}
      </div>
      <div className="space-y-4">
        <p className="text-[14px] font-semibold">Limites do plano</p>
        {[['Sessão de 5 h', 42, 'var(--color-claude)'], ['Semana', 18, 'var(--color-claude)'], ['Plano do Codex', 25, 'var(--color-codex)']].map(([n, p, c]) => (
          <div key={n} className="space-y-1.5"><p className="flex justify-between text-[13px]"><span>{n}</span><span className="font-mono">{p}%</span></p><Barra pct={p as number} cor={c as string} fundo="bg-fg/10" /></div>
        ))}
        <p className="text-[13px] leading-relaxed text-soft">Os mesmos números do <code className="font-mono">/usage</code> do Claude Code, lidos a cada 3 minutos.</p>
      </div>
    </div>
  )
}

const ABAS = [['Histórico', Historico], ['Handoff', Handoff], ['Uso', UsoPainel]] as const

export function Painel() {
  const [aba, setAba] = useState(0)
  const Atual = ABAS[aba][1]
  return (
    <section id="historico" aria-labelledby="t-hist" className="faixa-cor bg-codex text-ink">
      <div className="mx-auto max-w-[1360px] px-4 py-[clamp(80px,10vw,144px)] lg:px-11">
        <div className="grid gap-8 lg:grid-cols-[1.2fr_1fr] lg:items-end">
          <h2 id="t-hist" className="max-w-[10ch] text-h2 font-bold">Pegue de onde parou.</h2>
          <p className="max-w-[42ch] text-lede text-ink/80">
            Todas as sessões do período com busca, a passagem de um chat para outro sem perder o fio e o uso de cada modelo. Pode mexer: a busca funciona.
          </p>
        </div>
        <div className="mt-[clamp(44px,5vw,72px)] overflow-hidden rounded-[24px] bg-surface text-fg shadow-[0_40px_70px_-30px_#00302c]">
          <div className="flex items-center gap-3 border-b border-line px-4 py-2.5 sm:px-5">
            <Marca className="size-4" />
            <div role="tablist" aria-label="Painel" onKeyDown={teclasAbas} className="flex gap-1">
              {ABAS.map(([n], i) => (
                <button
                  key={n} type="button" role="tab" id={`aba-${i}`} aria-selected={aba === i} aria-controls="aba-painel" tabIndex={aba === i ? 0 : -1} onClick={() => setAba(i)}
                  className={cx('relative h-9 px-3 text-[14px] font-medium transition-colors', aba === i ? 'text-fg' : 'text-soft hover:text-fg')}
                >
                  {n}
                  <span className={cx('absolute inset-x-3 -bottom-2.5 h-0.5 rounded-full transition-colors', aba === i ? 'bg-codex' : 'bg-transparent')} />
                </button>
              ))}
            </div>
            <span className="ml-auto hidden font-mono text-[12px] text-soft sm:block">últimos 30 dias</span>
          </div>
          <div role="tabpanel" id="aba-painel" aria-labelledby={`aba-${aba}`} className="min-h-[420px] p-4 sm:p-6">
            <Atual />
          </div>
        </div>
      </div>
    </section>
  )
}
