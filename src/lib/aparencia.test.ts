import test from 'node:test'
import assert from 'node:assert/strict'
import { DALTONISMO, TEMAS_TERMINAL, escuroDe, faviconDe, menosMovimentoDe, opcoesDoTerminal, variaveis } from './aparencia.ts'

test('tema Sistema segue o aparelho; escuro e claro não', () => {
  assert.equal(escuroDe('sistema', true), true)
  assert.equal(escuroDe('sistema', false), false)
  assert.equal(escuroDe('dark', false), true)
  assert.equal(escuroDe('light', true), false)
})

test('menos movimento: Normal ignora o sistema; Seguir o sistema obedece', () => {
  assert.equal(menosMovimentoDe('sistema', true), true)
  assert.equal(menosMovimentoDe('sistema', false), false)
  assert.equal(menosMovimentoDe('menos', false), true)
  assert.equal(menosMovimentoDe('normal', true), false)
})

test('variáveis: Neutro e padrão tiram tudo; cor escolhida vai para as variáveis', () => {
  const nada = variaveis({ destaque: 'neutro', cores: {}, texto: 100, corMarca: 'padrao' })
  assert.ok(Object.values(nada).every((v) => v === ''))
  const v = variaveis({ destaque: 'azul', cores: DALTONISMO, texto: 120, corMarca: '#4ade80' })
  assert.equal(v['--primary'], 'oklch(0.6 0.17 255)')
  assert.equal(v['--ring'], v['--primary'])
  assert.equal(v['--claude'], '#E69F00')
  assert.equal(v['--putty'], '#999999')
  assert.equal(v['--marca-a'], '#4ade80')
  assert.equal(v['--zoom-paginas'], '1.2')
})

test('variáveis: valor estragado no localStorage não vira CSS', () => {
  const v = variaveis({ destaque: 'xyz', cores: { claude: 'red; x: y' }, texto: 999, corMarca: 'url(x)' })
  assert.equal(v['--primary'], '')
  assert.equal(v['--claude'], '')
  assert.equal(v['--marca-a'], '')
  assert.equal(v['--zoom-paginas'], '1.3')
})

test('terminal: Igual ao painel fica claro no tema claro e força contraste', () => {
  const claro = opcoesDoTerminal({ fonte: 'consolas', tamanho: 14, cores: 'painel' }, false)
  assert.equal(claro.theme, TEMAS_TERMINAL.claro)
  assert.equal(claro.minimumContrastRatio, 4.5)
  assert.equal(claro.fontFamily, 'Consolas, monospace')
  assert.equal(claro.fontSize, 14)
  assert.equal(opcoesDoTerminal({ cores: 'painel' }, true).theme, TEMAS_TERMINAL.escuro)
  const estranho = opcoesDoTerminal({ fonte: 'comic', tamanho: 99 }, false)
  assert.match(estranho.fontFamily, /Geist Mono/)
  assert.equal(estranho.fontSize, 18)
  assert.equal(estranho.theme, TEMAS_TERMINAL.escuro)
})

test('ícone da aba: cor válida vira SVG; padrão fica o arquivo', () => {
  assert.equal(faviconDe('padrao'), '/icone.svg')
  assert.match(decodeURIComponent(faviconDe('#38bdf8')), /fill="#38bdf8"/)
  assert.equal(faviconDe('"/><script>'), '/icone.svg')
})
