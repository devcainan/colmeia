import test from 'node:test'
import assert from 'node:assert/strict'
import { caixaDaImagem, medidaDaImagem } from './medida.mjs'

const png = (w, h) => { const b = Buffer.alloc(33); b.writeUInt32BE(0x89504e47, 0); b.writeUInt32BE(w, 16); b.writeUInt32BE(h, 20); return b }
// cabeçalho JFIF e uma tabela (C4) antes da medida (C2), como num JPEG progressivo
const jpg = (w, h) => Buffer.concat([Buffer.from('ffd8ffe00004aaaaffc40005010203ffc2001108', 'hex'), Buffer.from([h >> 8, h & 255, w >> 8, w & 255]), Buffer.alloc(12)])

test('lê a medida de PNG e JPEG; o que não conhece vira null', () => {
  assert.deepEqual(medidaDaImagem(png(1750, 780)), { w: 1750, h: 780 })
  assert.deepEqual(medidaDaImagem(jpg(1080, 1920)), { w: 1080, h: 1920 })
  for (const b of [Buffer.alloc(0), Buffer.from('RIFF....WEBPVP8 '), Buffer.from('ffd8', 'hex'), jpg(10, 10).subarray(0, 18)]) assert.equal(medidaDaImagem(b), null)
})

test('a caixa segue a proporção da imagem, com a altura limitada', () => {
  assert.deepEqual(caixaDaImagem(png(1750, 780)), { w: 360, h: 160 })
  assert.deepEqual(caixaDaImagem(jpg(1080, 1920)), { w: 360, h: 640 })
  assert.deepEqual(caixaDaImagem(png(390, 9000)), { w: 360, h: 720 })
  assert.deepEqual(caixaDaImagem(Buffer.from('GIF89a')), { w: 360, h: 360 })
})
