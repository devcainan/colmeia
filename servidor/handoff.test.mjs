import test from 'node:test'
import assert from 'node:assert/strict'
import { comandoHandoff, gerarHandoff, pedidoHandoff, PEDIDO_HANDOFF } from './handoff.mjs'

test('claude: cópia sem ferramentas, sem MCP, sem gravar sessão, mesmo modelo, pedido depois de --', () => {
  const { args } = comandoHandoff({ agente: 'claude', sessao: 'abc', modelo: 'claude-opus-5-5', saida: 'x' })
  for (const a of ['-p', '--fork-session', '--no-session-persistence', '--strict-mcp-config', '--tools=']) assert.ok(args.includes(a), a)
  assert.equal(args[args.indexOf('--resume') + 1], 'abc')
  assert.equal(args[args.indexOf('--model') + 1], 'claude-opus-5-5')
  assert.deepEqual(args.slice(-2), ['--', pedidoHandoff()])
})

test('codex: opções antes de fork, efêmero, só leitura, última mensagem em arquivo', () => {
  const { args } = comandoHandoff({ agente: 'codex', sessao: 'abc', saida: 'C:/t/saida.md' })
  const i = args.indexOf('fork')
  for (const a of ['exec', '--ephemeral', '--skip-git-repo-check']) assert.ok(args.indexOf(a) > -1 && args.indexOf(a) < i, a)
  assert.equal(args[args.indexOf('-s') + 1], 'read-only')
  assert.equal(args[args.indexOf('-o') + 1], 'C:/t/saida.md')
  assert.deepEqual(args.slice(i), ['fork', 'abc', pedidoHandoff()])
})

test('pedir de novo a mesma sessão enquanto gera recebe o mesmo pedido, e não um erro', async () => {
  const x = { sessao: 'sessao-que-nao-existe', agente: 'claude', pasta: process.cwd(), modelo: null }
  const primeiro = gerarHandoff(x)
  const segundo = gerarHandoff(x) // a janela fechada e aberta de novo: espera o mesmo resultado
  assert.equal(segundo, primeiro)
  await primeiro.catch(() => {})
  const depois = gerarHandoff(x)
  assert.notEqual(depois, primeiro) // terminado, um pedido novo roda de novo
  await depois.catch(() => {})
})

test('o pedido de handoff existe nas três línguas e pede a resposta nela', () => {
  assert.match(PEDIDO_HANDOFF.pt, /em português\.$/)
  assert.match(PEDIDO_HANDOFF.en, /in English\.$/)
  assert.match(PEDIDO_HANDOFF.es, /en español\.$/)
})
