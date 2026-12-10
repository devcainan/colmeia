import test from 'node:test'
import assert from 'node:assert/strict'
import { duracao, ehAudio, wavDe } from './audio.ts'

test('wavDe monta WAV 16 kHz mono de 16 bits e corta o que passa de -1 a 1', () => {
  const v = new DataView(wavDe(new Float32Array([0, 1.5, -1, 0.5])))
  const txt = (o: number) => String.fromCharCode(...[0, 1, 2, 3].map((i) => v.getUint8(o + i)))
  assert.equal(txt(0), 'RIFF')
  assert.equal(txt(8), 'WAVE')
  assert.equal(txt(36), 'data')
  assert.equal(v.getUint16(22, true), 1) // mono
  assert.equal(v.getUint32(24, true), 16000)
  assert.equal(v.getUint32(40, true), 8) // 4 amostras de 2 bytes
  assert.deepEqual([0, 1, 2, 3].map((i) => v.getInt16(44 + i * 2, true)), [0, 32767, -32768, 16383])
})

test('ehAudio aceita o ogg do WhatsApp mesmo sem tipo, e recusa imagem', () => {
  assert.equal(ehAudio({ type: '', name: 'WhatsApp Ptt 2026-12-10 at 11.23.23.ogg' }), true)
  assert.equal(ehAudio({ type: 'audio/mpeg', name: 'x.mp3' }), true)
  assert.equal(ehAudio({ type: '', name: 'nota.opus' }), true)
  assert.equal(ehAudio({ type: 'image/png', name: 'print.png' }), false)
})

test('duracao mostra minutos e segundos', () => {
  assert.equal(duracao(42), '0:42')
  assert.equal(duracao(125.4), '2:05')
})
