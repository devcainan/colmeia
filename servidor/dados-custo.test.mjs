// Configurações > Dados e período e Plano e custo, do lado do servidor.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { cotacaoEfetiva, filtroEscondidas, planoMensal } from './leitor.mjs'

test('escondidas: pelo id ou pelo projeto, e o subagente segue a sessão dele', () => {
  const pai = { id: 'p1', pai: null, pasta: 'C:/Users/TI/Downloads/painel' }
  const outra = { id: 'p2', pai: null, pasta: 'C:/Users/TI/Downloads/rascunhos' }
  const solta = { id: 'p3', pai: null, pasta: 'C:/Users/TI/Downloads/painel' }
  const sub = { id: 'p1:agent-a', pai: 'p1', pasta: 'C:/Users/TI/Downloads/painel' }
  const orfao = { id: 'x:agent-b', pai: 'p9', pasta: null }
  const porId = (id) => ({ p1: pai, p2: outra, p3: solta }[id])
  const oculta = filtroEscondidas({ projetos: ['rascunhos'], sessoes: ['p1', 'p9'] }, porId)
  assert.deepEqual([pai, outra, solta, sub, orfao].map(oculta), [true, true, false, true, true])
  const nada = filtroEscondidas({ projetos: [], sessoes: [] }, porId)
  assert.deepEqual([pai, outra, solta, sub].map(nada), [false, false, false, false])
})

test('cotação: PAINEL_DOLAR manda, depois a fixa das Configurações, depois a da AwesomeAPI', () => {
  const api = { valor: 5.41, euro: 6.3, em: 1000, fonte: 'AwesomeAPI (USD-BRL)' }
  const auto = { cotacao: 'auto', dolar: 5.5 }
  const fixa = { cotacao: 'fixa', dolar: 5.5 }
  assert.equal(cotacaoEfetiva(api, auto, undefined), api)
  assert.deepEqual(cotacaoEfetiva(api, fixa, undefined), { ...api, valor: 5.5, fonte: 'cotação fixa' })
  assert.deepEqual(cotacaoEfetiva(api, fixa, '6'), { ...api, valor: 6, fonte: 'PAINEL_DOLAR' })
  assert.equal(cotacaoEfetiva(null, auto, undefined), null)
  assert.equal(cotacaoEfetiva(null, fixa, undefined).valor, 5.5)
})

test('custo real: valor de cada assinatura, ou o do precos.json quando vazio', () => {
  const p = { valorMensalReais: 550, descricao: 'planos' }
  assert.equal(planoMensal(p, { claude: null, codex: null }).valorMensalReais, 550)
  assert.deepEqual(planoMensal(p, { claude: 600, codex: 110 }), { valorMensalReais: 710, claude: 600, codex: 110, padrao: { claude: 550, codex: 0 }, descricao: 'planos' })
  assert.equal(planoMensal({ claude: 100, codex: 20 }, { claude: null, codex: 0 }).valorMensalReais, 100)
})
