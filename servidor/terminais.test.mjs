import test from 'node:test'
import assert from 'node:assert/strict'
import path from 'node:path'
import fs from 'node:fs'
import os from 'node:os'
import http from 'node:http'
import net from 'node:net'
import headless from '@xterm/headless'
import serialize from '@xterm/addon-serialize'
import { extrasDoAgente, LIBERADAS, EQUIPE, pedidoColado, promptDoLider, pastaOuReserva, lerSessoesPutty, criar, comandoPutty, ligarWebSocket, telaInteira } from './terminais.mjs'

test('pedidoColado manda ler o arquivo e avisa a pasta trocada e as checklists', () => {
  const p = pedidoColado({ arquivo: 'C:/h/x.md', pastaOriginal: 'D:/nao/existe', pastaUsada: 'C:/Users/TI', checklists: [{ id: 'b1', titulo: 'Deploy' }], lingua: 'pt' })
  assert.match(p, /Leia primeiro C:\/h\/x\.md/)
  assert.match(p, /A pasta original era D:\/nao\/existe/)
  assert.match(p, /Deploy \(id b1\)/)
})

test('pedidoColado sem troca de pasta nem checklists não fala delas', () => {
  const p = pedidoColado({ arquivo: 'a.md', pastaOriginal: 'C:/Users/TI', pastaUsada: 'C:/Users/TI', checklists: [], lingua: 'pt' })
  assert.doesNotMatch(p, /pasta original|checklists/)
})

test('pedidoColado e o líder saem no idioma dos agentes', () => {
  const p = pedidoColado({ arquivo: 'a.md', pastaOriginal: 'D:/nao/existe', pastaUsada: 'C:/x', checklists: [{ id: 'b1', titulo: 'Deploy' }], lingua: 'en' })
  assert.match(p, /First read a\.md/)
  assert.match(p, /The original folder was D:\/nao\/existe/)
  assert.match(p, /Your checklists on the canvas: Deploy \(id b1\)/)
  assert.match(promptDoLider('testar', 'es'), /Escribe en español\.$/)
  assert.match(promptDoLider('testar', 'en'), /Write in English\.$/)
  assert.match(promptDoLider('testar', 'pt'), /Escreva em português\.$/)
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

// ---------- Configurações > Agentes ----------
import { opcoesDoAgente, programa, comoRodar } from './terminais.mjs'

test('modelo e permissões ao abrir, em cada combinação; nunca pula permissões', () => {
  const a = (modeloClaude, modeloCodex = 'padrao') => ({ modeloClaude, modeloCodex })
  assert.deepEqual(opcoesDoAgente('claude', 'default', a('padrao')), [])
  assert.deepEqual(opcoesDoAgente('claude', 'acceptEdits', a('padrao')), ['--permission-mode', 'acceptEdits'])
  for (const m of ['opus', 'sonnet', 'haiku']) {
    assert.deepEqual(opcoesDoAgente('claude', 'default', a(m)), ['--model', m])
    assert.deepEqual(opcoesDoAgente('claude', 'acceptEdits', a(m)), ['--model', m, '--permission-mode', 'acceptEdits'])
  }
  // modo estranho (de um canvas antigo ou de fora) não vira opção do Claude
  assert.deepEqual(opcoesDoAgente('claude', 'bypassPermissions', a('padrao')), [])
  // Codex: só o modelo; "aceitar edições" não tem igual nele e não muda nada
  assert.deepEqual(opcoesDoAgente('codex', 'acceptEdits', a('opus', 'padrao')), [])
  assert.deepEqual(opcoesDoAgente('codex', 'default', a('padrao', '')), [])
  assert.deepEqual(opcoesDoAgente('codex', 'acceptEdits', a('padrao', 'gpt-5.5-codex')), ['-m', 'gpt-5.5-codex'])
  for (const tipo of ['claude', 'codex']) for (const modo of ['default', 'acceptEdits']) {
    const s = opcoesDoAgente(tipo, modo, a('opus', 'x')).join(' ')
    assert.doesNotMatch(s, /dangerously|bypass|full-auto|never/, `${tipo} ${modo}`)
  }
})

test('programa: caminho das Configurações (achado ou não) ou o primeiro que achar sozinho; .js roda pelo node', () => {
  const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'colmeia-prog-'))
  try {
    const js = path.join(pasta, 'codex.js')
    fs.writeFileSync(js, '')
    const exe = path.join(pasta, 'claude.exe')
    fs.writeFileSync(exe, '')
    const vazio = { claude: '', codex: '', plink: '' }
    assert.deepEqual(programa('codex', { ...vazio, codex: js }), { caminho: js, achou: true, sozinho: false })
    const sumiu = path.join(pasta, 'nao', 'plink.exe')
    assert.deepEqual(programa('plink', { ...vazio, plink: sumiu }), { caminho: sumiu, achou: false, sozinho: false })
    assert.deepEqual(comoRodar('codex', { ...vazio, codex: js }), { arquivo: process.execPath, args: [js] })
    assert.deepEqual(comoRodar('claude', { ...vazio, claude: exe }), { arquivo: exe, args: [] })
    // vazio: procura no lugar de sempre e no PATH
    const antes = process.env.PATH
    process.env.PATH = `${path.join(pasta, 'outra')}${path.delimiter}${pasta}`
    try {
      const p = programa('claude', vazio)
      assert.equal(p.sozinho, true)
      const deSempre = path.join(os.homedir(), '.local', 'bin', 'claude.exe')
      assert.equal(p.caminho, fs.existsSync(deSempre) ? deSempre : exe)
      assert.equal(p.achou, true)
    } finally { process.env.PATH = antes }
  } finally { fs.rmSync(pasta, { recursive: true, force: true }) }
})

test('a aba que abre depois recebe o modo e o formato do mouse: sem o formato a roda não chega ao programa', async () => {
  const nova = () => new headless.Terminal({ cols: 80, rows: 24, allowProposedApi: true })
  const escrever = (t, d) => new Promise((ok) => t.write(d, ok))
  for (const [modos, formato] of [['\x1b[?1003h\x1b[?1006h', 'SGR'], ['\x1b[?1003h\x1b[?1016h', 'SGR_PIXELS'], ['', 'DEFAULT']]) {
    const t = { tela: nova(), ser: new serialize.SerializeAddon() }
    t.tela.loadAddon(t.ser)
    await escrever(t.tela, '\x1b[?1049h' + modos)
    const aba = nova()
    await escrever(aba, telaInteira(t))
    assert.equal(aba._core.coreMouseService.activeEncoding, formato)
    assert.equal(aba.modes.mouseTrackingMode, modos ? 'any' : 'none')
  }
})

test('pedido de WebSocket com endereço que não é endereço cai sozinho, sem derrubar a Colmeia', async () => {
  const srv = http.createServer()
  ligarWebSocket(srv, async () => { throw new Error('o banco caiu') })
  await new Promise((ok) => srv.listen(0, '127.0.0.1', ok))
  const cai = (alvo) => new Promise((ok) => {
    const s = net.connect(srv.address().port, '127.0.0.1', () => s.write(`GET ${alvo} HTTP/1.1\r\nHost: x\r\nConnection: Upgrade\r\nUpgrade: websocket\r\n\r\n`))
    s.on('error', () => {}).once('close', () => ok(true)).setTimeout(2000, () => { ok(false); s.destroy() })
  })
  assert.ok(await cai('//'))
  assert.ok(await cai('/api/terminais/nao-existe/ws'))
  srv.close()
})
