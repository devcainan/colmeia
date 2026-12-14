import { useEffect, useState } from 'react'
import { Keyboard, RotateCcw } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { usePreferencia } from '@/lib/ajustes'
import { ATALHOS, NOME_ATALHO, PADRAO_ATALHOS, PREF_ATALHOS, conflitos, mapaDeAtalhos, mostrarTecla, teclaDe, type Salvos } from '@/lib/atalhos'
import { t } from '@/lib/idioma'
import type { Ajustes } from '@/lib/tipos'
import { Secao } from './pecas'

export function Atalhos({ ajustes }: { ajustes: Ajustes }) {
  void ajustes
  const [salvos, gravar] = usePreferencia<Salvos>(PREF_ATALHOS, {})
  const mapa = mapaDeAtalhos(salvos)
  const [ouvindo, setOuvindo] = useState<string | null>(null)
  useEffect(() => {
    if (!ouvindo) return
    // na captura e parando ali: a tecla nova não faz o que faria na Colmeia (nem o Tab troca o foco)
    const f = (e: KeyboardEvent) => {
      e.preventDefault()
      e.stopImmediatePropagation()
      if (e.key === 'Escape') { setOuvindo(null); return }
      const t = teclaDe(e)
      if (!t) return // Ctrl, Shift ou Alt sozinhos: espera a tecla de verdade
      const { [ouvindo]: _, ...resto } = salvos
      gravar(t === PADRAO_ATALHOS[ouvindo] ? resto : { ...resto, [ouvindo]: t })
      setOuvindo(null)
    }
    window.addEventListener('keydown', f, true)
    return () => window.removeEventListener('keydown', f, true)
  }, [ouvindo, salvos, gravar])
  const repetidos = conflitos(mapa)
  return (
    <Secao id="aba-atalhos" Icone={Keyboard} titulo={t('Atalhos de teclado')}
      descricao={t('Os atalhos da Colmeia num lugar só. Clique em Trocar e aperte a tecla nova; Esc cancela. Dentro de um terminal ou campo de texto, as teclas vão para ele. Vale para este aparelho.')}>
      <div className="flex"><Button size="sm" variant="outline" disabled={!Object.keys(salvos).length} onClick={() => gravar({})}><RotateCcw />{t('Voltar ao padrão')}</Button></div>
      <p className="sr-only" aria-live="polite">{ouvindo ? t('Aperte a tecla nova para {acao}. Esc cancela.', { acao: NOME_ATALHO[ouvindo] }) : ''}</p>
      <div className="grid gap-4 md:grid-cols-2">
        {ATALHOS.map((g) => (
          <div key={g.grupo} role="group" aria-label={g.grupo} className="grid content-start gap-1">
            <span className="text-xs font-medium text-muted-foreground">{g.grupo}</span>
            {g.itens.map(({ id, nome, fixo }) => {
              const outro = repetidos.get(id)
              return (
                <div key={id} className="flex flex-wrap items-center gap-2 rounded-lg px-2 py-1 hover:bg-muted/40">
                  <span className="min-w-0 flex-1 text-sm">
                    {nome}
                    {outro && <span className="block text-xs" style={{ color: 'var(--espera)' }}>{t('Mesma tecla de {acao}', { acao: NOME_ATALHO[outro] })}</span>}
                  </span>
                  <kbd className="rounded border border-border bg-background px-1.5 font-mono text-[11px] leading-5"
                    style={ouvindo === id ? { borderColor: 'var(--selecao)', color: 'var(--selecao)' } : undefined}>
                    {ouvindo === id ? t('aperte…') : mostrarTecla(mapa[id])}
                  </kbd>
                  {fixo
                    ? <span className="w-[60px] text-center text-xs leading-7 text-muted-foreground" title={t('Vem do navegador ou do jeito do canvas: não dá para trocar')}>{t('fixa')}</span>
                    : <Button size="sm" variant="ghost" className="h-7 w-[60px] px-2 text-xs" aria-label={ouvindo === id ? t('Cancelar a troca de {nome}', { nome }) : t('Trocar a tecla de {nome}', { nome })}
                        onClick={() => setOuvindo(ouvindo === id ? null : id)}>{ouvindo === id ? t('Cancelar') : t('Trocar')}</Button>}
                </div>
              )
            })}
          </div>
        ))}
      </div>
    </Secao>
  )
}
