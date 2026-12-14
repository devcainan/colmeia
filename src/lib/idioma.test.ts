import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import en from './idioma.en.ts'
import es from './idioma.es.ts'
import { definirLingua, local, t, tAgente } from './idioma.ts'

const SRC = path.join(path.dirname(fileURLToPath(import.meta.url)), '..')

/** App.tsx, components/** e lib/*: o que a tela mostra (fora as propostas, os testes e o próprio idioma). */
function arquivos(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(dir, e.name)
    if (e.isDirectory()) return e.name === 'propostas' ? [] : arquivos(p)
    return /\.tsx?$/.test(e.name) && !/\.test\.ts$|^idioma/.test(e.name) ? [p] : []
  })
}

// t('...'), tj("...") ou tAgente(`...`): a chave precisa ser texto por extenso, sem ${} no meio
const CHAMADA = /(?<![\w.$])(?:t|tj|tAgente)\(\s*(?:'((?:\\.|[^'\\])*)'|"((?:\\.|[^"\\])*)"|`((?:\\.|[^`\\])*)`)/g
const lerLiteral = (aspas: string, s: string) => new Function(`return ${aspas}${s}${aspas}`)() as string
const variaveis = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort().join(',')

function chaves() {
  const achadas = new Map<string, string>() // chave -> onde apareceu primeiro
  const ruins: string[] = []
  for (const arq of arquivos(SRC)) {
    const codigo = fs.readFileSync(arq, 'utf8')
    for (const m of codigo.matchAll(CHAMADA)) {
      const linha = codigo.slice(0, m.index).split('\n').length
      const onde = `${path.relative(SRC, arq)}:${linha}`
      if (m[3] !== undefined && m[3].includes('${')) { ruins.push(`${onde} usa \${} na chave: passe como variável {nome}`); continue }
      const chave = m[1] !== undefined ? lerLiteral("'", m[1]) : m[2] !== undefined ? lerLiteral('"', m[2]) : lerLiteral('`', m[3])
      if (!achadas.has(chave)) achadas.set(chave, onde)
    }
  }
  return { achadas, ruins }
}

test('todo texto passado a t() tem tradução em inglês e em espanhol, com as mesmas variáveis', () => {
  const { achadas, ruins } = chaves()
  assert.ok(achadas.size > 300, `só ${achadas.size} textos achados: a varredura parou de funcionar?`)
  const faltam: string[] = [...ruins]
  for (const [chave, onde] of achadas) {
    for (const [nome, dic] of [['en', en], ['es', es]] as const) {
      const trad = dic[chave]
      if (trad === undefined) faltam.push(`${onde} sem ${nome}: ${JSON.stringify(chave)}`)
      else if (variaveis(trad) !== variaveis(chave)) faltam.push(`${onde} ${nome} com outras variáveis: ${JSON.stringify(trad)}`)
    }
  }
  assert.deepEqual(faltam, [])
})

test('variáveis entram no texto e o que falta no dicionário fica em português', () => {
  definirLingua('en')
  assert.equal(t('há {n} min', { n: 5 }), '5 min ago')
  assert.equal(t('Texto que ninguém traduziu ({n})', { n: 2 }), 'Texto que ninguém traduziu (2)')
  assert.equal(t('há {n} min'), '{n} min ago') // variável que não veio fica à vista
  assert.equal(local(), 'en-US')
  definirLingua('es')
  assert.equal(t('há {n} min', { n: 5 }), 'hace 5 min')
  assert.equal(local(), 'es-ES')
  definirLingua('pt')
  assert.equal(t('há {n} min', { n: 5 }), 'há 5 min')
  assert.equal(local(), 'pt-BR')
  definirLingua('fr')
  assert.equal(t('há {n} min', { n: 5 }), 'há 5 min')
})

test('o idioma dos agentes segue a tela quando é "igual"', () => {
  definirLingua('es', 'igual')
  assert.equal(tAgente('há {n} min', { n: 1 }), 'hace 1 min')
  definirLingua('es', 'en')
  assert.equal(tAgente('há {n} min', { n: 1 }), '1 min ago')
  assert.equal(t('há {n} min', { n: 1 }), 'hace 1 min')
  definirLingua('pt')
})
