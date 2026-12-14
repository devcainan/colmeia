// Áudio solto num terminal vira texto: whisper.cpp no processador, baixado na primeira vez (o áudio não sai do PC).
// O navegador já entrega WAV 16 kHz mono (src/lib/audio.ts), então aqui não precisa de ffmpeg.
// Modelo e idioma vêm das Configurações (Áudio para texto); lá também dá para baixar antes e apagar.
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import crypto from 'node:crypto'
import { execFile } from 'node:child_process'
import { pipeline } from 'node:stream/promises'
import { Readable, Transform } from 'node:stream'
import { promisify } from 'node:util'
import { ajustes } from './ajustes.mjs'

const exec = promisify(execFile)
// COLMEIA_WHISPER troca a pasta (teste numa pasta temporária sem mexer na de verdade)
export const DIR = process.env.COLMEIA_WHISPER || path.join(process.env.LOCALAPPDATA || os.homedir(), 'Colmeia', 'whisper')
const PROGRAMA = {
  url: 'https://github.com/ggml-org/whisper.cpp/releases/download/b5907/whisper-bin-x64.zip',
  sha256: 'ecca07b277d943e9b9f4712856a144b857271a6b333104e511e1988e80db582b',
}
const ZIP = path.join(DIR, 'whisper-bin-x64.zip')
// sha256 e tamanho oficiais: huggingface.co/api/models/ggerganov/whisper.cpp/tree/main (lfs.oid)
export const MODELOS = {
  rapido: { arquivo: 'ggml-base.bin', bytes: 147951465, sha256: '60ed5bc3dd14eea856493d334349b405782ddcaf0028d4b5df4088345fba2efe' },
  equilibrado: { arquivo: 'ggml-small.bin', bytes: 487601967, sha256: '1be3a9b2063867b937e64e2ec7483364a79917e157fa98c5d94b5c1fffea987b' },
  // large-v3-turbo quantizado: o melhor português que roda bem só no processador
  preciso: { arquivo: 'ggml-large-v3-turbo-q5_0.bin', bytes: 574041195, sha256: '394221709cd5ad1f40c46e6031ca61bce88931e6e088c188294c6d5a55ffa7e2' },
}
const PASTA_BIN = path.join(DIR, 'bin')
const modeloEscolhido = () => MODELOS[ajustes().audio.modelo] || MODELOS.preciso

let progresso = null // download em andamento: { arquivo, feito, total }

/** Baixa conferindo o sha256: só vira o arquivo final se bater. */
export async function baixar({ url, sha256 }, destino) {
  const r = await fetch(url)
  if (!r.ok || !r.body) throw new Error(`não deu para baixar o transcritor (HTTP ${r.status})`)
  const parte = `${destino}.parte`
  const hash = crypto.createHash('sha256')
  const p = (progresso = { arquivo: path.basename(destino), feito: 0, total: Number(r.headers.get('content-length')) || 0 })
  const contar = new Transform({ transform(c, _, feito) { hash.update(c); p.feito += c.length; feito(null, c) } })
  try {
    await pipeline(Readable.fromWeb(r.body), contar, fs.createWriteStream(parte))
  } catch (e) {
    fs.rmSync(parte, { force: true })
    throw e
  } finally {
    progresso = null
  }
  if (hash.digest('hex') !== sha256) { fs.rmSync(parte, { force: true }); throw new Error('o transcritor baixado veio diferente do esperado') }
  fs.renameSync(parte, destino)
}

function acharPrograma(pasta = PASTA_BIN) {
  if (!fs.existsSync(pasta)) return null
  for (const e of fs.readdirSync(pasta, { withFileTypes: true })) {
    const p = path.join(pasta, e.name)
    if (e.isFile() && e.name.toLowerCase() === 'whisper-cli.exe') return p
    if (e.isDirectory()) { const achou = acharPrograma(p); if (achou) return achou }
  }
  return null
}

/** Programa e o modelo pedido no disco (só baixa o que falta). Devolve o arquivo do modelo. */
async function garantir(modelo) {
  fs.mkdirSync(DIR, { recursive: true })
  if (!acharPrograma()) {
    await baixar(PROGRAMA, ZIP)
    fs.mkdirSync(PASTA_BIN, { recursive: true })
    // tar do Windows (10 em diante) abre zip
    await exec(path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'tar.exe'), ['-xf', ZIP, '-C', PASTA_BIN], { windowsHide: true })
    fs.rmSync(ZIP, { force: true })
    if (!acharPrograma()) throw new Error('whisper-cli.exe não veio no pacote do transcritor')
  }
  const arq = path.join(DIR, modelo.arquivo)
  if (!fs.existsSync(arq)) await baixar({ url: `https://huggingface.co/ggerganov/whisper.cpp/resolve/main/${modelo.arquivo}`, sha256: modelo.sha256 }, arq)
  return arq
}

export const ehWav = (b) => b.length > 44 && b.toString('latin1', 0, 4) === 'RIFF' && b.toString('latin1', 8, 12) === 'WAVE'

// Uma coisa por vez (transcrever, baixar, apagar): dois whisper juntos dobram a memória e nenhum acaba antes,
// e apagar no meio de um download ou de uma transcrição quebraria os dois
let fila = Promise.resolve()
function naFila(f) {
  const vez = fila.then(f)
  fila = vez.catch(() => {})
  return vez
}

/** WAV 16 kHz mono → texto. */
export function transcrever(wav) {
  if (!ehWav(wav)) return Promise.reject(new Error('o áudio precisa chegar como WAV'))
  return naFila(() => rodar(wav))
}

async function rodar(wav) {
  const modelo = await garantir(modeloEscolhido())
  const arq = path.join(os.tmpdir(), `colmeia-audio-${crypto.randomBytes(4).toString('hex')}.wav`)
  fs.writeFileSync(arq, wav)
  try {
    // -l: o idioma das Configurações (auto deixa o whisper descobrir; em áudio curto de WhatsApp ele erra, por isso o padrão é pt)
    // -mc 0: cada trecho sem o texto do anterior; com ele, um áudio de 2 min do WhatsApp entrou em loop e repetiu a mesma frase 11 vezes
    const { stdout } = await exec(acharPrograma(), ['-m', modelo, '-f', arq, '-l', ajustes().audio.idioma, '-nt', '-np', '-mc', '0', '-t', String(Math.min(8, os.availableParallelism()))],
      { timeout: 15 * 60e3, maxBuffer: 16 << 20, windowsHide: true })
    return stdout.replace(/\s+/g, ' ').trim()
  } finally {
    fs.rmSync(arq, { force: true })
  }
}

// ---------- Configurações > Áudio para texto ----------

let pedido = null // "Baixar agora" na fila ou baixando
let falha = null

const tamanho = (p) => {
  try {
    const s = fs.statSync(p)
    return s.isDirectory() ? fs.readdirSync(p).reduce((t, n) => t + tamanho(path.join(p, n)), 0) : s.size
  } catch { return 0 }
}

/** O que está baixado, quanto ocupa e o download em andamento. */
export function estadoTranscritor() {
  const modelos = Object.fromEntries(Object.entries(MODELOS).map(([id, m]) => [id, { baixado: fs.existsSync(path.join(DIR, m.arquivo)), bytes: m.bytes }]))
  const ocupado = tamanho(PASTA_BIN) + Object.values(MODELOS).reduce((t, m) => t + tamanho(path.join(DIR, m.arquivo)), 0)
  const baixando = pedido || progresso ? { arquivo: progresso?.arquivo ?? null, feito: progresso?.feito ?? 0, total: progresso?.total ?? 0 } : null
  return { pasta: DIR, programa: !!acharPrograma(), modelos, ocupado, baixando, erro: falha }
}

/** Baixar agora o programa e o modelo escolhido, em segundo plano (a aba acompanha pelo estado). */
export function baixarTranscritor() {
  if (!pedido) {
    falha = null
    pedido = naFila(() => garantir(modeloEscolhido())).catch((e) => { falha = e.message }).finally(() => { pedido = null })
  }
  return estadoTranscritor()
}

/** Apaga o programa e os modelos, depois do que estiver na fila. Só os arquivos que a Colmeia baixa: nada mais da pasta. */
export function apagarTranscritor() {
  return naFila(() => {
    fs.rmSync(PASTA_BIN, { recursive: true, force: true })
    for (const f of [ZIP, ...Object.values(MODELOS).map((m) => path.join(DIR, m.arquivo))]) {
      fs.rmSync(f, { force: true })
      fs.rmSync(`${f}.parte`, { force: true })
    }
    try { fs.rmdirSync(DIR) } catch { /* sobrou arquivo de fora: a pasta fica */ }
    falha = null
  }).then(estadoTranscritor)
}
