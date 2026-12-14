import { useEffect, useState, type ReactNode } from 'react'
import { Check, Contrast, Eye, Maximize2, Monitor, Moon, Paintbrush, Palette, Rabbit, RotateCcw, Rows3, SquareTerminal, Sun, Tag, Type, type LucideIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { ESTILOS, type Estilo } from '@/components/topo/estilos'
import { gravarAjustes, usePreferencia } from '@/lib/ajustes'
import {
  AMOSTRAS, CORES_ICONE, DALTONISMO, DESTAQUES, FONTES_TERMINAL, PAPEIS, TEMAS_TERMINAL, TERMINAL_PADRAO, faviconDe, opcoesDoTerminal,
  type CoresAgentes, type Movimento, type PrefTerminal, type Tema,
} from '@/lib/aparencia'
import { t } from '@/lib/idioma'
import { useEscuro, useMenosMovimento, useMidia } from '@/lib/useAparencia'
import type { Ajustes } from '@/lib/tipos'
import { cn } from '@/lib/utils'
import { Aviso, Chave, Escolher, Nota, Opcoes, Secao, type Recado } from './pecas'

/** Desenho pequeno de cada estilo do topo: onde ficam as abas e o estado. */
function Miniatura({ estilo }: { estilo: Estilo }) {
  const barra = 'absolute rounded-[3px] bg-foreground/25'
  const ponto = (cor: string, x: number) => <span key={x} className="absolute top-[7px] size-2 rounded-full ring-1" style={{ left: x, background: `color-mix(in oklch, ${cor} 35%, transparent)`, color: cor, boxShadow: `0 0 0 1.5px ${cor}` }} />
  return (
    <div className="relative h-16 overflow-hidden rounded-md border border-border/70 bg-background">
      {estilo === 'classico' && <><span className="absolute inset-x-0 top-0 h-[18px] border-b border-border bg-muted/60" /><span className={cn(barra, 'top-[7px] left-2 h-1 w-14')} /><span className={cn(barra, 'top-[7px] right-2 h-1 w-6')} /></>}
      {estilo === 'comando' && <><span className="absolute inset-x-0 top-0 h-[18px] border-b border-border bg-muted/60" /><span className={cn(barra, 'top-[7px] left-2 h-1 w-6')} /><span className="absolute top-[4px] left-1/2 h-2.5 w-16 -translate-x-1/2 rounded-sm border border-foreground/30" /></>}
      {estilo === 'trilho' && <><span className="absolute inset-y-0 left-0 w-5 border-r border-border bg-muted/60" />{[0, 1, 2, 3].map((i) => <span key={i} className={cn(barra, 'left-[6px] size-2')} style={{ top: 6 + i * 11 }} />)}</>}
      {estilo === 'duas' && <><span className="absolute inset-x-0 top-0 h-[16px] bg-muted/60" /><span className="absolute inset-x-0 top-[16px] h-[10px] border-y border-border bg-muted" /><span className={cn(barra, 'top-[6px] left-2 h-1 w-14')} /><span className="absolute top-[19px] left-2 h-1 w-10 rounded-[3px]" style={{ background: 'var(--ok)' }} /><span className="absolute top-[19px] left-14 h-1 w-6 rounded-[3px]" style={{ background: 'var(--espera)' }} /></>}
      {estilo === 'pilula' && <>{[[6, 14], [38, 34], [86, 18]].map(([x, w]) => <span key={x} className="absolute top-[5px] h-2.5 rounded-full border border-foreground/30 bg-muted" style={{ left: `${x}%`, width: `${w}%` }} />)}</>}
      {estilo === 'sala' && <><span className="absolute inset-x-0 top-0 h-[20px] border-b border-border bg-muted/60" /><span className={cn(barra, 'top-[8px] left-2 h-1 w-6')} />{ponto('var(--ok)', 50)}{ponto('var(--espera)', 62)}{ponto('var(--ok)', 74)}{ponto('var(--fechada)', 86)}</>}
      <span className="absolute right-2 bottom-2 left-2 grid grid-cols-3 gap-1" style={estilo === 'trilho' ? { left: 28 } : undefined}>{[0, 1, 2].map((i) => <span key={i} className="h-4 rounded-sm bg-muted" />)}</span>
    </div>
  )
}

type Props = { estilo: Estilo; setEstilo: (e: Estilo) => void; tema: Tema; setTema: (t: Tema) => void; ajustes: Ajustes }

export function Aparencia({ estilo, setEstilo, tema, setTema, ajustes }: Props) {
  const sistemaEscuro = useMidia('(prefers-color-scheme: dark)')
  return (
    <Secao id="aparencia" Icone={Palette} titulo={t('Aparência')}
      descricao={t('Como a Colmeia aparece. Vale só para este aparelho (cada PC ou celular escolhe o seu), menos o nome, que vale para todos.')}>
      <div className="grid gap-2">
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-sm font-medium">{t('Tema')}</span>
          <Opcoes rotulo={t('Tema')} valor={tema} aoMudar={setTema} opcoes={[['dark', t('Escuro'), Moon], ['light', t('Claro'), Sun], ['sistema', t('Sistema'), Monitor]] as const} />
        </div>
        <Nota>{tema === 'sistema'
          ? (sistemaEscuro ? t('Seguindo este aparelho, que está no escuro agora. Troca sozinho quando ele trocar.') : t('Seguindo este aparelho, que está no claro agora. Troca sozinho quando ele trocar.'))
          : t('Sistema segue o Windows ou o celular e troca sozinho entre claro e escuro.')}</Nota>
      </div>
      <span className="text-sm font-medium">{t('Barra de cima')}</span>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3" role="radiogroup" aria-label={t('Estilo da barra de cima')}>
        {ESTILOS.map((e) => {
          const ativo = e.id === estilo
          return (
            <button key={e.id} type="button" role="radio" aria-checked={ativo} onClick={() => setEstilo(e.id)}
              className={cn('grid gap-2.5 rounded-xl border p-3 text-left transition-colors', ativo ? 'border-foreground/70 bg-muted/50 ring-1 ring-foreground/40' : 'border-border hover:bg-muted/40')}>
              <Miniatura estilo={e.id} />
              <span className="flex items-center gap-2 text-sm font-medium">{e.nome}{ativo && <Check className="ml-auto size-4" />}</span>
              <span className="text-xs leading-snug text-muted-foreground">{e.ideia}</span>
            </button>
          )
        })}
      </div>

      <div className="grid gap-4 border-t border-border pt-4 xl:grid-cols-2">
        <Destaque />
        <Densidade />
        <TamanhoTexto />
        <TerminalAparencia />
        <MenosMovimento />
        <CoresAgentesBloco />
        <AltoContraste />
        <Largura />
        <NomeColmeia ajustes={ajustes} />
      </div>
    </Secao>
  )
}

function Bloco({ id, Icone, titulo, dica, children }: { id: string; Icone: LucideIcon; titulo: string; dica: ReactNode; children: ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-titulo`} className="grid min-w-0 grid-cols-1 content-start justify-items-start gap-3 rounded-xl border border-border/70 p-4">
      <div className="flex items-start gap-3">
        <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-muted"><Icone className="size-4" /></span>
        <div className="grid min-w-0 gap-0.5">
          <h3 id={`${id}-titulo`} className="text-sm font-medium">{titulo}</h3>
          <p className="text-xs leading-snug text-muted-foreground">{dica}</p>
        </div>
      </div>
      {children}
    </section>
  )
}

function Destaque() {
  const [cor, setCor] = usePreferencia('destaque', 'neutro')
  return (
    <Bloco id="ap-destaque" Icone={Paintbrush} titulo={t('Cor de destaque')} dica={t('A cor dos botões principais, da seleção e do foco, nos dois temas.')}>
      <div className="flex flex-wrap gap-2" role="radiogroup" aria-label={t('Cor de destaque')}>
        {DESTAQUES.map(([id, nome, c]) => (
          <button key={id} type="button" role="radio" aria-checked={cor === id} onClick={() => setCor(id)}
            className={cn('flex h-7 items-center gap-1.5 rounded-full border px-2.5 text-xs', cor === id ? 'border-foreground/70 ring-1 ring-foreground/40' : 'border-border hover:bg-muted/50')}>
            <span className="size-3 rounded-full ring-1 ring-foreground/20" style={{ background: c ?? 'var(--foreground)' }} />{nome}
          </button>
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-2 text-xs" aria-hidden>
        <span className="rounded-md bg-primary px-2.5 py-1 font-medium text-primary-foreground">{t('Botão principal')}</span>
        <span className="rounded-md border border-border px-2.5 py-1 ring-3 ring-ring/50">{t('Com foco')}</span>
      </div>
    </Bloco>
  )
}

function Densidade() {
  const [d, setD] = usePreferencia('densidade', 'conforto')
  return (
    <Bloco id="ap-densidade" Icone={Rows3} titulo={t('Densidade')} dica={t('Compacta aperta as listas e os cartões das páginas para caber mais sessões e linhas do histórico na tela.')}>
      <Opcoes rotulo={t('Densidade')} valor={d} aoMudar={setD} opcoes={[['conforto', t('Confortável')], ['compacta', t('Compacta')]] as const} />
    </Bloco>
  )
}

function TamanhoTexto() {
  const [pct, setPct] = usePreferencia('texto', 100)
  return (
    <Bloco id="ap-texto" Icone={Type} titulo={t('Tamanho do texto')} dica={t('Aumenta ou diminui as páginas e o detalhe da sessão, sem o zoom do navegador mexer no canvas.')}>
      <div className="flex flex-wrap items-center gap-3 justify-self-stretch">
        <span className="text-xs text-muted-foreground" aria-hidden>A</span>
        <input type="range" min={85} max={130} step={5} value={pct} onChange={(e) => setPct(Number(e.target.value))}
          className="min-w-32 flex-1" aria-label={t('Tamanho do texto')} aria-valuetext={`${pct}%`} />
        <span className="text-base text-muted-foreground" aria-hidden>A</span>
        <span className="w-10 text-right font-mono text-xs tabular-nums">{pct}%</span>
        <Button size="sm" variant="ghost" disabled={pct === 100} onClick={() => setPct(100)}>{t('Voltar a 100%')}</Button>
      </div>
    </Bloco>
  )
}

function TerminalAparencia() {
  const [p, setP] = usePreferencia<PrefTerminal>('terminal', TERMINAL_PADRAO)
  const op = opcoesDoTerminal(p, useEscuro())
  const c = op.theme
  const mudar = (parte: Partial<PrefTerminal>) => setP({ ...TERMINAL_PADRAO, ...p, ...parte })
  return (
    <Bloco id="ap-terminal" Icone={SquareTerminal} titulo={t('Fonte e cores do terminal')} dica={t('Fonte, tamanho e cores dos terminais do canvas. Os que estão abertos mudam na hora.')}>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <Escolher rotulo={t('Fonte do terminal')} valor={FONTES_TERMINAL.some(([id]) => id === p.fonte) ? p.fonte : 'geist'} aoMudar={(fonte) => mudar({ fonte })}
          opcoes={FONTES_TERMINAL.map(([id, rotulo]) => [id, rotulo])} className="w-52" />
        <label className="flex items-center gap-2 text-xs text-muted-foreground">
          {t('Tamanho')}
          <input type="range" min={10} max={18} value={op.fontSize} onChange={(e) => mudar({ tamanho: Number(e.target.value) })} className="w-24"
            aria-label={t('Tamanho da letra do terminal')} aria-valuetext={t('{n} pixels', { n: op.fontSize })} />
          <span className="w-9 font-mono text-foreground tabular-nums">{op.fontSize}px</span>
        </label>
      </div>
      <Opcoes rotulo={t('Cores do terminal')} valor={p.cores} aoMudar={(cores) => mudar({ cores })}
        opcoes={[['escuro', t('Escuro')], ['painel', t('Igual ao painel')], ['contraste', t('Alto contraste')]] as const} />
      <pre aria-label={t('Exemplo do terminal')} className="justify-self-stretch overflow-x-auto rounded-lg p-3 leading-snug" style={{ background: c.background, color: c.foreground, fontFamily: op.fontFamily, fontSize: op.fontSize }}>
        <span style={{ color: c.brightBlack }}>PS C:\Projetos\loja-web&gt;</span> npm test{'\n'}
        <span style={{ color: c.green }}>{t('✓ 42 testes passaram')}</span>{'\n'}
        <span style={{ color: c.yellow }}>{t('● Quer rodar: npm run migrate')}</span>{'\n'}
        <span style={{ color: c.blue }}>{t('❯ 1. Sim  2. Não')}</span>
      </pre>
      {c !== TEMAS_TERMINAL.escuro && (
        <Nota>{t('As cores de texto do Claude Code são ajustadas para dar leitura; o fundo de alguns quadros dele é dele mesmo (o /theme do Claude Code troca).')}</Nota>
      )}
    </Bloco>
  )
}

function MenosMovimento() {
  const [m, setM] = usePreferencia<Movimento>('movimento', 'sistema')
  const sistemaPede = useMidia('(prefers-reduced-motion: reduce)')
  const parado = useMenosMovimento()
  return (
    <Bloco id="ap-movimento" Icone={Rabbit} titulo={t('Menos movimento')} dica={t('Para as animações: pontos girando, zoom ao ir até um agente, números contando.')}>
      <Opcoes rotulo={t('Movimento')} valor={m} aoMudar={setM} opcoes={[['sistema', t('Seguir o sistema')], ['menos', t('Sempre menos')], ['normal', t('Normal')]] as const} />
      <div className="flex items-center gap-3 justify-self-stretch rounded-lg bg-muted/40 p-3 text-sm">
        <span className="size-4 animate-spin rounded-full border-2" style={{ borderColor: 'var(--ok)', borderTopColor: 'transparent' }} aria-hidden />
        {t('Trabalhando')}
        <span className="ml-auto text-xs text-muted-foreground">{parado ? t('parado: só a cor diz o estado') : t('girando')}</span>
      </div>
      <Nota>{sistemaPede ? t('Este aparelho pede menos movimento (Windows: Mostrar animações desligado).') : t('Este aparelho não pede menos movimento.')}</Nota>
    </Bloco>
  )
}

function CoresAgentesBloco() {
  const [cores, setCores] = usePreferencia<CoresAgentes>('cores-agentes', {})
  return (
    <Bloco id="ap-cores" Icone={Palette} titulo={t('Cores dos agentes')} dica={t('A cor de cada agente e papel no canvas e nos gráficos, com uma paleta pronta para daltonismo.')}>
      <div className="flex flex-wrap gap-2">
        <Button size="sm" variant="outline" onClick={() => setCores({})}><RotateCcw />{t('Padrão')}</Button>
        <Button size="sm" variant="outline" onClick={() => setCores(DALTONISMO)}><Eye />{t('Para daltonismo')}</Button>
      </div>
      <div className="grid gap-1.5">
        {PAPEIS.map(([k, nome]) => (
          <div key={k} className="flex flex-wrap items-center gap-2">
            <span className="flex w-28 items-center gap-2 text-sm"><span className="size-3 rounded-full" style={{ background: `var(--${k})` }} />{nome}</span>
            <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label={t('Cor de {nome}', { nome })}>
              {AMOSTRAS.map(([a, rotulo]) => (
                <button key={a} type="button" role="radio" aria-checked={cores[k] === a} aria-label={rotulo} title={rotulo}
                  onClick={() => setCores({ ...cores, [k]: a })}
                  className={cn('size-5 rounded-full ring-offset-2 ring-offset-card', cores[k] === a && 'ring-2 ring-foreground/70')} style={{ background: a }} />
              ))}
            </div>
          </div>
        ))}
      </div>
    </Bloco>
  )
}

function AltoContraste() {
  const [ligado, setLigado] = usePreferencia('contraste', false)
  return (
    <Bloco id="ap-contraste" Icone={Contrast} titulo={t('Alto contraste')} dica={t('Bordas mais fortes e texto secundário mais forte, para tela com sol ou vista cansada.')}>
      <div className="flex items-center gap-3 text-sm">
        <Chave ligado={ligado} aoMudar={setLigado} rotulo={t('Alto contraste')} />{ligado ? t('Ligado') : t('Desligado')}
      </div>
    </Bloco>
  )
}

function Largura() {
  const [l, setL] = usePreferencia('largura', 'limitada')
  return (
    <Bloco id="ap-largura" Icone={Maximize2} titulo={t('Largura das páginas')} dica={t('Ao vivo, Uso e Histórico param em 1480 px; em monitor largo, dá para usar a tela toda.')}>
      <Opcoes rotulo={t('Largura das páginas')} valor={l} aoMudar={setL} opcoes={[['limitada', t('Até 1480 px')], ['toda', t('Tela toda')]] as const} />
    </Bloco>
  )
}

function NomeColmeia({ ajustes }: { ajustes: Ajustes }) {
  const salvo = ajustes.nome
  const [nome, setNome] = useState(salvo.nome)
  const [recado, setRecado] = useState<Recado>(null)
  // outro aparelho trocou o nome: o campo acompanha
  useEffect(() => setNome(salvo.nome), [salvo.nome])
  const gravar = (parte: Partial<Ajustes['nome']>) => gravarAjustes({ nome: parte })
    .then(() => setRecado({ texto: t('Gravado.') }))
    .catch((e) => setRecado({ texto: t('Não deu para gravar: {erro}', { erro: (e as Error).message }), erro: true }))
  const gravarNome = () => { if (nome.trim() !== salvo.nome) void gravar({ nome: nome.trim() }) }
  const icones: [string, string][] = [['padrao', t('cores padrão')], ...CORES_ICONE]
  return (
    <Bloco id="ap-nome" Icone={Tag} titulo={t('Nome desta Colmeia')} dica={t('Nome e cor do ícone na barra de cima e na aba do navegador, para separar a Colmeia de casa, do escritório e do servidor.')}>
      <div className="flex flex-wrap items-center gap-2">
        <Input value={nome} maxLength={30} placeholder="Colmeia" className="h-8 w-48" aria-label={t('Nome desta Colmeia')}
          onChange={(e) => { setNome(e.target.value); setRecado(null) }} onBlur={gravarNome} onKeyDown={(e) => { if (e.key === 'Enter') gravarNome() }} />
        <div className="flex gap-1.5" role="radiogroup" aria-label={t('Cor do ícone')}>
          {icones.map(([c, rotulo]) => (
            <button key={c} type="button" role="radio" aria-checked={salvo.cor === c} aria-label={t('Ícone: {cor}', { cor: rotulo })} title={rotulo} onClick={() => void gravar({ cor: c })}
              className={cn('size-5 rounded-full ring-offset-2 ring-offset-card', salvo.cor === c && 'ring-2 ring-foreground/70')}
              style={{ background: c === 'padrao' ? 'linear-gradient(135deg, var(--claude), var(--codex))' : c }} />
          ))}
        </div>
      </div>
      <div className="flex min-w-0 items-center gap-2 justify-self-stretch rounded-t-lg border border-b-0 border-border/70 bg-muted/60 px-3 py-1.5 text-xs" aria-label={t('Como fica a aba do navegador')}>
        <img src={faviconDe(salvo.cor)} alt="" className="size-4 shrink-0" />
        <span className="truncate">{nome.trim() ? `${nome.trim()} · Colmeia` : 'Colmeia'}</span>
      </div>
      <Nota>{t('Fica no servidor: todo aparelho vê o mesmo nome. Grava ao sair do campo ou com Enter.')}</Nota>
      <Aviso recado={recado} />
    </Bloco>
  )
}
