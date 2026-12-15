import { useEffect, useState } from 'react'
import { CircleCheck, Eye, EyeOff, KeyRound, RefreshCw, ShieldCheck, TriangleAlert } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Confirmar, type Pergunta } from '@/components/canvas/Confirmar'
import { gravarAjustes } from '@/lib/ajustes'
import { chaveDoPainel, enviar } from '@/lib/dados'
import { local, t } from '@/lib/idioma'
import type { Ajustes } from '@/lib/tipos'
import { Aviso, Chave, Linha, Nota, Opcoes, Secao, type Recado } from './pecas'

type Acesso = { ip: string; onde: string; ok: boolean; motivo: 'chave' | 'codigo' | 'pc' | null; vezes: number; quando: number }
const TAILSCALE = /^100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\./
const nestePc = ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname)

function quando(tm: number) {
  const min = Math.round((Date.now() - tm) / 60000)
  if (min < 1) return t('agora')
  if (min < 60) return t('há {n} min', { n: min })
  if (min < 24 * 60) return t('há {n} h', { n: Math.round(min / 60) })
  return new Date(tm).toLocaleString(local(), { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })
}

function oQueFoi(a: Acesso) {
  if (a.ok) return a.onde
  if (a.motivo === 'pc') return a.vezes > 1 ? t('Recusado: só este PC abre ({n} vezes)', { n: a.vezes }) : t('Recusado: só este PC abre')
  if (a.motivo === 'codigo') return t('Login ou código errado ({n}) · {onde}', { n: a.vezes, onde: a.onde })
  return a.vezes > 1 ? t('{n} tentativas sem a chave certa · {onde}', { n: a.vezes, onde: a.onde }) : t('{n} tentativa sem a chave certa · {onde}', { n: a.vezes, onde: a.onde })
}

export function Acesso({ ajustes, contas }: { ajustes: Ajustes; contas: boolean }) {
  const { quem, chaveLocal, porta, dominio } = ajustes.acesso
  const chave = chaveDoPainel()
  const [ver, setVer] = useState(false)
  const [lista, setLista] = useState<Acesso[] | null>(null)
  const [doAmbiente, setDoAmbiente] = useState(false)
  const [textoPorta, setTextoPorta] = useState(String(porta))
  const [recado, setRecado] = useState<Recado>(null)
  const [pergunta, setPergunta] = useState<Pergunta | null>(null)
  useEffect(() => setTextoPorta(String(porta)), [porta])

  useEffect(() => {
    const ler = () => enviar<{ acessos: Acesso[]; chaveDoAmbiente: boolean }>('GET', '/api/acesso')
      .then((r) => { setLista(r.acessos); setDoAmbiente(r.chaveDoAmbiente) }).catch(() => {})
    void ler()
    const id = setInterval(() => void ler(), 15000)
    return () => clearInterval(id)
  }, [])

  const gravar = (parte: Partial<Ajustes['acesso']>, seErrar = t('Não deu para gravar.')) =>
    gravarAjustes({ acesso: parte }).then(() => setRecado(null)).catch(() => setRecado({ texto: seErrar, erro: true }))

  const gerar = () => setPergunta({
    titulo: t('Gerar uma chave nova?'), botao: t('Gerar chave nova'),
    linhas: [
      t('Os endereços copiados antes param de abrir: cada aparelho precisa do endereço novo (Outros aparelhos). Esta página já abre com a chave nova.'),
      t('Os agentes já abertos neste PC continuam funcionando.'),
    ],
    responder: async (sim) => {
      setPergunta(null)
      if (!sim) return
      try {
        const { chave: nova } = await enviar<{ chave: string }>('POST', '/api/acesso/chave')
        // a página recarrega com a chave nova (e o navegador a guarda para as próximas vezes)
        const u = new URL(location.href)
        u.searchParams.set('chave', nova)
        location.replace(u.toString())
      } catch (e) { setRecado({ texto: t('Não deu para gerar a chave: {erro}', { erro: (e as Error).message }), erro: true }) }
    },
  })

  const gravarPorta = () => {
    const n = Number(textoPorta)
    if (n === porta) return
    if (!Number.isInteger(n) || n < 1024 || n > 65535) { setRecado({ texto: t('A porta vai de 1024 a 65535.'), erro: true }); return }
    void gravar({ porta: n }, t('Não deu para gravar a porta.'))
  }
  const portaAgora = Number(location.port) || null

  return (
    <Secao id="aba-acesso" Icone={ShieldCheck} titulo={t('Acesso e segurança')} descricao={t('Quem pode abrir esta Colmeia. Quem abre usa os terminais deste PC, então vale conferir de vez em quando.')}>
      <div className="grid gap-2 rounded-lg bg-muted/40 p-3">
        <div className="flex flex-wrap items-center gap-2">
          <KeyRound className="size-4 text-muted-foreground" aria-hidden />
          <span className="flex-1 text-sm font-medium">{t('Chave de acesso')}</span>
          <Button size="sm" variant="ghost" aria-pressed={ver} disabled={!chave} onClick={() => setVer(!ver)}>{ver ? <EyeOff /> : <Eye />}{ver ? t('Esconder') : t('Mostrar')}</Button>
          <Button size="sm" variant="outline" disabled={doAmbiente} onClick={gerar}><RefreshCw />{t('Gerar chave nova')}</Button>
        </div>
        <code className="font-mono text-xs break-all" aria-label={ver ? t('Chave de acesso') : t('Chave de acesso escondida')}>{ver ? chave : '•'.repeat(chave.length)}</code>
        {contas && <Nota>{t('Com login ligado, a chave só abre neste PC, e os agentes a usam para falar com a Colmeia. De fora, cada pessoa entra com o login dela.')}</Nota>}
        {doAmbiente && <Nota>{t('A chave vem da variável PAINEL_CHAVE do PC: para trocar, mude lá e reinicie a Colmeia.')}</Nota>}
      </div>
      <Linha rotulo={t('Quem pode abrir')} dica={quem === 'pc' ? (dominio ? t('De fora, só pelo domínio. Neste PC, abra por localhost.') : t('Celular e outros PCs não abrem, nem com a chave. Neste PC, abra por localhost.')) : contas ? t('Aparelhos da rede local e do Tailscale abrem com login.') : t('Aparelhos da rede local e do Tailscale abrem com a chave.')}>
        <Opcoes rotulo={t('Quem pode abrir')} valor={quem} aoMudar={(v) => void gravar({ quem: v })} opcoes={[['pc', dominio ? t('Este PC e o domínio') : t('Só este PC')], ['rede', t('Este PC e a rede')]] as const} />
      </Linha>
      {!nestePc && quem === 'rede' && (
        <p className="flex items-start gap-2 text-xs text-muted-foreground">
          <TriangleAlert className="mt-px size-3.5 shrink-0" style={{ color: 'var(--espera)' }} aria-hidden />
          {t('Você está em outro aparelho: escolher Só este PC corta este acesso na hora. Para voltar, só pelo próprio PC.')}
        </p>
      )}
      <Linha rotulo={t('Pedir a chave também neste PC')} dica={t('Desligado, quem abre pelo 127.0.0.1 vê a lista de sessões sem a chave. Terminais e Configurações pedem a chave sempre.')}>
        <Chave ligado={chaveLocal || contas || !!dominio} aoMudar={(v) => void gravar({ chaveLocal: v })} rotulo={t('Pedir a chave também neste PC')} />
      </Linha>
      <Linha rotulo={t('Porta')} dica={portaAgora && portaAgora !== porta
        ? t('A Colmeia está na {agora}; a {nova} vale depois de reiniciar. Endereços e atalhos salvos com a porta antiga param de abrir.', { agora: portaAgora, nova: porta })
        : t('Vale depois de reiniciar a Colmeia. Endereços e atalhos salvos com a porta antiga param de abrir.')}>
        <Input value={textoPorta} onChange={(e) => setTextoPorta(e.target.value.replace(/\D/g, '').slice(0, 5))} onBlur={gravarPorta}
          onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur() }} inputMode="numeric" className="h-8 w-24 font-mono text-sm" aria-label={t('Porta')} />
      </Linha>
      <Aviso recado={recado} />
      <div className="grid gap-1.5">
        <span className="text-sm font-medium" id="ultimos-acessos">{t('Últimos acessos de fora deste PC')}</span>
        {!lista ? <Nota>{t('Lendo…')}</Nota> : !lista.length ? <Nota>{t('Nenhum acesso de fora deste PC até agora.')}</Nota> : (
          <ul className="grid gap-1.5" aria-labelledby="ultimos-acessos">
            {lista.slice(0, 10).map((a) => (
              <li key={`${a.ip}-${a.onde}-${a.ok}-${a.motivo}`} className="flex flex-wrap items-center gap-x-3 gap-y-0.5 rounded-lg border border-border/70 px-3 py-2 text-sm">
                {a.ok ? <CircleCheck className="size-4 shrink-0" style={{ color: 'var(--ok)' }} aria-label={t('Entrou')} />
                  : <TriangleAlert className="size-4 shrink-0" style={{ color: 'var(--espera)' }} aria-label={t('Não entrou')} />}
                <code className="font-mono text-xs">{a.ip}{TAILSCALE.test(a.ip) ? ' (Tailscale)' : ''}</code>
                <span className="min-w-0 flex-1 basis-48 text-xs text-muted-foreground">{oQueFoi(a)}</span>
                <span className="ml-auto text-xs text-muted-foreground">{quando(a.quando)}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
      <Nota>{t('Chave, Quem pode abrir e Pedir a chave valem na hora. A porta só muda depois de reiniciar a Colmeia.')}</Nota>
      {pergunta && <Confirmar pergunta={pergunta} />}
    </Secao>
  )
}
