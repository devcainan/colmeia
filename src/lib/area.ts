// Cópia do canvas para a área de transferência, como no n8n: um JSON com marca e versão que só a Colmeia lê.
// O Ctrl+C e o "Gerar handoff" escrevem; o Ctrl+V de qualquer Colmeia recria os itens. Imagens vão embutidas (data:).
import type { Bloco, Forma, TipoForma, TipoWidget, Widget } from './tipos.ts'

export const VERSAO_AREA = 1
const MAX_HANDOFF = 200000

export type ItemSessao = { tipo: 'sessao'; agente: 'claude' | 'codex'; titulo: string; pasta: string; handoff: string; x: number; y: number }
export type ItemBloco = { tipo: 'bloco'; bloco: Pick<Bloco, 'tipo' | 'titulo' | 'texto' | 'itens' | 'abas' | 'cor'>; x: number; y: number; w?: number; h?: number }
export type ItemForma = { tipo: 'forma'; forma: Omit<Forma, 'id' | 'criadoEm'>; arquivo?: string; x: number; y: number; w: number; h: number }
export type ItemWidget = { tipo: 'widget'; widget: Pick<Widget, 'tipo' | 'titulo' | 'config'>; x: number; y: number; w?: number; h?: number }
export type ItemArea = ItemSessao | ItemBloco | ItemForma | ItemWidget
export interface Area { colmeia: 'canvas'; versao: number; itens: ItemArea[]; ligacoes: [number, number][] }

const FORMAS: TipoForma[] = ['frame', 'retangulo', 'texto', 'imagem', 'desenho', 'video', 'pagina']
const WIDGETS: TipoWidget[] = ['validacoes', 'deploy', 'producao', 'botoes', 'cronometro', 'calculadora']

/** Posições relativas ao canto de cima à esquerda do grupo: o Ctrl+V põe o grupo no ponto do mouse. */
export function montarArea(itens: ItemArea[], ligacoes: [number, number][]): Area {
  const x0 = Math.min(...itens.map((i) => i.x))
  const y0 = Math.min(...itens.map((i) => i.y))
  return { colmeia: 'canvas', versao: VERSAO_AREA, itens: itens.map((i) => ({ ...i, x: i.x - x0, y: i.y - y0 })), ligacoes }
}

const fin = (v: unknown) => typeof v === 'number' && Number.isFinite(v)
const txt = (v: unknown) => typeof v === 'string'
const obj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v)
const medida = (v: unknown) => v === undefined || fin(v)

function itemValido(i: unknown): boolean {
  if (!obj(i) || !fin(i.x) || !fin(i.y)) return false
  if (i.tipo === 'sessao') {
    return (i.agente === 'claude' || i.agente === 'codex') && txt(i.titulo) && txt(i.pasta)
      && txt(i.handoff) && !!(i.handoff as string).trim() && (i.handoff as string).length <= MAX_HANDOFF
  }
  if (i.tipo === 'bloco') {
    const b = i.bloco
    return obj(b) && (b.tipo === 'nota' || b.tipo === 'checklist') && txt(b.titulo) && txt(b.texto)
      && Array.isArray(b.itens) && (b.abas === undefined || Array.isArray(b.abas)) && medida(i.w) && medida(i.h)
  }
  if (i.tipo === 'forma') {
    const f = i.forma
    return obj(f) && FORMAS.includes(f.tipo as TipoForma) && fin(i.w) && fin(i.h) && (i.arquivo === undefined || (txt(i.arquivo) && (i.arquivo as string).startsWith('data:')))
  }
  if (i.tipo === 'widget') {
    const w = i.widget
    return obj(w) && WIDGETS.includes(w.tipo as TipoWidget) && txt(w.titulo) && obj(w.config) && medida(i.w) && medida(i.h)
  }
  return false
}

/** Texto colado → cópia da Colmeia, 'nova' (versão que esta não conhece) ou null (texto comum ou cópia quebrada). */
export function lerArea(texto: string): Area | 'nova' | null {
  let a: unknown
  try { a = JSON.parse(texto) } catch { return null }
  if (!obj(a) || a.colmeia !== 'canvas' || !fin(a.versao) || !Array.isArray(a.itens)) return null
  if ((a.versao as number) > VERSAO_AREA) return 'nova'
  const itens = a.itens as unknown[]
  if (!itens.length || !itens.every(itemValido)) return null
  const n = itens.length
  const ligacoes = (Array.isArray(a.ligacoes) ? a.ligacoes : []).filter((l): l is [number, number] =>
    Array.isArray(l) && l.length === 2 && l.every((k) => Number.isInteger(k) && k >= 0 && k < n) && l[0] !== l[1])
  return { colmeia: 'canvas', versao: a.versao as number, itens: itens as ItemArea[], ligacoes }
}

/**
 * Põe o texto na área de transferência. A Colmeia abre por http://IP (contexto não seguro, sem navigator.clipboard):
 * o caminho que funciona é o execCommand dentro do clique do usuário.
 */
export function copiarTexto(texto: string): boolean {
  const t = document.createElement('textarea')
  t.value = texto
  t.setAttribute('readonly', '')
  t.style.cssText = 'position:fixed;left:-9999px;top:0;opacity:0'
  document.body.appendChild(t)
  t.select()
  let ok = false
  try { ok = document.execCommand('copy') } catch { ok = false }
  t.remove()
  if (!ok && window.isSecureContext && navigator.clipboard) { void navigator.clipboard.writeText(texto); return true }
  return ok
}

/** Arquivo da imagem ou do vídeo como data: para viajar dentro da cópia; acima do limite devolve null. */
export async function dataUrlDe(url: string, limite = 20e6): Promise<string | null> {
  const r = await fetch(url)
  if (!r.ok) throw new Error(`HTTP ${r.status}`)
  // vídeo de até 400 MB: pelo tamanho do cabeçalho, sem baixar o arquivo só para descartar
  if (Number(r.headers.get('content-length')) > limite) { void r.body?.cancel(); return null }
  const blob = await r.blob()
  if (blob.size > limite) return null
  return new Promise((ok, falha) => {
    const leitor = new FileReader()
    leitor.onload = () => ok(String(leitor.result))
    leitor.onerror = () => falha(leitor.error)
    leitor.readAsDataURL(blob)
  })
}
