import { useEffect, useRef, useState } from 'react'
import { Archive, Download, RotateCcw, Upload } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { gravarAjustes } from '@/lib/ajustes'
import { api, enviar } from '@/lib/dados'
import { dataHora } from '@/lib/formato'
import { local, t } from '@/lib/idioma'
import type { Ajustes } from '@/lib/tipos'
import { Aviso, Escolher, Linha, Marcar, Nota, Secao, type Recado } from './pecas'

type Copia = { nome: string; tipo: 'auto' | 'antes'; em: number; bytes: number }
type Lista = { copias: Copia[]; imagens: { qtd: number; bytes: number } }
type Resultado = { ok: true; antes: string; imagens: number }

const tamanho = (b: number) => (b < 1e6 ? `${Math.max(1, Math.round(b / 1e3))} KB` : b < 1e9
  ? `${(b / 1e6).toLocaleString(local(), { maximumFractionDigits: b < 1e7 ? 1 : 0 })} MB`
  : `${(b / 1e9).toLocaleString(local(), { maximumFractionDigits: 1 })} GB`)

async function enviarZip(arquivo: File): Promise<Resultado> {
  const r = await fetch(api('/api/canvas/backup/restaurar'), { method: 'POST', headers: { 'Content-Type': 'application/zip' }, body: arquivo })
  const j = await r.json().catch(() => ({}))
  if (!r.ok) throw new Error(j.erro || `HTTP ${r.status}`)
  return j
}

/** Confirmação na linha, como no protótipo: restaurar troca o canvas, então pede um segundo clique. */
function Confirmar({ texto, aoSim, aoNao }: { texto: string; aoSim: () => void; aoNao: () => void }) {
  return (
    <div className="flex flex-wrap items-center gap-2 text-xs" role="group" aria-label={t('Confirmar restauração')}>
      <span className="min-w-0 flex-1 basis-56">{texto} {t('O canvas de agora vira uma cópia antes. Terminais abertos continuam abertos.')}</span>
      <Button size="sm" onClick={aoSim}>{t('Restaurar')}</Button>
      <Button size="sm" variant="ghost" onClick={aoNao}>{t('Cancelar')}</Button>
    </div>
  )
}

/** Configurações > Backup: baixar, restaurar de um arquivo e as cópias automáticas (servidor/backup.mjs). */
export function Backup({ ajustes }: { ajustes: Ajustes }) {
  const b = ajustes.backup
  const [lista, setLista] = useState<Lista | null>(null)
  const [recado, setRecado] = useState<Recado>(null)
  const [pergunta, setPergunta] = useState<string | null>(null) // nome da cópia a restaurar
  const [arquivo, setArquivo] = useState<File | null>(null)
  const [indo, setIndo] = useState(false)
  const escolher = useRef<HTMLInputElement>(null)
  const carregar = () => enviar<Lista>('GET', '/api/canvas/backup').then(setLista, (e: Error) => setRecado({ texto: t('Não deu para ler as cópias: {erro}', { erro: e.message }), erro: true }))
  useEffect(() => { void carregar() }, [])

  const gravar = (parte: Partial<Ajustes['backup']>) =>
    void gravarAjustes({ backup: parte }).then(() => setRecado(null), (e: Error) => setRecado({ texto: t('Não deu para gravar: {erro}', { erro: e.message }), erro: true }))

  const restaurar = async (alvo: { copia: string } | { arquivo: File }) => {
    setIndo(true)
    setPergunta(null)
    setArquivo(null)
    try {
      const r = 'copia' in alvo
        ? await enviar<Resultado>('POST', `/api/canvas/backup/copias/${encodeURIComponent(alvo.copia)}/restaurar`)
        : await enviarZip(alvo.arquivo)
      setRecado({ texto: r.imagens
        ? t('Canvas restaurado. O de antes ficou guardado na lista; {n} imagem(ns) voltaram.', { n: r.imagens })
        : t('Canvas restaurado. O de antes ficou guardado na lista.') })
    } catch (e) {
      setRecado({ texto: t('Não deu para restaurar: {erro}. O canvas não mudou.', { erro: (e as Error).message }), erro: true })
    } finally {
      setIndo(false)
      void carregar()
    }
  }

  const guardar = (s: string) => {
    const n = Number(s)
    if (Number.isInteger(n) && n >= 1 && n <= 30 && n !== b.guardar) gravar({ guardar: n })
  }

  return (
    <Secao id="aba-backup" Icone={Archive} titulo={t('Backup')} descricao={t('O canvas inteiro num arquivo: notas, checklists, formas, widgets, posições e as regras. Serve para trocar de PC ou voltar atrás.')}>
      <Marcar ligado={b.imagens} aoMudar={(imagens) => gravar({ imagens })}>
        {t('Levar também as imagens e vídeos')}{lista ? ` (${lista.imagens.qtd ? tamanho(lista.imagens.bytes) : t('nenhum')})` : ''}
      </Marcar>
      <div className="flex flex-wrap gap-2">
        <Button size="sm" asChild><a href={api('/api/canvas/backup/baixar')} download><Download />{t('Baixar backup')}</a></Button>
        <Button size="sm" variant="outline" onClick={() => escolher.current?.click()} disabled={indo}><Upload />{indo ? t('Restaurando…') : t('Restaurar de um arquivo')}</Button>
        <input ref={escolher} type="file" accept=".zip,application/zip" className="hidden" aria-label={t('Arquivo .zip do backup')}
          onChange={(e) => { setArquivo(e.target.files?.[0] ?? null); setPergunta(null); e.target.value = '' }} />
      </div>
      {arquivo && <Confirmar texto={t('Restaurar o canvas de {arquivo} ({tamanho})?', { arquivo: arquivo.name, tamanho: tamanho(arquivo.size) })} aoSim={() => void restaurar({ arquivo })} aoNao={() => setArquivo(null)} />}
      <Aviso recado={recado} />

      <Linha rotulo={t('Cópia automática')} dica={t('Fica na pasta .backups, ao lado do canvas. Leva as imagens se a caixa acima estiver marcada.')}>
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <Escolher rotulo={t('Cópia automática')} valor={b.auto} aoMudar={(auto) => gravar({ auto: auto as Ajustes['backup']['auto'] })} className="w-40"
            opcoes={[['nunca', t('Nunca')], ['dia', t('Todo dia, 3h')], ['semana', t('Toda semana, 3h')]]} />
          <label className="flex items-center gap-2 text-muted-foreground">{t('guardar')}
            <Input key={b.guardar} defaultValue={b.guardar} inputMode="numeric" className="h-8 w-14 text-sm" aria-label={t('Quantas cópias guardar (1 a 30)')}
              onChange={(e) => { e.target.value = e.target.value.replace(/\D/g, '').slice(0, 2) }}
              onBlur={(e) => guardar(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') guardar(e.currentTarget.value) }} />
          </label>
        </div>
      </Linha>

      <div className="grid gap-1.5">
        {lista && !lista.copias.length && <Nota>{t('Nenhuma cópia ainda.')}</Nota>}
        {lista?.copias.map((c) => (
          <div key={c.nome} className="grid gap-2 rounded-lg border border-border/70 px-3 py-2">
            <div className="flex flex-wrap items-center gap-3 text-sm">
              <Archive className="size-4 shrink-0 text-muted-foreground" />
              <span className="min-w-0 flex-1">{dataHora(c.em)} <span className="text-xs text-muted-foreground">· {c.tipo === 'auto' ? t('automática') : t('antes de restaurar')}</span></span>
              <span className="text-xs text-muted-foreground">{tamanho(c.bytes)}</span>
              <Button size="sm" variant="ghost" disabled={indo} aria-expanded={pergunta === c.nome} onClick={() => { setPergunta(pergunta === c.nome ? null : c.nome); setArquivo(null) }}>
                <RotateCcw />{t('Restaurar')}
              </Button>
            </div>
            {pergunta === c.nome && <Confirmar texto={t('Voltar o canvas para {data}?', { data: dataHora(c.em) })} aoSim={() => void restaurar({ copia: c.nome })} aoNao={() => setPergunta(null)} />}
          </div>
        ))}
      </div>
      <Nota>{t('O backup nunca leva a chave de acesso, a chave SSH do PuTTY nem senhas. As cópias "antes de restaurar" seguem o mesmo limite de quantas guardar.')}</Nota>
    </Secao>
  )
}
