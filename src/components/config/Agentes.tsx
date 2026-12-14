import { useEffect, useState } from 'react'
import { Cpu, FolderOpen, RefreshCw } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { gravarAjustes, type ParteDosAjustes } from '@/lib/ajustes'
import { enviar } from '@/lib/dados'
import { local, t } from '@/lib/idioma'
import type { Ajustes } from '@/lib/tipos'
import { cn } from '@/lib/utils'
import { Achado, Aviso, Escolher, Linha, Nota, Opcoes, Secao, type Recado } from './pecas'

type Programa = { caminho: string; achou: boolean; sozinho: boolean }
type Programas = { claude: Programa; codex: Programa; plink: Programa; pasta: { caminho: string; achou: boolean } }
type Nome = 'claude' | 'codex' | 'plink'
const PROGRAMAS: [Nome, string][] = [['claude', 'Claude Code'], ['codex', 'Codex'], ['plink', 'PuTTY (plink)']]
const hora = (tm: number) => new Date(tm).toLocaleTimeString(local(), { hour: '2-digit', minute: '2-digit' })

/** Campo que grava ao sair dele (ou no Enter). O servidor confere; se recusar, o texto fica para corrigir. */
function Campo({ valor, gravar, rotulo, placeholder, className }: { valor: string; gravar: (v: string) => void; rotulo: string; placeholder?: string; className?: string }) {
  const [texto, setTexto] = useState(valor)
  useEffect(() => setTexto(valor), [valor])
  return (
    <Input value={texto} onChange={(e) => setTexto(e.target.value)} placeholder={placeholder} aria-label={rotulo} spellCheck={false}
      onBlur={() => { if (texto.trim() !== valor) gravar(texto.trim()) }} onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur() }}
      className={cn('h-8 font-mono text-xs', className)} />
  )
}

export function Agentes({ ajustes }: { ajustes: Ajustes }) {
  const a = ajustes.agentes
  const [achados, setAchados] = useState<Programas | null>(null)
  const [conferido, setConferido] = useState<number | null>(null)
  const [recado, setRecado] = useState<Recado>(null)

  const procurar = async (mostrarHora = false) => {
    try {
      setAchados(await enviar<Programas>('GET', '/api/programas'))
      if (mostrarHora) setConferido(Date.now())
    } catch (e) { setRecado({ texto: t('Não deu para procurar os programas: {erro}', { erro: (e as Error).message }), erro: true }) }
  }
  useEffect(() => { void procurar() }, [])

  // erro do servidor vira frase de gente: cada campo diz o que espera
  const gravar = async (parte: ParteDosAjustes, seErrar = t('Não deu para gravar.')) => {
    try { await gravarAjustes(parte); setRecado(null); void procurar() }
    catch { setRecado({ texto: seErrar, erro: true }) }
  }
  const gravarCaminho = (nome: Nome, v: string) => void gravar({ agentes: { caminhos: { ...a.caminhos, [nome]: v } } },
    nome === 'plink' ? t('Use o caminho completo do plink.exe, como C:\\Program Files\\PuTTY\\plink.exe.') : t('Use o caminho completo do programa, terminando em .exe (ou .js, que roda pelo Node).'))

  const achou = PROGRAMAS.filter(([n]) => achados?.[n].achou).length
  return (
    <Secao id="aba-agentes" Icone={Cpu} titulo={t('Agentes')} descricao={t('Como a Colmeia abre os agentes no canvas. Vale para os terminais abertos daqui em diante, em todos os aparelhos.')}>
      <Linha rotulo={t('Agente do Novo terminal')} dica={t('O que já vem escolhido no botão Terminal do canvas: é só clicar em Abrir.')}>
        <Opcoes rotulo={t('Agente do Novo terminal')} valor={a.padrao} aoMudar={(padrao) => void gravar({ agentes: { padrao } })} opcoes={[['claude', 'Claude'], ['codex', 'Codex']] as const} />
      </Linha>
      <Linha rotulo={t('Modelo ao abrir')} dica={t('Padrão usa o que estiver configurado no próprio Claude Code ou Codex. No Codex, escreva o nome do modelo (ex.: gpt-5.5-codex) ou deixe vazio.')}>
        <div className="flex flex-wrap gap-2">
          <Escolher rotulo={t('Modelo do Claude')} valor={a.modeloClaude} aoMudar={(v) => void gravar({ agentes: { modeloClaude: v as Ajustes['agentes']['modeloClaude'] } })} className="w-44"
            opcoes={[['padrao', t('Claude: padrão')], ['opus', 'Claude: Opus'], ['sonnet', 'Claude: Sonnet'], ['haiku', 'Claude: Haiku']]} />
          <Campo rotulo={t('Modelo do Codex')} valor={a.modeloCodex === 'padrao' ? '' : a.modeloCodex} placeholder={t('Codex: padrão')} className="w-44"
            gravar={(v) => void gravar({ agentes: { modeloCodex: v || 'padrao' } }, t('O nome do modelo do Codex leva só letras, números, ponto, hífen e sublinhado.'))} />
        </div>
      </Linha>
      <Linha rotulo={t('Permissões ao abrir')} dica={t('Só no Claude: o Codex não tem um modo igual e segue o que estiver no config dele. Comandos continuam pedindo permissão nos dois modos.')}>
        <Opcoes rotulo={t('Permissões ao abrir')} valor={a.permissoes} aoMudar={(permissoes) => void gravar({ agentes: { permissoes } })} opcoes={[['default', t('Pedir sempre')], ['acceptEdits', t('Aceitar edições')]] as const} />
      </Linha>
      <Linha rotulo={t('Pasta inicial')} dica={t('Onde um terminal novo começa quando não está ligado a nada. Vazio: a última pasta usada neste aparelho.')}>
        <div className="grid w-full max-w-sm gap-1">
          <div className="flex items-center gap-2">
            <FolderOpen className="size-4 shrink-0 text-muted-foreground" aria-hidden />
            <Campo rotulo={t('Pasta inicial')} valor={a.pasta} placeholder={t('a última usada neste aparelho')} gravar={(pasta) => void gravar({ agentes: { pasta } }, t('Use o caminho completo da pasta, como C:\\Projetos.'))} />
          </div>
          {achados && a.pasta && !achados.pasta.achou && <Achado ok={false}>{t('Pasta não encontrada neste PC')}</Achado>}
        </div>
      </Linha>
      <div className="grid gap-2">
        <div className="flex items-center gap-2">
          <span className="flex-1 text-sm font-medium">{t('Onde estão os programas')}</span>
          <Button size="sm" variant="outline" onClick={() => void procurar(true)}><RefreshCw />{t('Procurar de novo')}</Button>
        </div>
        {conferido && achados && <p className="text-xs" role="status" style={{ color: achou === PROGRAMAS.length ? 'var(--ok)' : 'var(--espera)' }}>{t('Procurado às {hora}: {n} de {total} encontrados.', { hora: hora(conferido), n: achou, total: PROGRAMAS.length })}</p>}
        {PROGRAMAS.map(([nome, rotulo]) => {
          const p = achados?.[nome]
          return (
            <div key={nome} className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-lg border border-border/70 px-3 py-2">
              <span className="w-28 shrink-0 text-sm">{rotulo}</span>
              {/* vazio: procura sozinho; o que achou aparece de dica */}
              <Campo rotulo={t('Caminho do {programa}', { programa: rotulo })} valor={a.caminhos[nome]} placeholder={p?.sozinho ? p.caminho : t('procura sozinho')} className="min-w-0 flex-1 basis-56"
                gravar={(v) => gravarCaminho(nome, v)} />
              {p && <Achado ok={p.achou}>{p.achou ? t('Encontrado') : t('Não encontrado')}</Achado>}
            </div>
          )
        })}
        <Aviso recado={recado} />
        <Nota>{t('Deixe vazio para a Colmeia procurar sozinha no lugar de sempre e no PATH. O PuTTY só faz falta para abrir servidores.')}</Nota>
      </div>
    </Secao>
  )
}
