import { useState } from 'react'
import { EyeOff, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Confirmar, type Pergunta } from '@/components/canvas/Confirmar'
import { gravarAjustes } from '@/lib/ajustes'
import { enviar } from '@/lib/dados'
import { t } from '@/lib/idioma'
import type { Ajustes, Sessao } from '@/lib/tipos'
import { cn } from '@/lib/utils'

type Alvo = Pick<Sessao, 'id' | 'titulo' | 'nome' | 'status' | 'subagentes'>

/** Esconde a sessão do painel (Ao vivo, Uso e Histórico) sem apagar nada; volta em Configurações > Dados e período. */
export function EsconderSessao({ s, aoEsconder, icone, className }: { s: Pick<Sessao, 'id' | 'titulo' | 'nome'>; aoEsconder?: (id: string) => void; icone?: boolean; className?: string }) {
  const [erro, setErro] = useState<Pergunta | null>(null)
  const [indo, setIndo] = useState(false)
  const titulo = s.titulo || s.nome || s.id.slice(0, 8)
  const esconder = async () => {
    setIndo(true)
    try {
      // a lista é de todos os aparelhos: lê a de agora para não perder uma escondida em outro lugar
      const a = await enviar<Ajustes>('GET', '/api/ajustes')
      await gravarAjustes({ dados: { sessoes: [...a.dados.sessoes, s.id] } })
      aoEsconder?.(s.id)
    } catch (e) {
      setErro({ titulo: t('Não deu para esconder'), linhas: [(e as Error).message], botao: t('Ok'), perigo: false, responder: () => setErro(null) })
    } finally { setIndo(false) }
  }
  const dica = t('Esconder do painel sem apagar nada (volta em Configurações > Dados e período)')
  return (
    <>
      {icone ? (
        <Button variant="ghost" size="icon" className={cn('size-7 text-muted-foreground', className)} onClick={(e) => { e.stopPropagation(); void esconder() }}
          disabled={indo} title={dica} aria-label={t('Esconder a sessão {titulo}', { titulo })}>
          <EyeOff className="size-3.5" />
        </Button>
      ) : (
        <Button variant="outline" size="sm" className={className} onClick={() => void esconder()} disabled={indo} title={dica}>
          <EyeOff />{indo ? t('Escondendo…') : t('Esconder')}
        </Button>
      )}
      {erro && <Confirmar pergunta={erro} />}
    </>
  )
}

/** Exclui uma sessão fechada: a conversa, os subagentes e os dados dela vão para a Lixeira do Windows. */
export function ExcluirSessao({ s, aoExcluir, icone, className }: { s: Alvo; aoExcluir?: (id: string) => void; icone?: boolean; className?: string }) {
  const [pergunta, setPergunta] = useState<Pergunta | null>(null)
  const [indo, setIndo] = useState(false)
  const aberta = s.status !== 'fechada'
  const titulo = s.titulo || s.nome || s.id.slice(0, 8)
  const subs = s.subagentes.length

  const perguntar = () => setPergunta({
    titulo: t('Excluir "{titulo}"?', { titulo }),
    linhas: [
      subs
        ? t('Apaga deste PC a conversa, os {n} subagente(s) e os dados dela. Ela some do painel e não dá mais para continuar essa conversa.', { n: subs })
        : t('Apaga deste PC a conversa e os dados dela. Ela some do painel e não dá mais para continuar essa conversa.'),
      t('Os arquivos vão para a Lixeira do Windows: dá para recuperar de lá.'),
    ],
    botao: t('Excluir'),
    responder: async (sim) => {
      setPergunta(null)
      if (!sim) return
      setIndo(true)
      try {
        await enviar('DELETE', `/api/sessoes/${encodeURIComponent(s.id)}`)
        aoExcluir?.(s.id)
      } catch (e) {
        setPergunta({ titulo: t('Não deu para excluir'), linhas: [(e as Error).message, t('Nada foi apagado.')], botao: t('Ok'), perigo: false, responder: () => setPergunta(null) })
      } finally { setIndo(false) }
    },
  })

  const dica = aberta ? t('A sessão está aberta: feche antes de excluir') : t('Excluir a sessão e os dados dela')
  return (
    <>
      {/* Esconder vem junto: fica ao lado do Excluir em todo lugar que exclui */}
      <EsconderSessao s={s} aoEsconder={aoExcluir} icone={icone} className={className} />
      {icone ? (
        <Button variant="ghost" size="icon" className={cn('size-7 text-muted-foreground hover:text-destructive', className)} onClick={(e) => { e.stopPropagation(); perguntar() }}
          disabled={aberta || indo} title={dica} aria-label={t('Excluir a sessão {titulo}', { titulo })}>
          <Trash2 className="size-3.5" />
        </Button>
      ) : (
        <Button variant="outline" size="sm" className={cn('hover:border-destructive/50 hover:text-destructive', className)} onClick={perguntar} disabled={aberta || indo} title={dica}>
          <Trash2 />{indo ? t('Excluindo…') : t('Excluir sessão')}
        </Button>
      )}
      {pergunta && <Confirmar pergunta={pergunta} />}
    </>
  )
}
