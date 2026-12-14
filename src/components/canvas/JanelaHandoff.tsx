import { useEffect, useRef, useState } from 'react'
import { ClipboardCopy, Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { api, enviar } from '@/lib/dados'
import { copiarTexto, dataUrlDe, montarArea, type ItemArea } from '@/lib/area'
import { t } from '@/lib/idioma'

/** ligados: notas, checklists e formas ligadas ao nó, em posição absoluta; imagem e vídeo ainda com a url daqui. */
export type AlvoHandoff = { sessao: string; agente: 'claude' | 'codex'; titulo: string; pasta: string; x: number; y: number; ligados: ItemArea[] }

/**
 * "Gerar handoff": uma cópia da conversa escreve o resumo no servidor (sem tocar no agente) e esta janela o põe
 * na área de transferência junto com o que está ligado à sessão, para colar no canvas de qualquer Colmeia.
 */
export function JanelaHandoff({ alvo, aoFechar }: { alvo: AlvoHandoff; aoFechar: () => void }) {
  const [texto, setTexto] = useState<string | null>(null)
  const [erro, setErro] = useState<string | null>(null)
  const [tentativa, setTentativa] = useState(0)
  const [ligados, setLigados] = useState<ItemArea[] | null>(null)
  const [fora, setFora] = useState(0)
  const [copiado, setCopiado] = useState(false)
  const caixa = useRef<HTMLTextAreaElement>(null)

  // um pedido por tentativa: o StrictMode roda o efeito duas vezes (o servidor devolveria o mesmo pedido, mas sem rede à toa)
  const pedidos = useRef(new Map<number, Promise<{ texto: string }>>())
  useEffect(() => {
    let vivo = true
    setTexto(null)
    setErro(null)
    let pedido = pedidos.current.get(tentativa)
    if (!pedido) { pedido = enviar<{ texto: string }>('POST', '/api/handoff', { sessao: alvo.sessao }); pedidos.current.set(tentativa, pedido) }
    pedido
      .then((r) => { if (vivo) setTexto(r.texto) })
      .catch((e) => { if (vivo) setErro((e as Error).message) })
    return () => { vivo = false }
  }, [alvo.sessao, tentativa])

  // os bytes vêm enquanto o handoff é escrito: o evento de copiar não pode esperar download
  useEffect(() => {
    let vivo = true
    void Promise.all(alvo.ligados.map(async (i): Promise<ItemArea | null> => {
      if (i.tipo !== 'forma' || (i.forma.tipo !== 'imagem' && i.forma.tipo !== 'video') || !i.forma.url) return i
      const { url, ...forma } = i.forma
      const arquivo = await dataUrlDe(api(url)).catch(() => null)
      return arquivo ? { ...i, forma, arquivo } : null
    })).then((xs) => {
      if (!vivo) return
      setFora(xs.filter((x) => !x).length)
      setLigados(xs.filter((x): x is ItemArea => !!x))
    })
    return () => { vivo = false }
  }, [alvo])

  const pronto = !!texto?.trim() && ligados !== null
  const json = () => JSON.stringify(montarArea(
    [{ tipo: 'sessao', agente: alvo.agente, titulo: alvo.titulo, pasta: alvo.pasta, handoff: texto!, x: alvo.x, y: alvo.y }, ...ligados!],
    ligados!.map((_, i) => [0, i + 1] as [number, number]),
  ), null, 2)
  const jsonRef = useRef(json)
  jsonRef.current = json

  useEffect(() => {
    // Ctrl+C com a janela aberta e nada selecionado na caixa: copia a sessão inteira, como o botão
    const aoCopiar = (e: ClipboardEvent) => {
      const c = caixa.current
      if (!pronto || (e.target instanceof HTMLTextAreaElement && e.target !== c)) return // a caixa escondida do copiarTexto
      if (c && document.activeElement === c && c.selectionStart !== c.selectionEnd) return // trecho selecionado: copia só ele
      e.preventDefault()
      e.stopPropagation() // o Ctrl+C do canvas não copia os nós selecionados por baixo da janela
      e.clipboardData?.setData('text/plain', jsonRef.current())
      setCopiado(true)
    }
    const tecla = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); aoFechar() } }
    window.addEventListener('copy', aoCopiar, true)
    window.addEventListener('keydown', tecla, true)
    return () => { window.removeEventListener('copy', aoCopiar, true); window.removeEventListener('keydown', tecla, true) }
  }, [pronto, aoFechar])

  const copiar = () => {
    if (!pronto) return
    if (copiarTexto(json())) setCopiado(true)
    else setErro(t('O navegador não deixou copiar. Clique em Copiar de novo ou use Ctrl+C.'))
  }

  const contagem = (ligados ?? []).reduce<Record<string, number>>((m, i) => {
    const k = i.tipo === 'bloco' ? i.bloco.tipo : i.tipo === 'forma' ? (i.forma.tipo === 'imagem' || i.forma.tipo === 'video' ? i.forma.tipo : 'forma') : 'widget'
    m[k] = (m[k] || 0) + 1
    return m
  }, {})
  const NOMES: Record<string, (n: number) => string> = {
    nota: (n) => (n === 1 ? t('1 nota') : t('{n} notas', { n })),
    checklist: (n) => (n === 1 ? t('1 checklist') : t('{n} checklists', { n })),
    imagem: (n) => (n === 1 ? t('1 imagem') : t('{n} imagens', { n })),
    video: (n) => (n === 1 ? t('1 vídeo') : t('{n} vídeos', { n })),
    forma: (n) => (n === 1 ? t('1 forma') : t('{n} formas', { n })),
    widget: (n) => (n === 1 ? t('1 widget') : t('{n} widgets', { n })),
  }
  const junto = Object.entries(contagem).map(([k, n]) => NOMES[k](n))

  return (
    <div className="fixed inset-0 z-[60] grid place-items-center bg-black/60 p-4 backdrop-blur-[2px] animate-in fade-in-0">
      <div role="dialog" aria-modal="true" aria-labelledby="handoff-titulo"
        className="grid w-full max-w-2xl gap-4 rounded-xl border border-border bg-popover p-5 text-popover-foreground shadow-2xl animate-in zoom-in-95">
        <div className="flex items-start gap-3">
          <span className="grid size-9 shrink-0 place-items-center rounded-full bg-muted"><ClipboardCopy className="size-4.5" /></span>
          <div className="grid min-w-0 gap-1">
            <h2 id="handoff-titulo" className="truncate text-sm font-medium">{t('Handoff de {titulo}', { titulo: alvo.titulo })}</h2>
            <p className="text-xs text-muted-foreground">{t('Uma cópia da conversa escreve o resumo; o agente não é interrompido. Cole com Ctrl+V no canvas de qualquer Colmeia.')}</p>
          </div>
        </div>

        {erro ? (
          <div className="grid gap-2">
            <p className="text-xs text-destructive">{erro}</p>
            {!texto && <Button size="sm" variant="outline" className="justify-self-start" onClick={() => setTentativa((n) => n + 1)}>{t('Tentar de novo')}</Button>}
          </div>
        ) : null}
        {!texto && !erro && (
          <p className="flex items-center gap-2 text-xs text-muted-foreground" role="status">
            <Loader2 className="size-3.5 animate-spin" />{t('Gerando o handoff de {titulo}… Leva de 30 s a 1 min; conversas longas, alguns minutos.', { titulo: alvo.titulo })}
          </p>
        )}
        {texto !== null && (
          <>
            <Textarea ref={caixa} value={texto} onChange={(e) => { setTexto(e.target.value); setCopiado(false) }} spellCheck={false}
              className="h-80 resize-y font-mono text-xs leading-relaxed" aria-label={t('Texto do handoff')} />
            <div className="grid gap-1 text-xs text-muted-foreground">
              {junto.length > 0 && <p>{t('Vai junto, ligado à sessão: {lista}.', { lista: junto.join(', ') })}</p>}
              {fora > 0 && <p>{fora === 1 ? t('1 arquivo grande ficou fora da cópia (acima de 20 MB).') : t('{n} arquivos grandes ficaram fora da cópia (acima de 20 MB).', { n: fora })}</p>}
              {copiado && <p style={{ color: 'var(--ok)' }}>{t('Copiado. Cole com Ctrl+V no canvas de qualquer Colmeia.')}</p>}
            </div>
          </>
        )}

        <div className="flex justify-end gap-2">
          <Button variant="outline" size="sm" onClick={aoFechar}>{t('Fechar')}</Button>
          <Button size="sm" disabled={!pronto} onClick={copiar} className="gap-1.5"><ClipboardCopy className="size-3.5" />{t('Copiar')}</Button>
        </div>
      </div>
    </div>
  )
}
