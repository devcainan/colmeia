import { useEffect, useRef, useState } from 'react'
import { Terminal } from '@xterm/xterm'
import { FitAddon } from '@xterm/addon-fit'
import '@xterm/xterm/css/xterm.css'
import { api, urlWs } from '@/lib/dados'
import { duracao, ehAudio, paraWav16k } from '@/lib/audio'
import { useOpcoesTerminal } from '@/lib/useAparencia'
import { cn } from '@/lib/utils'
import { t, tAgente } from '@/lib/idioma'

/** Terminal de verdade: o que se digita vai para o processo no servidor; a tela chega pelo WebSocket. */
export function TerminalXterm({ id, claude, className }: { id: string; claude?: boolean; className?: string }) {
  const ref = useRef<HTMLDivElement>(null)
  const [aviso, setAviso] = useState<string | null>(null)
  // fonte, tamanho e cores: Configurações > Aparência (temas em src/lib/aparencia.ts)
  const op = useOpcoesTerminal()
  const atual = useRef<{ term: Terminal; assumir: () => void } | null>(null)

  useEffect(() => {
    const el = ref.current
    if (!el) return
    const term = new Terminal({ ...op, lineHeight: 1.15, cursorBlink: true, scrollback: 5000, allowProposedApi: true, overviewRuler: { width: 6 } })
    const fit = new FitAddon()
    term.loadAddon(fit)
    term.open(el)

    // Atalhos como num terminal comum: o xterm mandaria ^V e ^C ao programa e o navegador não colaria nem copiaria.
    // Devolver false deixa o navegador agir: o colar chega ao xterm pelo evento paste (com colagem entre colchetes
    // para o Claude) e o copiar leva a seleção. Ctrl+C sem seleção continua interrompendo.
    term.attachCustomKeyEventHandler((e) => {
      if (e.type !== 'keydown' || !(e.ctrlKey || e.metaKey) || e.altKey) return true
      const k = e.key.toLowerCase()
      if (k === 'v') return false
      if (k === 'c' && (e.shiftKey || term.hasSelection())) return false
      return true
    })

    // Um programa rodado pelo Claude pode desligar o mouse do console ao sair, e o Claude não fica sabendo. Sem mouse, na
    // tela alternativa, o xterm troca a roda por ↑/↓, que no Claude puxam as mensagens antigas: aqui vai a roda mesmo.
    // Formato DEFAULT é a aba recarregada sem o formato do mouse: o xterm responderia num que a Colmeia não lê.
    const mouse = (term as unknown as { _core: { coreMouseService: { activeEncoding: string } } })._core.coreMouseService
    let roda = 0
    term.attachCustomWheelEventHandler((e) => {
      if (!claude || term.buffer.active.type !== 'alternate' || (term.modes.mouseTrackingMode !== 'none' && mouse.activeEncoding !== 'DEFAULT')) return true
      e.preventDefault()
      roda += e.deltaMode ? e.deltaY * 40 : e.deltaY // o touchpad manda muitos pedaços de poucos pixels
      if (Math.abs(roda) < 40) return false
      term.input(`\x1b[<${roda < 0 ? 64 : 65};${Math.ceil(term.cols / 2)};${Math.ceil(term.rows / 2)}M`, false)
      roda = 0
      return false
    })

    // Calibra o mouse com o zoom do canvas: o xterm mede o clique pelo retângulo da tela em pixels de tela,
    // mas divide pelo tamanho da letra sem zoom, e a seleção escorregava (para cima com zoom menor que 100%).
    // A medida que ele usa passa a devolver o retângulo "sem zoom" ancorado no ponto do mouse.
    const tela = el.querySelector<HTMLElement>('.xterm-screen')
    let px = 0
    let py = 0
    const marcar = (e: MouseEvent) => { px = e.clientX; py = e.clientY }
    const eventos = ['pointerdown', 'pointermove', 'pointerup', 'mousedown', 'mousemove', 'mouseup', 'click', 'dblclick', 'contextmenu'] as const
    for (const ev of eventos) window.addEventListener(ev, marcar, true)
    if (tela) {
      const original = tela.getBoundingClientRect.bind(tela)
      tela.getBoundingClientRect = () => {
        const r = original()
        const s = tela.offsetWidth ? r.width / tela.offsetWidth : 1
        if (!s || Math.abs(s - 1) < 0.001) return r
        return new DOMRect(px - (px - r.left) / s, py - (py - r.top) / s, r.width / s, r.height / s)
      }
    }
    let ws: WebSocket | null = null
    let vivo = true
    let tentativa = 0
    let timer = 0
    // O processo tem um tamanho só. Esta aba só pede um tamanho novo quando é ela que está usando o terminal
    // (foco, digitação, nó redimensionado com o foco aqui); no resto ela desenha no tamanho que o servidor avisa.
    // Antes cada aba pedia o seu e a que olhava de outro tamanho via letras "presas" que não apagavam.
    let dona = false
    const pedirTamanho = () => {
      const d = fit.proposeDimensions()
      if (!d || !d.cols || !d.rows || ws?.readyState !== WebSocket.OPEN) return
      if (d.cols !== term.cols || d.rows !== term.rows) term.resize(d.cols, d.rows)
      ws.send(JSON.stringify({ t: 'r', c: d.cols, r: d.rows }))
    }
    const assumir = () => { dona = true; pedirTamanho() }
    const ligar = () => {
      ws = new WebSocket(urlWs(`/api/terminais/${id}/ws`))
      ws.onopen = () => { tentativa = 0 }
      ws.onmessage = (e) => {
        if (typeof e.data !== 'string') return
        if (e.data.charCodeAt(0) === 0) { // aviso de controle do servidor
          try {
            const m = JSON.parse(e.data.slice(1))
            if (m.t === 'tam') {
              if (m.c !== term.cols || m.r !== term.rows) term.resize(m.c, m.r)
              if (m.sozinho) assumir() // ninguém mais olhando: esta aba ajusta ao tamanho do nó
            }
          } catch { /* aviso inválido */ }
          return
        }
        term.write(e.data)
      }
      ws.onclose = () => { if (vivo) timer = window.setTimeout(ligar, Math.min(1000 * 2 ** tentativa++, 10000)) }
    }
    ligar()
    const entrada = term.onData((d) => {
      if (!dona) assumir()
      if (ws?.readyState === WebSocket.OPEN) ws.send(JSON.stringify({ t: 'i', d }))
    })
    // Imagem solta do Explorer: o navegador não revela o caminho do arquivo, então ela sobe para o servidor
    // (.canvas-imagens) e o caminho de lá é colado aqui, como no Claude Code. Para no terminal: o canvas não cria a forma.
    const sobre = (e: DragEvent) => { if (e.dataTransfer?.types.includes('Files')) e.preventDefault() }
    // Áudio solto (ogg do WhatsApp, mp3, m4a...): o servidor transcreve e o texto entra no campo, sem Enter
    const ouvir = async (audios: File[]) => {
      for (const [n, arq] of audios.entries()) {
        try {
          setAviso(t('Transcrevendo {arquivo}…', { arquivo: arq.name }))
          const { wav, segundos } = await paraWav16k(arq)
          const r = await fetch(api('/api/transcrever'), { method: 'POST', headers: { 'Content-Type': 'audio/wav' }, body: wav })
          const j = await r.json().catch(() => ({}))
          if (!r.ok) throw new Error(j.erro || `HTTP ${r.status}`)
          if (!vivo) return
          term.focus()
          term.paste((n ? ' ' : '') + tAgente('[Áudio: {arquivo} · {duracao}] {texto}', { arquivo: arq.name, duracao: duracao(segundos), texto: j.texto || tAgente('(sem fala)') }))
          setAviso(null)
        } catch (err) {
          if (!vivo) return
          setAviso(t('Não deu para transcrever {arquivo}: {erro}', { arquivo: arq.name, erro: err instanceof Error ? err.message : String(err) }))
          await new Promise((ok) => setTimeout(ok, 6000))
          if (vivo) setAviso(null)
        }
      }
    }
    const soltar = (e: DragEvent) => {
      const arqs = [...(e.dataTransfer?.files ?? [])]
      const imgs = arqs.filter((f) => f.type.startsWith('image/'))
      const audios = arqs.filter(ehAudio)
      if (!imgs.length && !audios.length) return // vídeo e outros seguem para o canvas
      e.preventDefault()
      e.stopPropagation()
      if (audios.length) void ouvir(audios)
      if (imgs.length) void Promise.all(imgs.map(async (arq) => {
        const r = await fetch(api('/api/formas/imagem'), { method: 'POST', headers: { 'Content-Type': arq.type }, body: arq })
        const j = await r.json().catch(() => ({}))
        if (!r.ok || !j.arquivo) throw new Error(j.erro || `HTTP ${r.status}`)
        return /\s/.test(j.arquivo) ? `"${j.arquivo}"` : (j.arquivo as string)
      })).then((caminhos) => { term.focus(); term.paste(caminhos.join(' ')) })
        .catch((err) => console.error('[terminal] imagem solta não subiu:', err))
    }
    el.addEventListener('dragover', sobre)
    el.addEventListener('drop', soltar)
    const ro = new ResizeObserver(() => { if (dona || document.activeElement === term.textarea) pedirTamanho() })
    ro.observe(el)
    const aoFocar = () => assumir()
    const aoSair = () => { dona = false }
    term.textarea?.addEventListener('focus', aoFocar)
    term.textarea?.addEventListener('blur', aoSair)
    atual.current = { term, assumir }
    return () => {
      atual.current = null
      for (const ev of eventos) window.removeEventListener(ev, marcar, true)
      el.removeEventListener('dragover', sobre)
      el.removeEventListener('drop', soltar)
      term.textarea?.removeEventListener('focus', aoFocar)
      term.textarea?.removeEventListener('blur', aoSair)
      vivo = false
      clearTimeout(timer)
      ro.disconnect()
      entrada.dispose()
      ws?.close()
      term.dispose()
    }
    // as opções de agora entram ao criar; as mudanças depois chegam pelo efeito abaixo
  }, [id, claude])

  // Aparência mudou com o terminal aberto: cores na hora; letra nova muda quantas colunas cabem, então esta aba refaz o tamanho
  useEffect(() => {
    const a = atual.current
    if (!a) return
    a.term.options.theme = op.theme
    a.term.options.minimumContrastRatio = op.minimumContrastRatio
    if (a.term.options.fontFamily === op.fontFamily && a.term.options.fontSize === op.fontSize) return
    a.term.options.fontFamily = op.fontFamily
    a.term.options.fontSize = op.fontSize
    a.assumir()
  }, [op])

  // a roda fica com o terminal (rolar o histórico): o canvas não anda porque o nó tem a classe nowheel.
  // Nada de stopPropagation aqui: no React ele roda na raiz, antes do xterm, e o terminal parava de rolar.
  return (
    <div className={cn('relative flex flex-col', className)} style={{ background: op.theme.background }}>
      <div ref={ref} className="min-h-0 flex-1" />
      {aviso && <div className="pointer-events-none absolute inset-x-2 bottom-2 z-10 rounded-md border border-border bg-popover/95 px-2 py-1 text-xs text-popover-foreground shadow">{aviso}</div>}
    </div>
  )
}
