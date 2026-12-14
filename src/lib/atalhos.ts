// Atalhos de teclado da Colmeia num mapa só. Os padrões são os de sempre; Configurações > Atalhos troca a tecla
// neste aparelho (preferência "atalhos", só com o que mudou). Quem trata a tecla compara com teclaDe(e).
import { t } from './idioma.ts'

export type Salvos = Record<string, string>
export interface Atalho { id: string; nome: string; padrao: string; fixo?: boolean }

export const PREF_ATALHOS = 'atalhos'

export const ATALHOS: { grupo: string; itens: Atalho[] }[] = [
  { grupo: 'Canvas', itens: [
    { id: 'desfazer', get nome() { return t('Desfazer') }, padrao: 'Ctrl+Z' },
    { id: 'refazer', get nome() { return t('Refazer') }, padrao: 'Ctrl+Shift+Z' },
    { id: 'refazer2', get nome() { return t('Refazer (outra tecla)') }, padrao: 'Ctrl+Y' },
    { id: 'apagar', get nome() { return t('Apagar o selecionado') }, padrao: 'Delete' },
    { id: 'apagar2', get nome() { return t('Apagar o selecionado (outra tecla)') }, padrao: 'Backspace' },
    { id: 'alinhar', get nome() { return t('Alinhar os selecionados (com Shift, ao contrário)') }, padrao: 'Espaço' },
    // copiar e colar vêm do navegador (eventos copy e paste): não dá para trocar a tecla
    { id: 'copiar', get nome() { return t('Copiar notas, checklists, formas e widgets') }, padrao: 'Ctrl+C', fixo: true },
    { id: 'colar', get nome() { return t('Colar imagem, texto ou cópia de uma Colmeia') }, padrao: 'Ctrl+V', fixo: true },
  ] },
  { get grupo() { return t('Ferramentas') }, itens: [
    { id: 'mover', get nome() { return t('Mover') }, padrao: 'V' },
    { id: 'frame', nome: 'Frame', padrao: 'F' },
    { id: 'retangulo', get nome() { return t('Retângulo') }, padrao: 'R' },
    { id: 'texto', get nome() { return t('Texto') }, padrao: 'T' },
    { id: 'lapis', get nome() { return t('Lápis') }, padrao: 'P' },
    { id: 'imagem', get nome() { return t('Imagem do computador') }, padrao: 'I' },
    { id: 'soltar', get nome() { return t('Largar a ferramenta (volta para Mover)') }, padrao: 'Esc', fixo: true },
  ] },
  { get grupo() { return t('Ir até o agente') }, itens: [
    { id: 'proximo', get nome() { return t('Próximo agente') }, padrao: 'Tab' },
    { id: 'anterior', get nome() { return t('Agente anterior') }, padrao: 'Shift+Tab' },
    { id: 'setas', get nome() { return t('Segurando a tecla do próximo: só os que trabalham') }, padrao: 'Setas', fixo: true },
  ] },
  { get grupo() { return t('Barra de cima') }, itens: [
    { id: 'comando', get nome() { return t('Barra de comando (no topo "Barra de comando")') }, padrao: 'Ctrl+K' },
  ] },
]

const TODOS = ATALHOS.flatMap((g) => g.itens)
export const PADRAO_ATALHOS: Salvos = Object.fromEntries(TODOS.map((a) => [a.id, a.padrao]))
// lido na hora (getter): o nome segue o idioma da tela
export const NOME_ATALHO: Salvos = Object.defineProperties({}, Object.fromEntries(TODOS.map((a) => [a.id, { get: () => a.nome, enumerable: true }])))

/** O mapa que vale: o padrão com o que este aparelho trocou (tecla de atalho fixo não troca). */
export const mapaDeAtalhos = (salvos: Salvos): Salvos =>
  ({ ...PADRAO_ATALHOS, ...Object.fromEntries(Object.entries(salvos).filter(([id]) => id in PADRAO_ATALHOS && !TODOS.find((a) => a.id === id)?.fixo)) })

const SO_MODIFICADOR = ['Control', 'Shift', 'Alt', 'Meta', 'AltGraph', 'Dead', 'Unidentified', 'Process']
const NOMES: Record<string, string> = { ' ': 'Espaço', Escape: 'Esc' }

/** A tecla como aparece na tela: "Espaço" e "Setas" ficam guardados em português e só se traduzem ao mostrar. */
export const mostrarTecla = (k: string) => k.split('+').map((p) => ({ Espaço: t('Espaço'), Setas: t('Setas') } as Record<string, string>)[p] ?? p).join('+')

type Tecla = Pick<KeyboardEvent, 'key' | 'code' | 'ctrlKey' | 'metaKey' | 'altKey' | 'shiftKey'>

/** "Ctrl+Shift+Z" de um aperto de tecla (Cmd do Mac conta como Ctrl). Só Ctrl, Shift ou Alt sozinhos: null. */
export function teclaDe(e: Tecla): string | null {
  if (SO_MODIFICADOR.includes(e.key)) return null
  // letra pela posição (KeyZ), como o Ctrl+Z já era: vale em qualquer layout de teclado
  const k = /^Key[A-Z]$/.test(e.code) ? e.code.slice(3) : NOMES[e.key] ?? (e.key.length === 1 ? e.key.toUpperCase() : e.key)
  return [(e.ctrlKey || e.metaKey) && 'Ctrl', e.altKey && 'Alt', e.shiftKey && 'Shift', k].filter(Boolean).join('+')
}

/** Qual destes atalhos a tecla apertou (o primeiro da lista), ou null. */
export function qualAtalho(e: Tecla, mapa: Salvos, ids: string[]): string | null {
  const t = teclaDe(e)
  return (t && ids.find((id) => mapa[id] === t)) || null
}

/** Para cada atalho com a tecla de outro: o id do outro. */
export function conflitos(mapa: Salvos): Map<string, string> {
  const m = new Map<string, string>()
  for (const [id, t] of Object.entries(mapa)) {
    const outro = Object.keys(mapa).find((x) => x !== id && mapa[x] === t)
    if (outro) m.set(id, outro)
  }
  return m
}
