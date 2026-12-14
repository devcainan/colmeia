import { useEffect, useState } from 'react'
import { ArrowRightLeft } from 'lucide-react'
import { Input } from '@/components/ui/input'
import { enviar } from '@/lib/dados'
import { t } from '@/lib/idioma'
import type { EstadoCanvas } from '@/lib/tipos'
import { cn } from '@/lib/utils'
import { Secao } from './pecas'

export function Contexto({ handoff }: { handoff: EstadoCanvas['handoff'] }) {
  const [limite, setLimite] = useState(String(Math.round(handoff.limite / 1000)))
  useEffect(() => setLimite(String(Math.round(handoff.limite / 1000))), [handoff.limite])
  const gravar = (h: Partial<EstadoCanvas['handoff']>) => void enviar('PUT', '/api/canvas', { handoff: { ...handoff, ...h } }).catch(() => {})
  const valido = Number(limite) >= 50 && Number(limite) <= 950

  return (
    <Secao id="contexto" Icone={ArrowRightLeft} titulo={t('Passagem de contexto')}
      descricao={t('Quando um Claude do canvas passa do limite e para, ele escreve um resumo .md e continua num chat novo, no mesmo nó. Vale para o líder e os trabalhadores.')}
      acao={
        <button type="button" role="switch" aria-checked={handoff.ligado} aria-label={t('Passagem de contexto ligada')} onClick={() => gravar({ ligado: !handoff.ligado })}
          className={cn('relative mt-1 h-5 w-9 shrink-0 rounded-full transition-colors', handoff.ligado ? 'bg-[var(--ok)]' : 'bg-muted-foreground/30')}>
          <span className={cn('absolute top-0.5 size-4 rounded-full bg-white shadow transition-all', handoff.ligado ? 'left-[18px]' : 'left-0.5')} />
        </button>
      }>
      <div className={cn('flex flex-wrap items-center gap-3', !handoff.ligado && 'opacity-50')}>
        <label htmlFor="limite-handoff" className="text-sm">{t('Passar adiante com')}</label>
        <Input id="limite-handoff" type="number" min={50} max={950} step={50} value={limite} disabled={!handoff.ligado}
          onChange={(e) => setLimite(e.target.value)} onBlur={() => { if (valido) gravar({ limite: Number(limite) * 1000 }) }}
          className={cn('h-8 w-24 text-sm', !valido && 'border-destructive')} />
        <span className="text-sm text-muted-foreground">{t('mil tokens de contexto')}</span>
      </div>
      <p className="text-xs text-muted-foreground">{valido ? t('Entre 50 e 950. Quanto menor, mais cedo ele troca para um chat novo e mais enxuto fica cada chat.') : t('Use um número entre 50 e 950.')}</p>
    </Secao>
  )
}
