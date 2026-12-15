import { useState } from 'react'
import { KeyRound, ShieldCheck } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { chaveDoPainel, enviar } from '@/lib/dados'
import { conviteDoEndereco, useEntrada } from '@/lib/entrada'
import { t } from '@/lib/idioma'
import { CampoCodigo, LigarAutenticador } from './LigarAutenticador'

/** Abre a Colmeia de novo, sem a chave nem o convite no endereço. */
const abrir = () => { history.replaceState(null, '', location.pathname); location.reload() }

/** Dois passos: quem é (e-mail ou usuário) e o código do celular. */
function Login() {
  const [login, setLogin] = useState('')
  const [passo, setPasso] = useState<'login' | 'codigo' | 'recuperacao'>('login')
  const [erro, setErro] = useState<string | null>(null)
  const [tentativa, setTentativa] = useState(0)
  const [travado, setTravado] = useState(false)
  const irPara = (p: typeof passo) => { setPasso(p); setErro(null) }
  const entrar = async (codigo: string) => {
    setTravado(true)
    setErro(null)
    try {
      await enviar('POST', '/api/entrar', { login, codigo })
      abrir()
    } catch (e) {
      setErro((e as Error).message)
      setTentativa((n) => n + 1)
      setTravado(false)
    }
  }
  if (passo === 'login') {
    return (
      <form className="grid gap-3 text-left" onSubmit={(e) => { e.preventDefault(); if (login.trim()) irPara('codigo') }}>
        <h1 className="text-center font-medium">{t('Entrar na Colmeia')}</h1>
        <Label htmlFor="login">{t('E-mail ou usuário')}</Label>
        <Input id="login" autoFocus autoComplete="username" autoCapitalize="none" spellCheck={false} value={login} onChange={(e) => setLogin(e.target.value)} className="h-11" />
        <Button type="submit" disabled={!login.trim()}>{t('Continuar')}</Button>
      </form>
    )
  }
  const recuperacao = passo === 'recuperacao'
  return (
    <div className="grid gap-3">
      <h1 className="font-medium">{recuperacao ? t('Código de recuperação') : t('Código do autenticador')}</h1>
      <p className="text-sm text-muted-foreground">{recuperacao ? t('Digite um dos códigos que você guardou ao criar a conta.') : t('Abra o aplicativo no celular e digite os 6 dígitos da Colmeia.')}</p>
      {/* key: o campo volta vazio depois de um erro e ao trocar de tipo */}
      <CampoCodigo key={`${passo}-${tentativa}`} travado={travado} recuperacao={recuperacao} aoCompletar={(c) => void entrar(c)} />
      {erro && <p role="alert" className="text-sm text-destructive">{erro}</p>}
      <div className="flex flex-wrap justify-between gap-2">
        <Button variant="link" size="sm" className="px-0" onClick={() => irPara('login')}>{t('Trocar de conta')}</Button>
        <Button variant="link" size="sm" className="px-0" onClick={() => irPara(recuperacao ? 'codigo' : 'recuperacao')}>{recuperacao ? t('Usar o autenticador') : t('Estou sem o celular')}</Button>
      </div>
    </div>
  )
}

/** Cadastro do dono. Pelo domínio pede também a chave, que só quem instalou a Colmeia tem. */
export function ContaDoDono({ pedirChave, aoTerminar }: { pedirChave: boolean; aoTerminar: () => void }) {
  const [chave, setChave] = useState(chaveDoPainel)
  const [nome, setNome] = useState('')
  const [login, setLogin] = useState('')
  const [convite, setConvite] = useState<string | null>(null)
  const [erro, setErro] = useState<string | null>(null)
  const criar = async () => {
    setErro(null)
    try {
      // sem pedirChave, o enviar já manda a chave com que a página abriu
      const r = pedirChave
        ? await fetch(`/api/pessoas/dono?chave=${encodeURIComponent(chave.trim())}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ nome, login }) }).then(async (x) => {
          const j = await x.json() as { convite: string; erro?: string }
          if (!x.ok) throw new Error(j.erro)
          return j
        })
        : await enviar<{ convite: string }>('POST', '/api/pessoas/dono', { nome, login })
      setConvite(r.convite)
    } catch (e) { setErro((e as Error).message) }
  }
  if (convite) return <LigarAutenticador convite={convite} aoTerminar={aoTerminar} />
  return (
    <form className="grid gap-3 text-left" onSubmit={(e) => { e.preventDefault(); void criar() }}>
      <h2 className="font-medium">{t('Criar a conta do dono')}</h2>
      {pedirChave && (
        <>
          <Label htmlFor="chave-dono">{t('Chave de acesso')}</Label>
          <Input id="chave-dono" type="password" autoComplete="off" value={chave} onChange={(e) => setChave(e.target.value)} />
          <p className="text-xs text-muted-foreground">{t('Aparece no fim da instalação e no arquivo .chave da pasta da Colmeia, no servidor.')}</p>
        </>
      )}
      <Label htmlFor="nome-dono">{t('Seu nome')}</Label>
      <Input id="nome-dono" autoComplete="name" maxLength={60} value={nome} onChange={(e) => setNome(e.target.value)} />
      <Label htmlFor="login-dono">{t('E-mail ou usuário')}</Label>
      <Input id="login-dono" autoComplete="username" autoCapitalize="none" spellCheck={false} value={login} onChange={(e) => setLogin(e.target.value)} />
      <Button type="submit" disabled={!nome.trim() || !login.trim() || (pedirChave && !chave.trim())}>{t('Continuar')}</Button>
      {erro && <p role="alert" className="text-sm text-destructive">{erro}</p>}
    </form>
  )
}

/** Tela de quem ainda não entrou: convite, login, conta do dono ou a chave, conforme de onde a página foi aberta. */
export function Entrada() {
  const { entrada } = useEntrada()
  const convite = conviteDoEndereco()
  const Icone = entrada?.contas || convite ? ShieldCheck : KeyRound
  return (
    <div className="grid min-h-screen place-items-center p-4">
      <Card className="w-full max-w-sm gap-4 p-6 text-center sm:p-8">
        <Icone className="mx-auto size-6 text-muted-foreground" aria-hidden />
        {convite ? <LigarAutenticador convite={convite} aoTerminar={abrir} />
          : !entrada ? <p className="text-sm text-muted-foreground">{t('Carregando…')}</p>
            : entrada.contas ? <Login />
              : entrada.via === 'dominio' ? <ContaDoDono pedirChave aoTerminar={abrir} /> : (
                // o próprio navegador monta o endereço com ?chave=
                <form className="grid gap-3 text-left" method="get" action="/">
                  <h1 className="text-center font-medium">{t('Chave do painel necessária')}</h1>
                  <Label htmlFor="chave">{t('Chave de acesso')}</Label>
                  <Input id="chave" name="chave" type="password" autoFocus autoComplete="off" required />
                  <Button type="submit">{t('Entrar')}</Button>
                  <p className="text-xs text-muted-foreground">{t('Ela está em Configurações > Acesso e segurança, no PC da Colmeia.')}</p>
                </form>
              )}
        {entrada?.banco.erro && <p role="alert" className="text-sm text-destructive">{t('O login está fora do ar: {erro}', { erro: entrada.banco.erro })}</p>}
      </Card>
    </div>
  )
}
