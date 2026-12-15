import { useEffect, useState } from 'react'
import { KeyRound, LogOut, RefreshCw, UserRound, UserX, Users } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Confirmar, type Pergunta } from '@/components/canvas/Confirmar'
import { ContaDoDono } from '@/components/Entrada'
import { CodigosDeRecuperacao } from '@/components/LigarAutenticador'
import { enviar } from '@/lib/dados'
import { useEntrada } from '@/lib/entrada'
import { local, t } from '@/lib/idioma'
import type { Ajustes } from '@/lib/tipos'
import { Achado, Aviso, Copiar, Nota, Secao, type Recado } from './pecas'

type Pessoa = { id: string; nome: string; login: string; dono: boolean; ativa: boolean; conviteVale: boolean; codigos: number; ultimoAcesso: number | null }

export function Pessoas({ ajustes, aoCriarDono }: { ajustes: Ajustes; aoCriarDono: () => void }) {
  const { entrada, ler } = useEntrada()
  const [pessoas, setPessoas] = useState<Pessoa[] | null>(null)
  const [nome, setNome] = useState('')
  const [login, setLogin] = useState('')
  const [link, setLink] = useState<{ nome: string; url: string } | null>(null)
  const [codigos, setCodigos] = useState<string[] | null>(null)
  const [recado, setRecado] = useState<Recado>(null)
  const [pergunta, setPergunta] = useState<Pergunta | null>(null)
  const administra = !!entrada?.contas && entrada.dono

  const falhou = (e: unknown) => setRecado({ texto: (e as Error).message, erro: true })
  const listar = () => enviar<{ pessoas: Pessoa[] }>('GET', '/api/pessoas').then((r) => setPessoas(r.pessoas)).catch(falhou)
  useEffect(() => { if (administra) void listar() }, [administra])

  // o convite abre pelo domínio quando há um: é o endereço que funciona de qualquer lugar
  const base = ajustes.acesso.dominio ? `https://${ajustes.acesso.dominio}` : location.origin
  const convidar = async (de: string, rota: string, corpo?: unknown) => {
    const { convite } = await enviar<{ convite: string }>('POST', rota, corpo)
    setLink({ nome: de, url: `${base}/#convite=${convite}` })
    setRecado(null)
    void listar()
  }
  const perguntar = (p: Omit<Pergunta, 'responder'>, acao: () => Promise<void>) =>
    setPergunta({ ...p, responder: (sim) => { setPergunta(null); if (sim) acao().catch(falhou) } })

  const adicionar = () => convidar(nome.trim(), '/api/pessoas', { nome, login }).then(() => { setNome(''); setLogin('') }).catch(falhou)
  const refazer = (p: Pessoa) => perguntar({
    titulo: t('Gerar link novo para {nome}?', { nome: p.nome }), botao: t('Gerar link'), perigo: p.ativa,
    linhas: p.ativa
      ? [t('O autenticador de agora e os códigos de recuperação param de valer, e os aparelhos abertos com essa conta caem.'), t('Use quando a pessoa trocou ou perdeu o celular.')]
      : [t('O link anterior para de valer.')],
  }, () => convidar(p.nome, `/api/pessoas/${p.id}/convite`))
  const remover = (p: Pessoa) => perguntar({
    titulo: t('Remover {nome}?', { nome: p.nome }), botao: t('Remover'),
    linhas: [t('A pessoa perde o acesso na hora, em todos os aparelhos.'), t('O que ela fez no canvas e nos terminais continua.')],
  }, async () => {
    await enviar('DELETE', `/api/pessoas/${p.id}`)
    setLink(null)
    setRecado({ texto: t('{nome} não entra mais.', { nome: p.nome }) })
    await listar()
  })
  const codigosNovos = () => perguntar({
    titulo: t('Gerar códigos de recuperação novos?'), botao: t('Gerar códigos'), perigo: false, linhas: [t('Os anteriores param de valer.')],
  }, async () => setCodigos((await enviar<{ codigos: string[] }>('POST', '/api/pessoas/eu/codigos')).codigos))
  const sair = () => enviar('POST', '/api/sair').then(() => location.reload()).catch(falhou)

  return (
    <Secao id="aba-pessoas" Icone={Users} titulo={t('Pessoas e login')}
      descricao={t('Quem abre a Colmeia fora deste PC entra com e-mail ou usuário e o código do aplicativo autenticador. Neste PC continua abrindo direto.')}>
      {!entrada ? <Nota>{t('Carregando…')}</Nota> : entrada.banco.erro ? <Aviso recado={{ texto: t('O login está fora do ar: {erro}', { erro: entrada.banco.erro }), erro: true }} />
        : !entrada.banco.pronto ? <Nota>{t('Ligando o banco de dados do login. Na primeira vez leva alguns segundos.')}</Nota>
          : !entrada.contas ? (
            <>
              <Nota>{t('Ainda não há login: quem tem o endereço com a chave abre. Ao criar a conta do dono, a chave passa a valer só neste PC e os outros aparelhos entram com login.')}</Nota>
              <div className="max-w-sm"><ContaDoDono pedirChave={false} aoTerminar={() => { void ler(); aoCriarDono() }} /></div>
            </>
          ) : (
            <>
              {entrada.pessoa && (
                <div className="flex flex-wrap items-center gap-2 rounded-lg bg-muted/40 p-3">
                  <UserRound className="size-4 text-muted-foreground" aria-hidden />
                  <span className="flex-1 basis-40 text-sm">{t('Você entrou como {nome}', { nome: entrada.pessoa.nome })}</span>
                  <Button size="sm" variant="outline" onClick={codigosNovos}><KeyRound />{t('Códigos de recuperação')}</Button>
                  <Button size="sm" variant="outline" onClick={() => void sair()}><LogOut />{t('Sair')}</Button>
                </div>
              )}
              {codigos && <div className="rounded-lg border border-border/70 p-4"><CodigosDeRecuperacao codigos={codigos} aoTerminar={() => { setCodigos(null); if (administra) void listar() }} /></div>}
              {!administra ? <Nota>{t('Só o dono da Colmeia adiciona e remove pessoas.')}</Nota> : (
                <>
                  <ul className="grid gap-2">
                    {pessoas?.map((p) => (
                      <li key={p.id} className="flex flex-wrap items-center gap-3 rounded-lg border border-border/70 px-3 py-2.5">
                        <div className="grid min-w-40 flex-1 gap-0.5">
                          <span className="text-sm font-medium">{p.nome}{p.dono && <span className="ml-2 text-xs font-normal text-muted-foreground">{t('dono')}</span>}</span>
                          <span className="text-xs wrap-anywhere text-muted-foreground">{p.login}{p.ultimoAcesso ? ` · ${t('último login em {data}', { data: new Date(p.ultimoAcesso).toLocaleDateString(local()) })}` : ''}</span>
                        </div>
                        {p.ativa
                          ? <Achado ok={p.codigos > 2}>{p.codigos > 2 ? t('Autenticador ligado') : t('Restam {n} códigos de recuperação', { n: p.codigos })}</Achado>
                          : <Achado ok={false}>{p.conviteVale ? t('Convite ainda não usado') : t('Convite vencido')}</Achado>}
                        <div className="flex gap-1.5">
                          <Button size="sm" variant="outline" onClick={() => refazer(p)}><RefreshCw />{t('Link novo')}</Button>
                          {!p.dono && <Button size="icon" variant="ghost" className="size-8" onClick={() => remover(p)} aria-label={t('Remover {nome}', { nome: p.nome })} title={t('Remover')}><UserX /></Button>}
                        </div>
                      </li>
                    ))}
                  </ul>
                  {link && (
                    <div className="grid gap-2 rounded-lg bg-muted/40 p-3">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="flex-1 basis-48 text-sm font-medium">{t('Link de {nome}', { nome: link.nome })}</span>
                        <Copiar texto={link.url} rotulo={t('Copiar link')} />
                      </div>
                      <code className="font-mono text-xs break-all text-muted-foreground">{link.url}</code>
                      <Nota>{t('Mande só para a pessoa: quem abrir primeiro liga o próprio celular a esta conta. Vale uma vez, por 48 horas, e não aparece de novo.')}</Nota>
                    </div>
                  )}
                  <form className="grid gap-2 sm:grid-cols-[1fr_1fr_auto]" onSubmit={(e) => { e.preventDefault(); void adicionar() }}>
                    <Input value={nome} maxLength={60} onChange={(e) => setNome(e.target.value)} placeholder={t('Nome')} aria-label={t('Nome')} className="h-9" />
                    <Input value={login} autoCapitalize="none" autoComplete="off" spellCheck={false} onChange={(e) => setLogin(e.target.value)} placeholder={t('E-mail ou usuário')} aria-label={t('E-mail ou usuário')} className="h-9" />
                    <Button type="submit" disabled={!nome.trim() || !login.trim()}>{t('Adicionar pessoa')}</Button>
                  </form>
                  <Nota>{t('Todos veem o mesmo canvas e usam os terminais deste servidor, com tudo que eles alcançam. Adicione só gente de confiança.')}</Nota>
                </>
              )}
            </>
          )}
      <Aviso recado={recado} />
      {pergunta && <Confirmar pergunta={pergunta} />}
    </Secao>
  )
}
