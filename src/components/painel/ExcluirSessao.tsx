import { useState } from 'react'
import { Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Confirmar, type Pergunta } from '@/components/canvas/Confirmar'
import { enviar } from '@/lib/dados'
import type { Sessao } from '@/lib/tipos'
import { cn } from '@/lib/utils'

type Alvo = Pick<Sessao, 'id' | 'titulo' | 'nome' | 'status' | 'subagentes'>

/** Exclui uma sessão fechada: a conversa, os subagentes e os dados dela vão para a Lixeira do Windows. */
export function ExcluirSessao({ s, aoExcluir, icone, className }: { s: Alvo; aoExcluir?: (id: string) => void; icone?: boolean; className?: string }) {
  const [pergunta, setPergunta] = useState<Pergunta | null>(null)
  const [indo, setIndo] = useState(false)
  const aberta = s.status !== 'fechada'
  const titulo = s.titulo || s.nome || s.id.slice(0, 8)
  const subs = s.subagentes.length

  const perguntar = () => setPergunta({
    titulo: `Excluir "${titulo}"?`,
    linhas: [
      `Apaga deste PC a conversa${subs ? `, os ${subs} subagente(s)` : ''} e os dados dela. Ela some do painel e não dá mais para continuar essa conversa.`,
      'Os arquivos vão para a Lixeira do Windows: dá para recuperar de lá.',
    ],
    botao: 'Excluir',
    responder: async (sim) => {
      setPergunta(null)
      if (!sim) return
      setIndo(true)
      try {
        await enviar('DELETE', `/api/sessoes/${encodeURIComponent(s.id)}`)
        aoExcluir?.(s.id)
      } catch (e) {
        setPergunta({ titulo: 'Não deu para excluir', linhas: [(e as Error).message, 'Nada foi apagado.'], botao: 'Ok', perigo: false, responder: () => setPergunta(null) })
      } finally { setIndo(false) }
    },
  })

  const dica = aberta ? 'A sessão está aberta: feche antes de excluir' : 'Excluir a sessão e os dados dela'
  return (
    <>
      {icone ? (
        <Button variant="ghost" size="icon" className={cn('size-7 text-muted-foreground hover:text-destructive', className)} onClick={(e) => { e.stopPropagation(); perguntar() }}
          disabled={aberta || indo} title={dica} aria-label={`Excluir a sessão ${titulo}`}>
          <Trash2 className="size-3.5" />
        </Button>
      ) : (
        <Button variant="outline" size="sm" className={cn('hover:border-destructive/50 hover:text-destructive', className)} onClick={perguntar} disabled={aberta || indo} title={dica}>
          <Trash2 />{indo ? 'Excluindo…' : 'Excluir sessão'}
        </Button>
      )}
      {pergunta && <Confirmar pergunta={pergunta} />}
    </>
  )
}
