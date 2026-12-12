// Excluir sessão: apaga só o que é da sessão (conversa, subagentes, pastas com o id) e recusa sessão aberta.
// Roda numa pasta de usuário falsa; a plataforma vira "linux" para apagar direto em vez de mandar à Lixeira de verdade.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

const casa = fs.mkdtempSync(path.join(os.tmpdir(), 'colmeia-excluir-'))
process.env.USERPROFILE = casa
process.env.HOME = casa
Object.defineProperty(process, 'platform', { value: 'linux' })

const ID = '11111111-1111-1111-1111-111111111111'
const OUTRA = '22222222-2222-2222-2222-222222222222'
const ABERTA = '33333333-3333-3333-3333-333333333333'
const claude = path.join(casa, '.claude')
const proj = path.join(claude, 'projects', 'C--projeto-teste')
const escrever = (p, txt = '') => { fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, txt) }
const linha = (id) => JSON.stringify({ type: 'user', sessionId: id, timestamp: new Date().toISOString(), cwd: 'C:/projeto-teste', message: { role: 'user', content: 'oi' } }) + '\n'

for (const id of [ID, OUTRA, ABERTA]) escrever(path.join(proj, `${id}.jsonl`), linha(id))
escrever(path.join(proj, ID, 'subagents', 'agent-a1.jsonl'), linha(ID))
escrever(path.join(proj, ID, 'subagents', 'agent-a1.meta.json'), JSON.stringify({ description: 'sub', finished: true }))
escrever(path.join(proj, ID, 'tool-results', 'x.txt'), 'resultado')
escrever(path.join(claude, 'file-history', ID, 'a@v1'), 'versão')
escrever(path.join(claude, 'session-env', ID, 'env'), '')
escrever(path.join(claude, 'file-history', OUTRA, 'b@v1'), 'versão')
// aberta: o pid deste processo está vivo
escrever(path.join(claude, 'sessions', `${process.pid}.json`), JSON.stringify({ sessionId: ABERTA, pid: process.pid, status: 'idle' }))

const L = await import('./leitor.mjs')
L.varrer()

test('apaga a sessão, os subagentes e as pastas dela, e tira do painel', async () => {
  assert.ok(L.historico().some((s) => s.id === ID))
  const r = await L.excluirSessao(ID)
  assert.equal(r.ok, true)
  for (const p of [path.join(proj, `${ID}.jsonl`), path.join(proj, ID), path.join(claude, 'file-history', ID), path.join(claude, 'session-env', ID)])
    assert.equal(fs.existsSync(p), false, `devia ter apagado ${p}`)
  assert.ok(!L.historico().some((s) => s.id === ID))
  assert.equal(L.detalhe(`${ID}:agent-a1`), null, 'o subagente sai junto')
  L.varrer() // não volta na próxima varredura
  assert.ok(!L.historico().some((s) => s.id === ID))
})

test('não encosta em outra sessão', () => {
  assert.ok(fs.existsSync(path.join(proj, `${OUTRA}.jsonl`)))
  assert.ok(fs.existsSync(path.join(claude, 'file-history', OUTRA)))
  assert.ok(L.historico().some((s) => s.id === OUTRA))
})

test('recusa sessão aberta e id que não existe', async () => {
  await assert.rejects(L.excluirSessao(ABERTA), /aberta/)
  assert.ok(fs.existsSync(path.join(proj, `${ABERTA}.jsonl`)))
  await assert.rejects(L.excluirSessao('nao-existe'), /não encontrada/)
  await assert.rejects(L.excluirSessao(`${OUTRA}:agent-x`), /não encontrada/)
})

test.after(() => fs.rmSync(casa, { recursive: true, force: true }))
