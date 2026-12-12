/**
 * Rolagem suave da rodinha do mouse: a página persegue o ponto pedido com inércia, em vez de pular de 100 em 100 px.
 * Só a rodinha na vertical. Teclado, barra, toque, Ctrl (zoom) e Shift/lateral (rolagens de lado da página) ficam com o navegador.
 */
export function rolagemSuave() {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
  let alvo = 0, atual = 0, antes = 0, rodando = false

  const passo = (agora: number) => {
    if (!rodando) return
    // mesma velocidade a 60 ou 144 Hz: 12% do caminho a cada 16,7 ms
    const k = 1 - Math.pow(0.88, Math.min(agora - antes, 50) / 16.67)
    antes = agora
    atual += (alvo - atual) * k
    if (Math.abs(alvo - atual) < 0.5) { atual = alvo; rodando = false }
    scrollTo({ top: atual, behavior: 'instant' })
    if (rodando) requestAnimationFrame(passo)
  }

  addEventListener('wheel', (e) => {
    if (e.ctrlKey || e.shiftKey || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return
    e.preventDefault()
    if (!rodando) atual = alvo = scrollY
    const px = e.deltaMode === 1 ? e.deltaY * 40 : e.deltaMode === 2 ? e.deltaY * innerHeight : e.deltaY
    alvo = Math.max(0, Math.min(document.documentElement.scrollHeight - innerHeight, alvo + px))
    if (!rodando) { rodando = true; antes = performance.now(); requestAnimationFrame(passo) }
  }, { passive: false })

  // clique (link do menu, barra de rolagem), tecla ou toque: o navegador assume e a perseguição para
  for (const ev of ['mousedown', 'keydown', 'touchstart']) addEventListener(ev, () => { rodando = false }, { passive: true })
}
