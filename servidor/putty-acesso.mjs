/** PuTTY sem digitar senha, do jeito seguro: uma chave SSH deste PC vai uma vez para o ~/.ssh/authorized_keys do servidor
 * (pela sessão já logada) e o plink passa a entrar com ela. Nenhuma senha é guardada; para cortar o acesso, apaga-se no
 * servidor a linha que termina em "colmeia@<PC>". */
import crypto from 'node:crypto'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { execFile } from 'node:child_process'

// fora do projeto (o repositório é público): só este usuário do Windows lê a pasta
const DIR = path.join(process.env.LOCALAPPDATA || os.homedir(), 'Colmeia', 'putty')
const ARQ_CHAVE = path.join(DIR, 'colmeia.ppk')
const ARQ_LINHA = path.join(DIR, 'colmeia.pub')
const ARQ_ACESSOS = path.join(DIR, 'acessos.json')

// "string" do SSH: tamanho em 4 bytes e o conteúdo
const str = (x) => {
  const b = Buffer.isBuffer(x) ? x : Buffer.from(x)
  const n = Buffer.alloc(4)
  n.writeUInt32BE(b.length)
  return Buffer.concat([n, b])
}
const em64 = (b) => b.toString('base64').match(/.{1,64}/g)

/** Chave ed25519 nova: o .ppk (formato 3 do PuTTY, sem senha) e a linha do authorized_keys. */
export function gerarChave(comentario) {
  const { publicKey, privateKey } = crypto.generateKeyPairSync('ed25519')
  const pub = Buffer.from(publicKey.export({ format: 'jwk' }).x, 'base64url')
  const semente = Buffer.from(privateKey.export({ format: 'jwk' }).d, 'base64url')
  const blobPub = Buffer.concat([str('ssh-ed25519'), str(pub)])
  const blobPriv = str(semente) // o PuTTY guarda a chave como número little-endian: são os próprios bytes da semente
  // sem senha, o MAC do formato 3 é HMAC-SHA-256 de chave vazia sobre algoritmo, cifra, comentário e as duas partes
  const mac = crypto.createHmac('sha256', Buffer.alloc(0))
    .update(Buffer.concat([str('ssh-ed25519'), str('none'), str(comentario), str(blobPub), str(blobPriv)])).digest('hex')
  const pl = em64(blobPub)
  const vl = em64(blobPriv)
  const ppk = ['PuTTY-User-Key-File-3: ssh-ed25519', 'Encryption: none', `Comment: ${comentario}`,
    `Public-Lines: ${pl.length}`, ...pl, `Private-Lines: ${vl.length}`, ...vl, `Private-MAC: ${mac}`, ''].join('\n')
  return { ppk, linha: `ssh-ed25519 ${blobPub.toString('base64')} ${comentario}` }
}

/** A chave deste PC, criada na primeira vez. */
export function chaveDoPc() {
  if (!fs.existsSync(ARQ_CHAVE) || !fs.existsSync(ARQ_LINHA)) {
    const { ppk, linha } = gerarChave(`colmeia@${os.hostname().replace(/[^\w.-]/g, '-')}`)
    fs.mkdirSync(DIR, { recursive: true })
    fs.writeFileSync(ARQ_CHAVE, ppk, { mode: 0o600 })
    fs.writeFileSync(ARQ_LINHA, `${linha}\n`)
  }
  return { arquivo: ARQ_CHAVE, linha: fs.readFileSync(ARQ_LINHA, 'utf8').trim() }
}

/** Digitado na sessão já logada: põe a linha no authorized_keys uma vez só, com as permissões que o sshd exige
 * (e quebra de linha antes, se o arquivo não terminar em uma), e responde o login com a marca desta tentativa. */
export function comandoInstalar(linha, marca) {
  const a = '~/.ssh/authorized_keys'
  return `umask 077; mkdir -p ~/.ssh && touch ${a} && chmod 700 ~/.ssh && chmod 600 ${a}`
    + ` && ( [ -z "\`tail -c1 ${a}\`" ] || echo >> ${a} ) && ( grep -qxF '${linha}' ${a} || echo '${linha}' >> ${a} )`
    + ` && echo COLMEIA-CHAVE-OK-${marca}:\`whoami\``
}

/** Login devolvido pelo servidor. A linha digitada ecoada não conta: nela vem `whoami` cru, que não casa. */
export function usuarioDaTela(tela, marca) {
  const m = [...String(tela).matchAll(new RegExp(`COLMEIA-CHAVE-OK-${marca}:([A-Za-z0-9._-]+)`, 'g'))].pop()
  return m ? m[1] : null
}

function lerAcessos() {
  try { return JSON.parse(fs.readFileSync(ARQ_ACESSOS, 'utf8')) } catch { return {} }
}

/** Login guardado para a sessão do PuTTY (só o nome; a senha nunca). */
export function acessoDe(sessao) {
  const usuario = lerAcessos()[sessao]
  return usuario && fs.existsSync(ARQ_CHAVE) ? { usuario, chave: ARQ_CHAVE } : null
}

export function guardarAcesso(sessao, usuario) {
  fs.mkdirSync(DIR, { recursive: true })
  fs.writeFileSync(ARQ_ACESSOS, JSON.stringify({ ...lerAcessos(), [sessao]: usuario }, null, 2))
}

/** Logins guardados, por sessão (sem a chave do PC, nenhum vale). */
export const acessos = () => (fs.existsSync(ARQ_CHAVE) ? lerAcessos() : {})

/** O PuTTY da sessão volta a pedir login e senha. A chave segue no servidor até alguém apagar a linha lá. */
export function esquecerAcesso(sessao) {
  const a = lerAcessos()
  delete a[sessao]
  fs.mkdirSync(DIR, { recursive: true })
  fs.writeFileSync(ARQ_ACESSOS, JSON.stringify(a, null, 2))
}

/** Linha pública da chave deste PC, se já foi criada (para liberar este PC à mão em outro servidor). */
export function linhaDoPc() {
  try { return fs.readFileSync(ARQ_LINHA, 'utf8').trim() } catch { return null }
}

/** Entra uma vez só com a chave, sem tela: -batch não pede senha nem aceita servidor desconhecido. Devolve o erro, ou null se entrou. */
export function testarAcesso(plink, sessao, usuario) {
  return new Promise((ok) => execFile(plink, ['-batch', '-noagent', '-load', sessao, '-l', usuario, '-i', ARQ_CHAVE, 'exit'],
    { timeout: 30000, windowsHide: true }, (e, _saida, erro) => ok(e ? String(erro || e.message).trim() || 'o servidor recusou' : null)))
}
