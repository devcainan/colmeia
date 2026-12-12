import { useEffect, useRef, useState, type CSSProperties, type Ref } from 'react'
import { ArrowUpRight, KeyRound, Plus, RotateCcw } from 'lucide-react'
import { Comando, cx, GITHUB, LinkGitHub, Marca, Ponto, Terminal, type Estado, type Linha } from './pecas'
import { NAV } from './Topo'

/* ---------- 6. Feito com o que você já usa ---------- */

type Etq = [texto: string, fundo: string, extra?: string]
const ETIQUETAS: Etq[] = [
  ['Claude Code', 'var(--color-claude)', 'grande'],
  ['PowerShell', 'var(--color-paper)'],
  ['Git', 'var(--color-git)'],
  ['16|ferramentas no MCP painel', 'var(--color-ink)', 'numero'],
  ['PuTTY', 'var(--color-paper)'],
  ['Codex', 'var(--color-codex)', 'grande'],
  ['GitHub Actions', 'var(--color-paper)'],
  ['SSH sem senha', 'var(--color-lista)'],
  ['Whisper no PC', 'var(--color-nota)'],
  ['30|dias de histórico', 'var(--color-ink)', 'numero'],
  ['Tailscale', 'var(--color-paper)'],
  ['Node 22.12+', 'var(--color-ok)'],
  ['winget', 'var(--color-paper)'],
  ['xterm.js', 'var(--color-espera)'],
  ['React Flow', 'var(--color-paper)'],
  ['350 mil|tokens até passar o contexto', 'var(--color-ink)', 'numero'],
  ['Windows 10 e 11', 'var(--color-paper)'],
]
const GIROS = [-4, 3, -2, 5, -6, 2, -3, 4, -1, 6, -5, 3, -2, 4, -4, 2, -3]

export function FeitoCom() {
  return (
    <section aria-labelledby="t-feito" className="bg-ink">
      <div className="mx-auto max-w-[1360px] px-4 py-[clamp(80px,10vw,144px)] lg:px-11">
        <div className="grid gap-8 lg:grid-cols-[1.2fr_1fr] lg:items-end">
          <h2 id="t-feito" className="max-w-[12ch] text-h2 font-bold">Feito com o que você já usa.</h2>
          <p className="max-w-[42ch] text-lede text-fg/75">
            Sem conta e sem cadastro. A Colmeia lê o que o Claude Code e o Codex já gravam no seu PC, e todo agente que ela abre já vem com o MCP <code className="font-mono text-[0.9em]">painel</code> ligado.
          </p>
        </div>
        <ul className="pontos mt-[clamp(44px,5vw,72px)] flex flex-wrap items-center justify-center gap-x-5 gap-y-7 rounded-[34px] bg-surface px-5 py-12 ring-1 ring-line sm:px-12 sm:py-16">
          {ETIQUETAS.map(([texto, fundo, extra], i) => {
            const [num, leg] = texto.split('|')
            const escuro = fundo === 'var(--color-ink)'
            return (
              <li
                key={texto}
                className={cx('adesivo flutua rounded-full', escuro ? 'text-fg' : 'text-ink', extra === 'grande' ? 'px-7 py-4 text-[26px] font-bold tracking-tight' : extra === 'numero' ? 'rounded-[22px] px-6 py-3 text-center' : 'px-5 py-2.5 text-[17px] font-semibold')}
                style={{ background: fundo, '--r': `${GIROS[i]}deg`, '--d': `${4.5 + (i % 5) * 0.6}s`, '--atraso': `${-i * 0.7}s` } as CSSProperties}
              >
                {extra === 'numero' ? (
                  <>
                    <span className="block font-mono text-[34px] leading-none font-semibold tracking-tight text-espera">{num}</span>
                    <span className="mt-1 block text-[13px] text-fg/75">{leg}</span>
                  </>
                ) : texto}
              </li>
            )
          })}
        </ul>
      </div>
    </section>
  )
}

/* ---------- 7. De qualquer lugar, com a chave ---------- */

export function Acesso() {
  return (
    <section id="acesso" aria-labelledby="t-acesso" className="pontos bg-surface">
      <div className="mx-auto max-w-[1360px] px-4 py-[clamp(80px,10vw,144px)] lg:px-11">
        <div className="grid items-center gap-14 lg:grid-cols-[1fr_1fr]">
          <div>
            <h2 id="t-acesso" className="max-w-[12ch] text-h2 font-bold">De qualquer lugar, <span className="text-codex">com a chave.</span></h2>
            <p className="mt-8 max-w-[40ch] text-lede text-fg/75">Abra o painel no celular ou em outro PC da rede e responda o agente de lá.</p>
            <ol className="mt-8 space-y-4">
              {[
                ['A chave nasce sozinha', 'na primeira vez que a Colmeia sobe, e o instalador já abre o painel com ela.'],
                ['Copie o endereço', 'em Configurações › Outros aparelhos: os endereços deste PC, da rede local e do Tailscale.'],
                ['Abra no outro aparelho', 'e pronto. Sem a chave, nada responde pela rede.'],
              ].map(([t, d], i) => (
                <li key={t} className="flex gap-4">
                  <span className="grid size-8 shrink-0 place-items-center rounded-full bg-codex font-mono text-[14px] font-bold text-ink">{i + 1}</span>
                  <p className="pt-1 text-[16px] leading-snug text-fg/75"><strong className="font-semibold text-fg">{t}</strong> {d}</p>
                </li>
              ))}
            </ol>
            <p className="mt-6 flex max-w-[48ch] gap-2.5 text-[14px] leading-relaxed text-soft">
              <KeyRound className="mt-0.5 size-4 shrink-0" aria-hidden />
              Terminais e canvas pedem a chave sempre, até no próprio PC, porque abrem processos. Para trocar a chave, apague o arquivo .chave.
            </p>
          </div>

          <div className="relative mx-auto flex w-full max-w-[600px] items-end justify-between gap-6 pt-16" aria-hidden>
            <svg className="absolute inset-0 size-full overflow-visible" viewBox="0 0 100 100" preserveAspectRatio="none">
              <path d="M25 52 C 24 8, 46 2, 58 22" fill="none" stroke="var(--color-codex)" strokeWidth="2.5" strokeLinecap="round" className="voo" vectorEffect="non-scaling-stroke" />
            </svg>
            <div className="relative mb-10 w-[50%] rounded-[16px] bg-raised p-3 elevado">
              <div className="rounded-[10px] bg-ink p-3">
                <p className="flex items-center gap-1.5 text-[12px] font-semibold"><Marca className="size-3.5" />Colmeia</p>
                <p className="mt-2 flex items-center gap-1.5 font-mono text-[11px] text-ok"><Ponto estado="trabalhando" />rodando</p>
                <p className="mt-1 font-mono text-[11px] text-soft">porta 5190</p>
              </div>
              <p className="mt-2 text-center text-[12px] text-soft">Seu PC</p>
            </div>
            <div className="relative w-[44%] max-w-[250px] rounded-[30px] bg-raised p-2 elevado">
              <div className="overflow-hidden rounded-[24px] bg-ink">
                <p className="mx-auto mt-2 h-1.5 w-12 rounded-full bg-well" />
                <p className="mx-2 mt-2 truncate rounded-full bg-well px-2 py-1 font-mono text-[9.5px] text-soft">meu-pc:5190/?chave=••••</p>
                <div className="space-y-2 p-2.5">
                  <p className="flex items-center gap-1 font-mono text-[10px] text-espera"><Ponto estado="esperando" className="size-1.5" />1 esperando você</p>
                  <div className="rounded-xl bg-surface p-2 ring-[1.5px] ring-espera">
                    <p className="text-[11px] font-medium">Corrigir o login</p>
                    <p className="mt-1 text-[10px] text-soft">Rodar npm test?</p>
                    <p className="mt-2 w-fit rounded-full bg-espera px-2 py-0.5 text-[10px] font-semibold text-ink">Permitir</p>
                  </div>
                  <div className="rounded-xl bg-surface p-2 ring-1 ring-line">
                    <p className="text-[11px] font-medium">Refatorar o checkout</p>
                    <p className="mt-1 flex items-center gap-1 font-mono text-[10px] text-ok"><Ponto estado="trabalhando" className="size-1.5" />trabalhando</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="mt-[clamp(56px,6vw,88px)] flex flex-col gap-6 rounded-[24px] bg-ink p-6 ring-1 ring-line md:flex-row md:items-center md:p-8">
          <div className="md:flex-1">
            <h3 className="text-[22px] font-semibold tracking-tight">Versão nova? É um clique.</h3>
            <p className="mt-2 max-w-[62ch] text-[15px] leading-relaxed text-fg/75">
              A Colmeia confere o GitHub a cada 5 minutos e mostra o botão Atualizar quando há versão nova (também em Configurações › Versão). Você clica, ela baixa, instala o que mudou e reinicia; os terminais voltam sozinhos.
            </p>
          </div>
          <div className="flex items-center gap-3 rounded-[16px] bg-surface p-3 pl-4 ring-1 ring-line" aria-hidden>
            <div className="font-mono text-[12px]">
              <p className="text-soft">em uso · 3f9c2a1</p>
              <p className="text-espera">nova no GitHub · e4f5a6b</p>
            </div>
            <span className="rounded-full bg-espera px-3.5 py-1.5 text-[13px] font-semibold text-ink">Atualizar</span>
          </div>
        </div>
      </div>
    </section>
  )
}

/* ---------- 8. Perguntas ---------- */

const PERGUNTAS: [string, string][] = [
  ['Roda só no meu computador?', 'Roda. A Colmeia é um servidor pequeno no seu PC (porta 5190) que lê, só para leitura, os arquivos que o Claude Code e o Codex já gravam. Ela nunca escreve nas suas conversas.'],
  ['O que eu preciso ter instalado?', 'Windows 10 ou 11 e o Claude Code e/ou o Codex. O comando de instalação confere o Git e o Node 22.12 ou mais novo e, se faltar algum, instala pelo winget.'],
  ['O que o comando de instalação faz?', 'Baixa a Colmeia em %USERPROFILE%\\colmeia, instala as dependências, liga a partida automática ao entrar no Windows, sobe o painel e abre no navegador já com a chave. Rodar de novo não apaga nada: só atualiza a pasta.'],
  ['Funciona no macOS ou no Linux?', 'O instalador de um comando é só para Windows, por enquanto. A Colmeia foi feita e testada no Windows; nos outros sistemas dá para clonar e rodar à mão, sem garantia de que tudo funcione.'],
  ['Minhas conversas saem do meu PC?', 'A Colmeia não manda suas conversas para lugar nenhum: ela lê os arquivos das sessões no seu PC, e o áudio que vira texto é transcrito ali mesmo. Os agentes continuam falando com os serviços deles, como sempre.'],
  ['Como funciona a chave de acesso?', 'Pela rede, nada responde sem ela. Terminais e canvas pedem a chave sempre, até no próprio PC, porque abrem processos. Ela fica no arquivo .chave; apague o arquivo para gerar outra.'],
  ['Como eu atualizo?', 'Em Configurações › Versão, Procurar agora confere o GitHub, e o botão Atualizar aparece quando há versão nova. Rodar o comando de instalação de novo também atualiza.'],
  ['É grátis?', 'É, e o código está no GitHub. O custo que o painel mostra é uma estimativa pelo preço da API: quem usa a assinatura do Claude ou do Codex não paga por token.'],
  ['Como tiro a partida automática?', 'Apague o Colmeia.vbs da pasta de inicialização do Windows (digite shell:startup no Executar). Para instalar sem ela, rode $env:COLMEIA_SEM_PARTIDA = \'1\' antes do comando.'],
]

export function Perguntas() {
  return (
    <section id="perguntas" aria-labelledby="t-faq" className="faixa-clara bg-paper pb-[calc(clamp(80px,10vw,144px)+40px)] text-ink">
      <div className="mx-auto grid max-w-[1360px] gap-10 px-4 pt-[clamp(80px,10vw,144px)] lg:grid-cols-[0.8fr_1.2fr] lg:px-11">
        <h2 id="t-faq" className="max-w-[10ch] self-start text-h2 font-bold lg:sticky lg:top-8">Perguntas, respondidas.</h2>
        <div className="space-y-4">
          {PERGUNTAS.map(([p, r], i) => (
            <details
              key={p}
              open={i === 0}
              className="group rounded-[22px] bg-white shadow-[0_0_0_2px_var(--color-ink),0_6px_0_var(--color-ink)] [transform:rotate(var(--r))] transition-transform duration-300 ease-mola hover:[transform:rotate(0deg)] open:[transform:rotate(0deg)]"
              style={{ '--r': `${[-0.4, 0.5, -0.3, 0.6, -0.5, 0.3, -0.6, 0.4, -0.3][i]}deg` } as CSSProperties}
            >
              <summary className="flex cursor-pointer list-none items-center gap-4 rounded-[22px] px-5 py-4 text-[18px] font-semibold tracking-tight sm:px-6 sm:text-[19px] [&::-webkit-details-marker]:hidden">
                <span className="flex-1">{p}</span>
                <span className="grid size-[34px] shrink-0 place-items-center rounded-full bg-espera transition-[transform,background-color] duration-300 ease-mola group-open:rotate-45 group-open:bg-claude">
                  <Plus className="size-4" strokeWidth={2.75} aria-hidden />
                </span>
              </summary>
              <p className="mx-5 border-t-[1.5px] border-dashed border-ink/25 pt-4 pb-5 text-[16px] leading-relaxed text-ink/80 sm:mx-6">{r}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  )
}

/* ---------- faixa inclinada entre as perguntas e o fim ---------- */

const FRASES: [string, string, string][] = [
  ['só mais ', 'um', ' ajuste'],
  ['roda os testes ', 'de novo', ''],
  ['esqueci de responder o ', 'Codex', ''],
  ['quem abriu ', 'esse', ' terminal?'],
  ['era pra ser ', 'rapidinho', ''],
  ['pode ', 'continuar', ''],
]
const CORES = ['text-claude', 'text-ok', 'text-codex', 'text-espera', 'text-sub', 'text-claude']

function Frases({ oculta }: { oculta?: boolean }) {
  return (
    <ul className="flex shrink-0 items-center" aria-hidden={oculta || undefined}>
      {FRASES.map(([a, b, c], i) => (
        <li key={i} className="flex items-center px-7 text-[clamp(20px,2.4vw,32px)] font-semibold tracking-tight whitespace-nowrap">
          <span className="mr-3 text-[0.8em] text-soft" aria-hidden>“</span>
          <span>{a}<span className={cx('font-mono font-medium', CORES[i])}>{b}</span>{c}</span>
          <span className="ml-3 text-[0.8em] text-soft" aria-hidden>”</span>
        </li>
      ))}
    </ul>
  )
}

export function Faixa() {
  return (
    <div className="relative z-10 -my-10 [overflow-x:clip]">
      <div className="marquise-faixa -mx-[5%] -rotate-[1.6deg] bg-ink py-5 text-fg shadow-[0_20px_40px_-20px_#000c]">
        <p className="sr-only">Coisas que a gente diz para os agentes:</p>
        <div className="marquise flex w-max">
          <Frases />
          <Frases oculta />
        </div>
      </div>
    </div>
  )
}

/* ---------- 9. O fim: a sua vez ---------- */

type Resposta = 'esperando' | 'permitido' | 'recusado'
const SAIDA: Record<Resposta, { estado: Estado; linhas: Linha[] }> = {
  esperando: { estado: 'esperando', linhas: [{ t: '> o login expira cedo demais', tom: 'pedido' }, { t: '• O token vence em 15 min, não em 15 h' }] },
  permitido: { estado: 'trabalhando', linhas: [{ t: '✓ Permitido', tom: 'ok' }, { t: '• Editando src/auth/sessao.ts' }, { t: '  8 testes passaram', tom: 'ok' }] },
  recusado: { estado: 'parada', linhas: [{ t: '✗ Recusado', tom: 'erro' }, { t: 'O agente espera a próxima instrução.', tom: 'meta' }] },
}

function Tecla({ rotulo, baixo, onClick, larga, nome }: { rotulo: string; baixo: boolean; onClick: () => void; larga?: boolean; nome: string }) {
  return (
    <button type="button" onClick={onClick} aria-label={nome} className={cx('tecla relative', baixo && 'baixo')}>
      <span className="sombra-tecla absolute inset-x-3 -bottom-3 h-5 rounded-full bg-[#5a3a00]/45 blur-md" aria-hidden />
      <span className="relative block rounded-[20px] bg-gradient-to-b from-[#d9d2bf] to-[#aaa18a] p-[3px] pb-[11px] shadow-[inset_0_-2px_0_#0002]">
        <span className={cx('block rounded-[16px] bg-gradient-to-b from-white to-[#ece5d4] py-5 text-[22px] font-semibold text-ink shadow-[inset_0_1px_0_#fff,inset_0_-3px_6px_#0000000f]', larga ? 'px-12 sm:px-16' : 'px-7')}>
          {rotulo}
        </span>
      </span>
    </button>
  )
}

export function Final({ ouvindo, ref }: { ouvindo: boolean; ref?: Ref<HTMLElement> }) {
  const [resposta, setResposta] = useState<Resposta>('esperando')
  const [baixa, setBaixa] = useState<'enter' | 'esc' | null>(null)
  const timer = useRef(0)
  const apertar = (t: 'enter' | 'esc') => {
    setBaixa(t)
    clearTimeout(timer.current)
    timer.current = window.setTimeout(() => setBaixa(null), 140)
    setResposta((r) => (r === 'esperando' ? (t === 'enter' ? 'permitido' : 'recusado') : r))
  }
  useEffect(() => {
    if (!ouvindo) return
    const f = (e: KeyboardEvent) => {
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return
      // Enter num botão, link ou campo é do próprio elemento
      if ((e.target as HTMLElement).closest?.('input, textarea, select, button, a, summary, [contenteditable]')) return
      if (e.key === 'Enter') { e.preventDefault(); apertar('enter') }
      else if (e.key === 'Escape') apertar('esc')
    }
    window.addEventListener('keydown', f)
    return () => window.removeEventListener('keydown', f)
    // apertar só usa setters e um ref: não fica velho
  }, [ouvindo])
  useEffect(() => () => clearTimeout(timer.current), [])

  const s = SAIDA[resposta]
  return (
    <section ref={ref} id="instalar" aria-labelledby="t-fim" className="faixa-cor bg-espera pt-[calc(clamp(80px,10vw,144px)+30px)] pb-[calc(clamp(80px,10vw,144px)+44px)] text-ink">
      <div className="mx-auto flex max-w-[1360px] flex-col items-center px-4 text-center lg:px-11">
        <h2 id="t-fim" className="max-w-[11ch] text-display font-bold">Uma aba. Todos os agentes.</h2>

        <div className="mt-[clamp(40px,5vw,64px)] w-full max-w-[460px]">
          <Terminal
            agente="codex" titulo="Corrigir o login" projeto="api-pedidos" estado={s.estado} linhas={s.linhas} digitando={resposta !== 'esperando'}
            pergunta={resposta === 'esperando' ? 'Editar src/auth/sessao.ts?' : undefined} onPermitir={() => apertar('enter')}
          />
        </div>
        <div className="mt-10 flex items-end gap-5">
          <Tecla rotulo="Esc" nome="Esc: recusar" baixo={baixa === 'esc'} onClick={() => apertar('esc')} />
          <Tecla rotulo="Enter ⏎" nome="Enter: permitir" larga baixo={baixa === 'enter'} onClick={() => apertar('enter')} />
        </div>
        <p className="mt-6 min-h-6 text-[15px] font-medium" aria-live="polite">
          {resposta === 'esperando' ? (
            <><span className="so-mouse">Aperte Enter. Esta página está ouvindo.</span><span className="so-toque">Toque no Enter para permitir.</span></>
          ) : (
            <>
              {resposta === 'permitido' ? 'Permitido. O agente seguiu.' : 'Recusado. O agente parou.'}{' '}
              <button type="button" onClick={() => setResposta('esperando')} className="ml-1 inline-flex items-center gap-1 underline decoration-ink/40 underline-offset-4 hover:decoration-ink">
                <RotateCcw className="size-3.5" aria-hidden />de novo
              </button>
            </>
          )}
        </p>

        <div className="mt-[clamp(48px,6vw,80px)] flex w-full max-w-[820px] flex-col items-center gap-5">
          <Comando />
          <LinkGitHub claro />
        </div>
        <ol className="mt-6 flex max-w-[860px] flex-wrap justify-center gap-x-5 gap-y-1.5 text-[13.5px] text-ink/75">
          {['Confere o Git e o Node 22.12+ (winget instala o que faltar)', 'Baixa em %USERPROFILE%\\colmeia', 'Instala as dependências', 'Liga a partida com o Windows', 'Abre o painel com a chave'].map((t, i) => (
            <li key={t}><span className="font-mono font-semibold">{i + 1}.</span> {t}</li>
          ))}
        </ol>
      </div>
    </section>
  )
}

/* ---------- rodapé ---------- */

export function Rodape() {
  return (
    <footer className="relative z-10 -mt-11 rounded-t-[44px] bg-ink">
      <div className="mx-auto max-w-[1360px] px-4 pt-[clamp(64px,8vw,112px)] pb-10 lg:px-11">
        <p className="max-w-[16ch] text-[clamp(36px,4.6vw,64px)] leading-[0.98] font-bold tracking-[-0.04em]">Feito para quem tem seis terminais abertos.</p>
        <p className="mt-5 max-w-[48ch] text-[16px] text-fg/75">Roda no seu PC e lê o que os agentes já gravam nele. Nada de conta, nada de cadastro.</p>
        <nav aria-label="Rodapé" className="mt-10">
          <ul className="grid grid-cols-2 gap-2.5 sm:flex sm:flex-wrap">
            {NAV.map(([n, h]) => (
              <li key={h}><a href={h} className="block rounded-full bg-fg/8 px-4 py-2.5 text-center text-[14px] font-medium transition-colors hover:bg-fg/15">{n}</a></li>
            ))}
            <li><a href={GITHUB} className="flex items-center justify-center gap-1 rounded-full bg-fg/8 px-4 py-2.5 text-[14px] font-medium transition-colors hover:bg-fg/15">GitHub <ArrowUpRight className="size-3.5" aria-hidden /></a></li>
            <li><a href="#instalar" className="block rotate-2 rounded-full bg-espera px-4 py-2.5 text-center text-[14px] font-semibold text-ink transition-transform hover:rotate-0">Instalar</a></li>
          </ul>
        </nav>
        <div className="mt-14 flex flex-col gap-2 border-t border-line pt-6 text-[12.5px] text-fg/50 sm:flex-row sm:justify-between">
          <p className="flex items-center gap-2"><Marca className="size-4 shrink-0" /><span>Colmeia · criado e desenvolvido por <a href="https://github.com/devcainan" className="font-medium text-fg/80 underline-offset-4 hover:text-fg hover:underline">Cainan Maia</a> · código aberto (MIT)</span></p>
          <p>Claude Code é marca da Anthropic. Codex é marca da OpenAI.</p>
        </div>
      </div>
    </footer>
  )
}
