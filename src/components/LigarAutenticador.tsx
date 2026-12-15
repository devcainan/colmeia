import { useEffect, useMemo, useState } from 'react'
import { encode } from 'uqr'
import { Download } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Copiar } from '@/components/config/pecas'
import { enviar } from '@/lib/dados'
import { t } from '@/lib/idioma'

function Qr({ texto }: { texto: string }) {
  const { size, d } = useMemo(() => {
    const { data, size } = encode(texto, { border: 2 })
    return { size, d: data.flatMap((linha, y) => linha.map((cheio, x) => (cheio ? `M${x} ${y}h1v1h-1z` : ''))).join('') }
  }, [texto])
  // sempre preto no branco: muitos aplicativos não leem o QR invertido do tema escuro
  return <svg viewBox={`0 0 ${size} ${size}`} className="size-48 rounded-lg bg-white" shapeRendering="crispEdges" role="img" aria-label={t('QR para o aplicativo autenticador')}><path d={d} fill="#000" /></svg>
}

/** Campo do código: o de 6 dígitos envia sozinho quando completa. */
export function CampoCodigo({ aoCompletar, travado, recuperacao = false }: { aoCompletar: (codigo: string) => void; travado: boolean; recuperacao?: boolean }) {
  const [v, setV] = useState('')
  return (
    <form className="grid gap-2" onSubmit={(e) => { e.preventDefault(); if (v) aoCompletar(v) }}>
      <Input autoFocus value={v} disabled={travado} autoComplete="one-time-code" inputMode={recuperacao ? 'text' : 'numeric'} spellCheck={false}
        aria-label={recuperacao ? t('Código de recuperação') : t('Código de 6 dígitos')} placeholder={recuperacao ? 'xxxx-xxxx-xxxx-xxxx' : '000000'}
        className="h-11 text-center font-mono text-lg tracking-widest"
        onChange={(e) => {
          const novo = recuperacao ? e.target.value.slice(0, 24) : e.target.value.replace(/\D/g, '').slice(0, 6)
          setV(novo)
          if (!recuperacao && novo.length === 6 && novo !== v) aoCompletar(novo)
        }} />
      <Button type="submit" disabled={travado || (!recuperacao && v.length < 6)}>{t('Entrar')}</Button>
    </form>
  )
}

export function CodigosDeRecuperacao({ codigos, aoTerminar }: { codigos: string[]; aoTerminar: () => void }) {
  const texto = codigos.join('\n')
  const arquivo = useMemo(() => URL.createObjectURL(new Blob([`Colmeia (${location.host})\n\n${texto}\n`], { type: 'text/plain' })), [texto])
  return (
    <div className="grid gap-3 text-left">
      <h2 className="font-medium">{t('Guarde os códigos de recuperação')}</h2>
      <p className="text-sm text-muted-foreground">{t('Se você perder o celular, cada um destes entra uma vez no lugar do código. Eles não aparecem de novo.')}</p>
      <ul className="grid gap-1 rounded-lg bg-muted/40 p-3 text-center font-mono text-sm">{codigos.map((c) => <li key={c}>{c}</li>)}</ul>
      <div className="flex flex-wrap gap-2">
        <Copiar texto={texto} rotulo={t('Copiar códigos')} />
        <Button size="sm" variant="outline" asChild><a href={arquivo} download="colmeia-recuperacao.txt"><Download />{t('Baixar')}</a></Button>
        <Button size="sm" className="ml-auto" onClick={aoTerminar}>{t('Já guardei')}</Button>
      </div>
    </div>
  )
}

type Convite = { nome: string; login: string; segredo: string; uri: string }

/** Liga o celular de quem tem um convite: QR, primeiro código e os códigos de recuperação. No fim a página já está logada. */
export function LigarAutenticador({ convite, aoTerminar }: { convite: string; aoTerminar: () => void }) {
  const [dados, setDados] = useState<Convite | null>(null)
  const [codigos, setCodigos] = useState<string[] | null>(null)
  const [erro, setErro] = useState<string | null>(null)
  const [tentativa, setTentativa] = useState(0)
  const [travado, setTravado] = useState(false)
  useEffect(() => { enviar<Convite>('POST', '/api/convite', { convite }).then(setDados).catch((e) => setErro((e as Error).message)) }, [convite])

  const confirmar = async (codigo: string) => {
    setTravado(true)
    setErro(null)
    try {
      setCodigos((await enviar<{ codigos: string[] }>('POST', '/api/convite/confirmar', { convite, codigo })).codigos)
    } catch (e) {
      setErro((e as Error).message)
      setTentativa((n) => n + 1)
    } finally { setTravado(false) }
  }

  if (codigos) return <CodigosDeRecuperacao codigos={codigos} aoTerminar={aoTerminar} />
  return (
    <div className="grid justify-items-center gap-4 text-center">
      {dados && (
        <>
          <div className="grid gap-1">
            <h2 className="font-medium">{t('Olá, {nome}. Ligue o seu celular', { nome: dados.nome })}</h2>
            <p className="text-sm text-muted-foreground">{t('Abra o aplicativo autenticador (Google Authenticator, Authy, Microsoft Authenticator ou 1Password), escolha adicionar conta e leia o QR.')}</p>
          </div>
          <Qr texto={dados.uri} />
          <details className="w-full text-sm">
            <summary className="cursor-pointer text-muted-foreground">{t('Não consigo ler o QR')}</summary>
            <div className="mt-2 flex flex-wrap items-center justify-center gap-2">
              <code className="font-mono text-xs break-all">{dados.segredo.replace(/(.{4})(?=.)/g, '$1 ')}</code>
              <Copiar texto={dados.segredo} rotulo={t('Copiar a chave')} />
            </div>
            <p className="mt-2 text-xs text-muted-foreground">{t('No aplicativo, escolha digitar a chave e use o nome Colmeia.')}</p>
          </details>
          <div className="grid w-full gap-2">
            <p className="text-sm">{t('Depois digite o código que aparecer nele:')}</p>
            {/* key: depois de um erro o campo volta vazio e com o foco */}
            <CampoCodigo key={tentativa} travado={travado} aoCompletar={(c) => void confirmar(c)} />
            <p className="text-xs text-muted-foreground">{t('Seu login é {login}.', { login: dados.login })}</p>
          </div>
        </>
      )}
      {erro && <p role="alert" className="text-sm text-destructive">{erro}</p>}
    </div>
  )
}
