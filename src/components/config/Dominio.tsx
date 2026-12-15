import { useEffect, useState, type ReactNode } from 'react'
import { Globe, RefreshCw } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { gravarAjustes } from '@/lib/ajustes'
import { enviar } from '@/lib/dados'
import { useEntrada } from '@/lib/entrada'
import { t, tj } from '@/lib/idioma'
import type { Ajustes } from '@/lib/tipos'
import { Achado, Aviso, Chave, Copiar, Nota, Secao, type Recado } from './pecas'

type Servidor = { producao: boolean; sistema: string; porta: number }
type Conferido = {
  ip: string | null; direto: boolean; ips: string[]; zona: string | null; servidores: string[]; nome: string
  dns: 'certo' | 'outro' | 'nada'; https: 'certo' | 'outro' | 'nada'; detalhe?: string
}

function Passo({ n, titulo, estado, children }: { n: number; titulo: string; estado?: ReactNode; children: ReactNode }) {
  return (
    <li className="grid gap-3 rounded-lg border border-border/70 p-4">
      <div className="flex flex-wrap items-center gap-2">
        <span className="grid size-6 shrink-0 place-items-center rounded-full bg-muted text-xs font-medium" aria-hidden>{n}</span>
        <h3 className="flex-1 basis-40 text-sm font-medium">{titulo}</h3>
        {estado}
      </div>
      {children}
    </li>
  )
}

const Comando = ({ texto }: { texto: string }) => (
  <div className="flex flex-wrap items-center gap-2">
    <code className="min-w-0 flex-1 basis-56 rounded-md bg-muted/60 px-3 py-2 font-mono text-xs break-all">{texto}</code>
    <Copiar texto={texto} />
  </div>
)

/** "https://Colmeia.Site.com/x" ou "colméia.com.br" viram o nome que o DNS usa. */
function soNome(v: string) {
  const s = v.trim().replace(/^https?:\/\//i, '')
  if (!s) return ''
  try { return new URL(`http://${s}`).hostname.replace(/\.$/, '') } catch { return s }
}

export function Dominio({ ajustes, irPara }: { ajustes: Ajustes; irPara: (aba: string) => void }) {
  const { dominio, quem, porta: portaSalva } = ajustes.acesso
  const { entrada } = useEntrada()
  const [servidor, setServidor] = useState<Servidor | null>(null)
  const [texto, setTexto] = useState(dominio)
  const [r, setR] = useState<Conferido | null>(null)
  const [conferindo, setConferindo] = useState(false)
  const [recado, setRecado] = useState<Recado>(null)
  const falhou = (e: unknown) => setRecado({ texto: (e as Error).message, erro: true })
  useEffect(() => { setTexto(dominio); setR(null) }, [dominio])
  useEffect(() => { enviar<Servidor>('GET', '/api/dominio').then(setServidor).catch(falhou) }, [])

  const conferir = async () => {
    setConferindo(true)
    setRecado(null)
    try { setR(await enviar<Conferido>('POST', '/api/dominio')) } catch (e) { falhou(e) } finally { setConferindo(false) }
  }
  const gravar = () => gravarAjustes({ acesso: { dominio: soNome(texto) } }).then(() => setRecado(null))
    .catch(() => setRecado({ texto: t('Esse domínio não parece certo. Escreva só o nome, como colmeia.seusite.com.br.'), erro: true }))

  const porta = servidor?.porta ?? portaSalva
  const noAr = r?.https === 'certo'

  return (
    <Secao id="aba-dominio" Icone={Globe} titulo={t('Servidor e domínio')}
      descricao={t('Para abrir esta Colmeia de qualquer lugar por um endereço seu, com cadeado. Serve para um VPS ou para um PC que fica ligado.')}
      acao={dominio ? <Button size="sm" variant="outline" disabled={conferindo} onClick={() => void conferir()}><RefreshCw className={conferindo ? 'animate-spin' : ''} />{conferindo ? t('Conferindo…') : t('Conferir')}</Button> : undefined}>
      <ol className="grid gap-3">
        <Passo n={1} titulo={t('Login')} estado={entrada && <Achado ok={entrada.contas}>{entrada.contas ? t('Ligado') : t('Falta a conta do dono')}</Achado>}>
          <div className="flex flex-wrap items-center gap-2">
            <p className="flex-1 basis-56 text-xs text-muted-foreground">{t('Pelo domínio só se entra com login e código do celular. A chave não abre.')}</p>
            <Button size="sm" variant="outline" onClick={() => irPara('pessoas')}>{entrada?.contas ? t('Ver pessoas') : t('Criar a conta')}</Button>
          </div>
        </Passo>

        <Passo n={2} titulo={t('Servidor')} estado={servidor && <Achado ok={servidor.producao}>{servidor.producao ? t('Pronto para a internet') : t('Modo de desenvolvimento')}</Achado>}>
          {servidor && !servidor.producao && (
            <>
              <Nota>{t('Assim ela abre neste PC e na rede, mas não pelo domínio. Se você a sobe por um terminal, feche e use este comando na pasta dela:')}</Nota>
              <Comando texto="npm start" />
              {servidor.sistema === 'win32' && (
                <>
                  <Nota>{t('Se ela sobe sozinha com o Windows, rode o instalador de novo num PowerShell e reinicie o PC. Nada é apagado.')}</Nota>
                  <Comando texto="irm https://raw.githubusercontent.com/devcainan/colmeia/main/install.ps1 | iex" />
                </>
              )}
            </>
          )}
          <Nota>{t('Porta desta Colmeia: {porta}.', { porta })}</Nota>
        </Passo>

        <Passo n={3} titulo={t('Domínio e DNS')} estado={r && <Achado ok={r.dns === 'certo' || noAr}>{r.dns === 'certo' ? t('Aponta para cá') : noAr ? t('Chega aqui por outro caminho') : r.dns === 'outro' ? t('Aponta para outro lugar') : t('Ainda sem registro')}</Achado>}>
          <form className="flex flex-wrap gap-2" onSubmit={(e) => { e.preventDefault(); void gravar() }}>
            <Input value={texto} onChange={(e) => setTexto(e.target.value)} placeholder="colmeia.seusite.com.br" aria-label={t('Domínio')} autoCapitalize="none" spellCheck={false} inputMode="url" className="h-9 min-w-0 flex-1 basis-56 font-mono text-sm" />
            <Button type="submit" size="sm" className="h-9" disabled={soNome(texto) === dominio}>{texto.trim() || !dominio ? t('Salvar') : t('Tirar o domínio')}</Button>
          </form>
          {dominio && !r && <Nota>{conferindo ? t('Conferindo o DNS e o HTTPS…') : t('Toque em Conferir para ver o registro que precisa existir no DNS.')}</Nota>}
          {r && (
            <>
              <p className="text-sm">{r.zona ? tj('No painel onde você cuida do DNS de {zona}, deixe este registro:', { zona: <b className="font-medium">{r.zona}</b> }) : t('No painel onde você comprou o domínio, deixe este registro:')}</p>
              <dl className="grid grid-cols-[auto_1fr] items-center gap-x-4 gap-y-1.5 rounded-md bg-muted/60 p-3 text-xs">
                <dt className="text-muted-foreground">{t('Tipo')}</dt><dd className="font-mono">A</dd>
                <dt className="text-muted-foreground">{t('Nome')}</dt><dd className="font-mono break-all">{r.nome}</dd>
                <dt className="text-muted-foreground">{t('Valor')}</dt>
                <dd className="flex flex-wrap items-center gap-2">{r.ip ? <><span className="font-mono">{r.ip}</span><Copiar texto={r.ip} /></> : t('não deu para descobrir o IP deste servidor')}</dd>
              </dl>
              {r.servidores.length > 0 && <Nota>{t('Quem responde por esse DNS hoje: {servidores}.', { servidores: r.servidores.join(', ') })}</Nota>}
              {r.dns === 'outro' && !noAr && <Nota>{t('Hoje ele aponta para {ips}. Depois de mudar, pode levar de minutos a algumas horas para valer.', { ips: r.ips.join(', ') })}</Nota>}
              {!r.direto && <Nota>{t('Este PC está atrás de um roteador: ele precisa encaminhar as portas 80 e 443 para cá. Algumas operadoras não permitem; num VPS isso não é preciso.')}</Nota>}
            </>
          )}
        </Passo>

        <Passo n={4} titulo={t('HTTPS (cadeado)')} estado={r && <Achado ok={noAr}>{noAr ? t('Funcionando') : r.https === 'outro' ? t('Responde outro site') : t('Ainda não responde')}</Achado>}>
          {!dominio ? <Nota>{t('Salve o domínio primeiro.')}</Nota> : (
            <>
              <Nota>{tj('O {caddy} recebe quem chega pelo domínio, cuida do certificado sozinho e passa para a Colmeia. Instale no servidor e deixe rodando:', { caddy: <a href="https://caddyserver.com/docs/install" target="_blank" rel="noreferrer" className="underline underline-offset-2">Caddy</a> })}</Nota>
              {servidor?.sistema === 'win32' && <Comando texto="winget install CaddyServer.Caddy" />}
              <Comando texto={`caddy reverse-proxy --from ${dominio} --to 127.0.0.1:${porta}`} />
              <Nota>{t('As portas 80 e 443 precisam estar abertas no firewall do servidor e no do provedor.')}</Nota>
              {r && !noAr && r.detalhe && <Nota>{t('Resposta de agora: {detalhe}', { detalhe: r.detalhe })}</Nota>}
            </>
          )}
        </Passo>

        <Passo n={5} titulo={t('Fechar a porta {porta} para fora', { porta })}
          estado={<Chave ligado={quem === 'pc'} aoMudar={(v) => void gravarAjustes({ acesso: { quem: v ? 'pc' : 'rede' } }).catch(falhou)} rotulo={t('Fechar a porta {porta} para fora', { porta })} />}>
          <Nota>{t('Ligado, de fora só se entra pelo domínio, com cadeado. Desligado, a rede também abre por http://IP:{porta}, sem cadeado. Num VPS, deixe ligado.', { porta })}</Nota>
          {entrada?.via === 'rede' && quem !== 'pc' && <Nota>{t('Você está em outro aparelho, sem o domínio: ligar isto corta este acesso na hora.')}</Nota>}
        </Passo>
      </ol>
      {noAr && servidor?.producao && (
        <p className="text-sm">{tj('No ar em {endereco}', { endereco: <a href={`https://${dominio}`} target="_blank" rel="noreferrer" className="font-mono underline underline-offset-2">https://{dominio}</a> })}</p>
      )}
      <Aviso recado={recado} />
    </Secao>
  )
}
