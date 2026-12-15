import { useEffect, useRef, useState, type ReactNode } from 'react'
import {
  Archive, ArrowRightLeft, AudioLines, Bell, Bot, ChevronLeft, ChevronRight, Cpu, Database, GitCommitHorizontal, Globe, Keyboard, Languages, Palette, Server, ShieldCheck,
  Smartphone, Users, Wallet, Workflow, type LucideIcon,
} from 'lucide-react'
import { Acesso } from '@/components/config/Acesso'
import { Agentes } from '@/components/config/Agentes'
import { Aparelhos } from '@/components/config/Aparelhos'
import { Aparencia } from '@/components/config/Aparencia'
import { Atalhos } from '@/components/config/Atalhos'
import { Audio } from '@/components/config/Audio'
import { Avisos } from '@/components/config/Avisos'
import { Backup } from '@/components/config/Backup'
import { CanvasAba } from '@/components/config/CanvasAba'
import { Contexto } from '@/components/config/Contexto'
import { Custo } from '@/components/config/Custo'
import { Dados } from '@/components/config/Dados'
import { Dominio } from '@/components/config/Dominio'
import { Idioma } from '@/components/config/Idioma'
import { Pessoas } from '@/components/config/Pessoas'
import { Regras } from '@/components/config/Regras'
import { Servidores } from '@/components/config/Servidores'
import { Versao } from '@/components/config/Versao'
import type { Config } from '@/components/config/pecas'
import type { Estilo } from '@/components/topo/estilos'
import { usePreferencia } from '@/lib/ajustes'
import type { Tema } from '@/lib/aparencia'
import { enviar } from '@/lib/dados'
import { t } from '@/lib/idioma'
import type { Ajustes, EstadoCanvas, Retrato } from '@/lib/tipos'
import { cn } from '@/lib/utils'

type Props = {
  /** o retrato do SSE: Dados e período e Plano e custo mostram o que o servidor leu */
  dados: Retrato
  handoff: EstadoCanvas['handoff']
  atualizacao: Retrato['atualizacao']
  ajustes: Ajustes
  /** abre o canvas com um Claude e o PuTTY da sessão ligados (ou vai até o par que já existe) */
  abrirServidor: (sessao: string) => void
  estilo: Estilo
  setEstilo: (e: Estilo) => void
  tema: Tema
  setTema: (t: Tema) => void
}

/** Configurações da Colmeia: uma aba por vez, escolhida no menu ao lado (a última aberta fica guardada neste aparelho). */
export function Configuracoes({ dados, handoff, atualizacao, ajustes, abrirServidor, estilo, setEstilo, tema, setTema }: Props) {
  const [cfg, setCfg] = useState<Config | null>(null)
  const [erro, setErro] = useState<string | null>(null)
  const [releitura, setReleitura] = useState(0) // criar a conta do dono muda o que Outros aparelhos e Acesso mostram
  const [ativa, setAtiva] = usePreferencia('config-aba', 'aparencia')

  // as regras padrão vêm no idioma dos agentes: trocou o idioma, relê
  const linguaAgentes = `${ajustes.idioma.tela}-${ajustes.idioma.agentes}`
  useEffect(() => {
    enviar<Config>('GET', '/api/config').then(setCfg).catch((e) => setErro((e as Error).message))
  }, [linguaAgentes, releitura])

  // a ordem do menu: o que mais se mexe em cima, Versão no fim
  const todas: { id: string; rotulo: string; Icone: LucideIcon; tela: () => ReactNode }[] = [
    { id: 'aparencia', rotulo: t('Aparência'), Icone: Palette, tela: () => <Aparencia estilo={estilo} setEstilo={setEstilo} tema={tema} setTema={setTema} ajustes={ajustes} /> },
    { id: 'avisos', rotulo: t('Avisos'), Icone: Bell, tela: () => <Avisos ajustes={ajustes} /> },
    { id: 'canvas', rotulo: 'Canvas', Icone: Workflow, tela: () => <CanvasAba ajustes={ajustes} /> },
    { id: 'atalhos', rotulo: t('Atalhos de teclado'), Icone: Keyboard, tela: () => <Atalhos ajustes={ajustes} /> },
    { id: 'agentes', rotulo: t('Agentes'), Icone: Cpu, tela: () => <Agentes ajustes={ajustes} /> },
    { id: 'regras', rotulo: t('Regras dos agentes'), Icone: Bot, tela: () => <Regras cfg={cfg} aoSalvar={(regras) => setCfg((c) => (c ? { ...c, regras } : c))} /> },
    { id: 'contexto', rotulo: t('Passagem de contexto'), Icone: ArrowRightLeft, tela: () => <Contexto handoff={handoff} /> },
    { id: 'audio', rotulo: t('Áudio para texto'), Icone: AudioLines, tela: () => <Audio ajustes={ajustes} /> },
    { id: 'servidores', rotulo: t('Servidores'), Icone: Server, tela: () => <Servidores abrirServidor={abrirServidor} /> },
    { id: 'aparelhos', rotulo: t('Outros aparelhos'), Icone: Smartphone, tela: () => <Aparelhos enderecos={cfg?.enderecos ?? null} contas={!!cfg?.contas} dominio={ajustes.acesso.dominio} /> },
    { id: 'pessoas', rotulo: t('Pessoas e login'), Icone: Users, tela: () => <Pessoas ajustes={ajustes} aoCriarDono={() => setReleitura((n) => n + 1)} /> },
    { id: 'dominio', rotulo: t('Servidor e domínio'), Icone: Globe, tela: () => <Dominio ajustes={ajustes} irPara={irPara} /> },
    { id: 'acesso', rotulo: t('Acesso e segurança'), Icone: ShieldCheck, tela: () => <Acesso ajustes={ajustes} contas={!!cfg?.contas} /> },
    { id: 'dados', rotulo: t('Dados e período'), Icone: Database, tela: () => <Dados ajustes={ajustes} dados={dados} /> },
    { id: 'custo', rotulo: t('Plano e custo'), Icone: Wallet, tela: () => <Custo ajustes={ajustes} dados={dados} /> },
    { id: 'backup', rotulo: t('Backup'), Icone: Archive, tela: () => <Backup ajustes={ajustes} /> },
    { id: 'idioma', rotulo: t('Idioma'), Icone: Languages, tela: () => <Idioma ajustes={ajustes} /> },
    { id: 'versao', rotulo: t('Versão'), Icone: GitCommitHorizontal, tela: () => <Versao versao={cfg?.versao ?? null} atualizacao={atualizacao} carregando={!cfg} /> },
  ]
  // o servidor só deixa o dono mexer nestas duas
  const abas = cfg?.dono === false ? todas.filter((a) => a.id !== 'dominio' && a.id !== 'acesso') : todas
  const aba = abas.find((a) => a.id === ativa) ?? abas[0]
  const ant = abas[abas.indexOf(aba) - 1], prox = abas[abas.indexOf(aba) + 1]
  const irPara = (id: string) => { setAtiva(id); window.scrollTo({ top: 0 }) }
  const navRef = useRef<HTMLElement>(null)
  // no celular a lista é uma faixa que rola de lado: leva a aba marcada para a vista
  useEffect(() => { navRef.current?.querySelector('[aria-current=page]')?.scrollIntoView({ block: 'nearest', inline: 'nearest' }) }, [aba.id])
  const passo = 'flex min-w-0 items-center gap-3 rounded-lg border px-4 py-3 transition-colors hover:bg-muted/50'

  return (
    <div className="grid gap-6 lg:grid-cols-[220px_minmax(0,1fr)]">
      <nav ref={navRef} className="flex gap-1 overflow-x-auto pb-1 lg:sticky lg:top-20 lg:grid lg:self-start lg:pb-0" aria-label={t('Abas das configurações')}>
        <h2 className="hidden px-3 pb-2 text-xs font-medium text-muted-foreground lg:block">{t('Configurações')}</h2>
        {abas.map(({ id, rotulo, Icone }) => (
          <button key={id} type="button" onClick={() => setAtiva(id)} aria-current={aba.id === id ? 'page' : undefined}
            className={cn('flex shrink-0 items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm transition-colors',
              aba.id === id ? 'bg-muted font-medium text-foreground' : 'text-muted-foreground hover:bg-muted/50 hover:text-foreground')}>
            <Icone className="size-4" />{rotulo}
          </button>
        ))}
      </nav>

      <div className="grid min-w-0 content-start gap-6">
        {erro && <p className="text-sm text-destructive">{t('Não deu para ler as configurações: {erro}', { erro })}</p>}
        {aba.tela()}
        <div className="grid grid-cols-2 gap-3 border-t pt-4">
          {ant ? (
            <button type="button" onClick={() => irPara(ant.id)} className={cn(passo, 'text-left')}>
              <ChevronLeft className="size-4 shrink-0 text-muted-foreground" />
              <span className="grid min-w-0"><span className="text-xs text-muted-foreground">{t('Anterior')}</span><span className="truncate text-sm font-medium">{ant.rotulo}</span></span>
            </button>
          ) : <span />}
          {prox && (
            <button type="button" onClick={() => irPara(prox.id)} className={cn(passo, 'justify-end text-right')}>
              <span className="grid min-w-0"><span className="text-xs text-muted-foreground">{t('Próxima')}</span><span className="truncate text-sm font-medium">{prox.rotulo}</span></span>
              <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
