import { useState } from 'react'
import { Check, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { enviar } from '@/lib/dados'
import { t, tAgente } from '@/lib/idioma'

const RESULTADO: Record<string, () => string> = {
  entregue: () => t('Resposta entregue ao agente'),
  'na-fila': () => t('Vai ao agente quando ele parar'),
  encerrado: () => t('Terminal encerrado: retome para responder'),
}

/** Aprovar ou recusar um item [validar]: a resposta vai digitada no terminal do agente que pediu. */
export function Validar({ terminal, titulo }: { terminal: string; titulo: string }) {
  const [comentario, setComentario] = useState('')
  const [estado, setEstado] = useState<string | null>(null)
  const [enviando, setEnviando] = useState(false)

  const responder = async (aprovado: boolean) => {
    setEnviando(true)
    const pedido = titulo.replace(/^\[validar\]\s*/i, '')
    const obs = comentario.trim()
    // vai digitado ao agente, no idioma dele: as regras dos agentes citam o "[Aviso do painel]" e o APROVADO/RECUSADO
    const texto = (aprovado
      ? tAgente('[Aviso do painel] Validação de "{pedido}": APROVADO pelo usuário.', { pedido })
      : tAgente('[Aviso do painel] Validação de "{pedido}": RECUSADO pelo usuário.', { pedido }))
      + (obs ? ' ' + tAgente('Comentário: {comentario}', { comentario: obs }) : '')
    try {
      const r = await enviar<{ resultado: string }>('POST', `/api/terminais/${terminal}/entrada`, { texto, quandoParar: true })
      const como = RESULTADO[r.resultado]?.() || r.resultado
      setEstado(aprovado ? t('Aprovado. {resultado}', { resultado: como }) : t('Recusado. {resultado}', { resultado: como }))
    } catch (e) {
      setEstado(t('Erro: {erro}', { erro: (e as Error).message }))
    } finally {
      setEnviando(false)
    }
  }

  if (estado) return <p className="text-[11px] text-muted-foreground">{estado}</p>
  return (
    <div className="grid gap-1.5">
      <input
        value={comentario}
        onChange={(e) => setComentario(e.target.value)}
        placeholder={t('Comentário (opcional)')}
        className="h-7 w-full rounded-md border border-border bg-background px-2 text-xs outline-none focus:border-ring"
      />
      <div className="flex gap-1.5">
        <Button size="sm" disabled={enviando} onClick={() => void responder(true)} className="h-7 flex-1 gap-1 text-xs" style={{ background: 'var(--ok)', color: 'var(--background)' }}>
          <Check className="size-3.5" /> {t('Aprovar')}
        </Button>
        <Button size="sm" variant="outline" disabled={enviando} onClick={() => void responder(false)} className="h-7 flex-1 gap-1 text-xs">
          <X className="size-3.5" /> {t('Recusar')}
        </Button>
      </div>
    </div>
  )
}
