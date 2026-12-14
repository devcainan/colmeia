import { useState } from 'react'
import { Download } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Confirmar, type Pergunta } from '@/components/canvas/Confirmar'
import { enviar } from '@/lib/dados'
import { t } from '@/lib/idioma'
import { cn } from '@/lib/utils'
import type { Retrato } from '@/lib/tipos'

/** Aparece quando o GitHub tem versão nova: puxa, instala o que mudou e reinicia o painel. */
export function Atualizar({ a, soIcone, className }: { a: NonNullable<Retrato['atualizacao']>; soIcone?: boolean; className?: string }) {
  const [pergunta, setPergunta] = useState<Pergunta | null>(null)
  const [indo, setIndo] = useState(false)
  const novidade = a.atras === 1
    ? t('1 atualização no GitHub: {titulo}', { titulo: a.titulo })
    : t('{n} atualizações no GitHub: {titulo}', { n: a.atras, titulo: a.titulo })

  const perguntar = (titulo: string, linhas: string[], botao: string) => setPergunta({
    titulo, linhas, botao, perigo: false,
    responder: async (sim) => {
      setPergunta(null)
      if (!sim) return
      setIndo(true)
      // deu certo: o painel reinicia e a página volta sozinha
      try { await enviar('POST', '/api/atualizar') } catch (e) {
        setIndo(false)
        perguntar(t('Não deu para atualizar'), [(e as Error).message, t('Nada foi mudado nesta Colmeia.')], t('Tentar de novo'))
      }
    },
  })

  return (
    <>
      <Button size={soIcone ? 'icon-sm' : 'sm'} className={cn('shrink-0', className)} disabled={indo} title={novidade} aria-label={t('Atualizar a Colmeia')}
        onClick={() => perguntar(t('Atualizar a Colmeia?'), [novidade, t('O painel reinicia: os terminais reabrem sozinhos e quem estava trabalhando continua de onde parou.')], t('Atualizar'))}>
        <Download />{!soIcone && (indo ? t('Atualizando…') : t('Atualizar'))}
      </Button>
      {pergunta && <Confirmar pergunta={pergunta} />}
    </>
  )
}
