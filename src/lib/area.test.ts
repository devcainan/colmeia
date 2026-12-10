import test from 'node:test'
import assert from 'node:assert/strict'
import { lerArea, montarArea, type ItemArea } from './area.ts'

const nota: ItemArea = { tipo: 'bloco', bloco: { tipo: 'nota', titulo: 'Nota', texto: 'oi', itens: [], abas: [{ id: '1', titulo: 'A', texto: 'oi' }], cor: '#4ade80' }, x: 100, y: 200, w: 300, h: 200 }
const sessao: ItemArea = { tipo: 'sessao', agente: 'claude', titulo: 'Deploy', pasta: 'C:/x', handoff: '# Objetivo', x: 150, y: 260 }
const imagem: ItemArea = { tipo: 'forma', forma: { tipo: 'imagem', cor: '', texto: '' }, arquivo: 'data:image/png;base64,AAAA', x: 400, y: 300, w: 640, h: 480 }
const cronometro: ItemArea = { tipo: 'widget', widget: { tipo: 'cronometro', titulo: 'Tempo', config: { inicio: null, acumulado: 0 } }, x: 120, y: 900 }

test('montarArea deixa as posições relativas ao canto do grupo', () => {
  const a = montarArea([nota, sessao], [])
  assert.equal(a.colmeia, 'canvas')
  assert.equal(a.versao, 1)
  assert.deepEqual(a.itens.map((i) => [i.x, i.y]), [[0, 0], [50, 60]])
})

test('lerArea devolve a cópia igual à montada', () => {
  const a = montarArea([nota, sessao, imagem, cronometro], [[0, 1]])
  assert.deepEqual(lerArea(JSON.stringify(a)), a)
})

test('texto comum e JSON de outra coisa não são cópia da Colmeia', () => {
  assert.equal(lerArea('olá'), null)
  assert.equal(lerArea('{"a":1}'), null)
  assert.equal(lerArea('[1,2]'), null)
})

test('versão mais nova avisa', () => {
  assert.equal(lerArea(JSON.stringify({ ...montarArea([nota], []), versao: 2 })), 'nova')
})

test('sessão inválida recusa a cópia inteira', () => {
  const { handoff: _, ...semHandoff } = sessao as Extract<ItemArea, { tipo: 'sessao' }>
  assert.equal(lerArea(JSON.stringify(montarArea([nota, semHandoff as ItemArea], []))), null)
  assert.equal(lerArea(JSON.stringify(montarArea([{ ...sessao, agente: 'shell' } as unknown as ItemArea], []))), null)
  assert.equal(lerArea(JSON.stringify(montarArea([{ ...sessao, handoff: 'x'.repeat(200001) }], []))), null)
})

test('item de tipo desconhecido recusa a cópia inteira', () => {
  assert.equal(lerArea(JSON.stringify(montarArea([nota, { tipo: 'foguete', x: 0, y: 0 } as unknown as ItemArea], []))), null)
})

test('ligações fora da lista ou de um item com ele mesmo saem', () => {
  const a = lerArea(JSON.stringify(montarArea([nota, sessao], [[0, 5], [1, 0], [0, 0]])))
  assert.ok(a && a !== 'nova')
  assert.deepEqual(a.ligacoes, [[1, 0]])
})
