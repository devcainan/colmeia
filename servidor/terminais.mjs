// Terminais de verdade para o canvas: Claude, Codex ou PowerShell numa pasta, ligados ao navegador
// por WebSocket. É também a base do líder: ele abre trabalhadores, espera, lê a tela e manda mensagem
// pelo equipe.mjs. Passagem de contexto: Claude com contexto grande escreve um .md e volta num chat novo.
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import crypto from 'node:crypto'
import { fileURLToPath } from 'node:url'
import { execFile, execFileSync } from 'node:child_process'
import { cicloWidgets, ligarWidgets, listaWidgets, widgetExiste } from './widgets.mjs'
import { acessoDe, chaveDoPc, comandoInstalar, guardarAcesso, testarAcesso, usuarioDaTela } from './putty-acesso.mjs'
import { ajustes, aoMudarAjustes, linguaDosAgentes, naLingua } from './ajustes.mjs'
import pty from 'node-pty'
import headless from '@xterm/headless'
import serialize from '@xterm/addon-serialize'
import { WebSocketServer } from 'ws'

const DIR = path.dirname(fileURLToPath(import.meta.url))
const ARQ_CANVAS = path.join(DIR, '..', '.canvas.json')
export const DIR_IMAGENS = path.join(DIR, '..', '.canvas-imagens')
const DIR_HANDOFF = path.join(os.homedir(), '.painel-agentes', 'handoffs')
export const EQUIPE = path.join(DIR, 'equipe.mjs').replace(/\\/g, '/')
// junto do .canvas.json: a Colmeia de teste (outra pasta) não pisa nas regras da de verdade
const ARQ_REGRAS = path.join(DIR, '..', '.regras.md')
const MCP = path.join(DIR, 'mcp.mjs').replace(/\\/g, '/')
const STATUS = path.join(DIR, 'status-plano.mjs').replace(/\\/g, '/')
// o --settings passa por cima do status line da pessoa: o nosso (que lê os limites do plano) só entra quando ela não tem um
function temStatusLine() {
  try { return !!JSON.parse(fs.readFileSync(path.join(os.homedir(), '.claude', 'settings.json'), 'utf8')).statusLine } catch { return false }
}
// regras padrão no idioma dos agentes (Configurações > Idioma); as que a pessoa escreveu não se traduzem
const REGRAS = Object.fromEntries(['pt', 'en', 'es'].map((l) => [l, fs.readFileSync(path.join(DIR, l === 'pt' ? 'regras-padrao.md' : `regras-padrao.${l}.md`), 'utf8')]))
export const regrasPadrao = () => REGRAS[linguaDosAgentes()] ?? REGRAS.pt
export const ehRegraPadrao = (texto) => Object.values(REGRAS).includes(texto)
// ferramentas do painel que só mexem no canvas: sem pedir permissão. As que mexem em outros terminais continuam pedindo.
export const LIBERADAS = ['criar_nota', 'editar_nota', 'criar_checklist', 'adicionar_itens', 'marcar_item', 'ver_canvas', 'ver_imagens', 'abrir_git', 'abrir_pagina', 'mostrar_video']

// ---------- Programas, modelo e permissões (Configurações > Agentes) ----------

// caminho vazio nas Configurações: o lugar de sempre e depois o PATH
const noPath = (nome) => (process.env.PATH || '').split(path.delimiter).filter(Boolean).map((d) => path.join(d, nome))
const LUGARES = {
  claude: () => [path.join(os.homedir(), '.local', 'bin', 'claude.exe'), ...noPath('claude.exe')],
  codex: () => [path.join(process.env.APPDATA || '', 'npm', 'node_modules', '@openai', 'codex', 'bin', 'codex.js'), ...noPath('codex.exe')],
  plink: () => [path.join(process.env.ProgramFiles || 'C:/Program Files', 'PuTTY', 'plink.exe'), ...noPath('plink.exe')],
}
const existe = (f, tipo) => { try { return fs.statSync(f)[tipo]() } catch { return false } }

/** Claude, Codex ou plink: o caminho das Configurações ou, vazio, o primeiro que achar sozinho (procura a cada chamada). */
export function programa(nome, caminhos = ajustes().agentes.caminhos) {
  const lista = caminhos[nome] ? [caminhos[nome]] : LUGARES[nome]()
  const achado = lista.find((f) => existe(f, 'isFile'))
  return { caminho: achado || lista[0], achou: !!achado, sozinho: !caminhos[nome] }
}

/** Programa e o começo dos argumentos: .js roda pelo node deste servidor. */
export function comoRodar(nome, caminhos) {
  const { caminho } = programa(nome, caminhos)
  return /\.js$/i.test(caminho) ? { arquivo: process.execPath, args: [caminho] } : { arquivo: caminho, args: [] }
}

/** O que a aba Agentes mostra: cada programa e a pasta inicial, conferidos agora. */
export function programas() {
  const { pasta } = ajustes().agentes
  return { claude: programa('claude'), codex: programa('codex'), plink: programa('plink'), pasta: { caminho: pasta, achou: !pasta || existe(pasta, 'isDirectory') } }
}

/** Modelo e permissões ao abrir. Pular permissões nunca: só "aceitar edições", e só no Claude (o Codex não tem igual). */
export function opcoesDoAgente(tipo, modo, a = ajustes().agentes) {
  if (tipo === 'codex') return a.modeloCodex && a.modeloCodex !== 'padrao' ? ['-m', a.modeloCodex] : []
  return [...(a.modeloClaude !== 'padrao' ? ['--model', a.modeloClaude] : []), ...(modo === 'acceptEdits' ? ['--permission-mode', 'acceptEdits'] : [])]
}

/** Nomes das sessões salvas no PuTTY, a partir da saída do reg query (o PuTTY grava espaço e símbolos como %XX). */
export function lerSessoesPutty(saida) {
  return String(saida).split(/\r?\n/)
    .map((l) => /\\PuTTY\\Sessions\\(.+)$/.exec(l.trim())?.[1])
    .filter(Boolean)
    .map((n) => { try { return decodeURIComponent(n) } catch { return n } })
    .filter((n) => n !== 'Default Settings')
}

export function sessoesPutty() {
  try {
    return lerSessoesPutty(execFileSync('reg', ['query', 'HKCU\\Software\\SimonTatham\\PuTTY\\Sessions'], { encoding: 'utf8', windowsHide: true, timeout: 5000, stdio: ['ignore', 'pipe', 'ignore'] }))
  } catch { return [] } // sem PuTTY ou sem sessão salva
}

/** Atalho na Área de Trabalho que abre a Colmeia com um Claude e o PuTTY da sessão (abrir.vbs). Devolve o arquivo. */
export function criarAtalho(sessao) {
  if (!sessoesPutty().includes(sessao)) throw new Error('sessão do PuTTY não encontrada')
  if (sessao.includes('"')) throw new Error('nome de sessão com aspas não cabe num atalho')
  // os valores vão pelo ambiente: o nome da sessão nunca vira código do PowerShell
  const script = [
    "$n = $env:COLMEIA_SESSAO -replace '[\\\\/:*?\"<>|]', '-'",
    "$l = Join-Path ([Environment]::GetFolderPath('Desktop')) \"Colmeia - Servidor $n.lnk\"",
    '$s = (New-Object -ComObject WScript.Shell).CreateShortcut($l)',
    "$s.TargetPath = Join-Path $env:WINDIR 'System32\\wscript.exe'",
    "$s.Arguments = '\"' + $env:COLMEIA_VBS + '\" \"' + $env:COLMEIA_SESSAO + '\"'",
    '$s.WorkingDirectory = $env:COLMEIA_PASTA',
    "if (Test-Path $env:COLMEIA_ICONE) { $s.IconLocation = $env:COLMEIA_ICONE + ',0' }",
    "$s.Description = 'Abre a Colmeia com um Claude e o PuTTY ' + $env:COLMEIA_SESSAO + ' ligados'",
    '$s.Save()', '$l',
  ].join('; ')
  const pasta = path.join(DIR, '..')
  const env = { ...process.env, COLMEIA_SESSAO: sessao, COLMEIA_VBS: path.join(pasta, 'abrir.vbs'), COLMEIA_PASTA: pasta, COLMEIA_ICONE: path.join(path.dirname(programa('plink').caminho), 'putty.exe') }
  // -EncodedCommand: as aspas do script não passam pela linha de comando do Windows
  const codificado = Buffer.from(script, 'utf16le').toString('base64')
  return { arquivo: execFileSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-EncodedCommand', codificado], { env, encoding: 'utf8', windowsHide: true, timeout: 20000, stdio: ['ignore', 'pipe', 'ignore'] }).trim() }
}

// O que a sessão que subiu o painel deixou no ambiente e não pode vazar para os terminais
export const HERDADAS = /^(CLAUDECODE|CLAUDE_PID|CLAUDE_CODE_(CHILD_SESSION|ENTRYPOINT|MESSAGING_SOCKET|MESSAGING_TOKEN|SESSION_ATTENDED|SESSION_ID|SSE_PORT))$/

/**
 * MCP painel e regras para toda sessão que a Colmeia abre, sem depender do cadastro do PC. No Claude as regras vão
 * por arquivo (linha de comando do Windows corta em ~32 mil); tudo com '=' numa peça só, senão a opção engole o prompt.
 */
export function extrasDoAgente(tipo, regras) {
  if (tipo === 'codex') {
    // o Codex não passa o ambiente ao MCP: env_vars leva o terminal dono, a porta e a chave da Colmeia
    const ambiente = ['PAINEL_TERMINAL', 'COLMEIA_DONO', 'PAINEL_PORTA', 'PAINEL_CHAVE']
    return ['-c', `mcp_servers.painel.command=${JSON.stringify(process.execPath)}`, '-c', `mcp_servers.painel.args=${JSON.stringify([MCP])}`,
      '-c', `mcp_servers.painel.env_vars=${JSON.stringify(ambiente)}`,
      '-c', `mcp_servers.painel.tools={${LIBERADAS.map((n) => `${n}={approval_mode="approve"}`).join(',')}}`,
      '-c', `developer_instructions=${JSON.stringify(regras)}`]
  }
  return [
    `--mcp-config=${JSON.stringify({ mcpServers: { painel: { command: process.execPath, args: [MCP] } } })}`,
    '--append-system-prompt-file', ARQ_REGRAS,
    `--allowedTools=${[`Bash(node ${EQUIPE}:*)`, ...LIBERADAS.map((n) => `mcp__painel__${n}`)].join(',')}`,
    ...(temStatusLine() ? [] : [`--settings=${JSON.stringify({ statusLine: { type: 'command', command: `"${process.execPath.replace(/\\/g, '/')}" "${STATUS}"` } })}`]),
  ]
}

export function regrasAtuais() { return canvas.regras ?? regrasPadrao() }

function gravarRegras() { fs.writeFileSync(ARQ_REGRAS, regrasAtuais()) }
// trocou o idioma dos agentes: o arquivo do --append-system-prompt-file passa a ter as regras padrão no novo
aoMudarAjustes((novo, antes) => { if (linguaDosAgentes(novo) !== linguaDosAgentes(antes)) gravarRegras() })

/** null, vazio ou igual ao padrão volta ao padrão. Vale para as sessões abertas depois. */
export function salvarRegras(texto) {
  const t = texto == null ? '' : String(texto)
  if (t.length > 20000) throw new Error('as regras passam de 20 mil caracteres')
  canvas.regras = !t.trim() || ehRegraPadrao(t) ? null : t
  gravarRegras()
  gravar()
}
// Claude parado num pedido de permissão: precisa de alguém no terminal
const PEDINDO_PERMISSAO = /Do you want to (proceed|make this edit|create|allow)|Would you like to proceed|Allow .{1,40} to run/i

const PADRAO = { posicoes: {}, terminais: [], handoff: { ligado: true, limite: 350000 }, regras: null, blocos: [], ligacoes: [], formas: [], donos: {} }
// sessão de fora aberta por um agente do canvas: o MCP dela grava aqui <pid do claude>.json com o terminal dono
const DIR_DONOS = path.join(os.homedir(), '.painel-agentes', 'donos')
const terminais = new Map()
const ouvintes = new Set()
let canvas = lerCanvas()
let sessaoPorPid = () => null
let sessaoAberta = () => null
let continuacao = (id) => id
const dormir = (ms) => new Promise((r) => setTimeout(r, ms))

function lerCanvas() {
  try { return { ...PADRAO, ...JSON.parse(fs.readFileSync(ARQ_CANVAS, 'utf8')) } } catch { return structuredClone(PADRAO) }
}

let gravando = null
function gravar() {
  // vivo e trabalhando: para reabrir sozinho depois de um reinício do painel
  canvas.terminais = [...terminais.values()].map(({ id, tipo, titulo, cwd, papel, pai, paiSessao, criadoEm, chat, sessao, modo, vivo, status, putty }) =>
    ({ id, tipo, titulo, cwd, papel, pai, paiSessao, criadoEm, chat, sessao, modo, vivo, trabalhando: status === 'trabalhando', putty }))
  clearTimeout(gravando)
  gravando = setTimeout(() => fs.writeFile(ARQ_CANVAS, JSON.stringify(canvas, null, 1), () => {}), 300)
}

let avisoPendente = null
function avisar() {
  if (avisoPendente) return
  avisoPendente = setTimeout(() => { avisoPendente = null; for (const f of ouvintes) f() }, 200)
}
/** Mudança feita pela tela (criar, apagar, ligar, desfazer): vai aos navegadores na hora, sem esperar o lote. */
export function avisarJa() {
  if (avisoPendente) { clearTimeout(avisoPendente); avisoPendente = null }
  for (const f of ouvintes) f(true)
}
export function aoMudarTerminais(f) { ouvintes.add(f); return () => ouvintes.delete(f) }

function meta(t) {
  return {
    id: t.id, tipo: t.tipo, titulo: t.titulo, cwd: t.cwd, papel: t.papel, pai: t.pai, criadoEm: t.criadoEm,
    chat: t.chat, sessao: t.sessao, vivo: t.vivo, codigo: t.codigo, status: t.status, contexto: t.contexto,
    avisos: t.avisos.length, handoff: t.handoff ? t.handoff.fase : null, pid: t.pid, modo: t.modo, paiSessao: t.paiSessao, putty: t.putty,
  }
}

export function lista() {
  return { terminais: [...terminais.values()].map(meta), posicoes: canvas.posicoes, handoff: canvas.handoff, blocos: canvas.blocos, ligacoes: canvas.ligacoes, formas: canvas.formas, donos: canvas.donos || {}, git: estadoGit, ...listaWidgets() }
}

function textoDaTela(t, linhas = 40) {
  const b = t.tela.buffer.active
  const out = []
  for (let i = 0; i < b.length; i++) out.push(b.getLine(i)?.translateToString(true) ?? '')
  while (out.length && !out.at(-1).trim()) out.pop()
  return out.slice(-linhas).join('\n')
}

function novaTela(t, aviso) {
  t.tela = new headless.Terminal({ cols: t.cols, rows: t.rows, scrollback: 3000, allowProposedApi: true })
  t.ser = new serialize.SerializeAddon()
  t.tela.loadAddon(t.ser)
  if (aviso) t.tela.write(aviso)
}

const FORMATO_MOUSE = { SGR: '\x1b[?1006h', SGR_PIXELS: '\x1b[?1016h' }
/** A tela de agora para uma aba que acabou de abrir. O addon devolve o modo do mouse, mas não o formato: sem ele o xterm
 * responde num formato antigo, que a Colmeia não lê, e a roda parava de funcionar ao recarregar a página. */
export const telaInteira = (t) => '\x1bc' + t.ser.serialize() + (FORMATO_MOUSE[t.tela._core.coreMouseService.activeEncoding] || '')

function enviarAosClientes(t, d) {
  for (const c of t.clientes) if (c.readyState === 1) c.send(d)
}

/** O plink escreve os bytes do servidor crus no console, que os lia na página 850 ("Esta├º├Áes"): um cmd põe o console
 * em UTF-8 antes. Programa e sessão vão pelo ambiente, lidos com !X! (expansão atrasada): um & no nome não vira comando. */
export function comandoPutty(sessao, acesso = null) {
  // com acesso guardado (putty-acesso.mjs) entra com a chave deste PC; se o servidor recusar, o plink volta a pedir a senha.
  // -no-antispoof: sem ele o plink para em "Press Return to begin session", que só protege senha digitada (aqui não há)
  const comChave = acesso ? ' -l "!PUTTY_USUARIO!" -i "!PUTTY_CHAVE!" -no-antispoof' : ''
  return {
    arquivo: 'cmd.exe',
    args: `/d /v:on /c "chcp 65001 >nul & "!PLINK_EXE!" -load "!PUTTY_SESSAO!"${comChave}"`,
    env: { PLINK_EXE: programa('plink').caminho, PUTTY_SESSAO: sessao, ...(acesso && { PUTTY_USUARIO: acesso.usuario, PUTTY_CHAVE: acesso.chave }) },
  }
}

function abrirProcesso(t, { prompt, retomar } = {}) {
  const env = {}
  for (const [k, v] of Object.entries(process.env)) if (!HERDADAS.test(k)) env[k] = v
  // COLMEIA_DONO passa para tudo que roda embaixo do terminal (até quem tira o PAINEL_TERMINAL do ambiente):
  // a sessão do Claude aberta por este agente se apresenta como dele (mcp.mjs) e fica presa embaixo dele no canvas
  Object.assign(env, { TERM: 'xterm-256color', COLORTERM: 'truecolor', PAINEL_TERMINAL: t.id, COLMEIA_DONO: t.id })
  // a porta em que a Colmeia está agora (a das Configurações só vale depois de reiniciar): o MCP e o equipe.mjs falam com ela
  const porta = httpAtual?.address()?.port
  if (porta) env.PAINEL_PORTA = String(porta)
  const texto = prompt ? String(prompt).replace(/\r\n/g, '\n') : null
  let arquivo, args
  if (t.tipo === 'claude') {
    const p = comoRodar('claude')
    arquivo = p.arquivo
    args = [...p.args, ...opcoesDoAgente('claude', t.modo)]
    // o equipe.mjs só fala com o painel: abrir trabalhadores (líder) e marcar checklists do canvas
    // com '=' numa peça só: separado, o --allowedTools aceita vários valores e engolia o prompt que vem depois
    // (o chat novo da passagem de contexto, o líder e os trabalhadores abriam sem o pedido)
    args.push(...extrasDoAgente('claude', ''))
    // conversa que está rodando em segundo plano: abre a mesma com attach; --resume abriria outra cópia trabalhando junto
    const atual = retomar ? continuacao(retomar) : null
    if (atual && sessaoAberta(atual)?.bg) {
      args = [...p.args, 'attach', atual.slice(0, 8)] // o attach só aceita o id curto do job, não o da sessão inteira
      t.sessao = atual
    } else {
      if (retomar) args.push('--resume', retomar)
      if (texto) args.push(texto)
    }
  } else if (t.tipo === 'codex') {
    const p = comoRodar('codex')
    arquivo = p.arquivo
    args = [...p.args, ...opcoesDoAgente('codex', t.modo), ...extrasDoAgente('codex', regrasAtuais()), ...(texto ? [texto] : [])]
  } else if (t.tipo === 'putty') {
    // plink é o PuTTY de linha de comando: usa endereço, porta e chaves já aceitas da sessão salva; senha no terminal
    const c = comandoPutty(t.putty, acessoDe(t.putty))
    arquivo = c.arquivo
    args = c.args
    Object.assign(env, c.env)
  } else if (t.tipo === 'git') {
    arquivo = 'powershell.exe'
    args = ['-NoLogo', '-NoExit', '-Command', 'git status -sb; git log --oneline -5']
  } else {
    arquivo = 'powershell.exe'
    args = ['-NoLogo']
  }
  novaTela(t)
  enviarAosClientes(t, '\x1bc')
  // No Windows 10 o console embutido corta o meio de colagens longas e quebra a colagem entre colchetes
  // (o Claude enviava pedaços como mensagens). O conpty.dll que vem com o node-pty entrega o texto inteiro.
  const p = pty.spawn(arquivo, args, { name: 'xterm-256color', cols: t.cols, rows: t.rows, cwd: t.cwd, env, useConptyDll: process.platform === 'win32' })
  // O node-pty no Windows não ouve erro na entrada do terminal: um "write EAGAIN" (24/11/2026) derrubou o painel inteiro.
  p._agent?.inSocket?.on('error', (e) => console.error(`[terminal ${t.id}] erro ao escrever no terminal:`, e.code || e.message))
  Object.assign(t, { proc: p, pid: p.pid, vivo: true, codigo: null, status: 'trabalhando', ultimaSaida: Date.now(), abertoEm: Date.now() })
  p.onData((d) => {
    if (t.proc !== p) return
    t.tela.write(d)
    t.ultimaSaida = Date.now()
    enviarAosClientes(t, d)
  })
  p.onExit(({ exitCode }) => {
    if (t.proc !== p) return // trocado na passagem de contexto
    Object.assign(t, { proc: null, vivo: false, codigo: exitCode, status: 'encerrado' })
    const aviso = `\r\n\x1b[90m[processo encerrado, código ${exitCode}]\x1b[0m\r\n`
    t.tela.write(aviso)
    enviarAosClientes(t, aviso)
    avisar()
    gravar()
  })
}

function registro(dados) {
  return {
    id: dados.id || crypto.randomBytes(4).toString('hex'),
    tipo: ['claude', 'codex', 'shell', 'git', 'putty'].includes(dados.tipo) ? dados.tipo : 'claude',
    putty: typeof dados.putty === 'string' ? dados.putty : null,
    titulo: String(dados.titulo || '').slice(0, 80) || null,
    cwd: dados.cwd, papel: dados.papel || null, pai: dados.pai || null, modo: ['default', 'acceptEdits'].includes(dados.modo) ? dados.modo : ajustes().agentes.permissoes,
    paiSessao: typeof dados.paiSessao === 'string' ? dados.paiSessao.slice(0, 64) : null,
    criadoEm: dados.criadoEm || Date.now(), chat: dados.chat || 1, sessao: dados.sessao || null,
    cols: 120, rows: 32, clientes: new Set(), avisos: [], handoff: null, ultimoHandoff: 0,
    proc: null, pid: null, vivo: false, codigo: null, status: 'encerrado', contexto: 0,
    ultimaSaida: 0, ultimaEntrada: 0, abertoEm: 0, ultimaEntrega: 0,
  }
}

function pastaValida(cwd) {
  // sem pasta: a pasta inicial das Configurações (Agentes), se existir, ou a do usuário
  if (!cwd) return pastaOuReserva(ajustes().agentes.pasta, null)
  const p = path.resolve(String(cwd))
  try { if (fs.statSync(p).isDirectory()) return p } catch { /* não existe */ }
  throw new Error(`pasta não encontrada: ${p}`)
}

/** Nó do agente que chamou (MCP ou equipe.mjs): o terminal dele no canvas ou o nó da sessão de fora. */
function noDoAgente({ terminal, pidPai, sessao } = {}) {
  if (terminal && terminais.has(terminal)) return `t:${terminal}`
  const id = sessao || (pidPai ? sessaoPorPid(Number(pidPai))?.id : null)
  if (!id) return null
  for (const t of terminais.values()) if (t.sessao === id) return `t:${t.id}`
  // sessão de fora presa a um agente do canvas: o que ela cria vai para o agente
  const dono = canvas.donos?.[id]
  if (dono && terminais.has(dono)) return `t:${dono}`
  return `s:${id}`
}

/** A primeira pasta que existe: a da sessão colada, a padrão do canvas ou a do usuário. */
export function pastaOuReserva(pasta, reserva) {
  for (const p of [pasta, reserva]) {
    if (!p) continue
    try { const r = path.resolve(String(p)); if (fs.statSync(r).isDirectory()) return r } catch { /* não existe neste PC */ }
  }
  return os.homedir()
}

/** Primeira mensagem da sessão colada de outra Colmeia: ler o handoff gravado e seguir dali. */
export function pedidoColado({ arquivo, pastaOriginal, pastaUsada, checklists, lingua = linguaDosAgentes() }) {
  const em = (pt, en, es) => naLingua(pt, en, es, lingua)
  let p = em(`Você continua um trabalho começado em outra sessão, possivelmente em outro PC. Leia primeiro ${arquivo}, que tem o objetivo, o que já foi feito e o próximo passo, e siga a partir dali.`,
    `You are continuing work started in another session, possibly on another PC. First read ${arquivo}, which has the goal, what has been done and the next step, and continue from there.`,
    `Continúas un trabajo empezado en otra sesión, posiblemente en otro PC. Lee primero ${arquivo}, que tiene el objetivo, lo que ya se hizo y el siguiente paso, y sigue desde ahí.`)
  if (pastaOriginal && path.resolve(pastaOriginal) !== path.resolve(pastaUsada)) {
    p += em(` A pasta original era ${pastaOriginal}, que não existe neste PC; você está em ${pastaUsada}.`,
      ` The original folder was ${pastaOriginal}, which does not exist on this PC; you are in ${pastaUsada}.`,
      ` La carpeta original era ${pastaOriginal}, que no existe en este PC; estás en ${pastaUsada}.`)
  }
  const lista = checklists.map((c) => `${c.titulo} (id ${c.id})`).join('; ')
  if (checklists.length) p += em(`\nSuas checklists no canvas: ${lista}.`, `\nYour checklists on the canvas: ${lista}.`, `\nTus checklists en el canvas: ${lista}.`)
  return p
}

export function criar(dados) {
  // o nome vai como argumento do plink: só sessão salva, para não virar opção dele
  if (dados.tipo === 'putty' && !sessoesPutty().includes(dados.putty)) throw new Error('sessão do PuTTY não encontrada')
  // sessão colada (Ctrl+V de outra Colmeia): o handoff vai para um arquivo e o agente começa lendo ele
  const colado = dados.handoff !== undefined
  if (colado && (typeof dados.handoff !== 'string' || !dados.handoff.trim() || dados.handoff.length > 200000 || !['claude', 'codex'].includes(dados.tipo))) throw new Error('handoff inválido')
  const cwd = colado ? pastaOuReserva(dados.cwd, dados.pastaReserva) : pastaValida(dados.cwd)
  const titulo = colado ? `${String(dados.titulo || 'Sessão').trim().slice(0, 71)} (colado)` : dados.titulo
  const t = registro({ ...dados, titulo, id: null, criadoEm: null, chat: 1, sessao: null, cwd })
  let prompt = dados.prompt
  if (colado) {
    fs.mkdirSync(DIR_HANDOFF, { recursive: true })
    const arquivo = path.join(DIR_HANDOFF, `${t.id}-colado.md`).replace(/\\/g, '/')
    fs.writeFileSync(arquivo, dados.handoff)
    const checklists = (Array.isArray(dados.checklists) ? dados.checklists : [])
      .filter((c) => typeof c?.id === 'string' && typeof c?.titulo === 'string' && c.id && c.titulo).slice(0, 20)
      .map((c) => ({ id: c.id.slice(0, 20), titulo: c.titulo.slice(0, 80) }))
    prompt = pedidoColado({ arquivo, pastaOriginal: typeof dados.cwd === 'string' ? dados.cwd : '', pastaUsada: cwd, checklists })
  }
  if (!t.pai && !t.paiSessao && dados.pidPai) {
    const no = noDoAgente({ pidPai: dados.pidPai })
    if (no?.startsWith('t:')) t.pai = no.slice(2)
    else if (no) t.paiSessao = no.slice(2)
  }
  if (t.pai && !terminais.has(t.pai)) t.pai = null
  if (t.pai) t.paiSessao = null // aberto por um terminal do canvas: a ligação é com o nó dele
  if ((t.pai || t.paiSessao) && !t.papel && (t.tipo === 'claude' || t.tipo === 'codex')) t.papel = 'trabalhador'
  terminais.set(t.id, t)
  const retomar = t.tipo === 'claude' && dados.retomar ? String(dados.retomar) : null
  abrirProcesso(t, { prompt, retomar })
  if (retomar && !t.sessao) t.sessao = retomar // abrirProcesso já pôs a de segundo plano, quando é o caso
  avisar()
  gravar()
  return meta(t)
}

/**
 * Traz uma sessão do Claude aberta fora para o canvas: fecha o processo de fora, abre um terminal na mesma
 * pasta retomando a mesma conversa e, se ela estava trabalhando, manda continuar de onde parou.
 */
export async function migrar(sessao, pai = null) {
  const a = sessaoAberta(sessao)
  if (!a) throw new Error('a sessão não está aberta')
  for (const t of terminais.values()) if (t.sessao === sessao && t.vivo) throw new Error('a sessão já está no canvas')
  if (!temConversa(sessao)) throw new Error('a conversa ainda não tem mensagens: não há o que levar')
  const trabalhando = a.status === 'trabalhando' || a.esperando
  // vira terminal: sai da lista de sessões presas (com pai, entra como trabalhador do agente)
  if (canvas.donos?.[sessao] !== undefined) { const { [sessao]: _, ...resto } = canvas.donos; canvas.donos = resto }
  // em segundo plano não fecha: o terminal novo entra nela com attach
  if (a.pid && !a.bg) {
    try { process.kill(a.pid) } catch { /* já saiu */ }
    // espera o processo sair para não ter dois escrevendo na mesma conversa
    for (let i = 0; i < 50; i++) {
      try { process.kill(a.pid, 0) } catch { break }
      await dormir(100)
    }
  }
  return criar({
    // sem título fixo: o nó mostra o título da conversa (e acompanha se ele mudar)
    tipo: 'claude', cwd: a.cwd || undefined, retomar: sessao, pai: pai || undefined,
    prompt: trabalhando ? naLingua('Esta conversa foi movida para o canvas do painel no meio de um trabalho. Continue exatamente de onde parou.',
      'This conversation was moved to the panel canvas in the middle of a task. Continue exactly where you left off.',
      'Esta conversación se movió al canvas del panel en medio de un trabajo. Continúa exactamente donde lo dejaste.') : undefined,
  })
}

// conversa sem nenhuma mensagem não fica gravada: --resume falharia com "No conversation found"
function temConversa(id) {
  if (!id) return false
  const dir = path.join(os.homedir(), '.claude', 'projects')
  try { return fs.readdirSync(dir).some((d) => fs.existsSync(path.join(dir, d, `${id}.jsonl`))) } catch { return false }
}

/** Abre de novo o terminal encerrado; com reiniciar, fecha antes o processo vivo (o Claude volta na mesma conversa). */
export function reabrir(id, reiniciar = false) {
  const t = terminais.get(id)
  if (!t) return null
  if (reiniciar && t.vivo) {
    const velho = t.proc
    t.proc = null // o onExit do velho vê o troca e não marca o terminal como encerrado
    t.vivo = false
    try { velho?.kill() } catch { /* já saiu */ }
  }
  if (!t.vivo) abrirProcesso(t, { retomar: t.tipo === 'claude' && temConversa(t.sessao) ? t.sessao : null })
  avisar()
  return meta(t)
}

export function fechar(id) {
  const t = terminais.get(id)
  if (!t) return false
  const p = t.proc
  t.proc = null
  try { p?.kill() } catch { /* já saiu */ }
  for (const c of t.clientes) c.close()
  terminais.delete(id)
  delete canvas.posicoes[`t:${id}`]
  canvas.ligacoes = canvas.ligacoes.filter((l) => l.de !== `t:${id}` && l.para !== `t:${id}`)
  avisar()
  gravar()
  return true
}

/** Corta a ligação com quem abriu (líder, terminal ou sessão): o terminal fica solto no canvas. */
export function soltar(id) {
  const t = terminais.get(id)
  if (!t) return null
  t.pai = null
  t.paiSessao = null
  if (t.papel === 'trabalhador') t.papel = null
  avisar()
  gravar()
  return meta(t)
}

export function renomear(id, titulo) {
  const t = terminais.get(id)
  if (!t) return null
  t.titulo = String(titulo || '').trim().slice(0, 80) || null
  avisar()
  gravar()
  return meta(t)
}

/** Digita no terminal como se fosse o usuário; nos agentes usa colagem para o texto chegar inteiro. */
function digitar(t, texto) {
  if (!t.proc) return false
  const p = t.proc
  p.write(t.tipo === 'shell' || t.tipo === 'git' || t.tipo === 'putty' ? texto : `\x1b[200~${texto}\x1b[201~`)
  setTimeout(() => { if (t.proc === p) p.write('\r') }, 300)
  t.ultimaEntrada = Date.now()
  return true
}

/** Mensagem para o terminal: na hora, ou na fila até ele parar (avisos e validações). */
export function mandar(id, texto, quandoParar = false, cru = false) {
  const t = terminais.get(id)
  if (!t) return { resultado: 'nao-encontrado' }
  if (!t.vivo) return { resultado: 'encerrado' }
  if (cru) { // tecla direta: Esc interrompe o agente, Ctrl+C o PowerShell
    t.proc.write(String(texto || ''))
    t.ultimaEntrada = Date.now()
    return { resultado: 'entregue' }
  }
  const limpo = String(texto || '').trim()
  if (!limpo) return { resultado: 'vazio' }
  if (quandoParar && t.status !== 'parada') {
    t.avisos.push(limpo)
    avisar()
    return { resultado: 'na-fila' }
  }
  digitar(t, limpo)
  return { resultado: 'entregue' }
}

/** Instala a chave deste PC no servidor da sessão do PuTTY já logada, testa entrando com ela e guarda o login:
 * daí em diante o PuTTY entra sozinho (ao abrir, ao abrir de novo e quando a Colmeia reinicia). */
export async function entrarSemSenha(id) {
  const t = terminais.get(id)
  if (!t || t.tipo !== 'putty') throw new Error('isto não é um terminal do PuTTY')
  // sem login feito, o comando iria como nome de usuário ou senha
  const ultima = textoDaTela(t, 40).trimEnd().split('\n').pop() || ''
  if (!t.vivo || /(login as|password|senha)[^:]*:\s*$/i.test(ultima)) throw new Error('entre com a senha no PuTTY primeiro')
  const marca = crypto.randomBytes(4).toString('hex')
  digitar(t, comandoInstalar(chaveDoPc().linha, marca))
  let usuario = null
  for (let i = 0; i < 40 && !usuario && t.vivo; i++) {
    await dormir(500)
    usuario = usuarioDaTela(textoDaTela(t, 80), marca)
  }
  if (!usuario) throw new Error('o servidor não respondeu ao comando; veja o que apareceu no PuTTY')
  const erro = await testarAcesso(programa('plink').caminho, t.putty, usuario)
  if (erro) throw new Error(`a chave foi para o servidor, mas ele não deixou entrar com ela (${erro})`)
  guardarAcesso(t.putty, usuario)
  return { usuario }
}

export function tela(id, linhas = 40) {
  const t = terminais.get(id)
  return t ? { ...meta(t), tela: textoDaTela(t, Math.min(Math.max(linhas, 5), 400)) } : null
}

/** Espera o terminal terminar o que está fazendo (parado e sem entrada recente) ou o tempo acabar. */
export async function esperar(id, segundos = 100) {
  const t = terminais.get(id)
  if (!t) return null
  const fim = Date.now() + Math.min(Math.max(segundos, 1), 540) * 1000
  while (Date.now() < fim) {
    if (!t.vivo) break
    const agora = Date.now()
    if ((t.status === 'parada' || t.status === 'aguardando') && agora - t.ultimaEntrada > 8000 && agora - t.abertoEm > 15000) break
    await dormir(1000)
  }
  return tela(id, 40)
}

export function redimensionar(t, cols, rows) {
  const c = Math.min(Math.max(Number(cols) || 0, 20), 400)
  const r = Math.min(Math.max(Number(rows) || 0, 5), 200)
  if (c === t.cols && r === t.rows) return
  t.cols = c
  t.rows = r
  try { t.proc?.resize(c, r) } catch { /* saiu */ }
  t.tela.resize(c, r)
  avisarTamanho(t)
}

// Aviso de controle para as abas (não é saída do terminal): começa com \u0000, que o programa nunca escreve.
// Todas as abas desenham no tamanho do processo; senão a aba de outro tamanho via letras "presas" na tela.
const TAMANHO = (t, extra = {}) => `\u0000${JSON.stringify({ t: 'tam', c: t.cols, r: t.rows, ...extra })}`
function avisarTamanho(t) {
  for (const c of t.clientes) if (c.readyState === 1) c.send(TAMANHO(t))
}

export function salvarCanvas({ posicoes, handoff }) {
  if (posicoes && typeof posicoes === 'object') canvas.posicoes = { ...canvas.posicoes, ...posicoes }
  if (handoff && typeof handoff === 'object') {
    canvas.handoff = {
      ligado: handoff.ligado !== false,
      limite: Math.min(Math.max(Number(handoff.limite) || 350000, 50000), 950000),
    }
    avisar()
  }
  gravar()
}

// ---------- Backup (servidor/backup.mjs) ----------

/** Cópia do canvas de agora, para o backup. */
export const fotoDoCanvas = () => structuredClone(canvas)
/** Troca o canvas pelo restaurado no mesmo objeto (os widgets guardam a referência); os terminais abertos seguem abertos. */
export function restaurarCanvas(novo) {
  for (const k of Object.keys(canvas)) delete canvas[k]
  Object.assign(canvas, structuredClone(PADRAO), novo)
  gravarRegras()
  avisar()
  gravar()
}

// ---------- Blocos (nota e checklist) e ligações, como no n8n ----------

const ESTADOS = ['pendente', 'andamento', 'feito']
const acharBloco = (id) => canvas.blocos.find((b) => b.id === id)

function normalizarItens(b, itens) {
  return itens.filter((i) => String(i?.texto || '').trim()).map((i) => {
    const id = Number(i.id) > 0 ? Number(i.id) : ++b.seq
    if (id > b.seq) b.seq = id
    const antes = b.itens.find((x) => x.id === id)
    const estado = ESTADOS.includes(i.estado) ? i.estado : antes?.estado || 'pendente'
    const mudou = !antes || antes.estado !== estado
    return { id, texto: String(i.texto).trim().slice(0, 300), estado, mudou: mudou ? Date.now() : antes.mudou, por: mudou ? 'usuario' : antes.por }
  })
}

/** Abas da nota, como no Bloco de Notas do Windows 11. A primeira espelha b.texto, que é o que o MCP e o Enviar leem. */
function normalizarAbas(abas) {
  if (!Array.isArray(abas)) return undefined
  const out = abas.slice(0, 30).map((a, i) => ({
    id: String(a?.id || crypto.randomBytes(3).toString('hex')).replace(/[^\w-]/g, '').slice(0, 12) || String(i + 1),
    titulo: String(a?.titulo || `Aba ${i + 1}`).slice(0, 40),
    texto: String(a?.texto ?? '').slice(0, 50000),
  }))
  return out.length ? out : undefined
}

export function criarBloco({ tipo, titulo, texto, itens, abas, origem, ligarEm, posicao, cor }) {
  const ehLista = tipo === 'checklist'
  const b = { id: `b${crypto.randomBytes(3).toString('hex')}`, tipo: ehLista ? 'checklist' : 'nota', titulo: String(titulo || '').slice(0, 80) || (ehLista ? 'Checklist' : 'Nota'), texto: String(texto || ''), itens: [], seq: 0, criadoEm: Date.now() }
  if (Array.isArray(itens)) b.itens = normalizarItens(b, itens.map((i) => (typeof i === 'string' ? { texto: i } : i)))
  if (!ehLista && normalizarAbas(abas)) { b.abas = normalizarAbas(abas); b.texto = b.abas[0].texto }
  if (/^#[0-9a-f]{3,8}$/i.test(String(cor || ''))) b.cor = String(cor)
  canvas.blocos.push(b)
  // o Ctrl+Z de um bloco apagado o recria já no lugar dele, sem pular de posição
  const p0 = posicao && Number.isFinite(Number(posicao.x)) && Number.isFinite(Number(posicao.y)) ? posicao : null
  if (p0) canvas.posicoes[`b:${b.id}`] = { x: Number(p0.x), y: Number(p0.y), ...(Number(p0.w) > 0 ? { w: Number(p0.w) } : {}), ...(Number(p0.h) > 0 ? { h: Number(p0.h) } : {}) }
  // criado por um agente (ou a partir de um nó): já nasce ligado ao chat, à esquerda dele
  const no = ligarEm && noExiste(ligarEm) ? ligarEm : noDoAgente(origem)
  if (no) {
    ligar(`b:${b.id}`, no)
    const p = canvas.posicoes[no]
    if (p && !p0) {
      const irmaos = canvas.ligacoes.filter((l) => l.para === no && l.de.startsWith('b:')).length - 1
      canvas.posicoes[`b:${b.id}`] = { x: p.x - 340, y: p.y + irmaos * 250 }
    }
  }
  avisar()
  gravar()
  return b
}

export function editarBloco(id, { titulo, texto, itens, abas, acrescentar, cor }) {
  const b = acharBloco(id)
  if (!b) return null
  if (titulo !== undefined) b.titulo = String(titulo).slice(0, 80)
  // cor do fundo escolhida no botão direito; vazio volta à cor padrão do tipo
  if (cor !== undefined) { const c = String(cor).trim(); if (/^#[0-9a-f]{3,8}$/i.test(c)) b.cor = c; else delete b.cor }
  if (b.tipo === 'nota' && abas !== undefined) {
    b.abas = normalizarAbas(abas)
    if (b.abas) b.texto = b.abas[0].texto
  }
  if (texto !== undefined) {
    b.texto = (acrescentar && b.texto ? `${b.texto}\n${texto}` : String(texto)).slice(0, 50000)
    if (b.abas) b.abas[0].texto = b.texto
  }
  if (Array.isArray(itens)) b.itens = normalizarItens(b, (acrescentar ? [...b.itens, ...itens] : itens).map((i) => (typeof i === 'string' ? { texto: i } : i)))
  avisar()
  gravar()
  return b
}

/** O agente (pelo equipe.mjs) ou o usuário marca um item: pendente, andamento ou feito. */
export function marcar(id, item, estado = 'feito', por = 'agente') {
  const b = acharBloco(id)
  const i = b?.itens.find((x) => x.id === Number(item))
  if (!i) return null
  i.estado = ESTADOS.includes(estado) ? estado : 'feito'
  i.mudou = Date.now()
  i.por = por
  avisar()
  gravar()
  return b
}

export function apagarBloco(id) {
  const antes = canvas.blocos.length
  canvas.blocos = canvas.blocos.filter((b) => b.id !== id)
  canvas.ligacoes = canvas.ligacoes.filter((l) => l.de !== `b:${id}` && l.para !== `b:${id}`)
  delete canvas.posicoes[`b:${id}`]
  avisar()
  gravar()
  return canvas.blocos.length !== antes
}

const noExiste = (no) => (no.startsWith('t:') && terminais.has(no.slice(2))) || (no.startsWith('b:') && !!acharBloco(no.slice(2))) || no.startsWith('s:')
  || (no.startsWith('w:') && widgetExiste(no.slice(2))) || (no.startsWith('f:') && !!acharForma(no.slice(2)))

export function ligar(de, para) {
  if (!de || !para || de === para || !noExiste(de) || !noExiste(para)) throw new Error('ligação inválida')
  const igual = canvas.ligacoes.find((l) => (l.de === de && l.para === para) || (l.de === para && l.para === de))
  if (igual) return igual
  const l = { id: `l${crypto.randomBytes(3).toString('hex')}`, de, para }
  canvas.ligacoes.push(l)
  avisar()
  gravar()
  return l
}

export function desligar(id) {
  const antes = canvas.ligacoes.length
  canvas.ligacoes = canvas.ligacoes.filter((l) => l.id !== id)
  avisar()
  gravar()
  return canvas.ligacoes.length !== antes
}

function textoDoBloco(b) {
  if (b.tipo === 'nota' && b.abas?.length > 1) return [`[Nota do painel: ${b.titulo}]`, ...b.abas.map((a) => `--- ${a.titulo} ---\n${a.texto.trim()}`)].join('\n\n')
  if (b.tipo === 'nota') return `[Nota do painel: ${b.titulo}]\n${b.texto.trim()}`
  const falta = b.itens.filter((i) => i.estado !== 'feito')
  return [
    `[Checklist do painel: ${b.titulo}]`,
    'Faça os itens abaixo, um por vez, na ordem. A checklist fica no canvas e o usuário acompanha.',
    `Ao começar um item rode: node ${EQUIPE} marcar ${b.id} <número> andamento`,
    `Ao terminar o item rode: node ${EQUIPE} marcar ${b.id} <número> feito`,
    ...falta.map((i) => `${i.id}. ${i.texto}`),
  ].join('\n')
}

/** Manda a nota ou a checklist para cada terminal ligado a ela (na fila se ele estiver ocupado). */
export function enviarBloco(id) {
  const b = acharBloco(id)
  if (!b) return null
  const no = `b:${id}`
  const alvos = canvas.ligacoes.flatMap((l) => (l.de === no ? [l.para] : l.para === no ? [l.de] : []))
    .filter((x) => x.startsWith('t:')).map((x) => x.slice(2))
  if (!alvos.length) throw new Error('ligue o bloco a um terminal primeiro')
  if (b.tipo === 'checklist' && !b.itens.some((i) => i.estado !== 'feito')) throw new Error('todos os itens já estão feitos')
  const texto = textoDoBloco(b)
  return { resultados: alvos.map((t) => ({ terminal: t, ...mandar(t, texto, true) })) }
}

// ---------- Formas do quadro, como no Figma: frame, retângulo, texto, imagem e traço do lápis ----------

const TIPOS_FORMA = ['frame', 'retangulo', 'texto', 'imagem', 'desenho', 'video', 'pagina']

/** Página embutida (MCP abrir_pagina): só http ou https, para o iframe do canvas. */
function enderecoDaPagina(url) {
  let u
  try { u = new URL(String(url || '').trim()) } catch { throw new Error('endereço inválido: use http:// ou https://') }
  if (u.protocol !== 'http:' && u.protocol !== 'https:') throw new Error('endereço inválido: use http:// ou https://')
  const s = u.toString()
  if (s.length > 2000) throw new Error('endereço longo demais')
  return s
}
const acharForma = (id) => canvas.formas.find((f) => f.id === id)
const num = (v, padrao) => (Number.isFinite(Number(v)) ? Number(v) : padrao)

/** Pontos do lápis em 0..1 dentro da caixa do traço; o nó estica o desenho junto quando é redimensionado. */
function limparPontos(pontos) {
  if (!Array.isArray(pontos)) return []
  return pontos.slice(0, 4000).filter((p) => Array.isArray(p) && p.length === 2).map(([x, y]) => [Math.round(num(x, 0) * 1000) / 1000, Math.round(num(y, 0) * 1000) / 1000])
}

function campos(f, { cor, texto, tamanho, pontos, espessura, opacidade, url, fonte, negrito, italico, alinhar }) {
  if (url !== undefined && f.tipo === 'pagina') f.url = enderecoDaPagina(url)
  if (typeof cor === 'string') f.cor = cor.slice(0, 40)
  if (opacidade !== undefined) f.opacidade = Math.min(Math.max(num(opacidade, 5), 0), 100) // fundo do frame ou tinta do lápis, em %
  if (typeof fonte === 'string') f.fonte = fonte.slice(0, 20)
  if (negrito !== undefined) f.negrito = !!negrito
  if (italico !== undefined) f.italico = !!italico
  if (['left', 'center', 'right'].includes(alinhar)) f.alinhar = alinhar
  if (texto !== undefined) f.texto = String(texto).slice(0, 20000)
  if (tamanho !== undefined) f.tamanho = Math.min(Math.max(num(tamanho, 16), 8), 200)
  if (espessura !== undefined) f.espessura = Math.min(Math.max(num(espessura, 3), 1), 40)
  if (pontos !== undefined) f.pontos = limparPontos(pontos)
}

export function criarForma({ tipo, x, y, w, h, url, origem, ligarEm, ...resto }) {
  if (!TIPOS_FORMA.includes(tipo)) throw new Error('forma desconhecida')
  const f = { id: `f${crypto.randomBytes(4).toString('hex')}`, tipo, cor: '', texto: '', criadoEm: Date.now() }
  if (tipo === 'imagem' || tipo === 'video') {
    if (typeof url !== 'string' || !url.startsWith('/api/formas/imagem/')) throw new Error(`${tipo} inválido`)
    f.url = url
  }
  if (tipo === 'pagina') f.url = enderecoDaPagina(url)
  if (tipo === 'frame') f.texto = 'Frame'
  campos(f, resto)
  canvas.formas.push(f)
  const padrao = tipo === 'video' ? { w: 360, h: 400 } : tipo === 'pagina' ? { w: 1024, h: 720 } : { w: 200, h: 120 }
  let pos = { x: num(x, 0), y: num(y, 0), w: Math.max(num(w, padrao.w), 8), h: Math.max(num(h, padrao.h), 8) }
  // mostrada por um agente (MCP): nasce ligada a ele, em fila embaixo do nó dele
  const no = ligarEm && noExiste(ligarEm) ? ligarEm : origem ? noDoAgente(origem) : null
  if (no) {
    const p = canvas.posicoes[no]
    if (p && x === undefined) {
      const irmaos = canvas.ligacoes.filter((l) => (l.para === no && l.de.startsWith('f:')) || (l.de === no && l.para.startsWith('f:'))).length
      pos = { ...pos, x: p.x + irmaos * (pos.w + 24), y: p.y + (p.h || 560) + 60 }
    }
    canvas.ligacoes.push({ id: `l${crypto.randomBytes(3).toString('hex')}`, de: `f:${f.id}`, para: no })
  }
  canvas.posicoes[`f:${f.id}`] = pos
  avisar()
  gravar()
  return f
}

export function editarForma(id, dados) {
  const f = acharForma(id)
  if (!f) return null
  campos(f, dados)
  avisar()
  gravar()
  return f
}

/** Botão "Escolher esta versão" num vídeo do canvas: avisa o(s) terminal(is) ligado(s) a ele. */
export function escolherForma(id) {
  const f = acharForma(id)
  if (!f) return null
  const no = `f:${id}`
  const alvos = canvas.ligacoes.flatMap((l) => (l.de === no ? [l.para] : l.para === no ? [l.de] : []))
    .filter((x) => x.startsWith('t:')).map((x) => x.slice(2)).filter((t) => terminais.has(t))
  if (!alvos.length) throw new Error('este vídeo não está ligado a nenhum terminal')
  const nome = f.texto || (f.tipo === 'video' ? naLingua('vídeo', 'video', 'video') : naLingua('imagem', 'image', 'imagen'))
  const texto = naLingua(`[Canvas] O usuário escolheu esta versão: "${nome}" (${no}, ${f.url}). Siga com ela.`,
    `[Canvas] The user chose this version: "${nome}" (${no}, ${f.url}). Continue with it.`,
    `[Canvas] El usuario eligió esta versión: "${nome}" (${no}, ${f.url}). Sigue con ella.`)
  return { resultados: alvos.map((t) => ({ terminal: t, ...mandar(t, texto, true) })) }
}

/** Imagens do canvas ligadas ao agente que pergunta (MCP ver_imagens), da mais antiga para a mais nova, com o arquivo no disco. */
export function imagensLigadas(origem) {
  const no = noDoAgente(origem)
  if (!no) return { no: null, imagens: [] }
  const ligadas = new Set(canvas.ligacoes.flatMap((l) => (l.de === no ? [l.para] : l.para === no ? [l.de] : [])))
  const imagens = canvas.formas.filter((f) => f.tipo === 'imagem' && ligadas.has(`f:${f.id}`)).flatMap((f) => {
    const a = arquivoDaImagem(path.basename(f.url || ''))
    return a ? [{ id: f.id, titulo: f.texto || '', arquivo: a.arq, tipo: a.tipo, criadoEm: f.criadoEm }] : []
  })
  return { no, imagens }
}

export function apagarForma(id) {
  const f = acharForma(id)
  if (!f) return false
  canvas.formas = canvas.formas.filter((x) => x.id !== id)
  canvas.ligacoes = canvas.ligacoes.filter((l) => l.de !== `f:${id}` && l.para !== `f:${id}`)
  delete canvas.posicoes[`f:${id}`]
  // a imagem sai do disco só quando nenhuma outra forma a usa
  if (f.url?.startsWith('/api/formas/imagem/') && !canvas.formas.some((x) => x.url === f.url)) fs.rm(path.join(DIR_IMAGENS, path.basename(f.url)), { force: true }, () => {})
  avisar()
  gravar()
  return true
}

const EXT_IMAGEM = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp', 'image/gif': 'gif', 'video/mp4': 'mp4', 'video/webm': 'webm' }

/** Guarda a imagem colada ou solta no quadro e devolve o endereço dela. */
export function guardarImagem(bytes, tipo) {
  const ext = EXT_IMAGEM[tipo]
  if (!ext) throw new Error('só PNG, JPG, WebP, GIF, MP4 ou WebM')
  fs.mkdirSync(DIR_IMAGENS, { recursive: true })
  const nome = `${crypto.randomBytes(8).toString('hex')}.${ext}`
  fs.writeFileSync(path.join(DIR_IMAGENS, nome), bytes)
  return `/api/formas/imagem/${nome}`
}

export function arquivoDaImagem(nome) {
  const limpo = path.basename(String(nome))
  const ext = limpo.split('.').pop()
  const tipo = Object.entries(EXT_IMAGEM).find(([, e]) => e === ext)?.[0]
  const arq = path.join(DIR_IMAGENS, limpo)
  return tipo && /^[0-9a-f]{16}\.\w+$/.test(limpo) && fs.existsSync(arq) ? { arq, tipo } : null
}

// ---------- Git (janela de deploy) ----------

const estadoGit = {}
const lendoGit = new Set()

function git(cwd, args) {
  return new Promise((ok) => execFile('git', ['-C', cwd, ...args], { timeout: 15000, maxBuffer: 4e6, windowsHide: true }, (e, out) => ok(e ? null : out)))
}

async function lerGit(cwd) {
  if (lendoGit.has(cwd)) return
  lendoGit.add(cwd)
  try {
    const [st, log] = await Promise.all([git(cwd, ['status', '--porcelain=v1', '-b']), git(cwd, ['log', '-8', '--pretty=format:%h%x09%s%x09%cr%x09%an'])])
    if (st == null) { estadoGit[cwd] = { erro: 'não é um repositório git', em: Date.now() }; return }
    const [cab, ...arqs] = st.split('\n').filter(Boolean)
    const m = cab.match(/^## (.+?)(?:\.\.\.(\S+))?(?: \[(.+)\])?$/) || []
    const novo = {
      branch: m[1] || '?', remoto: m[2] || null,
      frente: Number(/ahead (\d+)/.exec(m[3] || '')?.[1] || 0), atras: Number(/behind (\d+)/.exec(m[3] || '')?.[1] || 0),
      alterados: arqs.slice(0, 300).map((l) => ({ st: l.slice(0, 2), arq: l.slice(3) })), totalAlterados: arqs.length,
      commits: (log || '').split('\n').filter(Boolean).map((l) => { const [h, msg, quando, autor] = l.split('\t'); return { h, msg, quando, autor } }),
    }
    const antes = JSON.stringify({ ...estadoGit[cwd], em: 0 })
    estadoGit[cwd] = { ...novo, em: Date.now() }
    if (antes !== JSON.stringify({ ...estadoGit[cwd], em: 0 })) avisar()
  } finally {
    lendoGit.delete(cwd)
  }
}

let tiqueGit = 0
function cicloGit() {
  if (++tiqueGit % 5) return
  const pastas = new Set([...terminais.values()].filter((t) => t.tipo === 'git').map((t) => t.cwd))
  for (const p of pastas) void lerGit(p)
}

// ---------- Líder ----------

export function promptDoLider(objetivo, lingua = linguaDosAgentes()) {
  const eq = `node ${EQUIPE}`
  const alvo = String(objetivo).trim()
  // "trabalhando" e "aguardando" ficam em português: é o que o equipe.mjs devolve
  if (lingua === 'en') {
    return [
      'You are the leader of a team of agents in the agents panel. The user follows everything on a canvas and can type in any terminal.',
      `User's goal: ${alvo}`,
      '',
      'How to work:',
      '1. Read what you need from the project and split the goal into a checklist (TaskCreate), one task per area. Mark each one in progress and done right away (TaskUpdate).',
      `2. For each area, open a worker with a clear and complete task (what to do, files, how to check): ${eq} abrir "<short title>" --prompt-arquivo <file.md> (or the text in quotes instead of --prompt-arquivo). Use --pasta <folder> for another folder and --tipo codex to use Codex. The command returns the worker id.`,
      `3. Follow up: ${eq} esperar <id> 100 returns when it stops (repeat while it returns "trabalhando"). Then read the result with ${eq} tela <id> 80.`,
      `4. To fix or ask for more: ${eq} mandar <id> "<message>". To see the team: ${eq} lista.`,
      '5. If a worker is "aguardando", it is asking for permission: tell the user in one line and go on with the others.',
      '6. Before a risky step or a user decision, create a task with [validar] at the start of the title and stop. The user\'s answer arrives as a message in this terminal, starting with [Panel notice].',
      `7. At the end, check the work, close the workers with ${eq} fechar <id> and write a short summary of what was done and what is left.`,
      'Do not open more than 4 workers at the same time. Write in English.',
    ].join('\n')
  }
  if (lingua === 'es') {
    return [
      'Eres el líder de un equipo de agentes en el panel de agentes. El usuario sigue todo en un canvas y puede escribir en cualquier terminal.',
      `Objetivo del usuario: ${alvo}`,
      '',
      'Cómo trabajar:',
      '1. Lee lo necesario del proyecto y divide el objetivo en una checklist (TaskCreate), una tarea por área. Marca cada una en curso y completada en el momento (TaskUpdate).',
      `2. Para cada área, abre un trabajador con una tarea clara y completa (qué hacer, archivos, cómo comprobar): ${eq} abrir "<título corto>" --prompt-arquivo <archivo.md> (o el texto entre comillas en lugar de --prompt-arquivo). Usa --pasta <carpeta> si es otra carpeta y --tipo codex para usar Codex. El comando devuelve el id del trabajador.`,
      `3. Acompaña: ${eq} esperar <id> 100 devuelve cuando se detiene (repite mientras devuelva "trabalhando"). Después lee el resultado con ${eq} tela <id> 80.`,
      `4. Para corregir o pedir más: ${eq} mandar <id> "<mensaje>". Para ver el equipo: ${eq} lista.`,
      '5. Si un trabajador queda "aguardando", está pidiendo permiso: avisa al usuario en una línea y sigue con los demás.',
      '6. Antes de un paso arriesgado o de una decisión del usuario, crea una tarea con [validar] al inicio del título y detente. La respuesta del usuario llega como mensaje en este terminal, empezando con [Aviso del panel].',
      `7. Al final, revisa el trabajo, cierra los trabajadores con ${eq} fechar <id> y escribe un resumen corto de lo que se hizo y lo que falta.`,
      'No abras más de 4 trabajadores al mismo tiempo. Escribe en español.',
    ].join('\n')
  }
  return [
    'Você é o líder de uma equipe de agentes no painel dos agentes. O usuário acompanha tudo num canvas e pode digitar em qualquer terminal.',
    `Objetivo do usuário: ${alvo}`,
    '',
    'Como trabalhar:',
    '1. Leia o necessário do projeto e separe o objetivo em checklist (TaskCreate), uma tarefa por área. Marque cada uma em andamento e concluída na hora (TaskUpdate).',
    `2. Para cada área, abra um trabalhador com uma tarefa clara e completa (o que fazer, arquivos, como conferir): ${eq} abrir "<título curto>" --prompt-arquivo <arquivo.md> (ou o texto entre aspas no lugar do --prompt-arquivo). Use --pasta <pasta> se for outra pasta e --tipo codex para usar o Codex. O comando devolve o id do trabalhador.`,
    `3. Acompanhe: ${eq} esperar <id> 100 devolve quando ele parar (repita enquanto vier "trabalhando"). Depois leia o resultado em ${eq} tela <id> 80.`,
    `4. Para corrigir ou pedir mais: ${eq} mandar <id> "<mensagem>". Para ver a equipe: ${eq} lista.`,
    '5. Se um trabalhador ficar "aguardando", ele está pedindo permissão: avise o usuário em uma linha e siga com os outros.',
    '6. Antes de passo arriscado ou de decisão do usuário, crie uma tarefa com [validar] no começo do título e pare. A resposta do usuário chega como mensagem neste terminal, começando com [Aviso do painel].',
    `7. No fim, confira o trabalho, feche os trabalhadores com ${eq} fechar <id> e escreva um resumo curto do que foi feito e do que falta.`,
    'Não abra mais de 4 trabalhadores ao mesmo tempo. Escreva em português.',
  ].join('\n')
}

export function criarLider({ objetivo, cwd, modo }) {
  if (!String(objetivo || '').trim()) throw new Error('objetivo vazio')
  return criar({ tipo: 'claude', cwd, modo, papel: 'lider', titulo: `Líder: ${String(objetivo).trim().slice(0, 60)}`, prompt: promptDoLider(objetivo) })
}

// ---------- Ciclo: status, fila de avisos e passagem de contexto ----------

function pedidoDeHandoff(arquivo, limite) {
  const mil = Math.round(limite / 1000)
  return naLingua([
    `[Aviso do painel] Este chat passou de ${mil} mil tokens de contexto e vai continuar num chat novo.`,
    `Escreva agora em ${arquivo} um resumo para quem continuar: objetivo, o que já foi feito, decisões tomadas, arquivos mexidos, checklist com o estado de cada item e o próximo passo exato.`,
    'Não faça mais nada depois de gravar o arquivo. Responda só HANDOFF PRONTO.',
  ], [
    `[Panel notice] This chat went past ${mil}K tokens of context and will continue in a new chat.`,
    `Now write to ${arquivo} a summary for whoever continues: goal, what has been done, decisions made, files changed, checklist with the state of each item and the exact next step.`,
    'Do nothing else after saving the file. Reply only HANDOFF READY.',
  ], [
    `[Aviso del panel] Este chat pasó de ${mil} mil tokens de contexto y va a continuar en un chat nuevo.`,
    `Escribe ahora en ${arquivo} un resumen para quien continúe: objetivo, lo que ya se hizo, decisiones tomadas, archivos modificados, checklist con el estado de cada ítem y el siguiente paso exacto.`,
    'No hagas nada más después de guardar el archivo. Responde solo HANDOFF LISTO.',
  ]).join('\n')
}

function passagemDeContexto(t) {
  const h = canvas.handoff
  // em segundo plano a conversa vive fora do terminal: fechar o terminal não a para, e o chat novo trabalharia junto
  if (!h?.ligado || t.tipo !== 'claude' || !t.vivo || sessaoAberta(t.sessao)?.bg) return
  const agora = Date.now()
  if (!t.handoff) {
    if (t.status !== 'parada' || t.contexto < h.limite || agora - t.ultimoHandoff < 10 * 60e3) return
    fs.mkdirSync(DIR_HANDOFF, { recursive: true })
    const arquivo = path.join(DIR_HANDOFF, `${t.id}-chat${t.chat}.md`).replace(/\\/g, '/')
    try { fs.rmSync(arquivo, { force: true }) } catch { /* nada */ }
    t.handoff = { fase: 'pedido', arquivo, em: agora }
    digitar(t, pedidoDeHandoff(arquivo, h.limite))
    avisar()
    return
  }
  if (agora - t.handoff.em > 5 * 60e3) { // não escreveu: desiste e tenta de novo mais tarde
    t.handoff = null
    t.ultimoHandoff = agora
    avisar()
    return
  }
  let pronto = false
  try { pronto = fs.statSync(t.handoff.arquivo).size > 200 } catch { /* ainda não */ }
  if (!pronto || t.status !== 'parada' || agora - t.ultimaSaida < 5000) return
  const arquivo = t.handoff.arquivo
  const velho = t.proc
  t.proc = null
  try { velho?.kill() } catch { /* já saiu */ }
  Object.assign(t, { chat: t.chat + 1, handoff: null, ultimoHandoff: agora, contexto: 0, sessao: null })
  abrirProcesso(t, {
    prompt: naLingua(`Você continua um trabalho começado em outro chat (este é o chat ${t.chat} deste terminal). Leia primeiro ${arquivo}, que tem o objetivo, o que já foi feito e o próximo passo, e siga a partir dali.`,
      `You are continuing work started in another chat (this is chat ${t.chat} of this terminal). First read ${arquivo}, which has the goal, what has been done and the next step, and continue from there.`,
      `Continúas un trabajo empezado en otro chat (este es el chat ${t.chat} de este terminal). Lee primero ${arquivo}, que tiene el objetivo, lo que ya se hizo y el siguiente paso, y sigue desde ahí.`),
  })
  avisar()
  gravar()
}

function ciclo() {
  cicloGit()
  cicloWidgets()
  const agora = Date.now()
  for (const t of terminais.values()) {
    if (!t.vivo) continue
    let st = null
    if (t.tipo === 'claude') {
      const s = sessaoPorPid(t.pid)
      if (s) {
        if (s.id !== t.sessao) { t.sessao = s.id; gravar(); avisar() }
        if (s.contexto !== t.contexto) { t.contexto = s.contexto; avisar() }
        st = s.status === 'trabalhando' ? 'trabalhando' : 'parada'
      } else {
        // terminal com attach: o processo dele não é a sessão; o status vem da de segundo plano
        const a = sessaoAberta(t.sessao)
        if (a?.bg) st = a.status === 'trabalhando' ? 'trabalhando' : 'parada'
      }
    }
    if (!st) st = agora - t.ultimaSaida < 4000 ? 'trabalhando' : 'parada'
    if (st === 'parada' && PEDINDO_PERMISSAO.test(textoDaTela(t, 15))) st = 'aguardando'
    if (st !== t.status) { t.status = st; avisar(); gravar() }
    if (st === 'parada' && t.avisos.length && agora - t.ultimaEntrada > 3000 && agora - t.ultimaEntrega > 5000) {
      digitar(t, t.avisos.splice(0).join('\n\n'))
      t.ultimaEntrega = agora
      avisar()
    }
    passagemDeContexto(t)
  }
}

// ---------- Ligação com o servidor ----------

function conectar(t, ws) {
  t.clientes.add(ws)
  // primeiro o tamanho (para a tela chegar já na largura certa); "sozinho" = nenhuma outra aba olhando
  ws.send(TAMANHO(t, { sozinho: t.clientes.size === 1 }))
  ws.send(telaInteira(t))
  ws.on('message', (raw) => {
    let m
    try { m = JSON.parse(String(raw)) } catch { return }
    if (m.t === 'i' && t.proc && typeof m.d === 'string') { t.proc.write(m.d); t.ultimaEntrada = Date.now() }
    else if (m.t === 'r') redimensionar(t, m.c, m.r)
  })
  ws.on('close', () => t.clientes.delete(ws))
}

let iniciado = false
export function iniciarTerminais({ porPid, aberta, continua }) {
  sessaoPorPid = porPid
  if (aberta) sessaoAberta = aberta
  if (continua) continuacao = continua
  ligarWidgets({ canvas, terminais, mandar, avisar, gravar })
  if (iniciado) return
  iniciado = true
  gravarRegras() // o --append-system-prompt-file dos terminais que reabrem já lê o arquivo
  // Terminais da última vez: os que estavam abertos reabrem sozinhos (Claude na mesma conversa e, se estava
  // trabalhando, com "continue"); os que já estavam encerrados ficam com Retomar
  const voltar = []
  for (const d of canvas.terminais || []) {
    if (!d?.id) continue
    const t = registro(d)
    novaTela(t, d.vivo
      ? '\x1b[90mO painel reiniciou; reabrindo este terminal…\x1b[0m\r\n'
      : '\x1b[90mO painel reiniciou e este terminal foi encerrado. Use Retomar para abrir de novo.\x1b[0m\r\n')
    terminais.set(t.id, t)
    if (d.vivo) voltar.push({ t, trabalhando: !!d.trabalhando })
  }
  setTimeout(() => {
    for (const { t, trabalhando } of voltar) {
      if (t.vivo) continue
      const claude = t.tipo === 'claude'
      abrirProcesso(t, {
        retomar: claude && temConversa(t.sessao) ? t.sessao : null,
        prompt: claude && trabalhando ? naLingua('O painel dos agentes reiniciou no meio do seu trabalho. Continue exatamente de onde parou.',
          'The agents panel restarted in the middle of your work. Continue exactly where you left off.',
          'El panel de agentes se reinició en medio de tu trabajo. Continúa exactamente donde lo dejaste.') : undefined,
      })
    }
    if (voltar.length) { avisar(); gravar() }
  }, 1500)
  setInterval(ciclo, 1000).unref()
  setInterval(lerDonos, 4000).unref()
  const encerrar = () => { for (const t of terminais.values()) try { t.proc?.kill() } catch { /* já saiu */ } }
  process.once('exit', encerrar)
}

// ---------- Sessões de fora que são de um agente do canvas ----------

/**
 * Prende (terminal) ou solta (null) uma sessão de fora: presa, ela aparece embaixo do agente, como os subagentes.
 * Soltar à mão grava null, para a marca do MCP não prender de novo.
 */
export function marcarDono(sessao, terminal) {
  const id = String(sessao || '').slice(0, 80)
  if (!/^[\w-]+$/.test(id)) throw new Error('sessão inválida')
  if (terminal !== null && !terminais.has(String(terminal))) throw new Error('agente não encontrado no canvas')
  canvas.donos = { ...(canvas.donos || {}), [id]: terminal === null ? null : String(terminal) }
  avisar()
  gravar()
  return { sessao: id, dono: canvas.donos[id] }
}

/** Lê as marcas que o MCP das sessões grava (COLMEIA_DONO) e prende cada sessão nova ao terminal dono. */
function lerDonos() {
  let arquivos = []
  try { arquivos = fs.readdirSync(DIR_DONOS).filter((f) => f.endsWith('.json')) } catch { return }
  const proprias = new Set([...terminais.values()].map((t) => t.sessao).filter(Boolean))
  let mudou = false
  for (const f of arquivos) {
    const arq = path.join(DIR_DONOS, f)
    let m
    try { m = JSON.parse(fs.readFileSync(arq, 'utf8')) } catch { continue }
    let vivo = false
    try { process.kill(Number(m.pid), 0); vivo = true } catch (e) { vivo = e.code === 'EPERM' }
    if (!vivo) { fs.rm(arq, { force: true }, () => {}); continue }
    const sessao = sessaoPorPid(Number(m.pid))?.id
    if (!sessao || proprias.has(sessao) || (canvas.donos && sessao in canvas.donos) || !terminais.has(String(m.dono))) continue
    canvas.donos = { ...(canvas.donos || {}), [sessao]: String(m.dono) }
    mudou = true
  }
  if (mudou) { avisar(); gravar() }
  vigiarPresas()
}

// O usuário só fala com o agente: sessão presa que parou pedindo permissão ou resposta vira aviso para o dono,
// que a traz para o canvas como trabalhador (trazer_sessao) e responde ele mesmo. Um aviso por parada.
const avisadas = new Map() // sessão -> texto do aviso
function vigiarPresas() {
  for (const [sessao, dono] of Object.entries(canvas.donos || {})) {
    const t = dono ? terminais.get(dono) : null
    const a = t?.vivo ? sessaoAberta(sessao) : null
    if (!a?.esperando) {
      // saiu da espera antes de o dono parar para ler: o aviso ainda na fila já não vale
      const texto = avisadas.get(sessao)
      if (texto && t) { const i = t.avisos.indexOf(texto); if (i >= 0) { t.avisos.splice(i, 1); avisar() } }
      avisadas.delete(sessao)
      continue
    }
    if (avisadas.has(sessao)) continue
    const permissao = /permiss/i.test(a.motivo || '')
    const nome = a.nome || sessao.slice(0, 8)
    const texto = naLingua([
      `[Aviso do painel] A sessão "${nome}" (${sessao}), que você abriu fora do canvas, está parada esperando ${permissao ? 'um pedido de permissão' : 'uma resposta'}.`,
      'O usuário não responde a sessões abertas por agentes: quem responde é você.',
      `Traga-a para o canvas como seu trabalhador com a ferramenta trazer_sessao (sessao: "${sessao}"), depois veja o pedido com esperar_terminal ou ler_terminal e responda com mandar_terminal.`,
    ], [
      `[Panel notice] The session "${nome}" (${sessao}), which you opened outside the canvas, is stopped waiting for ${permissao ? 'a permission request' : 'an answer'}.`,
      'The user does not answer sessions opened by agents: you do.',
      `Bring it to the canvas as your worker with the trazer_sessao tool (sessao: "${sessao}"), then see the request with esperar_terminal or ler_terminal and answer with mandar_terminal.`,
    ], [
      `[Aviso del panel] La sesión "${nome}" (${sessao}), que abriste fuera del canvas, está detenida esperando ${permissao ? 'un pedido de permiso' : 'una respuesta'}.`,
      'El usuario no responde a sesiones abiertas por agentes: quien responde eres tú.',
      `Tráela al canvas como tu trabajador con la herramienta trazer_sessao (sessao: "${sessao}"), luego mira el pedido con esperar_terminal o ler_terminal y responde con mandar_terminal.`,
    ]).join('\n')
    avisadas.set(sessao, texto)
    mandar(t.id, texto, true)
  }
}

let httpAtual = null
/** WebSocket /api/terminais/<id>/ws?chave=... no mesmo servidor do Vite (o HMR usa outro protocolo). valida(chave, ip): a chave lida a cada conexão. */
export function ligarWebSocket(httpServer, autoriza) {
  httpAtual = httpServer
  const wss = new WebSocketServer({ noServer: true })
  httpServer.on('upgrade', async (req, socket, head) => {
    socket.on('error', () => {}) // caiu enquanto a entrada é conferida no banco
    // um erro solto aqui encerra a Colmeia: um endereço como "//", que não é endereço, bastava
    try {
      const u = new URL(req.url || '/', 'http://painel')
      const m = u.pathname.match(/^\/api\/terminais\/([\w-]+)\/ws$/)
      if (!m) return
      const origem = req.headers.origin
      const deFora = !!origem && new URL(origem).host !== req.headers.host
      const t = terminais.get(m[1])
      if (deFora || !t || !(await autoriza(req))) { socket.destroy(); return }
      wss.handleUpgrade(req, socket, head, (ws) => conectar(t, ws))
    } catch { socket.destroy() }
  })
}
