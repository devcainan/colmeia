import { useEffect, useState } from 'react'
import { AudioLines, Check, Download, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Progress } from '@/components/ui/progress'
import { Confirmar, type Pergunta } from '@/components/canvas/Confirmar'
import { gravarAjustes } from '@/lib/ajustes'
import { enviar } from '@/lib/dados'
import { t } from '@/lib/idioma'
import type { Ajustes } from '@/lib/tipos'
import { cn } from '@/lib/utils'
import { Achado, Aviso, Escolher, Linha, Secao, type Recado } from './pecas'

type Modelo = Ajustes['audio']['modelo']
type Estado = {
  pasta: string; programa: boolean; ocupado: number; erro: string | null
  modelos: Record<Modelo, { baixado: boolean; bytes: number }>
  baixando: { arquivo: string | null; feito: number; total: number } | null
}
const mb = (b: number) => `${Math.max(1, Math.round(b / 1e6))} MB`

export function Audio({ ajustes }: { ajustes: Ajustes }) {
  const { modelo, idioma } = ajustes.audio
  const modelos: [Modelo, string, string, string][] = [
    ['rapido', t('Rápido'), 'base', t('Bem mais rápido no processador; erra mais nomes próprios.')],
    ['equilibrado', t('Equilibrado'), 'small', t('Meio-termo entre tempo e acerto.')],
    ['preciso', t('Preciso (padrão)'), 'large-v3-turbo', t('Cerca de um minuto para cada minuto de áudio.')],
  ]
  const [estado, setEstado] = useState<Estado | null>(null)
  const [apagando, setApagando] = useState(false)
  const [recado, setRecado] = useState<Recado>(null)
  const [pergunta, setPergunta] = useState<Pergunta | null>(null)

  const ler = (e: Promise<Estado>) => e.then(setEstado).catch((x) => setRecado({ texto: (x as Error).message, erro: true }))
  useEffect(() => { void ler(enviar<Estado>('GET', '/api/transcritor')) }, [])
  // baixando: acompanha a cada segundo e meio
  const baixando = !!estado?.baixando
  useEffect(() => {
    if (!baixando) return
    const id = setInterval(() => void ler(enviar<Estado>('GET', '/api/transcritor')), 1500)
    return () => clearInterval(id)
  }, [baixando])

  const gravar = (parte: Partial<Ajustes['audio']>) => gravarAjustes({ audio: parte }).catch((e) => setRecado({ texto: t('Não deu para gravar: {erro}', { erro: (e as Error).message }), erro: true }))
  const baixar = () => { setRecado(null); void ler(enviar<Estado>('POST', '/api/transcritor')) }
  const apagar = () => setPergunta({
    titulo: t('Apagar o transcritor?'), botao: t('Apagar'),
    linhas: [t('Libera {tamanho} neste PC. No próximo áudio ele baixa de novo o modelo escolhido.', { tamanho: mb(estado?.ocupado ?? 0) })],
    responder: async (sim) => {
      setPergunta(null)
      if (!sim) return
      setApagando(true)
      await ler(enviar<Estado>('DELETE', '/api/transcritor'))
      setApagando(false)
      setRecado({ texto: t('Transcritor apagado.') })
    },
  })

  const pronto = !!estado && estado.programa && estado.modelos[modelo].baixado
  const b = estado?.baixando
  const pct = b && b.total ? Math.round((b.feito / b.total) * 100) : 0
  return (
    <Secao id="aba-audio" Icone={AudioLines} titulo={t('Áudio para texto')} descricao={t('O Whisper que transcreve os áudios soltos num terminal. Roda neste PC: o áudio não sai da máquina.')}>
      <div className="grid gap-2 rounded-lg border border-border/70 px-3 py-2.5">
        <div className="flex flex-wrap items-center gap-3">
          <div className="grid min-w-0 flex-1 basis-56 gap-0.5">
            {!estado ? <span className="text-xs text-muted-foreground">{t('Conferindo…')}</span>
              : <Achado ok={pronto}>{pronto ? t('Transcritor baixado') : estado.ocupado ? t('O modelo escolhido ainda não foi baixado') : t('Não baixado')}</Achado>}
            {estado && <span className="font-mono text-[11px] break-all text-muted-foreground">{estado.ocupado ? `${estado.pasta} · ${mb(estado.ocupado)}` : t('Baixa sozinho no primeiro áudio, ou agora pelo botão')}</span>}
          </div>
          {estado && !pronto && !b && <Button size="sm" variant="outline" onClick={baixar}><Download />{t('Baixar agora')}</Button>}
          {estado && estado.ocupado > 0 && (
            <Button size="sm" variant="outline" disabled={!!b || apagando} onClick={apagar}><Trash2 />{apagando ? t('Apagando…') : t('Apagar (libera {tamanho})', { tamanho: mb(estado.ocupado) })}</Button>
          )}
        </div>
        {b && (
          <div className="grid gap-1" role="status">
            <Progress value={pct} aria-label={t('Download do transcritor')} />
            <span className="text-xs text-muted-foreground">{b.total ? t('Baixando {arquivo}: {pct}% ({feito} de {total})', { arquivo: b.arquivo ?? '', pct, feito: mb(b.feito), total: mb(b.total) }) : t('Esperando para baixar…')}</span>
          </div>
        )}
        {estado?.erro && <Aviso recado={{ texto: t('O download falhou: {erro}', { erro: estado.erro }), erro: true }} />}
      </div>
      <div className="grid gap-2 sm:grid-cols-3" role="radiogroup" aria-label={t('Modelo do Whisper')}>
        {modelos.map(([id, nome, arquivo, dica]) => (
          <button key={id} type="button" role="radio" aria-checked={modelo === id} onClick={() => void gravar({ modelo: id })}
            className={cn('grid content-start gap-1 rounded-xl border p-3 text-left', modelo === id ? 'border-foreground/70 bg-muted/50 ring-1 ring-foreground/40' : 'border-border hover:bg-muted/40')}>
            <span className="flex items-center gap-2 text-sm font-medium">{nome}{modelo === id && <Check className="ml-auto size-4" aria-hidden />}</span>
            <span className="font-mono text-[11px] text-muted-foreground">{arquivo} · {estado ? mb(estado.modelos[id].bytes) : '…'}{estado?.modelos[id].baixado ? ` · ${t('baixado')}` : ''}</span>
            <span className="text-xs leading-snug text-muted-foreground">{dica}</span>
          </button>
        ))}
      </div>
      <Linha rotulo={t('Idioma falado')} dica={t('Fixar acerta mais em áudio curto. Automático serve quando os áudios vêm em línguas diferentes.')}>
        <Escolher rotulo={t('Idioma falado')} valor={idioma} aoMudar={(v) => void gravar({ idioma: v as Ajustes['audio']['idioma'] })} className="w-40"
          opcoes={[['auto', t('Automático')], ['pt', t('Português')], ['en', t('Inglês')], ['es', t('Espanhol')]]} />
      </Linha>
      <Aviso recado={recado} />
      {pergunta && <Confirmar pergunta={pergunta} />}
    </Secao>
  )
}
