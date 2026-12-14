import { useState } from 'react'
import { Database, EyeOff, X } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { gravarAjustes } from '@/lib/ajustes'
import { AGENTES, haQuanto } from '@/lib/formato'
import { t } from '@/lib/idioma'
import type { Agente, Ajustes, Retrato } from '@/lib/tipos'
import { Achado, Aviso, Chave, Linha, Nota, Opcoes, Secao, type Recado } from './pecas'

const DIAS: Ajustes['dados']['dias'][] = [7, 14, 30, 60, 90]
const NOME: Record<Agente, string> = { claude: 'Claude Code', codex: 'Codex' }

/** Configurações > Dados e período: quanto e de quem ler, e o que esconder do painel sem apagar. */
export function Dados({ ajustes, dados }: { ajustes: Ajustes; dados: Retrato }) {
  const a = ajustes.dados
  const l = dados.leitura
  const [novo, setNovo] = useState('')
  const [recado, setRecado] = useState<Recado>(null)
  const gravar = (parte: Partial<Ajustes['dados']>) =>
    void gravarAjustes({ dados: parte }).then(() => setRecado(null), (e: Error) => setRecado({ texto: t('Não deu para gravar: {erro}', { erro: e.message }), erro: true }))
  const esconder = () => {
    const p = novo.trim()
    if (p && !a.projetos.includes(p)) gravar({ projetos: [...a.projetos, p] })
    setNovo('')
  }
  const escondidas = l?.escondidas ?? a.sessoes.map((id) => ({ id, titulo: null, agente: null, projeto: null, ultima: null }))

  return (
    <Secao id="aba-dados" Icone={Database} titulo={t('Dados e período')} descricao={t('O que a Colmeia lê das pastas do Claude Code e do Codex. Só leitura: nada é gravado nas pastas dos agentes.')}>
      <Linha rotulo={t('Período lido')} dica={l?.diasFixo
        ? t('PAINEL_DIAS={n} está definido no servidor e manda no período. Tire-o para escolher aqui.', { n: l.diasFixo })
        : t('Mudar relê na hora, sem reiniciar. Mais dias deixam a leitura mais lenta.')}>
        {/* fieldset desligado: com PAINEL_DIAS, os botões ficam visíveis mas não mudam nada */}
        <fieldset disabled={!!l?.diasFixo} className="contents">
          <Opcoes rotulo={t('Período lido')} valor={a.dias} aoMudar={(dias) => gravar({ dias })} opcoes={DIAS.map((d) => [d, t('{n} dias', { n: d })] as const)} />
        </fieldset>
      </Linha>

      <div className="grid gap-2">
        <span className="text-sm font-medium">{t('Agentes lidos')}</span>
        {(['claude', 'codex'] as const).map((ag) => (
          <div key={ag} className="flex flex-wrap items-center gap-3 rounded-lg border border-border/70 px-3 py-2">
            <span className="text-sm">{NOME[ag]}</span><code className="font-mono text-xs text-muted-foreground max-sm:hidden">~/.{ag}</code>
            <span className="flex-1">{l && <Achado ok={l.pastas[ag]}>{l.pastas[ag] ? t('Pasta encontrada') : t('Pasta não encontrada')}</Achado>}</span>
            <Chave ligado={a[ag]} aoMudar={(v) => gravar({ [ag]: v })} rotulo={t('Ler o {nome}', { nome: NOME[ag] })} />
          </div>
        ))}
        {!a.claude && !a.codex && <Nota>{t('Com os dois desligados, Ao vivo, Uso e Histórico ficam vazios.')}</Nota>}
      </div>

      <div className="grid gap-2">
        <span className="text-sm font-medium">{t('Projetos escondidos')}</span>
        {a.projetos.length ? (
          <div className="flex flex-wrap gap-1.5">
            {a.projetos.map((p) => (
              <Badge key={p} variant="secondary" className="gap-1 pr-1">{p}
                <button type="button" aria-label={t('Mostrar {projeto} de novo', { projeto: p })} title={t('Mostrar de novo')} onClick={() => gravar({ projetos: a.projetos.filter((x) => x !== p) })}
                  className="rounded-full p-0.5 hover:bg-background/60"><X className="size-3" /></button>
              </Badge>
            ))}
          </div>
        ) : <Nota>{t('Nenhum projeto escondido.')}</Nota>}
        <div className="flex max-w-sm gap-2">
          <Input list="dados-projetos" value={novo} onChange={(e) => setNovo(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') esconder() }}
            placeholder={t('Nome do projeto')} className="h-8 min-w-0" aria-label={t('Projeto para esconder')} />
          <datalist id="dados-projetos">{(l?.projetos || []).filter((p) => !a.projetos.includes(p)).map((p) => <option key={p} value={p} />)}</datalist>
          <Button size="sm" variant="outline" onClick={esconder} disabled={!novo.trim()}>{t('Esconder')}</Button>
        </div>
        <Nota>{t('Somem do Ao vivo, do Uso e do Histórico, sem apagar nada. O nome é o do filtro de projetos do topo.')}</Nota>
      </div>

      <div className="grid gap-2">
        <span className="text-sm font-medium">{t('Sessões escondidas')}</span>
        {escondidas.length ? escondidas.map((x) => {
          const nome = x.titulo || x.id.slice(0, 8)
          return (
            <div key={x.id} className="flex min-w-0 items-center gap-3 rounded-lg border border-border/70 px-3 py-2 text-sm">
              <EyeOff className="size-4 shrink-0 text-muted-foreground" />
              <span className="grid min-w-0 flex-1">
                <span className="truncate">{nome}</span>
                <span className="truncate text-xs text-muted-foreground">
                  {x.titulo ? [x.agente && AGENTES[x.agente].rotulo, x.projeto, haQuanto(x.ultima)].filter(Boolean).join(' · ') : t('fora do período lido')}
                </span>
              </span>
              <Button size="sm" variant="ghost" aria-label={t('Mostrar de novo: {nome}', { nome })} onClick={() => gravar({ sessoes: a.sessoes.filter((s) => s !== x.id) })}>{t('Mostrar de novo')}</Button>
            </div>
          )
        }) : <Nota>{t('Nenhuma sessão escondida.')}</Nota>}
        <Nota>{t('Esconder fica ao lado do Excluir de cada sessão (Ao vivo, Histórico e na conversa aberta): some do painel e a conversa fica onde está. Excluir continua mandando para a Lixeira.')}</Nota>
      </div>
      <Aviso recado={recado} />
    </Secao>
  )
}
