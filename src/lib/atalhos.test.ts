import test from 'node:test'
import assert from 'node:assert/strict'
import { PADRAO_ATALHOS, conflitos, mapaDeAtalhos, qualAtalho, teclaDe } from './atalhos.ts'

const tecla = (key: string, code = '', m: { ctrl?: boolean; shift?: boolean; alt?: boolean; meta?: boolean } = {}) =>
  ({ key, code, ctrlKey: !!m.ctrl, shiftKey: !!m.shift, altKey: !!m.alt, metaKey: !!m.meta })

test('teclaDe escreve a tecla do jeito da tela, com a letra pela posição', () => {
  assert.equal(teclaDe(tecla('z', 'KeyZ', { ctrl: true })), 'Ctrl+Z')
  assert.equal(teclaDe(tecla('Z', 'KeyZ', { ctrl: true, shift: true })), 'Ctrl+Shift+Z')
  assert.equal(teclaDe(tecla('z', 'KeyZ', { meta: true })), 'Ctrl+Z') // Cmd do Mac
  assert.equal(teclaDe(tecla(' ', 'Space')), 'Espaço')
  assert.equal(teclaDe(tecla('Tab', 'Tab', { shift: true })), 'Shift+Tab')
  assert.equal(teclaDe(tecla('Delete', 'Delete')), 'Delete')
  assert.equal(teclaDe(tecla('Escape', 'Escape')), 'Esc')
  assert.equal(teclaDe(tecla('я', 'KeyZ', { ctrl: true })), 'Ctrl+Z') // outro layout
  assert.equal(teclaDe(tecla('Shift', 'ShiftLeft', { shift: true })), null)
  assert.equal(teclaDe(tecla('Control', 'ControlLeft', { ctrl: true })), null)
})

test('qualAtalho acha o atalho da tecla no mapa trocado e ignora o que não bate', () => {
  const mapa = mapaDeAtalhos({ desfazer: 'Ctrl+U' })
  assert.equal(qualAtalho(tecla('u', 'KeyU', { ctrl: true }), mapa, ['desfazer', 'refazer']), 'desfazer')
  assert.equal(qualAtalho(tecla('z', 'KeyZ', { ctrl: true }), mapa, ['desfazer', 'refazer']), null)
  assert.equal(qualAtalho(tecla('y', 'KeyY', { ctrl: true }), mapa, ['desfazer', 'refazer', 'refazer2']), 'refazer2')
  assert.equal(qualAtalho(tecla('Shift', 'ShiftLeft', { shift: true }), mapa, ['anterior']), null)
})

test('mapaDeAtalhos não troca atalho fixo nem guarda id desconhecido', () => {
  const mapa = mapaDeAtalhos({ copiar: 'Ctrl+X', qualquer: 'Q', mover: 'M' })
  assert.equal(mapa.copiar, 'Ctrl+C')
  assert.equal(mapa.mover, 'M')
  assert.equal('qualquer' in mapa, false)
})

test('conflitos aponta os dois que usam a mesma tecla; o padrão não tem nenhum', () => {
  assert.equal(conflitos(PADRAO_ATALHOS).size, 0)
  const c = conflitos(mapaDeAtalhos({ texto: 'V' }))
  assert.equal(c.get('texto'), 'mover')
  assert.equal(c.get('mover'), 'texto')
  assert.equal(c.size, 2)
})
