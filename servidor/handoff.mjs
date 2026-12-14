// Handoff manual ("Gerar handoff" no botão direito): uma cópia da conversa em segundo plano escreve o resumo para
// outro agente continuar. Não toca no agente original, funciona com o terminal fechado e não grava sessão nova.
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import crypto from 'node:crypto'
import { execFile } from 'node:child_process'
import { comoRodar, HERDADAS } from './terminais.mjs'
import { naLingua } from './ajustes.mjs'

// no idioma dos agentes (Configurações > Idioma): o handoff sai escrito nele
export const PEDIDO_HANDOFF = {
  pt: 'Escreva agora um handoff completo desta conversa para outro agente continuar o trabalho sem perguntar nada a ninguém, possivelmente em outro PC. Inclua: objetivo e por quê; o que já foi feito; decisões tomadas e o motivo de cada uma; arquivos criados ou mexidos; o estado de cada item da checklist; pasta e branch; como conferir o estado atual; o próximo passo exato. Não cite ids do canvas (notas e checklists ganham ids novos no destino). Não use ferramentas. Responda só com o handoff, em Markdown, em português.',
  en: 'Write a complete handoff of this conversation now, so another agent can continue the work without asking anyone anything, possibly on another PC. Include: the goal and why; what has been done; decisions made and the reason for each; files created or changed; the state of each checklist item; folder and branch; how to check the current state; the exact next step. Do not mention canvas ids (notes and checklists get new ids at the destination). Do not use tools. Reply only with the handoff, in Markdown, in English.',
  es: 'Escribe ahora un handoff completo de esta conversación para que otro agente continúe el trabajo sin preguntar nada a nadie, posiblemente en otro PC. Incluye: el objetivo y por qué; lo que ya se hizo; las decisiones tomadas y el motivo de cada una; los archivos creados o modificados; el estado de cada ítem de la checklist; carpeta y rama; cómo comprobar el estado actual; el siguiente paso exacto. No cites ids del canvas (las notas y checklists reciben ids nuevos en el destino). No uses herramientas. Responde solo con el handoff, en Markdown, en español.',
}
export const pedidoHandoff = () => naLingua(PEDIDO_HANDOFF.pt, PEDIDO_HANDOFF.en, PEDIDO_HANDOFF.es)

// o Claude avisa no stderr que o login vai vencer: não é o erro
const AVISO_LOGIN = /^Warning:.*sign-in/i

export function comandoHandoff({ agente, sessao, modelo, saida }) {
  // Codex: as opções vêm antes de fork; sem --skip-git-repo-check falha fora de pasta confiável
  // o programa é o das Configurações (Agentes) ou o achado sozinho, como nos terminais
  const p = comoRodar(agente === 'codex' ? 'codex' : 'claude')
  if (agente === 'codex') return { arquivo: p.arquivo, args: [...p.args, 'exec', '--ephemeral', '--skip-git-repo-check', '-s', 'read-only', '-o', saida, 'fork', sessao, pedidoHandoff()] }
  // --tools= numa peça só: '--tools ""' separado engole o pedido
  return { arquivo: p.arquivo, args: [...p.args, '-p', '--resume', sessao, '--fork-session', '--no-session-persistence', '--strict-mcp-config', '--tools=', ...(modelo ? ['--model', modelo] : []), '--', pedidoHandoff()] }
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
