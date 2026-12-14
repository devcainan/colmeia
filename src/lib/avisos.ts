// Avisos de quando um agente para esperando você: o que mudou entre dois retratos do SSE vira aviso uma vez só.
import { t } from './idioma.ts'
import type { Retrato } from './tipos.ts'

export type Motivo = 'permissao' | 'pergunta' | 'validar' | 'terminou' | 'handoff'
export interface Aviso { chave: string; motivo: Motivo; titulo: string; texto: string; sessao: string | null }

export interface PrefAvisos {
  notificacao: boolean
  quando: Record<Motivo, boolean>
  som: 'nenhum' | 'curto' | 'dois'
  titulo: boolean
  soFundo: boolean
  silencio: boolean
  de: string
  ate: string
}
export const PREF_AVISOS = 'avisos'
export const PADRAO_AVISOS: PrefAvisos = {
  notificacao: true, quando: { permissao: true, pergunta: true, validar: true, terminou: false, handoff: false },
  som: 'curto', titulo: true, soFundo: true, silencio: false, de: '22:00', ate: '07:00',
}
/** O que foi gravado por cima do padrão (campo novo de uma versão futura cai no padrão). */
export const comPadrao = (p: Partial<PrefAvisos>): PrefAvisos => ({ ...PADRAO_AVISOS, ...p, quando: { ...PADRAO_AVISOS.quando, ...p.quando } })

type Quadro = Pick<Retrato, 'sessoes' | 'canvas'>
const AGENTE: Record<string, string> = { claude: 'Claude', codex: 'Codex' }
// a mesma regra de statusDaTarefa (formato.ts)
const aValidar = (x: { titulo: string; status: string }) => x.status !== 'completed' && /^\s*\[validar\]/i.test(x.titulo)
const pasta = (cwd: string) => cwd.split(/[\\/]/).filter(Boolean).pop() || cwd

/** O que espera você agora, por chave: pedido de permissão, pergunta e tarefa [validar]. */
function esperas(d: Quadro): Map<string, Aviso> {
  const m = new Map<string, Aviso>()
  for (const s of d.sessoes) {
    if (s.status === 'fechada') continue
    const onde = `${s.projeto} · ${s.titulo || s.nome || s.id.slice(0, 8)}`
    if (s.esperando) {
      const permissao = /permiss/i.test(s.esperando)
      m.set(`espera:${s.id}`, { chave: `espera:${s.id}`, motivo: permissao ? 'permissao' : 'pergunta', sessao: s.id, texto: onde,
        titulo: permissao ? t('{agente} pede permissão', { agente: AGENTE[s.agente] }) : t('{agente} fez uma pergunta', { agente: AGENTE[s.agente] }) })
    }
    for (const x of s.checklist) {
      if (!aValidar(x)) continue
      const chave = `validar:${s.id}:${x.id}`
      m.set(chave, { chave, motivo: 'validar', sessao: s.id, titulo: t('Tarefa para validar'), texto: `${x.titulo.replace(/^\s*\[validar\]\s*/i, '')} · ${s.projeto}` })
    }
  }
  // terminal de agente do canvas com o pedido de permissão na tela (o servidor marca "aguardando")
  for (const term of d.canvas?.terminais ?? []) {
    if (!term.vivo || term.status !== 'aguardando' || !AGENTE[term.tipo]) continue
    const chave = `espera:${term.sessao ?? term.id}`
    m.set(chave, { chave, motivo: 'permissao', sessao: term.sessao, titulo: t('{agente} pede permissão', { agente: AGENTE[term.tipo] }), texto: `${pasta(term.cwd)} · ${term.titulo || AGENTE[term.tipo]}` })
  }
  return m
}

/** Avisos novos de um retrato para o seguinte. Sem retrato anterior (página abrindo), nada: só avisa o que muda. */
export function novosAvisos(antes: Quadro | null, agora: Quadro): Aviso[] {
  if (!antes) return []
  const velhas = esperas(antes)
  const atuais = esperas(agora)
  const out = [...atuais.values()].filter((a) => !velhas.has(a.chave))
  // terminou: sessão principal que trabalhava e parou sem ficar esperando você
  const trabalhava = new Set(antes.sessoes.filter((s) => s.status === 'trabalhando').map((s) => s.id))
  for (const s of agora.sessoes) {
    if (s.papel !== 'principal' || s.status !== 'parada' || !trabalhava.has(s.id) || atuais.has(`espera:${s.id}`)) continue
    out.push({ chave: `terminou:${s.id}`, motivo: 'terminou', sessao: s.id, titulo: t('{agente} terminou', { agente: AGENTE[s.agente] }), texto: `${s.projeto} · ${s.titulo || s.nome || s.id.slice(0, 8)}` })
  }
  // passagem de contexto: o terminal abriu o chat seguinte
  const chat = new Map((antes.canvas?.terminais ?? []).map((t) => [t.id, t.chat]))
  for (const term of agora.canvas?.terminais ?? []) {
    if (term.chat <= (chat.get(term.id) ?? term.chat)) continue
    out.push({ chave: `handoff:${term.id}:${term.chat}`, motivo: 'handoff', sessao: term.sessao, titulo: t('{agente} passou para um chat novo', { agente: AGENTE[term.tipo] || t('Agente') }), texto: `${pasta(term.cwd)} · ${term.titulo || `chat ${term.chat}`}` })
  }
  return out
}

const minutos = (hhmm: string) => { const [h, m] = hhmm.split(':').map(Number); return (h || 0) * 60 + (m || 0) }

/** Agora (em minutos do dia) cai no silêncio de "de" até "ate"? Vale também quando passa da meia-noite (22:00 às 07:00). */
export function emSilencio(agora: number, de: string, ate: string) {
  const a = minutos(de)
  const b = minutos(ate)
  if (a === b) return false
  return a < b ? agora >= a && agora < b : agora >= a || agora < b
}
