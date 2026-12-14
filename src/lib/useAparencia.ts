// Liga as escolhas da Aparência ao app: o App chama useAparencia uma vez e o <html> ganha a classe dark,
// os data-* (densidade, contraste, movimento, largura) e as variáveis de cor; o index.css faz o resto.
import { useEffect, useMemo, useSyncExternalStore } from 'react'
import { definirTitulo, usePreferencia } from './ajustes'
import { TERMINAL_PADRAO, escuroDe, faviconDe, menosMovimentoDe, opcoesDoTerminal, variaveis, type CoresAgentes, type Movimento, type PrefTerminal, type Tema } from './aparencia'

/** Uma media query do navegador, ao vivo (troca quando o Windows ou o celular troca). */
export function useMidia(q: string) {
  return useSyncExternalStore(
    (avisar) => { const m = matchMedia(q); m.addEventListener('change', avisar); return () => m.removeEventListener('change', avisar) },
    () => matchMedia(q).matches,
  )
}

// o tema morava em painel-tema (texto puro): vira o padrão de quem ainda não escolheu pela Aparência
const temaAntigo = () => { try { return (localStorage.getItem('painel-tema') || 'dark') as Tema } catch { return 'dark' as Tema } }
export const useTema = () => usePreferencia<Tema>('tema', temaAntigo())
export const useEscuro = () => escuroDe(useTema()[0], useMidia('(prefers-color-scheme: dark)'))
export const useMenosMovimento = () => menosMovimentoDe(usePreferencia<Movimento>('movimento', 'sistema')[0], useMidia('(prefers-reduced-motion: reduce)'))

/** Duração de uma animação feita em código (zoom do canvas, números contando): 0 com menos movimento. */
export const tempoAnimado = (t: number) => (document.documentElement.dataset.movimento === 'menos' ? 0 : t)

/** Fonte, tamanho e cores dos terminais do canvas, mudando ao vivo. */
export function useOpcoesTerminal() {
  const [p] = usePreferencia<PrefTerminal>('terminal', TERMINAL_PADRAO)
  const escuro = useEscuro()
  return useMemo(() => opcoesDoTerminal(p, escuro), [p, escuro])
}

/** Aplica a Aparência no <html>. Devolve se o tema de fato é escuro (o "Sistema" já resolvido). */
export function useAparencia(nome?: { nome: string; cor: string }) {
  const escuro = useEscuro()
  const menos = useMenosMovimento()
  const [destaque] = usePreferencia('destaque', 'neutro')
  const [densidade] = usePreferencia('densidade', 'conforto')
  const [texto] = usePreferencia('texto', 100)
  const [contraste] = usePreferencia('contraste', false)
  const [largura] = usePreferencia('largura', 'limitada')
  const [cores] = usePreferencia<CoresAgentes>('cores-agentes', {})
  const corMarca = nome?.cor ?? 'padrao'

  useEffect(() => {
    const h = document.documentElement
    h.classList.toggle('dark', escuro)
    Object.assign(h.dataset, { densidade, contraste: String(contraste), movimento: menos ? 'menos' : 'normal', largura })
    for (const [k, v] of Object.entries(variaveis({ destaque, cores, texto, corMarca }))) {
      if (v) h.style.setProperty(k, v)
      else h.style.removeProperty(k)
    }
  }, [escuro, menos, destaque, densidade, texto, contraste, largura, cores, corMarca])

  useEffect(() => {
    const link = document.querySelector<HTMLLinkElement>('link[rel="icon"]')
    if (link) link.href = faviconDe(corMarca)
  }, [corMarca])

  useEffect(() => definirTitulo({ nome: nome?.nome ?? '' }), [nome?.nome])
  return escuro
}
