import { useCallback, useMemo, useState } from 'react'
import { KeyRound } from 'lucide-react'
import { Card } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { Tabs, TabsContent } from '@/components/ui/tabs'
import { useAgentes } from '@/lib/dados'
import { LinguaAtual, definirLingua, lingua } from '@/lib/idioma'
import { t, tj } from '@/lib/idioma'
import { useAparencia, useTema } from '@/lib/useAparencia'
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
import { useAvisos } from '@/components/config/Avisos'
import { LAYOUT, TituloTrilho, Topo, lerEstilo, type Estilo } from '@/components/topo/estilos'
import { useTopo } from '@/components/topo/pecas'

export default function App() {
  const { dados, conectado, semChave } = useAgentes()
  // Configurações > Idioma: antes de desenhar os filhos, para o t() de todos já sair no idioma novo
  if (dados?.ajustes?.idioma) definirLingua(dados.ajustes.idioma.tela, dados.ajustes.idioma.agentes)
  const [agente, setAgente] = useState<Agente | 'todos'>('todos')
  const [projeto, setProjeto] = useState('todos')
  const [aberta, setAberta] = useState<string | null>(null)
  // sessão para o canvas centrar ao abrir (botão "Ver no canvas")
  const [foco, setFoco] = useState<string | null>(null)
  // tema, cores, densidade... de Configurações > Aparência vão para o <html>; escuro = o tema de fato ("Sistema" resolvido)
  const [tema, setTema] = useTema()
  const escuro = useAparencia(dados?.ajustes?.nome)
  // estilo do topo: escolha de cada aparelho, em Configurações > Aparência
  const [estilo, setEstiloEstado] = useState<Estilo>(lerEstilo)
  const setEstilo = (e: Estilo) => { setEstiloEstado(e); try { localStorage.setItem('painel-topo', e) } catch { /* sem armazenamento */ } }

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
    tema: escuro ? 'dark' : 'light', trocarTema: () => setTema(escuro ? 'light' : 'dark'),
  })
  // Configurações > Avisos: notificação e som quando um agente para esperando você; clicar leva até ele no canvas
  useAvisos(dados, topo.esperando, (s) => (s ? irNoCanvas(s) : setAba('canvas')))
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
          <h1 className="font-medium">{t('Chave do painel necessária')}</h1>
          <p className="text-sm text-muted-foreground">{tj('Abra pelo endereço com {chave} que aparece no terminal ao rodar {comando}.', { chave: <code className="font-mono">?chave=</code>, comando: <code className="font-mono">npm run dev</code> })}</p>
        </Card>
      </div>
    )
  }

  const naTela = aba === 'canvas'
  return (
    <LinguaAtual.Provider value={lingua()}>
    <Tabs value={aba} onValueChange={setAba} className="min-h-screen gap-0">
      <Topo estilo={estilo} tp={topo} />

      {naTela ? (
        <div className={cn('fixed bottom-0', LAYOUT[estilo].canvas)}>
          {dados?.canvas
            ? <Canvas canvas={dados.canvas} sessoes={dados.sessoes} visiveis={sessoes} tema={escuro ? 'dark' : 'light'} aoAbrir={setAberta} foco={foco} aoFocar={semFoco} ajustesAgentes={dados.ajustes?.agentes} />
            : <p className="grid h-full place-items-center text-sm text-muted-foreground">{t('Carregando o canvas…')}</p>}
        </div>
      ) : (
      <div className={LAYOUT[estilo].pagina}>
      {estilo === 'trilho' && <TituloTrilho tp={topo} />}
      <main className="paginas mx-auto grid max-w-[1480px] gap-6 px-4 py-6 sm:px-6">
        {!dados ? (
          <div className="grid gap-4">
            <Skeleton className="h-24 rounded-xl" />
            <div className="grid gap-4 lg:grid-cols-3"><Skeleton className="h-80 rounded-xl lg:col-span-2" /><Skeleton className="h-80 rounded-xl" /></div>
            <p className="text-center text-sm text-muted-foreground">{t('Lendo as conversas dos agentes…')}</p>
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
                {dados.canvas && dados.ajustes && <Configuracoes dados={dados} handoff={dados.canvas.handoff} atualizacao={dados.atualizacao} ajustes={dados.ajustes} abrirServidor={abrirServidor} estilo={estilo} setEstilo={setEstilo} tema={tema} setTema={setTema} />}
              </TabsContent>
          </>
        )}
      </main>
      </div>
      )}

      <DetalheSessao id={aberta} aoFechar={() => setAberta(null)} aoAbrir={setAberta} aoIrCanvas={irNoCanvas} />
    </Tabs>
    </LinguaAtual.Provider>
  )
}
