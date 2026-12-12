import { test } from 'node:test'
import assert from 'node:assert/strict'
import { tipoDoPlano } from './uso-plano.mjs'

test('tipo do plano a partir do login do Claude', () => {
  assert.equal(tipoDoPlano({ organizationType: 'claude_max', organizationRateLimitTier: 'default_claude_max_5x', userRateLimitTier: null }), 'Max 5x')
  assert.equal(tipoDoPlano({ organizationType: 'claude_max', organizationRateLimitTier: 'default_claude_max_20x' }), 'Max 20x')
  assert.equal(tipoDoPlano({ organizationType: 'claude_max' }), 'Max')
  assert.equal(tipoDoPlano({ organizationType: 'claude_pro', organizationRateLimitTier: 'default_claude_ai' }), 'Pro')
  assert.equal(tipoDoPlano({ organizationType: 'claude_team' }), 'Team')
  assert.equal(tipoDoPlano({ organizationType: 'claude_enterprise' }), 'Enterprise')
  assert.equal(tipoDoPlano({}), null)
  assert.equal(tipoDoPlano(undefined), null)
})

test('limites do status line: porcentagem arredondada, renovação em ms e janela vencida de fora', async () => {
  const { limitesDoStatus } = await import('./uso-plano.mjs')
  const agora = Date.UTC(2026, 11, 11, 12)
  const r = { five_hour: { used_percentage: 23.6, resets_at: agora / 1000 + 3600 }, seven_day: { used_percentage: 41, resets_at: agora / 1000 - 1 } }
  assert.deepEqual(limitesDoStatus(r, agora), [{ nome: 'Sessão (5 h)', pct: 24, renova: agora + 3600e3 }])
  assert.deepEqual(limitesDoStatus({ seven_day: { used_percentage: 5 } }, agora), [{ nome: 'Semana, todos os modelos', pct: 5, renova: null }])
  assert.deepEqual(limitesDoStatus(undefined, agora), [])
})
