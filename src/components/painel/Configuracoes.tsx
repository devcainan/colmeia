import { useEffect, useState, type ReactNode } from 'react'
import {
  ArrowRightLeft, Bot, Check, CircleCheck, Copy, GitCommitHorizontal, KeyRound, Monitor, Moon, Palette, Play, RefreshCw, Server, Smartphone, Sun,
  TriangleAlert, UserX, type LucideIcon,
} from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Confirmar, type Pergunta } from '@/components/canvas/Confirmar'
import { COR } from '@/components/canvas/cores'
import { Atualizar } from '@/components/painel/Atualizar'
import { ESTILOS, type Estilo } from '@/components/topo/estilos'
import { copiarTexto } from '@/lib/area'
import { chaveDoPainel, enviar } from '@/lib/dados'
import type { EstadoCanvas, Retrato } from '@/lib/tipos'
import { cn } from '@/lib/utils'

const MAXIMO = 20000

const SECOES: { id: string; rotulo: string; Icone: LucideIcon }[] = [
  { id: 'aparencia', rotulo: 'Aparência', Icone: Palette },
  { id: 'servidores', rotulo: 'Servidores', Icone: Server },
  { id: 'aparelhos', rotulo: 'Outros aparelhos', Icone: Smartphone },
  { id: 'regras', rotulo: 'Regras dos agentes', Icone: Bot },
  { id: 'contexto', rotulo: 'Passagem de contexto', Icone: ArrowRightLeft },
  { id: 'versao', rotulo: 'Versão', Icone: GitCommitHorizontal },
]

type Config = { regras: string; padrao: string; enderecos: string[]; versao: { commit: string; data: string; titulo: string } | null }
type Putty = { sessoes: string[]; acessos: Record<string, string>; chave: string | null }
type Recado = { texto: string; erro?: boolean } | null

type Props = {
  handoff: EstadoCanvas['handoff']
  atualizacao: Retrato['atualizacao']
  /** abre o canvas com um Claude e o PuTTY da sessão ligados (ou vai até o par que já existe) */
  abrirServidor: (sessao: string) => void
  estilo: Estilo
  setEstilo: (e: Estilo) => void
  tema: string
  setTema: (t: string) => void
}

/** Configurações da Colmeia: aparência, servidores do PuTTY, endereços para outros aparelhos, regras, contexto e versão. */
export function Configuracoes({ handoff, atualizacao, abrirServidor, estilo, setEstilo, tema, setTema }: Props) {
  const [cfg, setCfg] = useState<Config | null>(null)
  const [erro, setErro] = useState<string | null>(null)
  const [ativa, setAtiva] = useState(SECOES[0].id)

  useEffect(() => {
    enviar<Config>('GET', '/api/config').then(setCfg).catch((e) => setErro((e as Error).message))
  }, [])

  // a seção que está no alto da tela fica marcada na navegação ao lado
  useEffect(() => {
    const obs = new IntersectionObserver((es) => {
      const visivel = es.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0]
      if (visivel) setAtiva(visivel.target.id)
    }, { rootMargin: '-72px 0px -60% 0px' })
    for (const s of SECOES) { const el = document.getElementById(s.id); if (el) obs.observe(el) }
    return () => obs.disconnect()
  }, [])

  return (
    <div className="grid gap-6 lg:grid-cols-[210px_minmax(0,1fr)]">
      <nav className="flex gap-1 overflow-x-auto lg:sticky lg:top-20 lg:grid lg:self-start" aria-label="Seções das configurações">
        <h2 className="hidden px-3 pb-2 text-xs font-medium text-muted-foreground lg:block">Configurações</h2>
        {SECOES.map(({ id, rotulo, Icone }) => (
          <button key={id} type="button" onClick={() => { setAtiva(id); document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' }) }}
            className={cn('flex shrink-0 items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm transition-colors',
              ativa === id ? 'bg-muted font-medium text-foreground' : 'text-muted-foreground hover:bg-muted/50 hover:text-foreground')}>
            <Icone className="size-4" />{rotulo}
          </button>
        ))}
      </nav>

      <div className="grid min-w-0 gap-6">
        {erro && <p className="text-sm text-destructive">Não deu para ler as configurações: {erro}</p>}
        <Aparencia estilo={estilo} setEstilo={setEstilo} tema={tema} setTema={setTema} />
        <Servidores abrirServidor={abrirServidor} />
        <Aparelhos enderecos={cfg?.enderecos ?? null} />
        <Regras cfg={cfg} aoSalvar={(regras) => setCfg((c) => (c ? { ...c, regras } : c))} />
        <Contexto handoff={handoff} />
        <Versao versao={cfg?.versao ?? null} atualizacao={atualizacao} carregando={!cfg} />
      </div>
    </div>
  )
}

/** Desenho pequeno de cada estilo do topo: onde ficam as abas e o estado. */
function Miniatura({ estilo }: { estilo: Estilo }) {
  const barra = 'absolute rounded-[3px] bg-foreground/25'
  const ponto = (cor: string, x: number) => <span key={x} className="absolute top-[7px] size-2 rounded-full ring-1" style={{ left: x, background: `color-mix(in oklch, ${cor} 35%, transparent)`, color: cor, boxShadow: `0 0 0 1.5px ${cor}` }} />
  return (
    <div className="relative h-16 overflow-hidden rounded-md border border-border/70 bg-background">
      {estilo === 'classico' && <><span className="absolute inset-x-0 top-0 h-[18px] border-b border-border bg-muted/60" /><span className={cn(barra, 'top-[7px] left-2 h-1 w-14')} /><span className={cn(barra, 'top-[7px] right-2 h-1 w-6')} /></>}
      {estilo === 'comando' && <><span className="absolute inset-x-0 top-0 h-[18px] border-b border-border bg-muted/60" /><span className={cn(barra, 'top-[7px] left-2 h-1 w-6')} /><span className="absolute top-[4px] left-1/2 h-2.5 w-16 -translate-x-1/2 rounded-sm border border-foreground/30" /></>}
      {estilo === 'trilho' && <><span className="absolute inset-y-0 left-0 w-5 border-r border-border bg-muted/60" />{[0, 1, 2, 3].map((i) => <span key={i} className={cn(barra, 'left-[6px] size-2')} style={{ top: 6 + i * 11 }} />)}</>}
      {estilo === 'duas' && <><span className="absolute inset-x-0 top-0 h-[16px] bg-muted/60" /><span className="absolute inset-x-0 top-[16px] h-[10px] border-y border-border bg-muted" /><span className={cn(barra, 'top-[6px] left-2 h-1 w-14')} /><span className="absolute top-[19px] left-2 h-1 w-10 rounded-[3px]" style={{ background: 'var(--ok)' }} /><span className="absolute top-[19px] left-14 h-1 w-6 rounded-[3px]" style={{ background: 'var(--espera)' }} /></>}
      {estilo === 'pilula' && <>{[[6, 14], [38, 34], [86, 18]].map(([x, w]) => <span key={x} className="absolute top-[5px] h-2.5 rounded-full border border-foreground/30 bg-muted" style={{ left: `${x}%`, width: `${w}%` }} />)}</>}
      {estilo === 'sala' && <><span className="absolute inset-x-0 top-0 h-[20px] border-b border-border bg-muted/60" /><span className={cn(barra, 'top-[8px] left-2 h-1 w-6')} />{ponto('var(--ok)', 50)}{ponto('var(--espera)', 62)}{ponto('var(--ok)', 74)}{ponto('var(--fechada)', 86)}</>}
      <span className="absolute right-2 bottom-2 left-2 grid grid-cols-3 gap-1" style={estilo === 'trilho' ? { left: 28 } : undefined}>{[0, 1, 2].map((i) => <span key={i} className="h-4 rounded-sm bg-muted" />)}</span>
    </div>
  )
}

function Aparencia({ estilo, setEstilo, tema, setTema }: { estilo: Estilo; setEstilo: (e: Estilo) => void; tema: string; setTema: (t: string) => void }) {
  return (
    <Secao id="aparencia" Icone={Palette} titulo="Aparência"
      descricao="O tema e o estilo da barra de cima. Vale só para este aparelho: cada PC ou celular escolhe o seu.">
      <div className="flex flex-wrap items-center gap-3">
        <span className="text-sm font-medium">Tema</span>
        <div className="flex rounded-lg bg-muted p-[3px] text-sm" role="radiogroup" aria-label="Tema">
          {([['dark', 'Escuro', Moon], ['light', 'Claro', Sun]] as const).map(([v, r, Icone]) => (
            <button key={v} type="button" role="radio" aria-checked={tema === v} onClick={() => setTema(v)}
              className={cn('flex h-7 items-center gap-1.5 rounded-md px-3 font-medium transition-colors', tema === v ? 'bg-background shadow-sm dark:bg-input/40' : 'text-muted-foreground hover:text-foreground')}>
              <Icone className="size-3.5" />{r}
            </button>
          ))}
        </div>
      </div>
      <span className="text-sm font-medium">Barra de cima</span>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3" role="radiogroup" aria-label="Estilo da barra de cima">
        {ESTILOS.map((e) => {
          const ativo = e.id === estilo
          return (
            <button key={e.id} type="button" role="radio" aria-checked={ativo} onClick={() => setEstilo(e.id)}
              className={cn('grid gap-2.5 rounded-xl border p-3 text-left transition-colors', ativo ? 'border-foreground/70 bg-muted/50 ring-1 ring-foreground/40' : 'border-border hover:bg-muted/40')}>
              <Miniatura estilo={e.id} />
              <span className="flex items-center gap-2 text-sm font-medium">{e.nome}{ativo && <Check className="ml-auto size-4" />}</span>
              <span className="text-xs leading-snug text-muted-foreground">{e.ideia}</span>
            </button>
          )
        })}
      </div>
    </Secao>
  )
}

function Secao({ id, Icone, titulo, descricao, acao, children }: { id: string; Icone: LucideIcon; titulo: string; descricao: ReactNode; acao?: ReactNode; children: ReactNode }) {
  return (
    <Card id={id} className="scroll-mt-20 gap-5">
      <CardHeader className="flex items-start gap-3">
        <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-muted"><Icone className="size-4.5" /></span>
        <div className="grid min-w-0 flex-1 gap-1">
          <CardTitle>{titulo}</CardTitle>
          <CardDescription>{descricao}</CardDescription>
        </div>
        {acao}
      </CardHeader>
      <CardContent className="grid gap-4">{children}</CardContent>
    </Card>
  )
}

function Copiar({ texto, rotulo = 'Copiar' }: { texto: string; rotulo?: string }) {
  const [ok, setOk] = useState(false)
  return (
    <Button size="sm" variant="outline" className="shrink-0" onClick={() => { if (copiarTexto(texto)) { setOk(true); setTimeout(() => setOk(false), 1500) } }}>
      {ok ? <Check style={{ color: 'var(--ok)' }} /> : <Copy />}{ok ? 'Copiado' : rotulo}
    </Button>
  )
}

const Aviso = ({ recado }: { recado: Recado }) => (recado
  ? <p className={cn('text-xs', recado.erro && 'text-destructive')} style={recado.erro ? undefined : { color: 'var(--ok)' }}>{recado.texto}</p>
  : null)

// ---------- Servidores (PuTTY) ----------

function Servidores({ abrirServidor }: { abrirServidor: (sessao: string) => void }) {
  const [putty, setPutty] = useState<Putty | null>(null)
  const [recado, setRecado] = useState<Recado>(null)
  const [pergunta, setPergunta] = useState<Pergunta | null>(null)
  const ler = () => enviar<Putty>('GET', '/api/putty').then(setPutty).catch((e) => setRecado({ texto: (e as Error).message, erro: true }))
  useEffect(() => { void ler() }, [])

  const atalho = async (sessao: string) => {
    try {
      const { arquivo } = await enviar<{ arquivo: string }>('POST', '/api/putty/atalho', { sessao })
      setRecado({ texto: `Atalho criado na Área de Trabalho: ${arquivo.split(/[\\/]/).pop()}` })
    } catch (e) { setRecado({ texto: `Não deu para criar o atalho: ${(e as Error).message}`, erro: true }) }
  }
  const esquecer = (sessao: string, usuario: string) => setPergunta({
    titulo: `Esquecer o login de ${sessao}?`, botao: 'Esquecer', perigo: false,
    linhas: [
      `O PuTTY ${sessao} volta a pedir login e senha ao abrir. Para entrar sozinho de novo, use "Entrar sem senha daqui em diante" no botão direito dele.`,
      `A chave deste PC continua liberada no servidor para ${usuario}. Para cortar de vez, apague lá no ~/.ssh/authorized_keys a linha que termina em colmeia@ e o nome deste PC.`,
    ],
    responder: async (sim) => {
      setPergunta(null)
      if (!sim) return
      try { await enviar('DELETE', '/api/putty/acesso', { sessao }); setRecado({ texto: `${sessao} volta a pedir senha.` }); void ler() }
      catch (e) { setRecado({ texto: (e as Error).message, erro: true }) }
    },
  })

  return (
    <Secao id="servidores" Icone={Server} titulo="Servidores"
      descricao="As sessões salvas no PuTTY deste PC. Abra uma no canvas com um Claude ligado a ela, ou crie um atalho que faz isso pela Área de Trabalho."
      acao={<Button size="icon" variant="ghost" className="size-8" onClick={() => void ler()} aria-label="Ler de novo as sessões do PuTTY" title="Ler de novo"><RefreshCw /></Button>}>
      {!putty ? <p className="text-sm text-muted-foreground">Lendo as sessões do PuTTY…</p>
        : !putty.sessoes.length ? (
          <p className="rounded-lg border border-dashed border-border px-4 py-6 text-center text-sm text-muted-foreground">
            Nenhuma sessão salva no PuTTY deste PC. Abra o PuTTY, preencha o servidor e use Save: ela aparece aqui.
          </p>
        ) : (
          <div className="grid gap-2">
            {putty.sessoes.map((nome) => {
              const usuario = putty.acessos[nome]
              return (
                <div key={nome} className="flex flex-wrap items-center gap-3 rounded-lg border border-border/70 px-3 py-2.5">
                  <span className="grid size-8 shrink-0 place-items-center rounded-md bg-muted"><Server className="size-4" style={{ color: COR.putty }} /></span>
                  <div className="grid min-w-40 flex-1 gap-0.5">
                    <span className="text-sm font-medium">{nome}</span>
                    {usuario
                      ? <span className="flex items-center gap-1.5 text-xs text-muted-foreground"><KeyRound className="size-3" style={{ color: 'var(--ok)' }} />Entra sem senha como <b className="font-medium text-foreground">{usuario}</b></span>
                      : <span className="text-xs text-muted-foreground">Pede login e senha ao abrir</span>}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    <Button size="sm" onClick={() => abrirServidor(nome)}><Play />Abrir no canvas</Button>
                    <Button size="sm" variant="outline" onClick={() => void atalho(nome)} title="Cria na Área de Trabalho um atalho que abre a Colmeia com um Claude e este PuTTY"><Monitor />Atalho</Button>
                    {usuario && <Button size="icon" variant="ghost" className="size-8" onClick={() => esquecer(nome, usuario)} aria-label={`Esquecer o login de ${nome}`} title="Esquecer o login (volta a pedir senha)"><UserX /></Button>}
                  </div>
                </div>
              )
            })}
          </div>
        )}
      {putty && putty.sessoes.some((n) => !putty.acessos[n]) && (
        <p className="text-xs text-muted-foreground">
          Para um servidor entrar sem senha: abra no canvas, entre com a senha uma vez e, no botão direito do PuTTY, use <b className="font-medium text-foreground">Entrar sem senha daqui em diante</b>. Nenhuma senha fica guardada.
        </p>
      )}
      <Aviso recado={recado} />
      {putty?.chave && (
        <div className="grid gap-2 rounded-lg bg-muted/40 p-3">
          <div className="flex items-center gap-2">
            <KeyRound className="size-4 text-muted-foreground" />
            <span className="flex-1 text-xs font-medium">Chave SSH deste PC</span>
            <Copiar texto={putty.chave} rotulo="Copiar a linha" />
          </div>
          <code className="truncate font-mono text-[11px] text-muted-foreground" title={putty.chave}>{putty.chave}</code>
          <p className="text-xs text-muted-foreground">Para liberar este PC em outro servidor à mão, ponha esta linha no ~/.ssh/authorized_keys de lá. Apagar a linha no servidor corta o acesso.</p>
        </div>
      )}
      {pergunta && <Confirmar pergunta={pergunta} />}
    </Secao>
  )
}

// ---------- Outros aparelhos ----------

const TAILSCALE = /^100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\./
const LOCAL = /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/

function Aparelhos({ enderecos }: { enderecos: string[] | null }) {
  const porta = location.port || (location.protocol === 'https:' ? '443' : '80')
  const chave = chaveDoPainel()
  const linhas = [
    { ip: 'localhost', rotulo: 'Este PC', dica: 'Só aqui. Por este endereço o login de sistemas abertos em páginas do canvas vale lá dentro.' },
    ...(enderecos ?? []).map((ip) => TAILSCALE.test(ip)
      ? { ip, rotulo: 'Tailscale', dica: 'Abre de qualquer lugar, nos aparelhos com o Tailscale ligado.' }
      : LOCAL.test(ip) ? { ip, rotulo: 'Rede local', dica: 'Abre nos aparelhos da mesma rede (o Wi-Fi ou o cabo da empresa).' }
        : { ip, rotulo: 'Outra rede', dica: 'Endereço de outra placa de rede deste PC.' }),
  ]
  return (
    <Secao id="aparelhos" Icone={Smartphone} titulo="Outros aparelhos"
      descricao="Endereços para abrir esta Colmeia em outro PC ou no celular. Cada um já leva a chave.">
      {!enderecos ? <p className="text-sm text-muted-foreground">Lendo os endereços…</p> : (
        <div className="grid gap-2">
          {linhas.map(({ ip, rotulo, dica }) => (
            <div key={ip} className="flex flex-wrap items-center gap-3 rounded-lg border border-border/70 px-3 py-2.5">
              <div className="grid min-w-48 flex-1 gap-0.5">
                <span className="flex items-center gap-2 text-sm font-medium">{rotulo}<code className="font-mono text-xs font-normal text-muted-foreground">http://{ip}:{porta}/?chave=••••••</code></span>
                <span className="text-xs text-muted-foreground">{dica}</span>
              </div>
              <Copiar texto={`http://${ip}:${porta}/?chave=${chave}`} rotulo="Copiar endereço" />
            </div>
          ))}
        </div>
      )}
      <p className="flex items-start gap-2 text-xs text-muted-foreground">
        <TriangleAlert className="mt-px size-3.5 shrink-0" style={{ color: 'var(--espera)' }} />
        Quem tem o endereço com a chave abre e usa os terminais deste PC. Mande só para aparelhos seus.
      </p>
    </Secao>
  )
}

// ---------- Regras dos agentes ----------

function Regras({ cfg, aoSalvar }: { cfg: Config | null; aoSalvar: (regras: string) => void }) {
  const [regras, setRegras] = useState('')
  const [recado, setRecado] = useState<Recado>(null)
  useEffect(() => { if (cfg) setRegras(cfg.regras) }, [cfg])
  const salvas = cfg?.regras ?? null
  const personalizadas = !!cfg && salvas !== cfg.padrao

  const salvar = async () => {
    try {
      await enviar('PUT', '/api/config', { regras })
      // vazio volta ao padrão no servidor: mostra o que ficou valendo
      aoSalvar(regras.trim() ? regras : cfg!.padrao)
      setRecado({ texto: 'Salvo. Vale para as sessões que a Colmeia abrir daqui em diante.' })
      setTimeout(() => setRecado(null), 4000)
    } catch (e) { setRecado({ texto: (e as Error).message, erro: true }) }
  }

  return (
    <Secao id="regras" Icone={Bot} titulo="Regras dos agentes"
      descricao="Como os agentes usam o canvas: notas, checklists, Git, páginas e trabalhadores. Vão para todo Claude e Codex que a Colmeia abrir."
      acao={cfg && <Badge variant={personalizadas ? 'default' : 'secondary'}>{personalizadas ? 'Personalizadas' : 'Padrão'}</Badge>}>
      <Textarea value={regras} onChange={(e) => setRegras(e.target.value)} disabled={salvas === null} spellCheck={false}
        className="h-[24rem] resize-y font-mono text-xs leading-relaxed" aria-label="Regras dos agentes" />
      <div className="flex flex-wrap items-center gap-2">
        <Button size="sm" onClick={() => void salvar()} disabled={salvas === null || regras === salvas || regras.length > MAXIMO}>Salvar</Button>
        <Button size="sm" variant="outline" onClick={() => setRegras(cfg!.padrao)} disabled={!cfg || regras === cfg.padrao}>Voltar ao padrão</Button>
        {salvas !== null && regras !== salvas && <Button size="sm" variant="ghost" onClick={() => setRegras(salvas)}>Desfazer mudanças</Button>}
        <span className={cn('ml-auto font-mono text-[11px]', regras.length > MAXIMO ? 'text-destructive' : 'text-muted-foreground')}>{regras.length.toLocaleString('pt-BR')} / {MAXIMO.toLocaleString('pt-BR')}</span>
      </div>
      <Aviso recado={recado} />
      <p className="text-xs text-muted-foreground">As sessões já abertas seguem com as regras de quando abriram; o Reiniciar sessão de um terminal aplica as novas nele.</p>
    </Secao>
  )
}

// ---------- Passagem de contexto ----------

function Contexto({ handoff }: { handoff: EstadoCanvas['handoff'] }) {
  const [limite, setLimite] = useState(String(Math.round(handoff.limite / 1000)))
  useEffect(() => setLimite(String(Math.round(handoff.limite / 1000))), [handoff.limite])
  const gravar = (h: Partial<EstadoCanvas['handoff']>) => void enviar('PUT', '/api/canvas', { handoff: { ...handoff, ...h } }).catch(() => {})
  const valido = Number(limite) >= 50 && Number(limite) <= 950

  return (
    <Secao id="contexto" Icone={ArrowRightLeft} titulo="Passagem de contexto"
      descricao="Quando um Claude do canvas passa do limite e para, ele escreve um resumo .md e continua num chat novo, no mesmo nó. Vale para o líder e os trabalhadores."
      acao={
        <button type="button" role="switch" aria-checked={handoff.ligado} aria-label="Passagem de contexto ligada" onClick={() => gravar({ ligado: !handoff.ligado })}
          className={cn('relative mt-1 h-5 w-9 shrink-0 rounded-full transition-colors', handoff.ligado ? 'bg-[var(--ok)]' : 'bg-muted-foreground/30')}>
          <span className={cn('absolute top-0.5 size-4 rounded-full bg-white shadow transition-all', handoff.ligado ? 'left-[18px]' : 'left-0.5')} />
        </button>
      }>
      <div className={cn('flex flex-wrap items-center gap-3', !handoff.ligado && 'opacity-50')}>
        <label htmlFor="limite-handoff" className="text-sm">Passar adiante com</label>
        <Input id="limite-handoff" type="number" min={50} max={950} step={50} value={limite} disabled={!handoff.ligado}
          onChange={(e) => setLimite(e.target.value)} onBlur={() => { if (valido) gravar({ limite: Number(limite) * 1000 }) }}
          className={cn('h-8 w-24 text-sm', !valido && 'border-destructive')} />
        <span className="text-sm text-muted-foreground">mil tokens de contexto</span>
      </div>
      <p className="text-xs text-muted-foreground">{valido ? 'Entre 50 e 950. Quanto menor, mais cedo ele troca para um chat novo e mais enxuto fica cada chat.' : 'Use um número entre 50 e 950.'}</p>
    </Secao>
  )
}

// ---------- Versão ----------

function Versao({ versao, atualizacao, carregando }: { versao: Config['versao']; atualizacao: Retrato['atualizacao']; carregando: boolean }) {
  const [procurando, setProcurando] = useState(false)
  const [recado, setRecado] = useState<Recado>(null)
  const procurar = async () => {
    setProcurando(true)
    try {
      const { atualizacao: a } = await enviar<{ atualizacao: Retrato['atualizacao'] }>('POST', '/api/config/conferir')
      setRecado({ texto: a ? 'Tem versão nova no GitHub.' : 'Conferido agora: está em dia.' })
    } catch (e) { setRecado({ texto: (e as Error).message, erro: true }) }
    setProcurando(false)
  }
  const data = versao ? new Date(versao.data).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : ''

  return (
    <Secao id="versao" Icone={GitCommitHorizontal} titulo="Versão"
      descricao="A Colmeia confere o GitHub a cada 5 minutos. Atualizar puxa a versão nova e reinicia o painel; os terminais reabrem sozinhos."
      acao={<Button size="sm" variant="outline" onClick={() => void procurar()} disabled={procurando}><RefreshCw className={cn(procurando && 'animate-spin')} />Procurar agora</Button>}>
      {carregando ? <p className="text-sm text-muted-foreground">Lendo a versão…</p> : versao ? (
        <div className="grid gap-1 rounded-lg border border-border/70 px-3 py-2.5">
          <span className="flex flex-wrap items-center gap-2 text-sm"><code className="rounded bg-muted px-1.5 py-0.5 font-mono text-xs">{versao.commit}</code><span className="text-muted-foreground">{data}</span></span>
          <span className="text-sm">{versao.titulo}</span>
        </div>
      ) : <p className="text-sm text-muted-foreground">Esta pasta não é um clone do GitHub: não dá para saber a versão nem atualizar por aqui.</p>}
      {atualizacao ? (
        <div className="flex flex-wrap items-center gap-3 rounded-lg px-3 py-2.5" style={{ background: 'color-mix(in oklab, var(--espera) 12%, transparent)' }}>
          <span className="flex-1 text-sm">{atualizacao.atras === 1 ? '1 atualização' : `${atualizacao.atras} atualizações`} no GitHub: {atualizacao.titulo}</span>
          <Atualizar a={atualizacao} />
        </div>
      ) : versao && <p className="flex items-center gap-2 text-sm"><CircleCheck className="size-4" style={{ color: 'var(--ok)' }} />Em dia com o GitHub.</p>}
      <Aviso recado={recado} />
    </Secao>
  )
}
