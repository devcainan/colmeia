// Plugin do Vite: serve /api/* a partir do leitor, no mesmo servidor da página.
import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'
import { iniciar, retrato, historico, detalhe, aoMudar, sessaoPorPid, sessaoAberta, continuacao, excluirSessao } from './leitor.mjs'
import * as T from './terminais.mjs'
import * as W from './widgets.mjs'
import { gerarHandoff } from './handoff.mjs'
import { iniciarUsoDoPlano, usoDoPlano } from './uso-plano.mjs'
import { iniciarAtualizacao, atualizacao, atualizar, conferirAgora, versaoAtual } from './atualizar.mjs'
import { acessos, esquecerAcesso, linhaDoPc } from './putty-acesso.mjs'
import { transcrever, estadoTranscritor, baixarTranscritor, apagarTranscritor } from './transcrever.mjs'
import { arquivoProibido, chaveAtual, chaveCerta, chaveDoAmbiente, deOndeVeio, gerarChaveNova, ultimosAcessos, vigiarConexoes } from './acesso.mjs'
import { leSemChave, quemPede, rotasEntrada } from './porteiro.mjs'
import { ligarBanco } from './banco.mjs'
import { temContas } from './contas.mjs'
import { conferirDominio, receberSinal } from './dominio.mjs'
import { ajustes, mudarAjustes } from './ajustes.mjs'
import { iniciarBackup, rotasBackup } from './backup.mjs'


function json(res, corpo, status = 200) {
  res.statusCode = status
  res.setHeader('Content-Type', 'application/json; charset=utf-8')
  res.setHeader('Cache-Control', 'no-store')
  res.end(JSON.stringify(corpo))
}

function lerCorpo(req) {
  return new Promise((ok, falha) => {
    let s = ''
    req.on('data', (c) => { s += c; if (s.length > 1e6) { falha(new Error('corpo grande demais')); req.destroy() } })
    req.on('end', () => { try { ok(s ? JSON.parse(s) : {}) } catch { falha(new Error('JSON inválido')) } })
    req.on('error', falha)
  })
}

function lerBytes(req, limite = 25e6) {
  return new Promise((ok, falha) => {
    const partes = []
    let n = 0
    req.on('data', (c) => { n += c.length; if (n > limite) { falha(new Error(`arquivo grande demais (até ${Math.round(limite / 1e6)} MB)`)); req.destroy() } else partes.push(c) })
    req.on('end', () => ok(Buffer.concat(partes)))
    req.on('error', falha)
  })
}

const tudo = () => ({ ...retrato(), canvas: T.lista(), planoClaude: usoDoPlano(), atualizacao: atualizacao(), ajustes: ajustes() })

// Formas do quadro (frame, retângulo, texto, imagem, lápis)
async function rotasFormas(req, res, u) {
  const f = u.pathname.match(/^\/api\/formas\/(\w+)$/)
  const escolha = u.pathname.match(/^\/api\/formas\/(\w+)\/escolher$/)
  if (escolha && req.method === 'POST') {
    const r = T.escolherForma(escolha[1])
    return r ? json(res, r) : json(res, { erro: 'não encontrado' }, 404)
  }
  if (u.pathname === '/api/formas/ligadas' && req.method === 'GET') {
    const q = u.searchParams
    return json(res, T.imagensLigadas({ terminal: q.get('terminal') || null, pidPai: q.get('pidPai') || null }))
  }
  const img = u.pathname.match(/^\/api\/formas\/imagem\/([\w.]+)$/)
  const ou404 = (x) => (x ? json(res, x) : json(res, { erro: 'não encontrado' }, 404))
  if (img && req.method === 'GET') {
    const a = T.arquivoDaImagem(img[1])
    if (!a) return json(res, { erro: 'imagem não encontrada' }, 404)
    const tam = fs.statSync(a.arq).size
    res.setHeader('Content-Type', a.tipo)
    res.setHeader('Cache-Control', 'private, max-age=31536000, immutable')
    res.setHeader('Accept-Ranges', 'bytes')
    // vídeo: o navegador pede pedaços (Range) para começar logo e para avançar ou voltar
    const r = /^bytes=(\d*)-(\d*)$/.exec(String(req.headers.range || ''))
    if (r && (r[1] || r[2])) {
      const ini = r[1] ? Number(r[1]) : Math.max(0, tam - Number(r[2]))
      const fim = r[1] && r[2] ? Math.min(Number(r[2]), tam - 1) : tam - 1
      if (ini > fim || ini >= tam) { res.statusCode = 416; res.setHeader('Content-Range', `bytes */${tam}`); return res.end() }
      res.statusCode = 206
      res.setHeader('Content-Range', `bytes ${ini}-${fim}/${tam}`)
      res.setHeader('Content-Length', fim - ini + 1)
      return fs.createReadStream(a.arq, { start: ini, end: fim }).pipe(res)
    }
    res.setHeader('Content-Length', tam)
    return fs.createReadStream(a.arq).pipe(res)
  }
  if (u.pathname === '/api/formas/imagem' && req.method === 'POST') {
    const tipo = String(req.headers['content-type'] || '').split(';')[0]
    const url = T.guardarImagem(await lerBytes(req, tipo.startsWith('video/') ? 400e6 : 25e6), tipo)
    // arquivo: caminho no disco, colado no terminal quando a imagem é solta em cima dele
    return json(res, { url, arquivo: path.join(T.DIR_IMAGENS, path.basename(url)) })
  }
  if (u.pathname === '/api/formas' && req.method === 'POST') return json(res, T.criarForma(await lerCorpo(req)))
  if (f && req.method === 'PATCH') return ou404(T.editarForma(f[1], await lerCorpo(req)))
  if (f && req.method === 'DELETE') return ou404(T.apagarForma(f[1]) && { ok: true })
  return json(res, { erro: 'rota desconhecida' }, 404)
}

// Blocos (nota e checklist) e ligações do canvas
async function rotasBlocos(req, res, u) {
  const b = u.pathname.match(/^\/api\/blocos\/(\w+)(?:\/(\w+))?$/)
  const l = u.pathname.match(/^\/api\/ligacoes\/(\w+)$/)
  const ou404 = (x) => (x ? json(res, x) : json(res, { erro: 'não encontrado' }, 404))
  if (u.pathname === '/api/blocos' && req.method === 'POST') return json(res, T.criarBloco(await lerCorpo(req)))
  if (b && !b[2] && req.method === 'PATCH') return ou404(T.editarBloco(b[1], await lerCorpo(req)))
  if (b && !b[2] && req.method === 'DELETE') return ou404(T.apagarBloco(b[1]) && { ok: true })
  if (b && b[2] === 'marcar' && req.method === 'POST') {
    const c = await lerCorpo(req)
    return ou404(T.marcar(b[1], c.item, c.estado, c.por === 'usuario' ? 'usuario' : 'agente'))
  }
  if (b && b[2] === 'enviar' && req.method === 'POST') return ou404(T.enviarBloco(b[1]))
  if (u.pathname === '/api/ligacoes' && req.method === 'POST') { const c = await lerCorpo(req); return json(res, T.ligar(c.de, c.para)) }
  if (l && req.method === 'DELETE') return ou404(T.desligar(l[1]) && { ok: true })
  return json(res, { erro: 'rota desconhecida' }, 404)
}

// Widgets do canvas: criar, ajustar, apagar, apertar botão rápido e mexer no cronômetro
async function rotasWidgets(req, res, u) {
  const m = u.pathname.match(/^\/api\/widgets\/(\w+)(?:\/(\w+))?$/)
  const ou404 = (x) => (x ? json(res, x) : json(res, { erro: 'widget não encontrado' }, 404))
  if (u.pathname === '/api/widgets' && req.method === 'POST') return json(res, W.criarWidget(await lerCorpo(req)))
  if (m && !m[2] && req.method === 'PATCH') return ou404(W.editarWidget(m[1], await lerCorpo(req)))
  if (m && !m[2] && req.method === 'DELETE') return ou404(W.apagarWidget(m[1]) && { ok: true })
  if (m && m[2] === 'apertar' && req.method === 'POST') return json(res, W.apertar(m[1], (await lerCorpo(req)).indice))
  if (m && m[2] === 'cronometro' && req.method === 'POST') return json(res, W.cronometro(m[1], (await lerCorpo(req)).acao))
  return json(res, { erro: 'rota desconhecida' }, 404)
}

// Terminais abrem processos: exigem a chave sempre, até no 127.0.0.1 (outro site no navegador não a conhece)
async function rotasTerminais(req, res, u, q) {
  const m = u.pathname.match(/^\/api\/terminais\/([\w-]+)(?:\/(\w+))?$/)
  try {
    if (/^\/api\/(blocos|ligacoes)/.test(u.pathname)) return await rotasBlocos(req, res, u)
    if (/^\/api\/formas/.test(u.pathname)) return await rotasFormas(req, res, u)
    if (/^\/api\/widgets/.test(u.pathname)) return await rotasWidgets(req, res, u)
    if (u.pathname === '/api/terminais' && req.method === 'GET') return json(res, T.lista())
    if (u.pathname === '/api/terminais' && req.method === 'POST') return json(res, T.criar(await lerCorpo(req)))
    if (u.pathname === '/api/lider' && req.method === 'POST') return json(res, T.criarLider(await lerCorpo(req)))
    if (u.pathname === '/api/atualizar' && req.method === 'POST') return q.dono ? json(res, await atualizar()) : json(res, { erro: SO_DONO }, 403)
    if (u.pathname === '/api/migrar' && req.method === 'POST') { const c = await lerCorpo(req); return json(res, await T.migrar(c.sessao, c.pai ? String(c.pai) : null)) }
    const dono = u.pathname.match(/^\/api\/donos\/([\w-]+)$/)
    if (dono && req.method === 'PUT') { const c = await lerCorpo(req); return json(res, T.marcarDono(dono[1], c.terminal ?? null)) }
    if (u.pathname === '/api/handoff' && req.method === 'POST') {
      const d = detalhe(String((await lerCorpo(req)).sessao || ''))
      if (!d || (d.agente !== 'claude' && d.agente !== 'codex')) return json(res, { erro: 'sessão não encontrada' }, 404)
      return json(res, { texto: await gerarHandoff({ sessao: d.id, agente: d.agente, pasta: d.pasta, modelo: d.modelo }) })
    }
    // Configurações: rota própria para as regras não viajarem em toda atualização do canvas
    // WAV 16 kHz mono (o navegador converte): 120 MB dá uma hora de áudio
    if (u.pathname === '/api/transcrever' && req.method === 'POST') return json(res, { texto: await transcrever(await lerBytes(req, 120e6)) })
    // Configurações > Áudio: o que está baixado; baixar roda em segundo plano (a aba acompanha pelo GET)
    if (u.pathname === '/api/transcritor' && req.method === 'GET') return json(res, estadoTranscritor())
    if (u.pathname === '/api/transcritor' && req.method === 'POST') return json(res, baixarTranscritor())
    if (u.pathname === '/api/transcritor' && req.method === 'DELETE') return json(res, await apagarTranscritor())
    // Configurações > Agentes: Claude, Codex e plink procurados agora
    if (u.pathname === '/api/programas' && req.method === 'GET') return json(res, T.programas())
    // Configurações > Acesso e Servidor: o dono logado ou a chave de agora (a trocada, aceita do próprio PC para os agentes abertos, não serve)
    if (u.pathname.startsWith('/api/acesso') || u.pathname === '/api/dominio') {
      if (!q.pessoa?.dono && !(q.porChave && chaveCerta(q.chave))) return json(res, { erro: q.pessoa ? SO_DONO : 'chave inválida' }, q.pessoa ? 403 : 401)
      if (u.pathname === '/api/dominio' && req.method === 'GET') return json(res, { producao: q.producao, sistema: process.platform, porta: req.socket.localPort })
      if (u.pathname === '/api/dominio' && req.method === 'POST') {
        const { dominio } = ajustes().acesso
        return dominio ? json(res, await conferirDominio(dominio)) : json(res, { erro: 'escreva o domínio primeiro' }, 400)
      }
      if (u.pathname === '/api/acesso' && req.method === 'GET') return json(res, { acessos: ultimosAcessos(), chaveDoAmbiente: chaveDoAmbiente() })
      if (u.pathname === '/api/acesso/chave' && req.method === 'POST') return json(res, { chave: gerarChaveNova(req.socket) })
    }
    // sessões salvas, o login de cada uma que já entra sem senha e a linha pública da chave deste PC
    if (u.pathname === '/api/putty' && req.method === 'GET') return json(res, { sessoes: T.sessoesPutty(), acessos: acessos(), chave: linhaDoPc() })
    if (u.pathname === '/api/putty/acesso' && req.method === 'DELETE') { esquecerAcesso(String((await lerCorpo(req)).sessao || '')); return json(res, { ok: true }) }
    if (u.pathname === '/api/putty/atalho' && req.method === 'POST') return json(res, T.criarAtalho(String((await lerCorpo(req)).sessao || '')))
    if (u.pathname === '/api/config' && req.method === 'GET') {
      return json(res, { regras: T.regrasAtuais(), padrao: T.regrasPadrao(), personalizadas: T.regrasAtuais() !== T.regrasPadrao(), enderecos: enderecosDaRede(), contas: temContas(), dono: q.dono, versao: await versaoAtual() })
    }
    if (u.pathname === '/api/config/conferir' && req.method === 'POST') return json(res, { atualizacao: await conferirAgora(T.avisarJa) })
    // excluir sessão fechada: a conversa e os dados dela vão para a Lixeira
    const sx = u.pathname.match(/^\/api\/sessoes\/([\w-]+)$/)
    if (sx && req.method === 'DELETE') return json(res, await excluirSessao(sx[1]))
    if (u.pathname === '/api/config' && req.method === 'PUT') { T.salvarRegras((await lerCorpo(req)).regras ?? null); return json(res, { ok: true }) }
    if (u.pathname === '/api/canvas' && req.method === 'PUT') { T.salvarCanvas(await lerCorpo(req)); return json(res, { ok: true }) }
    if (u.pathname.startsWith('/api/canvas/backup')) return await rotasBackup(req, res, u)
    // ajustes de todos os aparelhos (Configurações): o PUT manda só a parte que mudou
    if (u.pathname === '/api/ajustes' && req.method === 'GET') return json(res, ajustes())
    if (u.pathname === '/api/ajustes' && req.method === 'PUT') {
      const parte = await lerCorpo(req)
      if (parte?.acesso && !q.dono) return json(res, { erro: SO_DONO }, 403)
      return json(res, mudarAjustes(parte))
    }
    if (m && !m[2] && req.method === 'DELETE') return T.fechar(m[1]) ? json(res, { ok: true }) : json(res, { erro: 'terminal não encontrado' }, 404)
    if (m && !m[2] && req.method === 'PATCH') {
      const c = await lerCorpo(req)
      const t = c.soltar ? T.soltar(m[1]) : T.renomear(m[1], c.titulo)
      return t ? json(res, t) : json(res, { erro: 'terminal não encontrado' }, 404)
    }
    if (m && m[2] === 'entrada' && req.method === 'POST') {
      const b = await lerCorpo(req)
      return json(res, T.mandar(m[1], b.texto, !!b.quandoParar, !!b.cru))
    }
    if (m && (m[2] === 'reabrir' || m[2] === 'reiniciar') && req.method === 'POST') {
      const t = T.reabrir(m[1], m[2] === 'reiniciar')
      return t ? json(res, t) : json(res, { erro: 'terminal não encontrado' }, 404)
    }
    if (m && m[2] === 'semsenha' && req.method === 'POST') return json(res, await T.entrarSemSenha(m[1]))
    if (m && m[2] === 'tela') {
      const t = T.tela(m[1], Number(u.searchParams.get('linhas')) || 40)
      return t ? json(res, t) : json(res, { erro: 'terminal não encontrado' }, 404)
    }
    if (m && m[2] === 'esperar') {
      const t = await T.esperar(m[1], Number(u.searchParams.get('segundos')) || 100)
      return t ? json(res, t) : json(res, { erro: 'terminal não encontrado' }, 404)
    }
  } catch (e) {
    return json(res, { erro: e.message }, 400)
  }
  return json(res, { erro: 'rota desconhecida' }, 404)
}

const SO_DONO = 'só o dono da Colmeia mexe nisto'
const SO_PRODUCAO = 'Esta Colmeia esta no modo de desenvolvimento, que nao abre pelo dominio. No servidor, rode: npm start'

/** producao: no ar pelo npm start (a página pronta). O modo de desenvolvimento do Vite não foi feito para a internet. */
function rotas(producao) {
  const atender = async (req, res, next) => {
    const via = deOndeVeio(req)
    if (!via) return json(res, { erro: 'esta Colmeia não atende por este endereço' }, 403)
    const sinal = /^\/api\/sinal\/([0-9a-f]{32})$/.exec(req.url || '')
    if (sinal) return receberSinal(sinal[1]) ? json(res, { ok: true }) : json(res, { erro: 'rota desconhecida' }, 404)
    if (via === 'dominio' && !producao) { res.statusCode = 503; res.setHeader('Content-Type', 'text/plain; charset=utf-8'); return res.end(SO_PRODUCAO) }
    if (!req.url?.startsWith('/api/')) return arquivoProibido(req.url) ? json(res, { erro: 'não encontrado' }, 404) : next()
    const u = new URL(req.url, 'http://painel')
    // a chave e o login conferidos a cada pedido: trocada a chave ou removida a pessoa, vale na hora
    const q = { ...(await quemPede(req)), producao }
    const comChave = q.entra
    if (/^\/api\/(entrar|sair|convite|pessoas)(\/|$)/.test(u.pathname)) return rotasEntrada(req, res, u, q, { json, lerCorpo })
    if (/^\/api\/(terminais|lider|canvas|blocos|ligacoes|formas|migrar|widgets|donos|atualizar|config|handoff|putty|transcrever|sessoes|ajustes|transcritor|programas|acesso|dominio)/.test(u.pathname)) {
      if (!comChave) return json(res, { erro: 'chave inválida' }, 401)
      // criar, apagar, ligar e desfazer aparecem na hora nos navegadores (antes esperavam o lote de 0,7 s)
      return rotasTerminais(req, res, u, q).finally(() => { if (req.method !== 'GET') T.avisarJa() })
    }
    // leitura sem chave só do próprio PC, e só se as Configurações não pedirem a chave também aqui
    if (!comChave && !leSemChave(q)) return json(res, { erro: 'chave inválida' }, 401)

    if (u.pathname === '/api/agentes') return json(res, tudo())
    if (u.pathname === '/api/historico') return json(res, historico())
    if (u.pathname.startsWith('/api/sessao/')) {
      const d = detalhe(decodeURIComponent(u.pathname.slice('/api/sessao/'.length)))
      return d ? json(res, d) : json(res, { erro: 'sessão não encontrada' }, 404)
    }
    if (u.pathname === '/api/eventos') {
      res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store', Connection: 'keep-alive' })
      let pendente = null
      const enviar = () => {
        pendente = null
        res.write(`data: ${JSON.stringify(tudo())}\n\n`)
      }
      enviar()
      // junta mudanças seguidas num envio só; o que a tela muda no canvas (avisarJa) vai na hora
      const agendar = () => { if (!pendente) pendente = setTimeout(enviar, 500) }
      const ja = () => { if (pendente) clearTimeout(pendente); enviar() }
      const parar = aoMudar(agendar)
      const pararT = T.aoMudarTerminais((agora) => (agora === true ? ja() : agendar()))
      const pulso = setInterval(() => res.write(': pulso\n\n'), 20000)
      req.on('close', () => { parar(); pararT(); clearInterval(pulso); if (pendente) clearTimeout(pendente) })
      return
    }
    return json(res, { erro: 'rota desconhecida' }, 404)
  }
  return (req, res, next) => { atender(req, res, next).catch(next) }
}

function enderecosDaRede() {
  return Object.values(os.networkInterfaces()).flat()
    .filter((i) => i && i.family === 'IPv4' && !i.internal).map((i) => i.address)
}

export function painelAgentes() {
  const ligar = (producao) => (server) => {
    chaveAtual()
    ligarBanco().catch(() => {}) // o erro aparece em Configurações > Pessoas e login
    iniciar()
    T.iniciarTerminais({ porPid: sessaoPorPid, aberta: sessaoAberta, continua: continuacao })
    iniciarUsoDoPlano()
    iniciarBackup()
    iniciarAtualizacao(T.avisarJa)
    if (server.httpServer) {
      vigiarConexoes(server.httpServer)
      // antes dos outros ouvintes: vale também para o WebSocket do Vite. No npm start só há o dos terminais: outro pedido
      // não teria quem respondesse e a conexão ficaria aberta para sempre
      server.httpServer.prependListener('upgrade', (req, socket) => {
        const via = deOndeVeio(req)
        if (!via || (producao ? !req.url?.startsWith('/api/terminais/') : via === 'dominio')) socket.destroy()
      })
      T.ligarWebSocket(server.httpServer, async (req) => !req.socket.destroyed && (await quemPede(req)).entra)
    }
    server.middlewares.use(rotas(producao))
    server.httpServer?.once('listening', () => {
      const porta = server.httpServer.address()?.port
      setTimeout(() => {
        console.log('\n  Painel dos agentes (abra com a chave):')
        for (const ip of enderecosDaRede()) console.log(`  ➜ http://${ip}:${porta}/?chave=${chaveAtual()}`)
        console.log('')
      }, 300)
    })
  }
  return {
    name: 'painel-agentes',
    configureServer: ligar(false),
    configurePreviewServer: ligar(true),
  }
}
