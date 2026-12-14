import type { CSSProperties } from 'react'
import { Workflow } from 'lucide-react'
import { usePreferencia } from '@/lib/ajustes'
import { t } from '@/lib/idioma'
import type { Ajustes } from '@/lib/tipos'
import { Chave, Escolher, Linha, Nota, Opcoes, Secao } from './pecas'

export interface PrefCanvas {
  roda: 'mover' | 'zoom'
  abrir: 'tudo' | 'onde'
  minimapa: boolean
  grade: boolean
  confirmar: 'sempre' | 'trabalhando' | 'vivo'
  fundo: 'pontos' | 'grade' | 'liso'
}
// os padrões são o jeito de sempre do canvas
const PADRAO: PrefCanvas = { roda: 'mover', abrir: 'tudo', minimapa: true, grade: false, confirmar: 'sempre', fundo: 'pontos' }
/** Distância da grade do fundo; o encaixar ao arrastar usa a mesma. */
export const GRADE = 22

/** Como o canvas responde neste aparelho (Configurações > Canvas). */
export function usePrefCanvas() {
  const [p, gravar] = usePreferencia<Partial<PrefCanvas>>('canvas', PADRAO)
  const c = { ...PADRAO, ...p }
  return [c, (m: Partial<PrefCanvas>) => gravar({ ...c, ...m })] as const
}

const FUNDOS: Record<PrefCanvas['fundo'], CSSProperties> = {
  pontos: { backgroundImage: 'radial-gradient(color-mix(in oklab, var(--foreground) 30%, transparent) 1px, transparent 1.3px)', backgroundSize: '14px 14px' },
  grade: { backgroundImage: 'linear-gradient(color-mix(in oklab, var(--foreground) 10%, transparent) 1px, transparent 1px), linear-gradient(90deg, color-mix(in oklab, var(--foreground) 10%, transparent) 1px, transparent 1px)', backgroundSize: '18px 18px' },
  liso: {},
}

export function CanvasAba({ ajustes }: { ajustes: Ajustes }) {
  void ajustes
  const [c, mudar] = usePrefCanvas()
  return (
    <Secao id="aba-canvas" Icone={Workflow} titulo="Canvas" descricao={t('Como o canvas responde ao mouse e ao teclado neste aparelho.')}>
      <Linha rotulo={t('Roda do mouse')} dica={t('Com Ctrl, a roda sempre dá zoom. O botão do meio arrastado sempre move.')}>
        <Opcoes rotulo={t('Roda do mouse')} valor={c.roda} aoMudar={(roda) => mudar({ roda })} opcoes={[['mover', t('Move o canvas (padrão)')], ['zoom', t('Dá zoom')]] as const} />
      </Linha>
      <Linha rotulo={t('Ao abrir o Canvas')}>
        <Opcoes rotulo={t('Ao abrir o Canvas')} valor={c.abrir} aoMudar={(abrir) => mudar({ abrir })} opcoes={[['tudo', t('Mostrar tudo (padrão)')], ['onde', t('Voltar onde parei')]] as const} />
      </Linha>
      <Linha rotulo={t('Minimapa')} dica={t('O mapa pequeno no canto de baixo.')}><Chave ligado={c.minimapa} aoMudar={(minimapa) => mudar({ minimapa })} rotulo={t('Minimapa')} /></Linha>
      <Linha rotulo={t('Encaixar na grade')} dica={t('Os nós param alinhados ao arrastar.')}><Chave ligado={c.grade} aoMudar={(grade) => mudar({ grade })} rotulo={t('Encaixar na grade')} /></Linha>
      <Linha rotulo={t('Confirmar antes de apagar um terminal')} dica={t('Vale para a tecla de apagar (Delete). Cronômetro contando sempre pergunta.')}>
        <Escolher rotulo={t('Confirmar antes de apagar um terminal')} valor={c.confirmar} aoMudar={(v) => mudar({ confirmar: v as PrefCanvas['confirmar'] })} className="w-60"
          opcoes={[['sempre', t('Sempre (padrão)')], ['trabalhando', t('Só se estiver trabalhando')], ['vivo', t('Se o processo estiver aberto')]]} />
      </Linha>
      <div className="grid gap-2">
        <Linha rotulo={t('Fundo do canvas')}>
          <Opcoes rotulo={t('Fundo do canvas')} valor={c.fundo} aoMudar={(fundo) => mudar({ fundo })} opcoes={[['pontos', t('Pontos')], ['grade', t('Grade')], ['liso', t('Liso')]] as const} />
        </Linha>
        <div className="relative h-24 overflow-hidden rounded-lg border border-border/70 bg-background" style={FUNDOS[c.fundo]} aria-hidden>
          <span className="absolute top-4 left-6 h-12 w-24 rounded-md border bg-card" style={{ borderColor: 'var(--claude)' }} />
          <span className="absolute top-8 left-[124px] h-px w-12" style={{ background: 'var(--ev-edicao)' }} />
          <span className="absolute top-5 left-44 h-10 w-20 rounded-md border bg-card" style={{ borderColor: 'var(--ev-edicao)' }} />
        </div>
        <Nota>{t('O canvas muda na hora; a escolha vale só para este aparelho.')}</Nota>
      </div>
    </Secao>
  )
}
