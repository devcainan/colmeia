import { useRef } from 'react'
import { useVisivel } from './pecas'
import { Topo } from './Topo'
import { ComoFunciona, Insight } from './Secoes'
import { CanvasPecas, Painel, Uso } from './Recursos'
import { Acesso, Faixa, FeitoCom, Final, Perguntas, Rodape } from './Fim'

export default function App() {
  const fim = useRef<HTMLElement>(null)
  // no fim a página escuta o Enter e a pílula sai da frente
  const noFim = useVisivel(fim, 0.3)
  return (
    <>
      <a href="#conteudo" className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-full focus:bg-fg focus:px-4 focus:py-2 focus:text-ink">Pular para o conteúdo</a>
      <Topo pilulaEscondida={noFim} />
      <main id="conteudo">
        <ComoFunciona />
        <Insight />
        <CanvasPecas />
        <Uso />
        <Painel />
        <FeitoCom />
        <Acesso />
        <Perguntas />
        <Faixa />
        <Final ref={fim} ouvindo={noFim} />
      </main>
      <Rodape />
    </>
  )
}
