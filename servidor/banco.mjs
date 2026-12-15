// O Postgres da Colmeia: os programas vêm no npm install (@embedded-postgres), os dados ficam em .postgres/, e ele só
// atende neste PC (127.0.0.1), com senha sorteada. Fechar a Colmeia não o desliga: a próxima subida usa o que está ligado.
import fs from 'node:fs'
import net from 'node:net'
import path from 'node:path'
import crypto from 'node:crypto'
import { execFileSync, spawn } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import pg from 'pg'

export const DIR_BANCO = process.env.COLMEIA_BANCO || path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '.postgres')
const DADOS = path.join(DIR_BANCO, 'dados')
const ARQ_SENHA = path.join(DIR_BANCO, 'senha')
const ARQ_PID = path.join(DADOS, 'postmaster.pid')
const USUARIO = 'colmeia'

const TABELAS = `
  create table if not exists pessoas (
    id bigint generated always as identity primary key,
    nome text not null,
    login text not null unique, -- e-mail ou usuário, em minúsculas
    dono boolean not null default false,
    segredo text, -- do autenticador; vazio até a pessoa confirmar o primeiro código
    segredo_novo text,
    passo bigint not null default 0, -- o último código usado: nenhum vale duas vezes
    convite text unique,
    convite_vence timestamptz,
    criada_em timestamptz not null default now(),
    ultimo_acesso timestamptz
  );
  create unique index if not exists um_dono_so on pessoas (dono) where dono;
  create table if not exists recuperacao (
    resumo text primary key,
    pessoa bigint not null references pessoas on delete cascade
  );
  create table if not exists entradas (
    resumo text primary key,
    pessoa bigint not null references pessoas on delete cascade,
    criada_em timestamptz not null default now(),
    vence_em timestamptz not null
  );`

let estado = { pronto: false, erro: null }
let pool = null
let ligando = null
let tentarDepois = 0

/** Para a tela: ligando, pronto ou o erro que impediu de ligar. */
export const estadoDoBanco = () => estado

async function programas() {
  const so = process.platform === 'win32' ? 'windows' : process.platform
  try { return await import(`@embedded-postgres/${so}-${process.arch}`) } catch { throw new Error('o Postgres não veio na instalação: rode npm install na pasta da Colmeia') }
}

// stdio ignorado: o Postgres herda a saída do pg_ctl e a seguraria aberta para sempre
const rodar = (arquivo, args) => new Promise((ok, falha) => {
  spawn(arquivo, args, { windowsHide: true, stdio: 'ignore' }).once('error', falha)
    .once('exit', (c) => (c === 0 ? ok() : falha(new Error(`${path.basename(arquivo)} saiu com o código ${c}`))))
})

const portaLivre = () => new Promise((ok, falha) => {
  const s = net.createServer().once('error', falha).listen(0, '127.0.0.1', () => { const { port } = s.address(); s.close(() => ok(port)) })
})

async function conectar(porta) {
  const p = new pg.Pool({ host: '127.0.0.1', port: porta, user: USUARIO, password: fs.readFileSync(ARQ_SENHA, 'utf8'), database: 'postgres', max: 5, connectionTimeoutMillis: 5000 })
  p.on('error', (e) => console.error('[banco]', e.message)) // conexão parada que caiu: a próxima consulta abre outra
  try { await p.query('select 1'); return p } catch (e) { await p.end().catch(() => {}); throw e }
}

/** A porta do Postgres desta pasta, se o arquivo de trava diz que há um ligado. */
const portaLigada = () => { try { return Number(fs.readFileSync(ARQ_PID, 'utf8').split('\n')[3]) || null } catch { return null } }

/** Depois de uma queda de energia o número do processo pode ser de outro programa, e o Postgres se recusaria a ligar. */
function soltarTravaVelha() {
  let pid
  try { pid = Number(fs.readFileSync(ARQ_PID, 'utf8').split('\n')[0]) } catch { return }
  let nome = ''
  try {
    nome = process.platform === 'win32'
      ? execFileSync('tasklist', ['/FI', `PID eq ${pid}`, '/FO', 'CSV', '/NH'], { encoding: 'utf8', windowsHide: true })
      : fs.readFileSync(`/proc/${pid}/comm`, 'utf8')
  } catch { /* processo não existe mais */ }
  if (!/postgres/i.test(nome)) fs.rmSync(ARQ_PID, { force: true })
}

async function ligar() {
  const { initdb, pg_ctl: pgCtl } = await programas()
  if (!fs.existsSync(path.join(DADOS, 'PG_VERSION'))) {
    fs.mkdirSync(DIR_BANCO, { recursive: true })
    fs.writeFileSync(ARQ_SENHA, crypto.randomBytes(24).toString('base64url'), { mode: 0o600 })
    // cria ao lado e renomeia: interrompido no meio, não fica uma pasta pela metade com cara de pronta
    const novo = `${DADOS}-novo`
    fs.rmSync(novo, { recursive: true, force: true })
    await rodar(initdb, ['-D', novo, '-U', USUARIO, `--pwfile=${ARQ_SENHA}`, '--auth=scram-sha-256', '--encoding=UTF8', '--locale=C'])
    fs.renameSync(novo, DADOS)
  }
  const jaLigado = portaLigada()
  if (jaLigado) { try { return await conectar(jaLigado) } catch { soltarTravaVelha() } }
  const porta = await portaLivre()
  await rodar(pgCtl, ['start', '-D', DADOS, '-l', path.join(DIR_BANCO, 'postgres.log'), '-w', '-t', '60', '-o', `-p ${porta} -c listen_addresses=127.0.0.1`])
  return conectar(porta)
}

/** Liga o Postgres (ou acha o que já está ligado) e cria as tabelas. Chamadas juntas esperam a mesma subida. */
export function ligarBanco() {
  if (!ligando && Date.now() < tentarDepois) return Promise.reject(new Error(estado.erro))
  ligando ??= ligar().then(async (p) => {
    await p.query(TABELAS)
    pool = p
    estado = { pronto: true, erro: null }
  }).catch((e) => {
    estado = { pronto: false, erro: e.message }
    ligando = null // a próxima chamada tenta de novo, depois de meio minuto
    tentarDepois = Date.now() + 30e3
    console.error('[banco] não ligou:', e.message)
    throw e
  })
  return ligando
}

export async function consultar(sql, valores) {
  await ligarBanco()
  try { return (await pool.query(sql, valores)).rows } catch (e) {
    // código de 5 letras é resposta do Postgres; sem ele (ou 57P..) a conexão caiu: liga de novo e repete uma vez
    if (/^(?!57P)[0-9A-Z]{5}$/.test(e.code || '')) throw e
    pool.end().catch(() => {})
    ligando = null
    await ligarBanco()
    return (await pool.query(sql, valores)).rows
  }
}

/** Desliga de verdade: antes do npm install de uma atualização, que pode trocar os programas em uso. */
export async function desligarBanco() {
  await ligando?.catch(() => {})
  await pool?.end().catch(() => {})
  pool = ligando = null
  estado = { pronto: false, erro: null }
  if (portaLigada()) await rodar((await programas()).pg_ctl, ['stop', '-D', DADOS, '-m', 'fast', '-w', '-t', '30'])
}
