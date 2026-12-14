import test from 'node:test'
import assert from 'node:assert/strict'
import { converter, dinheiro, type Cambio } from './moeda.ts'

const cambio = (moeda: Cambio['moeda'], dolar: number | null = 5, euro: number | null = 6): Cambio => ({ moeda, dolar, euro })
const sem = (s: string) => s.replace(/\s/g, ' ') // o Intl separa o símbolo com espaço que não quebra

test('uso em dólar e assinatura em reais aparecem na moeda escolhida', () => {
  assert.deepEqual(converter(10, 'USD', cambio('BRL')), [50, 'BRL'])
  assert.deepEqual(converter(10, 'USD', cambio('USD')), [10, 'USD'])
  assert.deepEqual(converter(12, 'USD', cambio('EUR')), [10, 'EUR'])
  assert.deepEqual(converter(550, 'BRL', cambio('BRL')), [550, 'BRL'])
  assert.deepEqual(converter(550, 'BRL', cambio('USD')), [110, 'USD'])
  assert.deepEqual(converter(600, 'BRL', cambio('EUR')), [100, 'EUR'])
})

test('sem a cotação, fica em reais se der, senão na moeda de origem', () => {
  assert.deepEqual(converter(10, 'USD', cambio('BRL', null)), [10, 'USD'])
  assert.deepEqual(converter(550, 'BRL', cambio('USD', null)), [550, 'BRL'])
  assert.deepEqual(converter(10, 'USD', cambio('EUR', 5, null)), [50, 'BRL'])
  assert.deepEqual(converter(10, 'USD', cambio('EUR', null, null)), [10, 'USD'])
})

test('formato em português, com centavos até mil', () => {
  assert.equal(sem(dinheiro([12.345, 'BRL'])), 'R$ 12,35')
  assert.equal(sem(dinheiro([12.3, 'USD'])), 'US$ 12,30')
  assert.equal(sem(dinheiro([1234.5, 'EUR'])), '€ 1.235')
  assert.equal(sem(dinheiro([550, 'BRL'], 100)), 'R$ 550')
})
