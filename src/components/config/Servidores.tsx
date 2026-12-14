import { useEffect, useState } from 'react'
import { KeyRound, Monitor, Play, RefreshCw, Server, UserX } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Confirmar, type Pergunta } from '@/components/canvas/Confirmar'
import { COR } from '@/components/canvas/cores'
import { enviar } from '@/lib/dados'
import { t, tj } from '@/lib/idioma'
import { Aviso, Copiar, Secao, type Recado } from './pecas'

type Putty = { sessoes: string[]; acessos: Record<string, string>; chave: string | null }

export function Servidores({ abrirServidor }: { abrirServidor: (sessao: string) => void }) {
  const [putty, setPutty] = useState<Putty | null>(null)
  const [recado, setRecado] = useState<Recado>(null)
  const [pergunta, setPergunta] = useState<Pergunta | null>(null)
  const ler = () => enviar<Putty>('GET', '/api/putty').then(setPutty).catch((e) => setRecado({ texto: (e as Error).message, erro: true }))
  useEffect(() => { void ler() }, [])

  const atalho = async (sessao: string) => {
    try {
      const { arquivo } = await enviar<{ arquivo: string }>('POST', '/api/putty/atalho', { sessao })
      setRecado({ texto: t('Atalho criado na Área de Trabalho: {arquivo}', { arquivo: arquivo.split(/[\\/]/).pop() ?? '' }) })
    } catch (e) { setRecado({ texto: t('Não deu para criar o atalho: {erro}', { erro: (e as Error).message }), erro: true }) }
  }
  const esquecer = (sessao: string, usuario: string) => setPergunta({
    titulo: t('Esquecer o login de {sessao}?', { sessao }), botao: t('Esquecer'), perigo: false,
    linhas: [
      t('O PuTTY {sessao} volta a pedir login e senha ao abrir. Para entrar sozinho de novo, use "Entrar sem senha daqui em diante" no botão direito dele.', { sessao }),
      t('A chave deste PC continua liberada no servidor para {usuario}. Para cortar de vez, apague lá no ~/.ssh/authorized_keys a linha que termina em colmeia@ e o nome deste PC.', { usuario }),
    ],
    responder: async (sim) => {
      setPergunta(null)
      if (!sim) return
      try { await enviar('DELETE', '/api/putty/acesso', { sessao }); setRecado({ texto: t('{sessao} volta a pedir senha.', { sessao }) }); void ler() }
      catch (e) { setRecado({ texto: (e as Error).message, erro: true }) }
    },
  })

  return (
    <Secao id="servidores" Icone={Server} titulo={t('Servidores')}
      descricao={t('As sessões salvas no PuTTY deste PC. Abra uma no canvas com um Claude ligado a ela, ou crie um atalho que faz isso pela Área de Trabalho.')}
      acao={<Button size="icon" variant="ghost" className="size-8" onClick={() => void ler()} aria-label={t('Ler de novo as sessões do PuTTY')} title={t('Ler de novo')}><RefreshCw /></Button>}>
      {!putty ? <p className="text-sm text-muted-foreground">{t('Lendo as sessões do PuTTY…')}</p>
        : !putty.sessoes.length ? (
          <p className="rounded-lg border border-dashed border-border px-4 py-6 text-center text-sm text-muted-foreground">
            {t('Nenhuma sessão salva no PuTTY deste PC. Abra o PuTTY, preencha o servidor e use Save: ela aparece aqui.')}
          </p>
        ) : (
          <div className="grid gap-2">
            {putty.sessoes.map((nome) => {
              const usuario = putty.acessos[nome]
              return (
                <div key={nome} className="flex flex-wrap items-center gap-3 rounded-lg border border-border/70 px-3 py-2.5">
                  <span className="grid size-8 shrink-0 place-items-center rounded-md bg-muted"><Server className="size-4" style={{ color: COR.putty }} /></span>
                  <div className="grid min-w-40 flex-1 gap-0.5">
                    <span className="text-sm font-medium">{nome}</span>
                    {usuario
                      ? <span className="flex items-center gap-1.5 text-xs text-muted-foreground"><KeyRound className="size-3" style={{ color: 'var(--ok)' }} />{tj('Entra sem senha como {usuario}', { usuario: <b className="font-medium text-foreground">{usuario}</b> })}</span>
                      : <span className="text-xs text-muted-foreground">{t('Pede login e senha ao abrir')}</span>}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    <Button size="sm" onClick={() => abrirServidor(nome)}><Play />{t('Abrir no canvas')}</Button>
                    <Button size="sm" variant="outline" onClick={() => void atalho(nome)} title={t('Cria na Área de Trabalho um atalho que abre a Colmeia com um Claude e este PuTTY')}><Monitor />{t('Atalho')}</Button>
                    {usuario && <Button size="icon" variant="ghost" className="size-8" onClick={() => esquecer(nome, usuario)} aria-label={t('Esquecer o login de {sessao}', { sessao: nome })} title={t('Esquecer o login (volta a pedir senha)')}><UserX /></Button>}
                  </div>
                </div>
              )
            })}
          </div>
        )}
      {putty && putty.sessoes.some((n) => !putty.acessos[n]) && (
        <p className="text-xs text-muted-foreground">
          {tj('Para um servidor entrar sem senha: abra no canvas, entre com a senha uma vez e, no botão direito do PuTTY, use {opcao}. Nenhuma senha fica guardada.', { opcao: <b className="font-medium text-foreground">{t('Entrar sem senha daqui em diante')}</b> })}
        </p>
      )}
      <Aviso recado={recado} />
      {putty?.chave && (
        <div className="grid gap-2 rounded-lg bg-muted/40 p-3">
          <div className="flex items-center gap-2">
            <KeyRound className="size-4 text-muted-foreground" />
            <span className="flex-1 text-xs font-medium">{t('Chave SSH deste PC')}</span>
            <Copiar texto={putty.chave} rotulo={t('Copiar a linha')} />
          </div>
          <code className="truncate font-mono text-[11px] text-muted-foreground" title={putty.chave}>{putty.chave}</code>
          <p className="text-xs text-muted-foreground">{t('Para liberar este PC em outro servidor à mão, ponha esta linha no ~/.ssh/authorized_keys de lá. Apagar a linha no servidor corta o acesso.')}</p>
        </div>
      )}
      {pergunta && <Confirmar pergunta={pergunta} />}
    </Secao>
  )
}
