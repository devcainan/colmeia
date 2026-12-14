// Áudio solto num terminal: o navegador decodifica (ogg do WhatsApp, mp3, m4a, wav...) e manda WAV 16 kHz mono,
// o formato que o whisper do servidor lê. Assim o servidor não precisa de ffmpeg.
import { t } from './idioma.ts'

const TAXA = 16000

export const ehAudio = (f: { type: string; name: string }) =>
  f.type.startsWith('audio/') || /\.(ogg|oga|opus|mp3|m4a|aac|wav|flac|weba)$/i.test(f.name)

/** 42 → "0:42"; 125 → "2:05" */
export function duracao(segundos: number) {
  const s = Math.round(segundos)
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

/** PCM em float (-1 a 1) → arquivo WAV de 16 bits, mono. */
export function wavDe(pcm: Float32Array, taxa = TAXA): ArrayBuffer {
  const buf = new ArrayBuffer(44 + pcm.length * 2)
  const v = new DataView(buf)
  const txt = (o: number, s: string) => [...s].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)))
  txt(0, 'RIFF'); v.setUint32(4, 36 + pcm.length * 2, true); txt(8, 'WAVE')
  txt(12, 'fmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true)
  v.setUint32(24, taxa, true); v.setUint32(28, taxa * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true)
  txt(36, 'data'); v.setUint32(40, pcm.length * 2, true)
  pcm.forEach((x, i) => { const c = Math.max(-1, Math.min(1, x)); v.setInt16(44 + i * 2, c < 0 ? c * 0x8000 : c * 0x7fff, true) })
  return buf
}

/** Arquivo de áudio → WAV 16 kHz mono e a duração. O decodeAudioData já converte para a taxa do contexto. */
export async function paraWav16k(arq: Blob): Promise<{ wav: Blob; segundos: number }> {
  let audio: AudioBuffer
  try { audio = await new OfflineAudioContext(1, 1, TAXA).decodeAudioData(await arq.arrayBuffer()) }
  catch { throw new Error(t('o navegador não conseguiu abrir este áudio')) }
  const pcm = new Float32Array(audio.length)
  for (let c = 0; c < audio.numberOfChannels; c++) audio.getChannelData(c).forEach((x, i) => { pcm[i] += x / audio.numberOfChannels })
  return { wav: new Blob([wavDe(pcm)], { type: 'audio/wav' }), segundos: audio.duration }
}
