import { useState, type ReactNode } from 'react'
import { Wallet } from 'lucide-react'
import { Input } from '@/components/ui/input'
import { gravarAjustes } from '@/lib/ajustes'
import { fmtPlano } from '@/lib/formato'
import { local, t, tj } from '@/lib/idioma'
import { converter, dinheiro, type Moeda } from '@/lib/moeda'
import type { Ajustes, Retrato } from '@/lib/tipos'
import { Aviso, Chave, Escolher, Linha, Nota, Opcoes, Secao, type Recado } from './pecas'

/** "550,5" e "1.234,56" com vírgula; sem vírgula, o ponto é o decimal ("5.5"). */
const lerNumero = (s: string) => Number(s.includes(',') ? s.replace(/\./g, '').replace(',', '.') : s)
// sem agrupar no campo: "1.100" (pt) ou "1,100" (en) voltariam do lerNumero como 1,1
const mostrar = (v: number, casas = 0, agrupar = true) => v.toLocaleString(local(), { minimumFractionDigits: casas, maximumFractionDigits: 2, useGrouping: agrupar })
const quando = (tm: number) => (new Date(tm).toDateString() === new Date().toDateString()
  ? t('às {hora}', { hora: new Date(tm).toLocaleTimeString(local(), { hour: '2-digit', minute: '2-digit' }) })
  : t('em {data}', { data: new Date(tm).toLocaleString(local(), { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) }))

/** Campo de número gravado ao sair dele ou com Enter; vazio vira null quando `vazio` deixa. */
function CampoNumero({ valor, aoGravar, min, max, casas = 0, vazio, ...resto }: {
  valor: number | null; aoGravar: (v: number | null) => void; min: number; max: number; casas?: number; vazio?: boolean
  placeholder?: string; className?: string; 'aria-label': string
}) {
  const [txt, setTxt] = useState(valor == null ? '' : mostrar(valor, casas, false))
  const [erro, setErro] = useState(false)
  const gravar = () => {
    const v = txt.trim() ? lerNumero(txt.trim()) : null
    if (v === valor) return
    if (v == null ? !vazio : !(v >= min && v <= max)) { setErro(true); return }
    setErro(false)
    aoGravar(v)
  }
  return (
    <Input {...resto} value={txt} inputMode="decimal" aria-invalid={erro || undefined} title={erro ? t('Use um número de {min} a {max}', { min: mostrar(min), max: mostrar(max) }) : undefined}
      onChange={(e) => { setTxt(e.target.value.replace(/[^\d,.]/g, '')); setErro(false) }} onBlur={gravar} onKeyDown={(e) => { if (e.key === 'Enter') gravar() }} />
  )
}

/** Configurações > Plano e custo: o que se paga, em que moeda mostrar e de onde vem a cotação. */
export function Custo({ ajustes, dados }: { ajustes: Ajustes; dados: Retrato }) {
  const c = ajustes.custo
  const [recado, setRecado] = useState<Recado>(null)
  const gravar = (parte: Partial<Ajustes['custo']>) =>
    void gravarAjustes({ custo: parte }).then(() => setRecado(null), (e: Error) => setRecado({ texto: t('Não deu para gravar: {erro}', { erro: e.message }), erro: true }))
  const cot = dados.cotacao
  const env = cot?.fonte === 'PAINEL_DOLAR'
  const exemplo = (moeda: Moeda) => dinheiro(converter(42, 'USD', { moeda, dolar: cot?.valor ?? null, euro: cot?.euro ?? null }))
  const codex = dados.limitesCodex?.plano
  const assinaturas = [
    { k: 'claude', nome: 'Claude', plano: dados.planoClaude?.tipo, lido: (p: ReactNode) => tj('Plano {plano}, lido do login', { plano: p }) },
    { k: 'codex', nome: 'Codex', plano: codex && codex[0].toUpperCase() + codex.slice(1), lido: (p: ReactNode) => tj('Plano {plano}, lido do Codex', { plano: p }) },
  ] as const
  const conferido = /conferidos? em ([\d/]+)/.exec(dados.precosFonte || '')?.[1]

  return (
    <Secao id="aba-custo" Icone={Wallet} titulo={t('Plano e custo')} descricao={t('O custo real é o valor das assinaturas; o resto é quanto o uso custaria pela API.')}>
      <div className="grid gap-2">
        <span className="text-sm font-medium">{t('Assinaturas por mês')}</span>
        {assinaturas.map(({ k, nome, plano, lido }) => (
          <div key={k} className="flex flex-wrap items-center gap-3 rounded-lg border border-border/70 px-3 py-2">
            <span className="w-16 text-sm font-medium">{nome}</span>
            <span className="min-w-0 flex-1 text-xs text-muted-foreground">{plano ? lido(<b className="font-medium text-foreground">{plano}</b>) : t('Plano ainda não lido')}</span>
            <span className="flex items-center gap-1.5 text-sm text-muted-foreground">R$
              <CampoNumero key={String(c[k])} valor={c[k]} aoGravar={(v) => gravar({ [k]: v })} min={0} max={100000} vazio
                placeholder={mostrar(dados.plano?.padrao?.[k] ?? 0)} className="h-8 w-24 text-sm" aria-label={t('Valor mensal do {nome}, em reais', { nome })} />
            </span>
          </div>
        ))}
        <Nota>
          {t('Em reais, como na fatura. Vazio usa o valor do servidor/precos.json (o número cinza).')}
          {dados.plano?.valorMensalReais ? ` ${t('Custo real: {valor} por mês.', { valor: fmtPlano(dados.plano.valorMensalReais) })}` : ''}
        </Nota>
      </div>

      <Linha rotulo={t('Mostrar valores em')} dica={c.moeda === 'EUR' && !cot?.euro
        ? t('A cotação do euro ainda não chegou: até lá, os valores ficam em reais.')
        : t('Vale para o app todo. Exemplo: 42 dólares de uso viram {valor}.', { valor: exemplo(c.moeda) })}>
        <Opcoes rotulo={t('Moeda')} valor={c.moeda} aoMudar={(moeda) => gravar({ moeda })} opcoes={[['BRL', 'Real'], ['USD', t('Dólar')], ['EUR', 'Euro']] as const} />
      </Linha>

      <Linha rotulo={t('Cotação do dólar')} dica={env
        ? t('PAINEL_DOLAR={valor} está definido no servidor e manda na cotação. Tire-o para escolher aqui.', { valor: mostrar(cot!.valor, 2) })
        : c.cotacao === 'fixa' ? t('Fica neste valor, em reais por dólar, até você mudar.')
          : cot ? t('AwesomeAPI, conferida de hora em hora · R$ {valor} (cotação {quando})', { valor: mostrar(cot.valor, 2), quando: quando(cot.em) }) : t('AwesomeAPI, conferida de hora em hora · ainda sem cotação (sem internet?)')}>
        <div className="flex flex-wrap items-center gap-2">
          <fieldset disabled={env} className="contents">
            <Opcoes rotulo={t('Cotação do dólar')} valor={c.cotacao} aoMudar={(cotacao) => gravar({ cotacao })} opcoes={[['auto', t('Automática')], ['fixa', t('Fixa')]] as const} />
          </fieldset>
          {c.cotacao === 'fixa' && !env && (
            <CampoNumero key={c.dolar} valor={c.dolar} aoGravar={(v) => v != null && gravar({ dolar: v })} min={0.5} max={50} casas={2}
              className="h-8 w-20 text-sm" aria-label={t('Cotação fixa, em reais por dólar')} />
          )}
        </div>
      </Linha>

      <Linha rotulo={t('Limites do plano do Claude')} dica={t('Roda o /usage do Claude Code (comando local, não gasta o plano) para mostrar sessão e semana.')}>
        <div className="flex items-center gap-3">
          {c.lerUso && (
            <Escolher rotulo={t('Intervalo do /usage')} valor={String(c.intervalo)} aoMudar={(v) => gravar({ intervalo: Number(v) as Ajustes['custo']['intervalo'] })} className="w-36"
              opcoes={[['1', t('A cada {n} min', { n: 1 })], ['3', t('A cada {n} min', { n: 3 })], ['10', t('A cada {n} min', { n: 10 })]]} />
          )}
          <Chave ligado={c.lerUso} aoMudar={(lerUso) => gravar({ lerUso })} rotulo={t('Ler os limites do plano')} />
        </div>
      </Linha>

      <Nota>{conferido
        ? t('Preço da API por modelo: servidor/precos.json, conferido em {data}. Modelo sem preço aparece como "sem preço" no Uso.', { data: conferido })
        : t('Preço da API por modelo: servidor/precos.json. Modelo sem preço aparece como "sem preço" no Uso.')}</Nota>
      <Aviso recado={recado} />
    </Secao>
  )
}
