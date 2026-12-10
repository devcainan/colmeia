// Áudio solto num terminal vira texto: whisper.cpp no processador, baixado na primeira vez (o áudio não sai do PC).
// O navegador já entrega WAV 16 kHz mono (src/lib/audio.ts), então aqui não precisa de ffmpeg.
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import crypto from 'node:crypto'
import { execFile } from 'node:child_process'
import { pipeline } from 'node:stream/promises'
import { Readable, Transform } from 'node:stream'
import { promisify } from 'node:util'

const exec = promisify(execFile)
const DIR = path.join(process.env.LOCALAPPDATA || os.homedir(), 'Colmeia', 'whisper')
const PROGRAMA = {
  url: 'https://github.com/ggml-org/whisper.cpp/releases/download/b5907/whisper-bin-x64.zip',
  sha256: 'ecca07b277d943e9b9f4712856a144b857271a6b333104e511e1988e80db582b',
}
// large-v3-turbo quantizado: o melhor português que roda bem só no processador (~550 MB)
const MODELO = {
  url: 'https://huggingface.co/ggerganov/whisper.cpp/resolve/main/ggml-large-v3-turbo-q5_0.bin',
  sha256: '394221709cd5ad1f40c46e6031ca61bce88931e6e088c188294c6d5a55ffa7e2',
}
const ARQ_MODELO = path.join(DIR, 'ggml-large-v3-turbo-q5_0.bin')
const PASTA_BIN = path.join(DIR, 'bin')

/** Baixa conferindo o sha256: só vira o arquivo final se bater. */
async function baixar({ url, sha256 }, destino) {
  const r = await fetch(url)
  if (!r.ok || !r.body) throw new Error(`não deu para baixar o transcritor (HTTP ${r.status})`)
  const parte = `${destino}.parte`
  const hash = crypto.createHash('sha256')
  const contar = new Transform({ transform(c, _, feito) { hash.update(c); feito(null, c) } })
  await pipeline(Readable.fromWeb(r.body), contar, fs.createWriteStream(parte))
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

let instalando = null
/** Garante programa e modelo no disco (só baixa o que falta). */
export function instalar() {
  instalando ??= (async () => {
    fs.mkdirSync(DIR, { recursive: true })
    if (!acharPrograma()) {
      const zip = path.join(DIR, 'whisper-bin-x64.zip')
      await baixar(PROGRAMA, zip)
      fs.mkdirSync(PASTA_BIN, { recursive: true })
      // tar do Windows (10 em diante) abre zip
      await exec(path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'tar.exe'), ['-xf', zip, '-C', PASTA_BIN], { windowsHide: true })
      fs.rmSync(zip, { force: true })
      if (!acharPrograma()) throw new Error('whisper-cli.exe não veio no pacote do transcritor')
    }
    if (!fs.existsSync(ARQ_MODELO)) await baixar(MODELO, ARQ_MODELO)
  })().finally(() => { instalando = null })
  return instalando
}

export const ehWav = (b) => b.length > 44 && b.toString('latin1', 0, 4) === 'RIFF' && b.toString('latin1', 8, 12) === 'WAVE'

let fila = Promise.resolve()
/** WAV 16 kHz mono → texto. Um áudio por vez: dois whisper juntos dobram a memória e nenhum acaba antes. */
export function transcrever(wav) {
  if (!ehWav(wav)) return Promise.reject(new Error('o áudio precisa chegar como WAV'))
  const vez = fila.then(() => rodar(wav))
  fila = vez.catch(() => {})
  return vez
}

async function rodar(wav) {
  await instalar()
  const arq = path.join(os.tmpdir(), `colmeia-audio-${crypto.randomBytes(4).toString('hex')}.wav`)
  fs.writeFileSync(arq, wav)
  try {
    // shortcut: idioma fixo em português (áudio curto de WhatsApp erra na detecção); trocar por "auto" se vier áudio em outra língua
    // -mc 0: cada trecho sem o texto do anterior; com ele, um áudio de 2 min do WhatsApp entrou em loop e repetiu a mesma frase 11 vezes
    const { stdout } = await exec(acharPrograma(), ['-m', ARQ_MODELO, '-f', arq, '-l', 'pt', '-nt', '-np', '-mc', '0', '-t', String(Math.min(8, os.availableParallelism()))],
      { timeout: 15 * 60e3, maxBuffer: 16 << 20, windowsHide: true })
    return stdout.replace(/\s+/g, ' ').trim()
  } finally {
    fs.rmSync(arq, { force: true })
  }
}
