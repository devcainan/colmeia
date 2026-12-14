// Aparência deste aparelho (Configurações > Aparência): as escolhas viram atributos e variáveis CSS no <html>,
// e o index.css faz o resto. Aqui só a parte sem React, para o teste rodar no node (useAparencia.ts aplica).
import type { ITheme } from '@xterm/xterm'
import { t } from './idioma.ts'

export type Tema = 'dark' | 'light' | 'sistema'
export type Movimento = 'sistema' | 'menos' | 'normal'
export type Papel = 'claude' | 'codex' | 'lider' | 'trabalhador' | 'putty'
export type CoresAgentes = Partial<Record<Papel, string>>
export type CoresTerminal = 'escuro' | 'painel' | 'contraste'
export interface PrefTerminal { fonte: string; tamanho: number; cores: CoresTerminal }

const HEX = /^#[0-9a-f]{6}$/i
const entre = (n: number, min: number, max: number) => (Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : min)

/** Escuro ou claro de fato: "sistema" segue o prefers-color-scheme. */
export const escuroDe = (tema: string, sistemaEscuro: boolean) => (tema === 'sistema' ? sistemaEscuro : tema !== 'light')

/** "Seguir o sistema" segue o prefers-reduced-motion; "Normal" anima mesmo com o sistema pedindo menos. */
export const menosMovimentoDe = (m: string, sistemaPede: boolean) => m === 'menos' || (m !== 'normal' && sistemaPede)

// o rótulo (índice 1) é lido na hora de desenhar, para seguir o idioma da tela
const rotulada = <T extends unknown[]>(tupla: T, rotulo: () => string): T => Object.defineProperty(tupla, 1, { get: rotulo, enumerable: true })

export const DESTAQUES: [id: string, rotulo: string, cor: string | null][] = [
  rotulada(['neutro', '', null], () => t('Neutro')), rotulada(['azul', '', 'oklch(0.6 0.17 255)'], () => t('Azul')),
  rotulada(['verde', '', 'oklch(0.6 0.14 152)'], () => t('Verde')), rotulada(['violeta', '', 'oklch(0.6 0.2 295)'], () => t('Violeta')),
  rotulada(['laranja', '', 'oklch(0.63 0.17 50)'], () => t('Laranja')), rotulada(['rosa', '', 'oklch(0.6 0.2 350)'], () => t('Rosa')),
]

export const PAPEIS: [Papel, string][] = [
  ['claude', 'Claude'], ['codex', 'Codex'], rotulada(['lider', ''], () => t('Líder')), rotulada(['trabalhador', ''], () => t('Trabalhador')), ['putty', 'PuTTY'],
]
// Okabe-Ito: as cores que quem tem daltonismo ainda separa
export const DALTONISMO: Record<Papel, string> = { claude: '#E69F00', codex: '#0072B2', lider: '#F0E442', trabalhador: '#56B4E9', putty: '#999999' }
export const AMOSTRAS: [cor: string, nome: string][] = [
  rotulada(['#f87171', ''], () => t('vermelho')), rotulada(['#fb923c', ''], () => t('laranja')),
  rotulada(['#facc15', ''], () => t('amarelo')), rotulada(['#4ade80', ''], () => t('verde')),
  rotulada(['#2dd4bf', ''], () => t('verde-água')), rotulada(['#38bdf8', ''], () => t('azul-claro')),
  rotulada(['#818cf8', ''], () => t('anil')), rotulada(['#e879f9', ''], () => t('rosa')),
]
export const CORES_ICONE = AMOSTRAS.filter(([c]) => ['#f87171', '#facc15', '#4ade80', '#38bdf8', '#e879f9'].includes(c))

/** As variáveis que as escolhas põem no <html>. Valor '' = tirar (volta a do index.css). */
export function variaveis(p: { destaque: string; cores: CoresAgentes; texto: number; corMarca: string }): Record<string, string> {
  const d = DESTAQUES.find(([id]) => id === p.destaque)?.[2] ?? ''
  const marca = HEX.test(p.corMarca) ? p.corMarca : ''
  const texto = entre(p.texto, 85, 130)
  return {
    '--primary': d, '--ring': d, '--primary-foreground': d && 'oklch(0.985 0 0)',
    ...Object.fromEntries(PAPEIS.map(([k]) => [`--${k}`, HEX.test(p.cores?.[k] ?? '') ? p.cores[k]! : ''])),
    '--marca-a': marca, '--marca-b': marca,
    '--zoom-paginas': texto === 100 ? '' : String(texto / 100),
  }
}

/** Ícone da aba: o de sempre, ou o favo na cor escolhida para esta Colmeia. */
export const faviconDe = (cor: string) => (HEX.test(cor)
  ? `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="M12 2 20.66 7v10L12 22l-8.66-5V7Z" fill="${cor}"/><path d="M12 8.2 15.3 10.1v3.8L12 15.8l-3.3-1.9v-3.8Z" fill="#18181b"/></svg>`)}`
  : '/icone.svg')

// ---------- terminal ----------

export const FONTES_TERMINAL: [id: string, rotulo: string, css: string][] = [
  rotulada(['geist', '', '"Geist Mono Variable", ui-monospace, Consolas, monospace'], () => t('Geist Mono (padrão)')),
  ['cascadia', 'Cascadia Mono', '"Cascadia Mono", Consolas, monospace'],
  ['consolas', 'Consolas', 'Consolas, monospace'],
  ['courier', 'Courier New', '"Courier New", monospace'],
]
export const TERMINAL_PADRAO: PrefTerminal = { fonte: 'geist', tamanho: 12, cores: 'escuro' }

const barra = (c: string) => ({ scrollbarSliderBackground: `${c}29`, scrollbarSliderHoverBackground: `${c}57`, scrollbarSliderActiveBackground: `${c}70`, overviewRulerBorder: '#00000000' })
export const TEMAS_TERMINAL: Record<'escuro' | 'claro' | 'contraste', ITheme> = {
  escuro: {
    background: '#0c0c10', foreground: '#e6e6ea', cursor: '#e6e6ea', selectionBackground: '#3a3a4a',
    black: '#1c1c22', brightBlack: '#80808c', red: '#f0707a', brightRed: '#ff8f97', green: '#7ccf8a', brightGreen: '#98e3a4',
    yellow: '#e8c06a', brightYellow: '#f5d48a', blue: '#78a6f5', brightBlue: '#9bbdff', magenta: '#c49bf0', brightMagenta: '#d7b6ff',
    cyan: '#6fcfd6', brightCyan: '#8fe3e9', white: '#d6d6dc', brightWhite: '#ffffff', ...barra('#ffffff'),
  },
  claro: {
    background: '#fafafc', foreground: '#1c1c22', cursor: '#1c1c22', selectionBackground: '#c9d3ea',
    black: '#1c1c22', brightBlack: '#6b6b76', red: '#c4313b', brightRed: '#a3232c', green: '#2f7d3e', brightGreen: '#256a33',
    yellow: '#8a5a00', brightYellow: '#734b00', blue: '#2357b8', brightBlue: '#1b4699', magenta: '#8a3fb8', brightMagenta: '#73329b',
    cyan: '#1d727a', brightCyan: '#165d64', white: '#6b6b76', brightWhite: '#3a3a42', ...barra('#000000'),
  },
  contraste: {
    background: '#000000', foreground: '#ffffff', cursor: '#ffffff', selectionBackground: '#4d4d80',
    black: '#000000', brightBlack: '#c8c8c8', red: '#ff6b6b', brightRed: '#ff9494', green: '#3dff6e', brightGreen: '#8affa8',
    yellow: '#ffe14d', brightYellow: '#fff08a', blue: '#6cb6ff', brightBlue: '#a3d1ff', magenta: '#ff8cff', brightMagenta: '#ffb8ff',
    cyan: '#4df0ff', brightCyan: '#9af7ff', white: '#ffffff', brightWhite: '#ffffff', ...barra('#ffffff'),
  },
}

/** Opções do xterm para a escolha deste aparelho. O contraste mínimo do xterm clareia ou escurece até as cores
 *  que o próprio Claude Code escolhe, que contam com fundo escuro. */
export function opcoesDoTerminal(p: Partial<PrefTerminal>, escuro: boolean) {
  const nome = p.cores === 'contraste' ? 'contraste' : p.cores === 'painel' && !escuro ? 'claro' : 'escuro'
  return {
    fontFamily: (FONTES_TERMINAL.find(([id]) => id === p.fonte) ?? FONTES_TERMINAL[0])[2],
    fontSize: Math.round(entre(p.tamanho ?? 12, 10, 18)),
    theme: TEMAS_TERMINAL[nome],
    minimumContrastRatio: nome === 'contraste' ? 7 : nome === 'claro' ? 4.5 : 1,
  }
}
