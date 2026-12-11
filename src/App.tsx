import { useEffect, useMemo, useState } from 'react'
import { AnimatePresence } from 'motion/react'
import { ChartColumn, History, KeyRound, LayoutGrid, Moon, Radio, Settings, Sun, TriangleAlert } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useAgentes } from '@/lib/dados'
import { corContexto, statusDaTarefa } from '@/lib/formato'
import { cn } from '@/lib/utils'
import type { Agente } from '@/lib/tipos'
import { Atividade } from '@/components/painel/Atividade'
import { CartaoSessao, LinhaEncerrada } from '@/components/painel/CartaoSessao'
import { Checklists } from '@/components/painel/Checklists'
import { DetalheSessao } from '@/components/painel/DetalheSessao'
import { Graficos } from '@/components/painel/Graficos'
import { Historico } from '@/components/painel/Historico'
import { Kpis } from '@/components/painel/Kpis'
import { Porcentagens } from '@/components/painel/Porcentagens'
import { HaQuanto } from '@/components/painel/comum'
import { Canvas } from '@/components/canvas/Canvas'
import { Atualizar } from '@/components/painel/Atualizar'
import { Configuracoes } from '@/components/painel/Configuracoes'

function lerTema() {
  try { return localStorage.getItem('painel-tema') || 'dark' } catch { return 'dark' }
}

/** Favo da Colmeia nas cores dos dois agentes. */
function Marca() {
  return (
    <svg viewBox="0 0 24 24" className="size-5 shrink-0" aria-hidden>
      <defs>
        <linearGradient id="colmeia-marca" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" style={{ stopColor: 'var(--claude)' }} />
          <stop offset="1" style={{ stopColor: 'var(--codex)' }} />
        </linearGradient>
      </defs>
      <path d="M12 2 20.66 7v10L12 22l-8.66-5V7Z" fill="url(#colmeia-marca)" />
      <path d="M12 8.2 15.3 10.1v3.8L12 15.8l-3.3-1.9v-3.8Z" style={{ fill: 'var(--background)' }} />
    </svg>
  )
}

const Contagem = ({ n }: { n: number }) => (n ? <span className="rounded-full bg-muted px-1.5 text-[10px] leading-4 font-medium tabular-nums text-muted-foreground">{n}</span> : null)

export default function App() {
  const { dados, conectado, semChave } = useAgentes()
  const [agente, setAgente] = useState<Agente | 'todos'>('todos')
  const [projeto, setProjeto] = useState('todos')
  const [aberta, setAberta] = useState<string | null>(null)
  const [tema, setTema] = useState(lerTema)

  useEffect(() => {
    document.documentElement.classList.toggle('dark', tema === 'dark')
    try { localStorage.setItem('painel-tema', tema) } catch { /* sem armazenamento */ }
  }, [tema])

  const projetos = useMemo(() => [...new Set((dados?.sessoes || []).map((s) => s.projeto))].sort(), [dados])
  const passa = (a: Agente, p: string) => (agente === 'todos' || a === agente) && (projeto === 'todos' || p === projeto)
  const sessoes = (dados?.sessoes || []).filter((s) => passa(s.agente, s.projeto))
  const abertas = sessoes.filter((s) => s.status !== 'fechada')
  const encerradas = sessoes.filter((s) => s.status === 'fechada')
  const feed = (dados?.feed || []).filter((e) => passa(e.agente, e.projeto))
  const comChecklist = sessoes.filter((s) => s.checklist.length).length
  // a aba fica guardada: se a página recarregar, volta onde estava
  // o atalho do servidor (?servidor=) abre direto no canvas
  const [aba, setAbaEstado] = useState(() => {
    if (new URL(location.href).searchParams.has('servidor')) return 'canvas'
    try { return localStorage.getItem('painel-aba') || 'vivo' } catch { return 'vivo' }
  })
  const setAba = (a: string) => { setAbaEstado(a); try { localStorage.setItem('painel-aba', a) } catch { /* sem armazenamento */ } }
  const terminalDe = useMemo(() => new Map((dados?.canvas?.terminais || []).filter((t) => t.sessao).map((t) => [t.sessao!, t.id])), [dados])
  const nTerminais = dados?.canvas?.terminais.filter((t) => t.vivo).length || 0
  // o que precisa do usuário: agente do canvas parado pedindo permissão e tarefa [validar] em sessão aberta
  const pedindo = (dados?.canvas?.terminais || []).filter((t) => t.vivo && t.status === 'aguardando' && (t.tipo === 'claude' || t.tipo === 'codex')).length
  const validar = (dados?.sessoes || []).filter((s) => s.status !== 'fechada').reduce((n, s) => n + s.checklist.filter((x) => statusDaTarefa(x) === 'validar').length, 0)
  const trabalhando = dados?.resumo.trabalhando || 0
  const plano = dados?.planoClaude?.limites.find((l) => l.nome.startsWith('Sessão'))
  const comFiltro = aba === 'vivo' || aba === 'uso' || aba === 'historico'
  // Configurações > Servidores: o canvas lê o ?servidor= ao abrir e monta o Claude com o PuTTY (ou vai até o par)
  const abrirServidor = (sessao: string) => {
    const u = new URL(location.href)
    u.searchParams.set('servidor', sessao)
    history.replaceState(null, '', u)
    setAba('canvas')
  }

  if (semChave) {
    return (
      <div className="grid min-h-screen place-items-center p-6">
        <Card className="max-w-md items-center gap-3 p-8 text-center">
          <KeyRound className="size-6 text-muted-foreground" />
          <h1 className="font-medium">Chave do painel necessária</h1>
          <p className="text-sm text-muted-foreground">Abra pelo endereço com <code className="font-mono">?chave=</code> que aparece no terminal ao rodar <code className="font-mono">npm run dev</code>.</p>
        </Card>
      </div>
    )
  }

  const naTela = aba === 'canvas'
  return (
    <Tabs value={aba} onValueChange={setAba} className="min-h-screen gap-0">
      <header className="sticky top-0 z-30 h-12 border-b border-border/60 bg-background/80 backdrop-blur">
        <div className={`mx-auto flex h-full items-center gap-2 px-3 sm:px-5 ${naTela ? '' : 'max-w-[1480px]'}`}>
          <div className="flex shrink-0 items-center gap-2 pr-1" title={conectado ? 'Ao vivo: os dados chegam sozinhos' : 'Sem conexão com o painel: tentando de novo'}>
            <Marca />
            <h1 className="text-sm font-semibold tracking-tight">Colmeia</h1>
            <span className={`size-1.5 rounded-full ${conectado ? 'ponto-vivo' : ''}`} style={{ color: conectado ? 'var(--ok)' : 'var(--ev-erro)', background: 'currentColor' }} />
            <span className="hidden text-xs text-muted-foreground lg:inline">{conectado ? (dados ? <HaQuanto t={dados.geradoEm} /> : 'ao vivo') : 'reconectando'}</span>
          </div>
          <TabsList variant="line" className="h-full min-w-0 overflow-x-auto overflow-y-hidden">
            <TabsTrigger value="vivo"><Radio />Ao vivo<Contagem n={abertas.length} /></TabsTrigger>
            <TabsTrigger value="canvas"><LayoutGrid />Canvas<Contagem n={nTerminais} /></TabsTrigger>
            <TabsTrigger value="uso"><ChartColumn />Uso</TabsTrigger>
            <TabsTrigger value="historico"><History />Histórico</TabsTrigger>
          </TabsList>
          {(trabalhando > 0 || pedindo + validar > 0) && (
            <button type="button" onClick={() => setAba('canvas')}
              title={[trabalhando && `${trabalhando} sessão(ões) trabalhando`, pedindo && `${pedindo} agente(s) pedindo permissão`, validar && `${validar} tarefa(s) para validar`].filter(Boolean).join(' · ')}
              className="hidden shrink-0 items-center gap-2.5 rounded-full border border-border/70 px-2.5 py-1 text-xs transition-colors hover:bg-muted sm:flex">
              {trabalhando > 0 && <span className="flex items-center gap-1.5"><span className="ponto-vivo size-1.5 rounded-full" style={{ color: 'var(--ok)', background: 'var(--ok)' }} />{trabalhando} trabalhando</span>}
              {pedindo + validar > 0 && <span className="flex items-center gap-1.5 font-medium" style={{ color: 'var(--espera)' }}><TriangleAlert className="size-3.5" />{pedindo + validar} esperando você</span>}
            </button>
          )}
          <div className="ml-auto flex shrink-0 items-center gap-1">
            {comFiltro && (
              <div className="hidden items-center md:flex">
                <Select value={agente} onValueChange={(v) => setAgente(v as Agente | 'todos')}>
                  <SelectTrigger size="sm" className="w-36 border-none bg-transparent shadow-none"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="todos">Todos agentes</SelectItem>
                    <SelectItem value="claude">Claude</SelectItem>
                    <SelectItem value="codex">Codex</SelectItem>
                  </SelectContent>
                </Select>
                <Select value={projeto} onValueChange={setProjeto}>
                  <SelectTrigger size="sm" className="w-40 border-none bg-transparent shadow-none"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="todos">Todos projetos</SelectItem>
                    {projetos.map((p) => <SelectItem key={p} value={p}>{p}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            )}
            {plano && (
              <span className="hidden items-center gap-2 px-2 text-xs text-muted-foreground xl:flex" title={`Sessão do plano do Claude, como no /usage${plano.renova ? `; renova às ${new Date(plano.renova).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}` : ''}`}>
                Plano
                <span className="block h-1.5 w-12 overflow-hidden rounded-full bg-muted"><span className="block h-full rounded-full" style={{ width: `${Math.min(100, plano.pct)}%`, background: corContexto(plano.pct) }} /></span>
                <span className="tabular-nums">{Math.round(plano.pct)}%</span>
              </span>
            )}
            <Button variant="ghost" size="icon" className="size-8" onClick={() => setTema(tema === 'dark' ? 'light' : 'dark')} aria-label="Trocar tema" title={tema === 'dark' ? 'Tema claro' : 'Tema escuro'}>
              {tema === 'dark' ? <Sun className="size-4" /> : <Moon className="size-4" />}
            </Button>
            <Button variant="ghost" size="icon" className={cn('size-8', aba === 'config' && 'bg-muted text-foreground')} onClick={() => setAba('config')}
              aria-label="Configurações" aria-pressed={aba === 'config'} title="Configurações">
              <Settings className="size-4" />
            </Button>
            {dados?.atualizacao && <Atualizar a={dados.atualizacao} />}
          </div>
        </div>
      </header>

      {naTela ? (
        <div className="fixed inset-x-0 top-12 bottom-0">
          {dados?.canvas
            ? <Canvas canvas={dados.canvas} sessoes={dados.sessoes} visiveis={sessoes} tema={tema} aoAbrir={setAberta} />
            : <p className="grid h-full place-items-center text-sm text-muted-foreground">Carregando o canvas…</p>}
        </div>
      ) : (
      <main className="mx-auto grid max-w-[1480px] gap-6 px-4 py-6 sm:px-6">
        {!dados ? (
          <div className="grid gap-4">
            <Skeleton className="h-24 rounded-xl" />
            <div className="grid gap-4 lg:grid-cols-3"><Skeleton className="h-80 rounded-xl lg:col-span-2" /><Skeleton className="h-80 rounded-xl" /></div>
            <p className="text-center text-sm text-muted-foreground">Lendo as conversas dos agentes…</p>
          </div>
        ) : (
          <>
            {aba !== 'config' && <Kpis dados={dados} />}

              <TabsContent value="vivo">
                <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_380px]">
                  <section className="grid content-start gap-4">
                    <h2 className="text-xs text-muted-foreground">Sessões abertas · {abertas.length}</h2>
                    <div className="grid gap-4 md:grid-cols-2">
                      <AnimatePresence mode="popLayout">
                        {abertas.map((s) => <CartaoSessao key={s.id} s={s} aoAbrir={setAberta} />)}
                      </AnimatePresence>
                      {abertas.length === 0 && <Card className="col-span-full items-center py-12 text-sm text-muted-foreground">Nenhuma sessão aberta agora.</Card>}
                    </div>
                    {encerradas.length > 0 && (
                      <div className="grid gap-1">
                        <h2 className="px-3 pt-2 text-xs text-muted-foreground">Encerradas nas últimas 24 h · {encerradas.length}</h2>
                        {encerradas.map((s) => <LinhaEncerrada key={s.id} s={s} aoAbrir={setAberta} />)}
                      </div>
                    )}
                  </section>

                  <Card className="gap-0 py-3 xl:sticky xl:top-20 xl:self-start">
                    <Tabs defaultValue="checklists" className="gap-3">
                      <TabsList variant="line" className="px-4">
                        <TabsTrigger value="checklists">Checklists{comChecklist ? ` · ${comChecklist}` : ''}</TabsTrigger>
                        <TabsTrigger value="atividade">Atividade</TabsTrigger>
                      </TabsList>
                      <ScrollArea className="h-[640px]">
                        <TabsContent value="checklists"><Checklists sessoes={sessoes} aoAbrir={setAberta} terminalDe={terminalDe} /></TabsContent>
                        <TabsContent value="atividade"><Atividade feed={feed} aoAbrir={setAberta} /></TabsContent>
                      </ScrollArea>
                    </Tabs>
                  </Card>
                </div>
              </TabsContent>

              <TabsContent value="uso" className="grid gap-4">
                <Porcentagens dados={dados} />
                <Graficos dados={dados} />
              </TabsContent>

              <TabsContent value="historico">
                <Historico agente={agente} projeto={projeto} aoAbrir={setAberta} />
              </TabsContent>

              <TabsContent value="config">
                {dados.canvas && <Configuracoes handoff={dados.canvas.handoff} atualizacao={dados.atualizacao} abrirServidor={abrirServidor} />}
              </TabsContent>
          </>
        )}
      </main>
      )}

      <DetalheSessao id={aberta} aoFechar={() => setAberta(null)} aoAbrir={setAberta} />
    </Tabs>
  )
}
