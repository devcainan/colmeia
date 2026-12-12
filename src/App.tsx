import { useCallback, useEffect, useMemo, useState } from 'react'
import { KeyRound } from 'lucide-react'
import { Card } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { Tabs, TabsContent } from '@/components/ui/tabs'
import { useAgentes } from '@/lib/dados'
import { cn } from '@/lib/utils'
import type { Agente } from '@/lib/tipos'
import { DetalheSessao } from '@/components/painel/DetalheSessao'
import { Graficos } from '@/components/painel/Graficos'
import { Historico } from '@/components/painel/Historico'
import { Kpis } from '@/components/painel/Kpis'
import { SalaDeControle } from '@/components/painel/SalaDeControle'
import { Porcentagens } from '@/components/painel/Porcentagens'
import { Canvas } from '@/components/canvas/Canvas'
import { Configuracoes } from '@/components/painel/Configuracoes'
import { LAYOUT, TituloTrilho, Topo, lerEstilo, type Estilo } from '@/components/topo/estilos'
import { useTopo } from '@/components/topo/pecas'

function lerTema() {
  try { return localStorage.getItem('painel-tema') || 'dark' } catch { return 'dark' }
}

export default function App() {
  const { dados, conectado, semChave } = useAgentes()
  const [agente, setAgente] = useState<Agente | 'todos'>('todos')
  const [projeto, setProjeto] = useState('todos')
  const [aberta, setAberta] = useState<string | null>(null)
  // sessão para o canvas centrar ao abrir (botão "Ver no canvas")
  const [foco, setFoco] = useState<string | null>(null)
  const [tema, setTema] = useState(lerTema)
  // estilo do topo: escolha de cada aparelho, em Configurações > Aparência
  const [estilo, setEstiloEstado] = useState<Estilo>(lerEstilo)
  const setEstilo = (e: Estilo) => { setEstiloEstado(e); try { localStorage.setItem('painel-topo', e) } catch { /* sem armazenamento */ } }

  useEffect(() => {
    document.documentElement.classList.toggle('dark', tema === 'dark')
    try { localStorage.setItem('painel-tema', tema) } catch { /* sem armazenamento */ }
  }, [tema])

  const projetos = useMemo(() => [...new Set((dados?.sessoes || []).map((s) => s.projeto))].sort(), [dados])
  const passa = (a: Agente, p: string) => (agente === 'todos' || a === agente) && (projeto === 'todos' || p === projeto)
  const sessoes = (dados?.sessoes || []).filter((s) => passa(s.agente, s.projeto))
  const abertas = sessoes.filter((s) => s.status !== 'fechada')
  const feed = (dados?.feed || []).filter((e) => passa(e.agente, e.projeto))
  // a aba fica guardada: se a página recarregar, volta onde estava
  // o atalho do servidor (?servidor=) abre direto no canvas
  const [aba, setAbaEstado] = useState(() => {
    if (new URL(location.href).searchParams.has('servidor')) return 'canvas'
    try { return localStorage.getItem('painel-aba') || 'vivo' } catch { return 'vivo' }
  })
  const setAba = (a: string) => { setAbaEstado(a); try { localStorage.setItem('painel-aba', a) } catch { /* sem armazenamento */ } }
  const irNoCanvas = (id: string) => { setAberta(null); setFoco(id); setAba('canvas') }
  const semFoco = useCallback(() => setFoco(null), [])
  const terminalDe = useMemo(() => new Map((dados?.canvas?.terminais || []).filter((t) => t.sessao).map((t) => [t.sessao!, t.id])), [dados])
  const topo = useTopo({
    dados, conectado, aba, setAba, agente, setAgente, projeto, setProjeto, projetos, abertas: abertas.length,
    tema, trocarTema: () => setTema(tema === 'dark' ? 'light' : 'dark'),
  })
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
      <Topo estilo={estilo} t={topo} />

      {naTela ? (
        <div className={cn('fixed bottom-0', LAYOUT[estilo].canvas)}>
          {dados?.canvas
            ? <Canvas canvas={dados.canvas} sessoes={dados.sessoes} visiveis={sessoes} tema={tema} aoAbrir={setAberta} foco={foco} aoFocar={semFoco} />
            : <p className="grid h-full place-items-center text-sm text-muted-foreground">Carregando o canvas…</p>}
        </div>
      ) : (
      <div className={LAYOUT[estilo].pagina}>
      {estilo === 'trilho' && <TituloTrilho t={topo} />}
      <main className="mx-auto grid max-w-[1480px] gap-6 px-4 py-6 sm:px-6">
        {!dados ? (
          <div className="grid gap-4">
            <Skeleton className="h-24 rounded-xl" />
            <div className="grid gap-4 lg:grid-cols-3"><Skeleton className="h-80 rounded-xl lg:col-span-2" /><Skeleton className="h-80 rounded-xl" /></div>
            <p className="text-center text-sm text-muted-foreground">Lendo as conversas dos agentes…</p>
          </div>
        ) : (
          <>
            {aba !== 'config' && aba !== 'vivo' && <Kpis dados={dados} />}

              <TabsContent value="vivo">
                <SalaDeControle dados={dados} sessoes={sessoes} feed={feed} terminalDe={terminalDe} aoAbrir={setAberta} aoIrCanvas={irNoCanvas} />
              </TabsContent>

              <TabsContent value="uso" className="grid gap-4">
                <Porcentagens dados={dados} />
                <Graficos dados={dados} />
              </TabsContent>

              <TabsContent value="historico">
                <Historico agente={agente} projeto={projeto} aoAbrir={setAberta} aoIrCanvas={irNoCanvas} />
              </TabsContent>

              <TabsContent value="config">
                {dados.canvas && <Configuracoes handoff={dados.canvas.handoff} atualizacao={dados.atualizacao} abrirServidor={abrirServidor} estilo={estilo} setEstilo={setEstilo} tema={tema} setTema={setTema} />}
              </TabsContent>
          </>
        )}
      </main>
      </div>
      )}

      <DetalheSessao id={aberta} aoFechar={() => setAberta(null)} aoAbrir={setAberta} aoIrCanvas={irNoCanvas} />
    </Tabs>
  )
}
