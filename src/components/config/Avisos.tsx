import { useEffect, useRef, useState } from 'react'
import { Bell, Volume2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Marca } from '@/components/topo/pecas'
import { definirTitulo, usePreferencia } from '@/lib/ajustes'
import { PADRAO_AVISOS, PREF_AVISOS, comPadrao, emSilencio, novosAvisos, type Aviso, type Motivo, type PrefAvisos } from '@/lib/avisos'
import { t, tj } from '@/lib/idioma'
import type { Ajustes, Retrato } from '@/lib/tipos'
import { cn } from '@/lib/utils'
import { Chave, Escolher, Linha, Marcar, Secao } from './pecas'

// a notificação do navegador só existe em contexto seguro: https, localhost ou 127.0.0.1 (pelo IP da rede, não)
const temNotificacao = () => typeof Notification !== 'undefined' && window.isSecureContext

function usePrefAvisos() {
  const [p, gravar] = usePreferencia<Partial<PrefAvisos>>(PREF_AVISOS, PADRAO_AVISOS)
  const a = comPadrao(p)
  return [a, (m: Partial<PrefAvisos>) => gravar({ ...a, ...m })] as const
}

let contexto: AudioContext | null = null
/** Toque curto ou dois toques, feitos na hora (sem arquivo de som). */
export function tocar(tipo: PrefAvisos['som']) {
  if (tipo === 'nenhum') return
  try {
    contexto ??= new AudioContext()
    void contexto.resume()
    const t = contexto.currentTime
    for (const d of tipo === 'dois' ? [0, 0.2] : [0]) {
      const o = contexto.createOscillator()
      const g = contexto.createGain()
      o.frequency.value = 880
      g.gain.setValueAtTime(0.12, t + d)
      g.gain.exponentialRampToValueAtTime(0.001, t + d + 0.16)
      o.connect(g).connect(contexto.destination)
      o.start(t + d)
      o.stop(t + d + 0.17)
    }
  } catch { /* sem áudio */ }
}

function notificar(a: Pick<Aviso, 'chave' | 'titulo' | 'texto' | 'sessao'>, aoClicar: (sessao: string | null) => void) {
  try {
    const n = new Notification(a.titulo, { body: a.texto, tag: a.chave, icon: '/icone.svg' })
    n.onclick = () => { window.focus(); aoClicar(a.sessao); n.close() }
  } catch { /* no celular o navegador só notifica pelo app instalado */ }
}

/** Avisa (notificação e som) quando um agente para esperando você, uma vez por mudança, e põe o número de quem espera no título da aba. */
export function useAvisos(dados: Retrato | null, esperando: number, aoClicar: (sessao: string | null) => void) {
  const [a] = usePrefAvisos()
  useEffect(() => { definirTitulo({ esperando: a.titulo ? esperando : 0 }) }, [a.titulo, esperando])
  const antes = useRef<Retrato | null>(null)
  const atual = useRef({ a, aoClicar })
  atual.current = { a, aoClicar }
  useEffect(() => {
    if (!dados) return
    const { a, aoClicar } = atual.current
    const lista = novosAvisos(antes.current, dados).filter((x) => a.quando[x.motivo])
    antes.current = dados
    if (!lista.length) return
    if (a.soFundo && document.visibilityState === 'visible' && document.hasFocus()) return
    const d = new Date()
    if (a.silencio && emSilencio(d.getHours() * 60 + d.getMinutes(), a.de, a.ate)) return
    if (a.notificacao && temNotificacao() && Notification.permission === 'granted') {
      const juntos = lista.length > 3 ? [{ chave: 'varios', titulo: t('{n} avisos da Colmeia', { n: lista.length }), texto: lista.map((x) => x.titulo).join(' · '), sessao: null }] : lista
      for (const x of juntos) notificar(x, aoClicar)
    }
    tocar(a.som)
  }, [dados])
}

export function Avisos({ ajustes }: { ajustes: Ajustes }) {
  void ajustes
  const [a, mudar] = usePrefAvisos()
  const [permissao, setPermissao] = useState(() => (temNotificacao() ? Notification.permission : null))
  const motivos: [Motivo, string][] = [
    ['permissao', t('Pedir permissão para um comando')], ['pergunta', t('Fizer uma pergunta')], ['validar', t('Marcar uma tarefa [validar]')],
    ['terminou', t('Terminar o que estava fazendo')], ['handoff', t('Passar o contexto para um chat novo')],
  ]
  const dica = permissao === null
    ? t('Por este endereço o navegador não deixa notificar: só com https ou abrindo no próprio PC (localhost). O som e o número no título continuam valendo.')
    : permissao === 'granted' ? t('O navegador deixou avisar.')
      : permissao === 'denied' ? t('O navegador bloqueou. Libere as notificações no cadeado ao lado do endereço e recarregue a página.')
        : t('O navegador ainda não deixou.')
  const testar = () => { notificar({ chave: 'teste', titulo: t('Claude pede permissão'), texto: t('Assim chega o aviso da Colmeia.'), sessao: null }, () => {}); tocar(a.som) }
  return (
    <Secao id="aba-avisos" Icone={Bell} titulo={t('Avisos')} descricao={t('Quando um agente para esperando você, a Colmeia avisa mesmo com a aba escondida. Vale para este aparelho.')}>
      <Linha rotulo={t('Notificação')} dica={dica}>
        {permissao === 'default' && <Button size="sm" variant="outline" onClick={() => void Notification.requestPermission().then(setPermissao)}>{t('Permitir no navegador')}</Button>}
        {permissao === 'granted' && <Button size="sm" variant="outline" onClick={testar}>{t('Testar')}</Button>}
        <Chave ligado={a.notificacao} aoMudar={(v) => mudar({ notificacao: v })} rotulo={t('Notificação ligada')} />
      </Linha>
      <div role="group" aria-labelledby="avisar-quando" className={cn('grid gap-2 sm:grid-cols-2', !a.notificacao && a.som === 'nenhum' && 'opacity-50')}>
        <span id="avisar-quando" className="text-xs font-medium text-muted-foreground sm:col-span-2">{t('Avisar (notificação e som) quando um agente:')}</span>
        {motivos.map(([k, r]) => <Marcar key={k} ligado={a.quando[k]} aoMudar={(v) => mudar({ quando: { ...a.quando, [k]: v } })}>{r}</Marcar>)}
      </div>
      <Linha rotulo={t('Som')}>
        <Escolher rotulo={t('Som do aviso')} valor={a.som} aoMudar={(v) => mudar({ som: v as PrefAvisos['som'] })} opcoes={[['nenhum', t('Sem som')], ['curto', t('Toque curto')], ['dois', t('Dois toques')]]} className="w-36" />
        <Button size="sm" variant="outline" onClick={() => tocar(a.som)} disabled={a.som === 'nenhum'}><Volume2 />{t('Ouvir')}</Button>
      </Linha>
      <Linha rotulo={t('Número no título da aba')} dica={tj('A aba do navegador mostra {exemplo} com 2 agentes esperando.', { exemplo: <b className="font-medium text-foreground">(2) Colmeia</b> })}>
        <Chave ligado={a.titulo} aoMudar={(v) => mudar({ titulo: v })} rotulo={t('Número no título da aba')} />
      </Linha>
      <Linha rotulo={t('Só quando a Colmeia não estiver na frente')} dica={t('Com a Colmeia na tela, sem notificação e sem som.')}>
        <Chave ligado={a.soFundo} aoMudar={(v) => mudar({ soFundo: v })} rotulo={t('Só com a aba em segundo plano')} />
      </Linha>
      <Linha rotulo={t('Silêncio')} dica={t('Sem notificação e sem som nesse horário; o número na aba continua.')}>
        <div className={cn('flex items-center gap-2 text-sm', !a.silencio && 'opacity-50')}>
          <Input type="time" value={a.de} onChange={(e) => mudar({ de: e.target.value })} disabled={!a.silencio} className="h-8 w-28" aria-label={t('Silêncio começa')} />{t('até')}
          <Input type="time" value={a.ate} onChange={(e) => mudar({ ate: e.target.value })} disabled={!a.silencio} className="h-8 w-28" aria-label={t('Silêncio termina')} />
        </div>
        <Chave ligado={a.silencio} aoMudar={(v) => mudar({ silencio: v })} rotulo={t('Silêncio ligado')} />
      </Linha>
      <div className="flex max-w-sm items-start gap-3 rounded-xl border border-border bg-popover p-3 shadow-md" aria-label={t('Exemplo de notificação')}>
        <Marca className="mt-0.5" />
        <div className="grid min-w-0 gap-0.5 text-xs">
          <span className="font-medium">{t('Claude pede permissão')}</span>
          <span className="text-muted-foreground">{t('loja-web · Corrigir o cálculo do frete')}</span>
        </div>
      </div>
    </Secao>
  )
}
