import test from 'node:test'
import assert from 'node:assert/strict'
import crypto from 'node:crypto'
import { gerarChave, comandoInstalar, usuarioDaTela } from './putty-acesso.mjs'

test('a chave sai no formato do PuTTY e a linha do authorized_keys é a mesma chave pública', () => {
  const { ppk, linha } = gerarChave('colmeia@PC-1')
  const l = ppk.split('\n')
  assert.equal(l[0], 'PuTTY-User-Key-File-3: ssh-ed25519')
  assert.equal(l[1], 'Encryption: none')
  assert.equal(l[2], 'Comment: colmeia@PC-1')
  const np = Number(l[3].split(': ')[1])
  const publica = l.slice(4, 4 + np).join('')
  assert.match(linha, /^ssh-ed25519 [A-Za-z0-9+/]+=* colmeia@PC-1$/)
  assert.equal(linha.split(' ')[1], publica)
  assert.match(ppk, /\nPrivate-MAC: [0-9a-f]{64}\n$/)

  // a parte privada assina e a pública do authorized_keys confere: as duas metades são da mesma chave
  const nv = Number(l[4 + np].split(': ')[1])
  const priv = Buffer.from(l.slice(5 + np, 5 + np + nv).join(''), 'base64')
  const pub = Buffer.from(publica, 'base64').subarray(-32)
  const jwk = { kty: 'OKP', crv: 'Ed25519', x: pub.toString('base64url') }
  const chave = crypto.createPrivateKey({ key: { ...jwk, d: priv.subarray(4).toString('base64url') }, format: 'jwk' })
  const assinatura = crypto.sign(null, Buffer.from('oi'), chave)
  assert.ok(crypto.verify(null, Buffer.from('oi'), crypto.createPublicKey({ key: jwk, format: 'jwk' }), assinatura))
})

test('o comando de instalar põe a linha uma vez só, e só a resposta do servidor diz o login', () => {
  const linha = gerarChave('colmeia@PC-1').linha
  const cmd = comandoInstalar(linha, 'ab12')
  assert.ok(cmd.includes(`grep -qxF '${linha}'`))
  assert.ok(cmd.includes('chmod 600 ~/.ssh/authorized_keys'))
  assert.equal(usuarioDaTela(`$ ${cmd}`, 'ab12'), null, 'a linha digitada ecoada na tela não é a resposta')
  assert.equal(usuarioDaTela(`$ ${cmd}\nCOLMEIA-CHAVE-OK-ab12:operador\n$ `, 'ab12'), 'operador')
  assert.equal(usuarioDaTela('COLMEIA-CHAVE-OK-velha:operador', 'ab12'), null, 'resposta de uma tentativa anterior não conta')
})
