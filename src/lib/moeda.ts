// Dinheiro na moeda escolhida em Configurações > Plano e custo (Real, Dólar ou Euro).
// O uso vem em dólar (preço da API) e as assinaturas em reais; o câmbio vem do servidor, em reais por dólar e por euro.
import { local } from './idioma.ts'

export type Moeda = 'BRL' | 'USD' | 'EUR'
export interface Cambio { moeda: Moeda; dolar: number | null; euro: number | null }

export const SIMBOLO: Record<Moeda, string> = { BRL: 'R$', USD: 'US$', EUR: '€' }

/** O valor na moeda pedida; sem a cotação necessária, fica em reais (se der) ou na moeda em que veio. */
export function converter(v: number, de: 'USD' | 'BRL', c: Cambio): [number, Moeda] {
  if (c.moeda === 'USD' && de === 'USD') return [v, 'USD']
  if (c.moeda === 'USD' && c.dolar) return [v / c.dolar, 'USD']
  const brl = de === 'BRL' ? v : c.dolar ? v * c.dolar : null
  if (c.moeda === 'EUR' && brl != null && c.euro) return [brl / c.euro, 'EUR']
  return brl != null ? [brl, 'BRL'] : [v, de]
}

/** "R$ 12,34", "US$ 12,34", "€ 1.234": de `semCentavos` para cima (mil, se não disser) sem centavos. */
export function dinheiro([v, m]: [number, Moeda], semCentavos = 1000) {
  const casas = Math.abs(v) >= semCentavos ? 0 : 2
  // fora do pt-BR, o símbolo curto: o es-ES escreveria "12,34 BRL" em vez de "12,34 R$"
  const curto = local() === 'pt-BR' ? 'symbol' : 'narrowSymbol'
  return v.toLocaleString(local(), { style: 'currency', currency: m, currencyDisplay: curto, minimumFractionDigits: casas, maximumFractionDigits: casas })
}
