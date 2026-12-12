// Status line dos Claude que a Colmeia abre: guarda os limites do plano (rate_limits, documentado no status line
// do Claude Code) para o uso-plano.mjs ler. O `claude -p /usage` parou de trazer as porcentagens (2.1.345).
// Não escreve nada na tela: a linha de status do terminal fica vazia, como sem status line.
import fs from 'node:fs'
import { ARQ_LIMITES, DIR_USO } from './uso-plano.mjs'

let entrada = ''
process.stdin.setEncoding('utf8')
process.stdin.on('data', (d) => (entrada += d))
process.stdin.on('end', () => {
  try {
    const r = JSON.parse(entrada).rate_limits
    if (!r) return // só vem para Pro/Max, e depois da primeira resposta da sessão
    fs.mkdirSync(DIR_USO, { recursive: true })
    // grava ao lado e troca: o painel nunca lê um arquivo pela metade
    const tmp = `${ARQ_LIMITES}.${process.pid}`
    fs.writeFileSync(tmp, JSON.stringify({ ...r, em: Date.now() }))
    fs.renameSync(tmp, ARQ_LIMITES)
  } catch { /* entrada sem JSON ou arquivo preso por outro terminal: fica a leitura anterior */ }
})
