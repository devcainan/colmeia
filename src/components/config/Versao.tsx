import { useState } from 'react'
import { CircleCheck, GitCommitHorizontal, RefreshCw } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Atualizar } from '@/components/painel/Atualizar'
import { enviar } from '@/lib/dados'
import { local, t } from '@/lib/idioma'
import type { Retrato } from '@/lib/tipos'
import { cn } from '@/lib/utils'
import { Aviso, Secao, type Config, type Recado } from './pecas'

export function Versao({ versao, atualizacao, carregando }: { versao: Config['versao']; atualizacao: Retrato['atualizacao']; carregando: boolean }) {
  const [procurando, setProcurando] = useState(false)
  const [recado, setRecado] = useState<Recado>(null)
  const procurar = async () => {
    setProcurando(true)
    try {
      const { atualizacao: a } = await enviar<{ atualizacao: Retrato['atualizacao'] }>('POST', '/api/config/conferir')
      setRecado({ texto: a ? t('Tem versão nova no GitHub.') : t('Conferido agora: está em dia.') })
    } catch (e) { setRecado({ texto: (e as Error).message, erro: true }) }
    setProcurando(false)
  }
  const data = versao ? new Date(versao.data).toLocaleString(local(), { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : ''

  return (
    <Secao id="versao" Icone={GitCommitHorizontal} titulo={t('Versão')}
      descricao={t('A Colmeia confere o GitHub a cada 5 minutos. Atualizar puxa a versão nova e reinicia o painel; os terminais reabrem sozinhos.')}
      acao={<Button size="sm" variant="outline" onClick={() => void procurar()} disabled={procurando}><RefreshCw className={cn(procurando && 'animate-spin')} />{t('Procurar agora')}</Button>}>
      {carregando ? <p className="text-sm text-muted-foreground">{t('Lendo a versão…')}</p> : versao ? (
        <div className="grid gap-1 rounded-lg border border-border/70 px-3 py-2.5">
          <span className="flex flex-wrap items-center gap-2 text-sm"><code className="rounded bg-muted px-1.5 py-0.5 font-mono text-xs">{versao.commit}</code><span className="text-muted-foreground">{data}</span></span>
          <span className="text-sm">{versao.titulo}</span>
        </div>
      ) : <p className="text-sm text-muted-foreground">{t('Esta pasta não é um clone do GitHub: não dá para saber a versão nem atualizar por aqui.')}</p>}
      {atualizacao ? (
        <div className="flex flex-wrap items-center gap-3 rounded-lg px-3 py-2.5" style={{ background: 'color-mix(in oklab, var(--espera) 12%, transparent)' }}>
          <span className="flex-1 text-sm">{atualizacao.atras === 1
            ? t('1 atualização no GitHub: {titulo}', { titulo: atualizacao.titulo })
            : t('{n} atualizações no GitHub: {titulo}', { n: atualizacao.atras, titulo: atualizacao.titulo })}</span>
          <Atualizar a={atualizacao} />
        </div>
      ) : versao && <p className="flex items-center gap-2 text-sm"><CircleCheck className="size-4" style={{ color: 'var(--ok)' }} />{t('Em dia com o GitHub.')}</p>}
      <Aviso recado={recado} />
    </Secao>
  )
}
