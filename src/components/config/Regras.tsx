import { useEffect, useState } from 'react'
import { Bot } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { enviar } from '@/lib/dados'
import { local, t } from '@/lib/idioma'
import { cn } from '@/lib/utils'
import { Aviso, Secao, type Config, type Recado } from './pecas'

const MAXIMO = 20000

export function Regras({ cfg, aoSalvar }: { cfg: Config | null; aoSalvar: (regras: string) => void }) {
  const [regras, setRegras] = useState('')
  const [recado, setRecado] = useState<Recado>(null)
  useEffect(() => { if (cfg) setRegras(cfg.regras) }, [cfg])
  const salvas = cfg?.regras ?? null
  const personalizadas = !!cfg && salvas !== cfg.padrao

  const salvar = async () => {
    try {
      await enviar('PUT', '/api/config', { regras })
      // vazio volta ao padrão no servidor: mostra o que ficou valendo
      aoSalvar(regras.trim() ? regras : cfg!.padrao)
      setRecado({ texto: t('Salvo. Vale para as sessões que a Colmeia abrir daqui em diante.') })
      setTimeout(() => setRecado(null), 4000)
    } catch (e) { setRecado({ texto: (e as Error).message, erro: true }) }
  }

  return (
    <Secao id="regras" Icone={Bot} titulo={t('Regras dos agentes')}
      descricao={t('Como os agentes usam o canvas: notas, checklists, Git, páginas e trabalhadores. Vão para todo Claude e Codex que a Colmeia abrir.')}
      acao={cfg && <Badge variant={personalizadas ? 'default' : 'secondary'}>{personalizadas ? t('Personalizadas') : t('Padrão')}</Badge>}>
      <Textarea value={regras} onChange={(e) => setRegras(e.target.value)} disabled={salvas === null} spellCheck={false}
        className="h-[24rem] resize-y font-mono text-xs leading-relaxed" aria-label={t('Regras dos agentes')} />
      <div className="flex flex-wrap items-center gap-2">
        <Button size="sm" onClick={() => void salvar()} disabled={salvas === null || regras === salvas || regras.length > MAXIMO}>{t('Salvar')}</Button>
        <Button size="sm" variant="outline" onClick={() => setRegras(cfg!.padrao)} disabled={!cfg || regras === cfg.padrao}>{t('Voltar ao padrão')}</Button>
        {salvas !== null && regras !== salvas && <Button size="sm" variant="ghost" onClick={() => setRegras(salvas)}>{t('Desfazer mudanças')}</Button>}
        <span className={cn('ml-auto font-mono text-[11px]', regras.length > MAXIMO ? 'text-destructive' : 'text-muted-foreground')}>{regras.length.toLocaleString(local())} / {MAXIMO.toLocaleString(local())}</span>
      </div>
      <Aviso recado={recado} />
      <p className="text-xs text-muted-foreground">{t('As sessões já abertas seguem com as regras de quando abriram; o Reiniciar sessão de um terminal aplica as novas nele.')}</p>
    </Secao>
  )
}
