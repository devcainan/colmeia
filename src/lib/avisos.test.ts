import test from 'node:test'
import assert from 'node:assert/strict'
import { comPadrao, emSilencio, novosAvisos } from './avisos.ts'
import type { Retrato, Sessao, Terminal } from './tipos.ts'

const sessao = (id: string, m: Partial<Sessao> = {}) =>
  ({ id, agente: 'claude', papel: 'principal', projeto: 'loja', titulo: 'Frete', nome: null, status: 'trabalhando', checklist: [], esperando: null, ...m }) as Sessao
const terminal = (id: string, m: Partial<Terminal> = {}) =>
  ({ id, tipo: 'claude', titulo: null, cwd: 'C:\\x\\loja', vivo: true, status: 'trabalhando', sessao: null, chat: 1, ...m }) as Terminal
const quadro = (sessoes: Sessao[], terminais: Terminal[] = []) => ({ sessoes, canvas: { terminais } }) as unknown as Pick<Retrato, 'sessoes' | 'canvas'>
const motivos = (a: ReturnType<typeof novosAvisos>) => a.map((x) => x.motivo)

test('a página abrindo não avisa nada: só o que muda depois', () => {
  assert.deepEqual(novosAvisos(null, quadro([sessao('a', { esperando: 'permission: Bash' })])), [])
})

test('pedido de permissão e pergunta avisam uma vez, não a cada retrato', () => {
  const antes = quadro([sessao('a'), sessao('b')])
  const agora = quadro([sessao('a', { status: 'parada', esperando: 'permission: Bash' }), sessao('b', { status: 'parada', esperando: 'dialog open' })])
  assert.deepEqual(motivos(novosAvisos(antes, agora)), ['permissao', 'pergunta'])
  assert.deepEqual(novosAvisos(agora, agora), []) // o mesmo estado no retrato seguinte
})

test('terminal do canvas aguardando vira permissão; a sessão dele não conta como terminou', () => {
  const t = terminal('t1', { sessao: 'a' })
  const antes = quadro([sessao('a')], [t])
  const agora = quadro([sessao('a', { status: 'parada' })], [{ ...t, status: 'aguardando' }])
  assert.deepEqual(motivos(novosAvisos(antes, agora)), ['permissao'])
})

test('tarefa [validar] nova avisa; a que já estava não', () => {
  const v1 = { id: '1', titulo: '[validar] Conferir o frete', status: 'in_progress', mudou: 0 }
  const v2 = { id: '2', titulo: '[validar] Ver o print', status: 'pending', mudou: 0 }
  const a = novosAvisos(quadro([sessao('a', { checklist: [v1] })]), quadro([sessao('a', { checklist: [v1, v2, { ...v1, id: '3', status: 'completed' }] })]))
  assert.equal(a.length, 1)
  assert.equal(a[0].motivo, 'validar')
  assert.match(a[0].texto, /^Ver o print/)
})

test('terminou: principal que trabalhava e parou; subagente e sessão fechada não', () => {
  const antes = quadro([sessao('a'), sessao('s', { papel: 'subagente' }), sessao('c')])
  const agora = quadro([sessao('a', { status: 'parada' }), sessao('s', { papel: 'subagente', status: 'parada' }), sessao('c', { status: 'fechada' })])
  assert.deepEqual(novosAvisos(antes, agora).map((x) => [x.motivo, x.sessao]), [['terminou', 'a']])
})

test('passagem de contexto: o chat do terminal sobe; terminal novo não avisa', () => {
  const antes = quadro([], [terminal('t1', { chat: 1 })])
  const agora = quadro([], [terminal('t1', { chat: 2 }), terminal('t2', { chat: 3 })])
  assert.deepEqual(motivos(novosAvisos(antes, agora)), ['handoff'])
})

test('emSilencio vale dentro do horário, inclusive virando a meia-noite', () => {
  const h = (hh: number, mm = 0) => hh * 60 + mm
  assert.equal(emSilencio(h(23), '22:00', '07:00'), true)
  assert.equal(emSilencio(h(3), '22:00', '07:00'), true)
  assert.equal(emSilencio(h(7), '22:00', '07:00'), false)
  assert.equal(emSilencio(h(12), '22:00', '07:00'), false)
  assert.equal(emSilencio(h(22), '22:00', '07:00'), true)
  assert.equal(emSilencio(h(13), '12:00', '14:00'), true)
  assert.equal(emSilencio(h(14), '12:00', '14:00'), false)
  assert.equal(emSilencio(h(10), '10:00', '10:00'), false) // de = até: sem silêncio
})

test('comPadrao completa o que falta com o padrão', () => {
  const p = comPadrao({ som: 'dois', quando: { terminou: true } as never })
  assert.equal(p.som, 'dois')
  assert.equal(p.quando.terminou, true)
  assert.equal(p.quando.permissao, true)
  assert.equal(p.titulo, true)
})
