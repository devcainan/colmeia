import { useState } from 'react'
import { Languages } from 'lucide-react'
import { gravarAjustes } from '@/lib/ajustes'
import { fmtInteiro, fmtTokens } from '@/lib/formato'
import { local, t } from '@/lib/idioma'
import { dinheiro } from '@/lib/moeda'
import type { Ajustes } from '@/lib/tipos'
import { Aviso, Escolher, Linha, Nota, Opcoes, Secao, type Recado } from './pecas'

/** Configurações > Idioma: a língua da tela (muda na hora) e a das mensagens que a Colmeia manda aos agentes. */
export function Idioma({ ajustes }: { ajustes: Ajustes }) {
  const i = ajustes.idioma
  const [recado, setRecado] = useState<Recado>(null)
  const gravar = (parte: Partial<Ajustes['idioma']>) =>
    void gravarAjustes({ idioma: parte }).then(() => setRecado(null), (e: Error) => setRecado({ texto: t('Não deu para gravar: {erro}', { erro: e.message }), erro: true }))

  // cada idioma escrito nele mesmo, como em todo seletor de idioma
  return (
    <Secao id="aba-idioma" Icone={Languages} titulo={t('Idioma')} descricao={t('O idioma da tela e dos agentes.')}>
      <Linha rotulo={t('Idioma da tela')} dica={t('Muda na hora, em todos os aparelhos.')}>
        <Opcoes rotulo={t('Idioma da tela')} valor={i.tela} aoMudar={(tela) => gravar({ tela })}
          opcoes={[['pt', 'Português (Brasil)'], ['en', 'English'], ['es', 'Español']] as const} />
      </Linha>
      <Linha rotulo={t('Idioma dos agentes')} dica={t('As regras do canvas e o pedido de handoff vão nesse idioma; o agente responde nele.')}>
        <Escolher rotulo={t('Idioma dos agentes')} valor={i.agentes} aoMudar={(v) => gravar({ agentes: v as Ajustes['idioma']['agentes'] })} className="w-44"
          opcoes={[['igual', t('O mesmo da tela')], ['pt', 'Português'], ['en', 'English'], ['es', 'Español']]} />
      </Linha>
      <div className="flex flex-wrap gap-x-6 gap-y-1 rounded-lg bg-muted/40 p-3 text-sm">
        <span><span className="text-muted-foreground">{t('Data:')} </span>{new Date().toLocaleString(local(), { dateStyle: 'short', timeStyle: 'short' })}</span>
        <span><span className="text-muted-foreground">{t('Valor:')} </span>{dinheiro([1234.56, ajustes.custo.moeda], Infinity)}</span>
        <span><span className="text-muted-foreground">{t('Tokens:')} </span>{fmtInteiro(9920000)} ({fmtTokens(9920000)})</span>
      </div>
      <Nota>{t('A moeda é a de Plano e custo. As regras que você escreveu ficam como estão; as mensagens de erro do servidor ainda vêm em português.')}</Nota>
      <Aviso recado={recado} />
    </Secao>
  )
}
