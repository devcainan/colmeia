import test from 'node:test'
import assert from 'node:assert/strict'
import path from 'node:path'
import fs from 'node:fs'
import os from 'node:os'
import { extrasDoAgente, LIBERADAS, EQUIPE, pedidoColado, pastaOuReserva, lerSessoesPutty, criar, comandoPutty } from './terminais.mjs'

test('pedidoColado manda ler o arquivo e avisa a pasta trocada e as checklists', () => {
  const p = pedidoColado({ arquivo: 'C:/h/x.md', pastaOriginal: 'D:/nao/existe', pastaUsada: 'C:/Users/TI', checklists: [{ id: 'b1', titulo: 'Deploy' }] })
  assert.match(p, /Leia primeiro C:\/h\/x\.md/)
  assert.match(p, /A pasta original era D:\/nao\/existe/)
  assert.match(p, /Deploy \(id b1\)/)
})

test('pedidoColado sem troca de pasta nem checklists não fala delas', () => {
  const p = pedidoColado({ arquivo: 'a.md', pastaOriginal: 'C:/Users/TI', pastaUsada: 'C:/Users/TI', checklists: [] })
  assert.doesNotMatch(p, /pasta original|checklists/)
})

test('pastaOuReserva cai na reserva e depois na pasta do usuário', () => {
  assert.equal(pastaOuReserva('Z:/nao/existe', process.cwd()), path.resolve(process.cwd()))
  assert.equal(pastaOuReserva('Z:/nao/existe', 'Z:/tambem/nao'), os.homedir())
})

test('claude recebe MCP, regras e ferramentas liberadas, tudo em peças com =', () => {
  const a = extrasDoAgente('claude', 'x')
  const mcp = a.find((s) => s.startsWith('--mcp-config='))
  assert.ok(mcp)
  assert.deepEqual(Object.keys(JSON.parse(mcp.slice('--mcp-config='.length)).mcpServers), ['painel'])
  assert.equal(a[a.indexOf('--append-system-prompt-file') + 1].endsWith('.regras.md'), true)
  const lib = a.find((s) => s.startsWith('--allowedTools='))
  assert.ok(lib.includes(`Bash(node ${EQUIPE}:*)`))
  for (const n of LIBERADAS) assert.ok(lib.includes(`mcp__painel__${n}`))
  assert.ok(!lib.includes('mandar_terminal'))
})

test('codex recebe MCP, ambiente, ferramentas liberadas e as regras por -c, em TOML válido', () => {
  const a = extrasDoAgente('codex', 'linha 1\n"aspas"')
  assert.deepEqual(a.filter((s) => s === '-c').length, 5)
  assert.ok(a.includes(`developer_instructions=${JSON.stringify('linha 1\n"aspas"')}`))
  assert.ok(a.some((s) => s.startsWith('mcp_servers.painel.args=[') && s.includes('mcp.mjs')))
  // o Codex não passa o ambiente ao MCP: sem isto ele não sabe de qual terminal é nem em que porta está a Colmeia
  assert.ok(a.some((s) => s.startsWith('mcp_servers.painel.env_vars=') && s.includes('"PAINEL_TERMINAL"') && s.includes('"PAINEL_PORTA"')))
  const fer = a.find((s) => s.startsWith('mcp_servers.painel.tools='))
  for (const n of LIBERADAS) assert.ok(fer.includes(`${n}={approval_mode="approve"}`))
  assert.ok(!fer.includes('mandar_terminal'))
})

test('lerSessoesPutty tira os nomes do reg query, decodifica %XX e pula o Default Settings', () => {
  const saida = [
    '',
    'HKEY_CURRENT_USER\\Software\\SimonTatham\\PuTTY\\Sessions\\Default%20Settings',
    'HKEY_CURRENT_USER\\Software\\SimonTatham\\PuTTY\\Sessions\\Producao',
    'HKEY_CURRENT_USER\\Software\\SimonTatham\\PuTTY\\Sessions\\Meu%20Servidor',
    '',
  ].join('\r\n')
  assert.deepEqual(lerSessoesPutty(saida), ['Producao', 'Meu Servidor'])
  assert.deepEqual(lerSessoesPutty('ERRO: O sistema não pôde localizar a chave'), [])
})

test('terminal PuTTY só abre sessão salva: nome que não existe (ou parece opção do plink) é recusado', () => {
  assert.throws(() => criar({ tipo: 'putty', putty: '-proxycmd calc', cwd: os.homedir() }), /sessão do PuTTY não encontrada/)
  assert.throws(() => criar({ tipo: 'putty', cwd: os.homedir() }), /sessão do PuTTY não encontrada/)
})

test('PuTTY abre o plink com o console em UTF-8, e o nome da sessão vai só pelo ambiente', () => {
  const c = comandoPutty('Loja & calc')
  assert.equal(c.arquivo, 'cmd.exe')
  assert.match(c.args, /chcp 65001/) // sem isso o console lê os bytes do servidor na página 850: "Esta├º├Áes"
  assert.ok(!c.args.includes('Loja'), 'nome da sessão na linha de comando do cmd viraria comando com o &')
  assert.equal(c.env.PUTTY_SESSAO, 'Loja & calc')
  assert.match(c.env.PLINK_EXE, /plink\.exe$/i)
  assert.ok(!c.args.includes(' -i '), 'sem acesso guardado, o plink pede login e senha como sempre')
})

test('com acesso guardado, o PuTTY entra com a chave e o login, que também vão só pelo ambiente', () => {
  const c = comandoPutty('Loja', { usuario: 'ana & calc', chave: 'C:/x/colmeia.ppk' })
  assert.match(c.args, /-l "!PUTTY_USUARIO!" -i "!PUTTY_CHAVE!" -no-antispoof/) // sem ele, para em "Press Return to begin session"
  assert.ok(!c.args.includes('ana') && !c.args.includes('colmeia.ppk'))
  assert.equal(c.env.PUTTY_USUARIO, 'ana & calc')
  assert.equal(c.env.PUTTY_CHAVE, 'C:/x/colmeia.ppk')
})


test('claude ganha o status line dos limites só quando a pessoa não tem um', () => {
  const antes = { USERPROFILE: process.env.USERPROFILE, HOME: process.env.HOME }
  const casa = fs.mkdtempSync(path.join(os.tmpdir(), 'colmeia-casa-'))
  process.env.USERPROFILE = process.env.HOME = casa
  try {
    const sem = extrasDoAgente('claude', 'x').find((s) => s.startsWith('--settings='))
    assert.ok(JSON.parse(sem.slice('--settings='.length)).statusLine.command.includes('status-plano.mjs'))
    fs.mkdirSync(path.join(casa, '.claude'))
    fs.writeFileSync(path.join(casa, '.claude', 'settings.json'), JSON.stringify({ statusLine: { type: 'command', command: 'meu' } }))
    assert.equal(extrasDoAgente('claude', 'x').some((s) => s.startsWith('--settings=')), false)
  } finally {
    Object.assign(process.env, antes)
    fs.rmSync(casa, { recursive: true, force: true })
  }
})
