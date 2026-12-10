// Handoff manual ("Gerar handoff" no botão direito): uma cópia da conversa em segundo plano escreve o resumo para
// outro agente continuar. Não toca no agente original, funciona com o terminal fechado e não grava sessão nova.
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import crypto from 'node:crypto'
import { execFile } from 'node:child_process'
import { CLAUDE, CODEX_JS, HERDADAS } from './terminais.mjs'

export const PEDIDO_HANDOFF = 'Escreva agora um handoff completo desta conversa para outro agente continuar o trabalho sem perguntar nada a ninguém, possivelmente em outro PC. Inclua: objetivo e por quê; o que já foi feito; decisões tomadas e o motivo de cada uma; arquivos criados ou mexidos; o estado de cada item da checklist; pasta e branch; como conferir o estado atual; o próximo passo exato. Não cite ids do canvas (notas e checklists ganham ids novos no destino). Não use ferramentas. Responda só com o handoff, em Markdown, em português.'

// o Claude avisa no stderr que o login vai vencer: não é o erro
const AVISO_LOGIN = /^Warning:.*sign-in/i

export function comandoHandoff({ agente, sessao, modelo, saida }) {
  // Codex: as opções vêm antes de fork; sem --skip-git-repo-check falha fora de pasta confiável
  if (agente === 'codex') return { arquivo: process.execPath, args: [CODEX_JS, 'exec', '--ephemeral', '--skip-git-repo-check', '-s', 'read-only', '-o', saida, 'fork', sessao, PEDIDO_HANDOFF] }
  // --tools= numa peça só: '--tools ""' separado engole o pedido
  return { arquivo: CLAUDE, args: ['-p', '--resume', sessao, '--fork-session', '--no-session-persistence', '--strict-mcp-config', '--tools=', ...(modelo ? ['--model', modelo] : []), '--', PEDIDO_HANDOFF] }
}

// sessão -> pedido em andamento: quem pede de novo (janela fechada e aberta) espera o mesmo resultado, sem outra cópia
const gerando = new Map()

export function gerarHandoff(dados) {
  if (!gerando.has(dados.sessao)) gerando.set(dados.sessao, gerar(dados).finally(() => gerando.delete(dados.sessao)))
  return gerando.get(dados.sessao)
}

async function gerar({ sessao, agente, pasta, modelo }) {
  const saida = path.join(os.tmpdir(), `colmeia-handoff-${crypto.randomBytes(4).toString('hex')}.md`)
  try {
    const { arquivo, args } = comandoHandoff({ agente, sessao, modelo, saida })
    // sem PAINEL_TERMINAL e COLMEIA_DONO: a cópia não pode aparecer como filha de um terminal do canvas
    const env = {}
    for (const [k, v] of Object.entries(process.env)) if (!HERDADAS.test(k) && k !== 'PAINEL_TERMINAL' && k !== 'COLMEIA_DONO') env[k] = v
    let cwd = os.homedir()
    try { if (pasta && fs.statSync(pasta).isDirectory()) cwd = pasta } catch { /* pasta sumiu */ }
    const { erro, stdout, stderr } = await new Promise((ok) => {
      const filho = execFile(arquivo, args, { cwd, env, timeout: 600000, maxBuffer: 20e6, windowsHide: true }, (erro, stdout, stderr) => ok({ erro, stdout, stderr }))
      filho.stdin?.end()
    })
    const texto = (agente === 'codex' ? (fs.existsSync(saida) ? fs.readFileSync(saida, 'utf8') : '') : String(stdout)).trim()
    if (erro || !texto) {
      const linha = String(stderr || '').split(/\r?\n/).map((l) => l.trim()).filter((l) => l && !AVISO_LOGIN.test(l)).at(-1)
      throw new Error(erro?.killed ? 'a cópia da conversa passou de 10 minutos' : linha || erro?.message || 'a cópia da conversa não respondeu')
    }
    return texto
  } finally {
    fs.rm(saida, { force: true }, () => {})
  }
}
