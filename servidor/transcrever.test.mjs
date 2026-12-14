import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import http from 'node:http'
import crypto from 'node:crypto'

// pasta temporária no lugar da %LOCALAPPDATA%\Colmeia\whisper de verdade (a que a Colmeia usa não é tocada)
const DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'colmeia-whisper-'))
process.env.COLMEIA_WHISPER = DIR
const W = await import('./transcrever.mjs')
test.after(() => fs.rmSync(DIR, { recursive: true, force: true }))

test('usa a pasta da variável COLMEIA_WHISPER', () => assert.equal(W.DIR, DIR))

test('download só vira arquivo se o sha256 bater; senão nada fica no disco', async () => {
  const bytes = crypto.randomBytes(200_000)
  const srv = http.createServer((req, res) => res.end(bytes))
  await new Promise((ok) => srv.listen(0, '127.0.0.1', ok))
  const url = `http://127.0.0.1:${srv.address().port}/m.bin`
  try {
    const certo = path.join(DIR, 'certo.bin')
    await W.baixar({ url, sha256: crypto.createHash('sha256').update(bytes).digest('hex') }, certo)
    assert.ok(fs.readFileSync(certo).equals(bytes))
    const errado = path.join(DIR, 'errado.bin')
    await assert.rejects(W.baixar({ url, sha256: '0'.repeat(64) }, errado), /diferente do esperado/)
    assert.ok(!fs.existsSync(errado) && !fs.existsSync(`${errado}.parte`))
  } finally {
    srv.close()
    for (const f of ['certo.bin', 'errado.bin']) fs.rmSync(path.join(DIR, f), { force: true })
  }
})

test('cada modelo tem o sha256 oficial e o tamanho', () => {
  assert.deepEqual(Object.keys(W.MODELOS), ['rapido', 'equilibrado', 'preciso'])
  for (const m of Object.values(W.MODELOS)) { assert.match(m.sha256, /^[0-9a-f]{64}$/); assert.ok(m.bytes > 1e8) }
  assert.equal(W.MODELOS.preciso.arquivo, 'ggml-large-v3-turbo-q5_0.bin') // o de sempre
})

test('estado mostra o que está baixado e quanto ocupa; apagar tira só o que a Colmeia baixa', async () => {
  assert.equal(W.DIR, DIR, 'nunca apagar a pasta de verdade')
  let e = W.estadoTranscritor()
  assert.equal(e.programa, false)
  assert.equal(e.ocupado, 0)
  assert.ok(Object.values(e.modelos).every((m) => !m.baixado))

  fs.mkdirSync(path.join(DIR, 'bin', 'Release'), { recursive: true })
  fs.writeFileSync(path.join(DIR, 'bin', 'Release', 'whisper-cli.exe'), 'x'.repeat(10))
  fs.writeFileSync(path.join(DIR, 'ggml-base.bin'), 'x'.repeat(5))
  fs.writeFileSync(path.join(DIR, 'meu.txt'), 'não é da Colmeia')
  e = W.estadoTranscritor()
  assert.equal(e.programa, true)
  assert.equal(e.modelos.rapido.baixado, true)
  assert.equal(e.modelos.preciso.baixado, false)
  assert.equal(e.ocupado, 15)

  e = await W.apagarTranscritor()
  assert.equal(e.programa, false)
  assert.equal(e.ocupado, 0)
  assert.ok(fs.existsSync(path.join(DIR, 'meu.txt')), 'arquivo de fora fica')
  fs.rmSync(path.join(DIR, 'meu.txt'))
  await W.apagarTranscritor()
  assert.ok(!fs.existsSync(DIR), 'pasta vazia sai junto')
  fs.mkdirSync(DIR)
})
