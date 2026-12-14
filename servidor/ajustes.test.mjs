import { test } from 'node:test'
import assert from 'node:assert/strict'
import { juntar, linguaDosAgentes, naLingua, PADRAO } from './ajustes.mjs'

test('juntar aceita parte dos ajustes e guarda o resto', () => {
  const r = juntar(PADRAO, { agentes: { modeloClaude: 'opus', caminhos: { plink: 'D:\\PuTTY\\plink.exe' } } })
  assert.equal(r.agentes.modeloClaude, 'opus')
  assert.equal(r.agentes.caminhos.plink, 'D:\\PuTTY\\plink.exe')
  assert.equal(r.agentes.caminhos.claude, '')
  assert.equal(r.agentes.padrao, 'claude')
  assert.equal(r.custo.moeda, 'BRL')
})

test('juntar recusa valor fora da lista, tipo errado e chave desconhecida', () => {
  assert.throws(() => juntar(PADRAO, { agentes: { modeloClaude: 'gpt' } }))
  assert.throws(() => juntar(PADRAO, { acesso: { porta: '5190' } }))
  assert.throws(() => juntar(PADRAO, { acesso: { porta: 80 } }))
  assert.throws(() => juntar(PADRAO, { nome: { nome: 'a\nb' } }))
  assert.throws(() => juntar(PADRAO, { qualquer: 1 }))
  assert.throws(() => juntar(PADRAO, { dados: { sessoes: ['../x y'] } }))
})

test('juntar tira repetidos das listas e aceita null no valor do plano', () => {
  const r = juntar(PADRAO, { dados: { projetos: ['a', 'a', 'b'] }, custo: { claude: 550, codex: null } })
  assert.deepEqual(r.dados.projetos, ['a', 'b'])
  assert.equal(r.custo.claude, 550)
  assert.equal(r.custo.codex, null)
})

test('agentes: caminho de programa só completo, .exe ou .js; modelo do Codex não vira opção; pasta completa', () => {
  const ok = juntar(PADRAO, { agentes: { caminhos: { claude: 'C:\\Users\\x\\.local\\bin\\claude.exe', codex: 'C:/npm/codex.js', plink: '' }, modeloCodex: 'gpt-5.5-codex', pasta: 'D:\\Projetos' } })
  assert.equal(ok.agentes.caminhos.codex, 'C:/npm/codex.js')
  assert.equal(ok.agentes.modeloCodex, 'gpt-5.5-codex')
  for (const claude of ['claude.exe', 'C:\\x\\claude.cmd', 'C:\\x\\claude.bat', 'C:\\x\\"a".exe', '\\\\servidor\\x\\claude.exe', ' C:\\x\\claude.exe']) {
    assert.throws(() => juntar(PADRAO, { agentes: { caminhos: { claude } } }), undefined, claude)
  }
  assert.throws(() => juntar(PADRAO, { agentes: { caminhos: { plink: 'C:\\PuTTY\\plink.js' } } }))
  assert.throws(() => juntar(PADRAO, { agentes: { modeloCodex: '--dangerously-bypass-approvals-and-sandbox' } }))
  assert.throws(() => juntar(PADRAO, { agentes: { modeloCodex: 'gpt 5' } }))
  assert.throws(() => juntar(PADRAO, { agentes: { permissoes: 'bypassPermissions' } }))
  assert.throws(() => juntar(PADRAO, { agentes: { pasta: 'projetos' } }))
})

test('áudio em português por padrão (como sempre foi) e acesso só com os valores conhecidos', () => {
  assert.equal(PADRAO.audio.idioma, 'pt')
  assert.equal(juntar(PADRAO, { audio: { idioma: 'auto', modelo: 'rapido' } }).audio.idioma, 'auto')
  assert.throws(() => juntar(PADRAO, { audio: { modelo: 'tiny' } }))
  assert.throws(() => juntar(PADRAO, { acesso: { quem: 'todos' } }))
  assert.throws(() => juntar(PADRAO, { acesso: { chaveLocal: 'sim' } }))
  assert.equal(juntar(PADRAO, { acesso: { porta: 5191 } }).acesso.porta, 5191)
})

test('o idioma dos agentes segue a tela quando é "igual"', () => {
  const com = (tela, agentes) => juntar(PADRAO, { idioma: { tela, agentes } })
  assert.equal(linguaDosAgentes(com('es', 'igual')), 'es')
  assert.equal(linguaDosAgentes(com('es', 'en')), 'en')
  assert.equal(naLingua('oi', 'hi', 'hola', 'es'), 'hola')
  assert.equal(naLingua('oi', 'hi', 'hola', 'en'), 'hi')
  assert.equal(naLingua('oi', 'hi', 'hola', 'pt'), 'oi')
  assert.throws(() => com('fr', 'igual'))
})
