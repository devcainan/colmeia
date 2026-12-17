#!/usr/bin/env node
// MCP do painel dos agentes: ferramentas nativas para criar notas, checklists, janelas do Git e trabalhadores
// no canvas (http://<ip>:5190). Tudo que o agente cria nasce ligado ao nó dele no canvas.
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { ajustes, naLingua } from './ajustes.mjs'
import { caixaDaImagem } from './medida.mjs'
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js'
import { z } from 'zod'

const DIR = path.dirname(fileURLToPath(import.meta.url))
// a porta vem do terminal da Colmeia; fora dele (sessão de fora com este MCP), a das Configurações
const PORTA = process.env.PAINEL_PORTA || ajustes().acesso.porta
// quem chamou: terminal do canvas (variável do painel) ou o Claude que abriu este MCP (processo pai)
const ORIGEM = { terminal: process.env.PAINEL_TERMINAL || null, pidPai: process.ppid }

// Sessão aberta a partir de um agente do canvas (o terminal dele passa COLMEIA_DONO para tudo que roda embaixo): a
// marca diz ao painel de quem ela é, e ele a mostra presa embaixo do agente, mesmo que o processo do meio já tenha fechado.
if (process.env.COLMEIA_DONO) {
  try {
    const dir = path.join(os.homedir(), '.painel-agentes', 'donos')
    fs.mkdirSync(dir, { recursive: true })
    fs.writeFileSync(path.join(dir, `${process.ppid}.json`), JSON.stringify({ pid: process.ppid, dono: process.env.COLMEIA_DONO, em: Date.now() }))
  } catch { /* sem a marca, a sessão aparece de fora */ }
}

function chave() {
  if (process.env.PAINEL_CHAVE) return process.env.PAINEL_CHAVE
  return fs.readFileSync(path.join(DIR, '..', '.chave'), 'utf8').trim()
}

async function api(metodo, rota, corpo, tempo = 30000) {
  const u = `http://127.0.0.1:${PORTA}${rota}${rota.includes('?') ? '&' : '?'}chave=${encodeURIComponent(chave())}`
  let r
  try {
    r = await fetch(u, { method: metodo, headers: corpo ? { 'Content-Type': 'application/json' } : {}, body: corpo ? JSON.stringify(corpo) : undefined, signal: AbortSignal.timeout(tempo) })
  } catch {
    throw new Error(`o painel não está respondendo em 127.0.0.1:${PORTA}; peça ao usuário para abrir o painel dos agentes`)
  }
  const j = await r.json().catch(() => ({}))
  if (!r.ok) throw new Error(j.erro || `HTTP ${r.status}`)
  return j
}

// vai para o prompt de sistema de toda sessão com este MCP, aberta no canvas ou fora dele: é assim que ela sabe que está
// na Colmeia, que "a imagem" do pedido pode estar ligada a ela e que o servidor do pedido pode estar num PuTTY do canvas
const server = new McpServer({ name: 'painel', version: '1.0.0' }, {
  instructions: [
    naLingua('Este MCP é a Colmeia: o canvas onde o usuário acompanha os agentes, com terminais, notas, checklists, janelas do Git e páginas.',
    'This MCP is the Colmeia: the canvas where the user follows the agents, with terminals, notes, checklists, Git windows and pages.',
    'Este MCP es la Colmeia: el canvas donde el usuario sigue a los agentes, con terminales, notas, checklists, ventanas de Git y páginas.'),
    naLingua('O usuário pode ligar imagens do canvas (prints, telas, referências) ao seu terminal. Quando o pedido mencionar uma imagem, print, tela, foto ou "isso aqui" que não veio na conversa, chame ver_imagens antes de responder: ela mostra as imagens ligadas a você. Se não houver nenhuma ligada, diga ao usuário para ligar a imagem ao seu terminal no canvas (arrastar do ponto da imagem até o terminal).',
    'The user can connect canvas images (screenshots, screens, references) to your terminal. When the request mentions an image, screenshot, screen, photo or "this here" that did not come in the conversation, call ver_imagens before answering: it shows the images connected to you. If none is connected, tell the user to connect the image to your terminal on the canvas (drag from the image\'s dot to the terminal).',
    'El usuario puede conectar imágenes del canvas (capturas, pantallas, referencias) a tu terminal. Cuando el pedido mencione una imagen, captura, pantalla, foto o "esto de aquí" que no vino en la conversación, llama a ver_imagens antes de responder: muestra las imágenes conectadas a ti. Si no hay ninguna conectada, dile al usuario que conecte la imagen a tu terminal en el canvas (arrastrar desde el punto de la imagen hasta el terminal).'),
    naLingua('Servidores: terminal do tipo putty no canvas é uma sessão SSH do PuTTY já logada no servidor (ver_canvas lista; o título traz o nome da sessão salva). Para rodar comandos nele, use mandar_terminal com o id dele e leia a resposta com esperar_terminal. Sem nenhum aberto, abra com abrir_terminal (tipo putty e o nome da sessão). Se a tela pedir senha (login, sudo), não digite nenhuma: pare e peça ao usuário.',
    'Servers: a putty terminal on the canvas is a PuTTY SSH session already logged in to the server (ver_canvas lists them; the title has the saved session name). To run commands on it, use mandar_terminal with its id and read the answer with esperar_terminal. If none is open, open one with abrir_terminal (type putty and the session name). If the screen asks for a password (login, sudo), do not type any: stop and ask the user.',
    'Servidores: un terminal de tipo putty en el canvas es una sesión SSH de PuTTY ya conectada al servidor (ver_canvas los lista; el título trae el nombre de la sesión guardada). Para ejecutar comandos en él, usa mandar_terminal con su id y lee la respuesta con esperar_terminal. Si no hay ninguno abierto, abre uno con abrir_terminal (tipo putty y el nombre de la sesión). Si la pantalla pide contraseña (login, sudo), no escribas ninguna: detente y pídesela al usuario.'),
  ].join('\n\n'),
})

// textos ao agente no idioma dos agentes (Configurações > Idioma), lido quando a sessão abre este MCP
// shortcut: as respostas das ferramentas ("Nota criada", erros) ficam em português; traduzir se um agente se confundir
function ferramenta(nome, descricao, esquema, fn) {
  server.registerTool(nome, { description: descricao, inputSchema: esquema }, async (args) => {
    // a ferramenta devolve texto ou a lista de conteúdos pronta (texto e imagens)
    try { const r = await fn(args); return { content: Array.isArray(r) ? r : [{ type: 'text', text: r }] } }
    catch (e) { return { content: [{ type: 'text', text: `erro: ${e.message}` }], isError: true } }
  })
}

const ESTADO = { pendente: '[ ]', andamento: '[~]', feito: '[x]' }
const itensTexto = (b) => b.itens.map((i) => `${ESTADO[i.estado]} ${i.id}. ${i.texto}`).join('\n')
const linhaTerminal = (t) => `${t.id}  ${t.tipo}  ${t.status}  ${t.titulo || ''}`

ferramenta('criar_nota', naLingua('Cria uma nota no canvas do painel, ligada ao seu chat. Use para deixar contexto, decisões ou instruções visíveis ao usuário. Para separar assuntos na mesma nota, passe abas (como no Bloco de Notas do Windows 11).',
    'Creates a note on the panel canvas, connected to your chat. Use it to leave context, decisions or instructions visible to the user. To separate topics in the same note, pass tabs (like in Windows 11 Notepad).',
    'Crea una nota en el canvas del panel, conectada a tu chat. Úsala para dejar contexto, decisiones o instrucciones visibles para el usuario. Para separar temas en la misma nota, pasa pestañas (como en el Bloc de notas de Windows 11).'),
  {
    titulo: z.string().describe(naLingua('título curto', 'short title', 'título corto')),
    texto: z.string().optional().describe(naLingua('conteúdo da nota (sem abas)', 'note content (without tabs)', 'contenido de la nota (sin pestañas)')),
    abas: z.array(z.object({ titulo: z.string(), texto: z.string() })).optional().describe(naLingua('uma aba por assunto; a primeira é a principal', 'one tab per topic; the first one is the main one', 'una pestaña por tema; la primera es la principal')),
  },
  async ({ titulo, texto, abas }) => {
    const b = await api('POST', '/api/blocos', { tipo: 'nota', titulo, texto: texto || '', abas, origem: ORIGEM })
    return `Nota ${b.id} criada no canvas: ${b.titulo}${b.abas ? ` (${b.abas.length} abas)` : ''}`
  })

const MIDIA = { '.mp4': 'video/mp4', '.webm': 'video/webm', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.gif': 'image/gif' }

ferramenta('mostrar_video', naLingua('Mostra no canvas um vídeo (MP4 ou WebM) ou uma imagem que você gerou, ligado ao seu chat, para o usuário assistir e escolher ali mesmo. Chame uma vez por arquivo. Para versões, use título com letra do grupo e número ("A1: nome", "A2: nome"; outro vídeo usa B): o botão Escolher esta versão manda a escolha ao seu terminal e tira do canvas as versões do mesmo grupo.',
    'Shows on the canvas a video (MP4 or WebM) or an image you generated, connected to your chat, for the user to watch and choose right there. Call it once per file. For versions, use a title with the group letter and a number ("A1: name", "A2: name"; another video uses B): the Choose this version button sends the choice to your terminal and removes the other versions of the same group from the canvas.',
    'Muestra en el canvas un video (MP4 o WebM) o una imagen que generaste, conectado a tu chat, para que el usuario lo vea y elija ahí mismo. Llámala una vez por archivo. Para versiones, usa un título con la letra del grupo y un número ("A1: nombre", "A2: nombre"; otro video usa B): el botón Elegir esta versión manda la elección a tu terminal y quita del canvas las versiones del mismo grupo.'),
  {
    arquivo: z.string().describe(naLingua('caminho completo do arquivo no computador, ex.: C:/.../saida/versao-1.mp4',
    'full path of the file on the computer, e.g. C:/.../output/version-1.mp4',
    'ruta completa del archivo en la computadora, ej.: C:/.../salida/version-1.mp4')),
    titulo: z.string().optional().describe(naLingua('nome curto que aparece em cima do vídeo, ex.: "Versão 1: pilha da demanda"',
    'short name shown above the video, e.g. "Version 1: request stack"',
    'nombre corto que aparece encima del video, ej.: "Versión 1: pila de pedidos"')),
  },
  async ({ arquivo, titulo }) => {
    const tipo = MIDIA[path.extname(arquivo).toLowerCase()]
    if (!tipo) throw new Error('use .mp4, .webm, .png, .jpg, .webp ou .gif')
    const bytes = fs.readFileSync(arquivo)
    if (bytes.length > 400e6) throw new Error('arquivo acima de 400 MB')
    const u = `http://127.0.0.1:${PORTA}/api/formas/imagem?chave=${encodeURIComponent(chave())}`
    let r
    try { r = await fetch(u, { method: 'POST', headers: { 'Content-Type': tipo }, body: bytes, signal: AbortSignal.timeout(120000) }) }
    catch { throw new Error(`o painel não está respondendo em 127.0.0.1:${PORTA}`) }
    const j = await r.json().catch(() => ({}))
    if (!r.ok) throw new Error(j.erro || `HTTP ${r.status}`)
    const video = tipo.startsWith('video/')
    const f = await api('POST', '/api/formas', { tipo: video ? 'video' : 'imagem', url: j.url, texto: titulo || path.basename(arquivo), origem: ORIGEM, ...(video ? {} : caixaDaImagem(bytes)) })
    return `${video ? 'Vídeo' : 'Imagem'} ${f.id} no canvas, ligado ao seu chat: ${f.texto}`
  })

// a API aceita até 5 MB por imagem em base64 (~3,7 MB de arquivo); maior vai só com o caminho, para o agente abrir pelo Read
const MAX_IMAGEM = 3.7e6
const MAX_JUNTAS = 8

ferramenta('ver_imagens', naLingua('Mostra as imagens do canvas que o usuário ligou ao seu terminal (prints, telas, referências), com o título e o arquivo no disco. Chame sempre que o pedido mencionar uma imagem, print ou tela que não veio na conversa.',
    'Shows the canvas images the user connected to your terminal (screenshots, screens, references), with the title and the file on disk. Call it whenever the request mentions an image, screenshot or screen that did not come in the conversation.',
    'Muestra las imágenes del canvas que el usuario conectó a tu terminal (capturas, pantallas, referencias), con el título y el archivo en el disco. Llámala siempre que el pedido mencione una imagen, captura o pantalla que no vino en la conversación.'),
  { imagem: z.string().optional().describe(naLingua('id (ex.: f1a2b3c4) ou parte do título para ver só uma; vazio mostra todas',
    'id (e.g. f1a2b3c4) or part of the title to see only one; empty shows all',
    'id (ej.: f1a2b3c4) o parte del título para ver solo una; vacío muestra todas')) },
  async ({ imagem }) => {
    const q = new URLSearchParams()
    if (ORIGEM.terminal) q.set('terminal', ORIGEM.terminal)
    q.set('pidPai', String(ORIGEM.pidPai))
    const { no, imagens } = await api('GET', `/api/formas/ligadas?${q}`)
    if (!no) return 'Esta sessão não está no canvas do painel, então não tem imagens ligadas.'
    const busca = (imagem || '').trim().toLowerCase()
    const escolhidas = busca ? imagens.filter((i) => i.id.toLowerCase() === busca || i.titulo.toLowerCase().includes(busca)) : imagens
    if (!escolhidas.length) {
      return imagens.length
        ? `Nenhuma imagem ligada bate com "${imagem}". Ligadas a você: ${imagens.map((i) => `${i.id}${i.titulo ? ` "${i.titulo}"` : ''}`).join(', ')}`
        : 'Nenhuma imagem do canvas está ligada a você. Peça ao usuário para ligar a imagem ao seu terminal no canvas (arrastar do ponto da imagem até o terminal).'
    }
    const out = [{ type: 'text', text: `${escolhidas.length} imagem(ns) ligada(s) a você, da mais antiga para a mais nova:` }]
    let juntas = 0
    for (const [n, i] of escolhidas.entries()) {
      let bytes = null
      try { bytes = fs.readFileSync(i.arquivo) } catch { /* apagada do disco entre a lista e a leitura */ }
      const junta = bytes && bytes.length <= MAX_IMAGEM && juntas < MAX_JUNTAS
      const nota = !bytes ? ' (arquivo não encontrado)' : junta ? '' : ' (grande demais para vir junto: abra o arquivo)'
      out.push({ type: 'text', text: `Imagem ${n + 1}: ${i.id}${i.titulo ? ` "${i.titulo}"` : ''} — arquivo: ${i.arquivo}${nota}` })
      if (junta) { out.push({ type: 'image', data: bytes.toString('base64'), mimeType: i.tipo }); juntas++ }
    }
    return out
  })

/** O que o endereço responde daqui: fora do ar, ou um site que não deixa abrir dentro de outra página (fica em branco). */
async function conferirPagina(url) {
  let r
  try { r = await fetch(url, { redirect: 'follow', signal: AbortSignal.timeout(6000) }) }
  catch { return 'o endereço não respondeu deste computador: confira se o servidor está no ar antes de pedir o teste' }
  try { await r.body?.cancel() } catch {}
  const xfo = (r.headers.get('x-frame-options') || '').toLowerCase()
  const ancestrais = /frame-ancestors\s+([^;]*)/i.exec(r.headers.get('content-security-policy') || '')?.[1]?.trim()
  if (xfo.includes('deny') || xfo.includes('sameorigin')) return `o site manda X-Frame-Options ${xfo.toUpperCase()} e deve ficar em branco no canvas; o usuário usa o botão de abrir em outra aba`
  if (ancestrais && !ancestrais.includes('*')) return `o site limita quem o abre por dentro (frame-ancestors ${ancestrais}) e pode ficar em branco no canvas`
  if (r.status >= 400) return `o endereço respondeu HTTP ${r.status}`
  return null
}

ferramenta('abrir_pagina', naLingua('Abre uma página web (o teste em localhost, um preview ou um site) dentro do canvas, num navegador embutido ligado ao seu chat, para o usuário testar ali mesmo. Use no lugar de pedir para o usuário abrir uma URL no navegador. Com o mesmo título de uma página que já está no canvas, troca o endereço dela em vez de abrir outra.',
    'Opens a web page (the localhost test, a preview or a site) inside the canvas, in a built-in browser connected to your chat, for the user to test right there. Use it instead of asking the user to open a URL in the browser. With the same title as a page already on the canvas, it changes that page\'s address instead of opening another.',
    'Abre una página web (la prueba en localhost, un preview o un sitio) dentro del canvas, en un navegador integrado conectado a tu chat, para que el usuario la pruebe ahí mismo. Úsala en lugar de pedirle al usuario que abra una URL en el navegador. Con el mismo título de una página que ya está en el canvas, cambia su dirección en lugar de abrir otra.'),
  {
    url: z.string().describe(naLingua('endereço completo com http:// ou https://, ex.: http://localhost:5174/pedidos',
    'full address with http:// or https://, e.g. http://localhost:5174/orders',
    'dirección completa con http:// o https://, ej.: http://localhost:5174/pedidos')),
    titulo: z.string().optional().describe(naLingua('nome curto em cima da página, ex.: "Teste: Vendas > Pedidos"', 'short name above the page, e.g. "Test: Sales > Orders"', 'nombre corto encima de la página, ej.: "Prueba: Ventas > Pedidos"')),
  },
  async ({ url, titulo }) => {
    let endereco
    try { endereco = new URL(url.trim()) } catch { throw new Error('endereço inválido: use http:// ou https://') }
    if (endereco.protocol !== 'http:' && endereco.protocol !== 'https:') throw new Error('endereço inválido: use http:// ou https://')
    const nome = (titulo || `${endereco.host}${endereco.pathname === '/' ? '' : endereco.pathname}`).slice(0, 120)
    const aviso = await conferirPagina(endereco.toString())
    const atual = (await api('GET', '/api/terminais')).formas?.find((f) => f.tipo === 'pagina' && f.texto === nome)
    const f = atual
      ? await api('PATCH', `/api/formas/${atual.id}`, { url: endereco.toString() })
      : await api('POST', '/api/formas', { tipo: 'pagina', url: endereco.toString(), texto: nome, origem: ORIGEM })
    const feito = atual ? `Página ${f.id} (${f.texto}) agora mostra ${f.url}` : `Página ${f.id} aberta no canvas, ligada ao seu chat: ${f.texto} (${f.url})`
    const login = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(endereco.hostname) ? ' Se o sistema pedir login dentro do canvas, é normal: o canvas aberto pelo IP da rede guarda a sessão à parte; abrindo o painel por http://localhost:5190 a sessão do navegador vale lá dentro.' : ''
    return `${feito}.${aviso ? ` Atenção: ${aviso}.` : ''}${login}`
  })

ferramenta('editar_nota', naLingua('Troca o texto de uma nota do canvas ou acrescenta ao fim dela.',
    'Replaces the text of a canvas note or appends to its end.',
    'Cambia el texto de una nota del canvas o agrega al final.'),
  { nota: z.string().describe(naLingua('id da nota, ex.: b1a2b3', 'note id, e.g. b1a2b3', 'id de la nota, ej.: b1a2b3')), texto: z.string(), acrescentar: z.boolean().optional().describe(naLingua('true acrescenta ao fim em vez de substituir', 'true appends to the end instead of replacing', 'true agrega al final en lugar de reemplazar')) },
  async ({ nota, texto, acrescentar }) => {
    const b = await api('PATCH', `/api/blocos/${nota}`, { texto, acrescentar: !!acrescentar })
    return `Nota ${b.id} atualizada`
  })

ferramenta('criar_checklist', naLingua('Cria uma checklist no canvas, ligada ao seu chat. O usuário acompanha ao vivo; marque cada item com marcar_item ao começar (andamento) e ao terminar (feito).',
    'Creates a checklist on the canvas, connected to your chat. The user follows it live; mark each item with marcar_item when you start (andamento) and when you finish (feito).',
    'Crea una checklist en el canvas, conectada a tu chat. El usuario la sigue en vivo; marca cada ítem con marcar_item al empezar (andamento) y al terminar (feito).'),
  { titulo: z.string(), itens: z.array(z.string()).min(1).describe(naLingua('um item por passo, com título curto que diga o resultado', 'one item per step, with a short title that states the result', 'un ítem por paso, con un título corto que diga el resultado')) },
  async ({ titulo, itens }) => {
    const b = await api('POST', '/api/blocos', { tipo: 'checklist', titulo, itens, origem: ORIGEM })
    return `Checklist ${b.id} criada no canvas:\n${itensTexto(b)}`
  })

ferramenta('adicionar_itens', naLingua('Acrescenta itens ao fim de uma checklist do canvas.', 'Appends items to the end of a canvas checklist.', 'Agrega ítems al final de una checklist del canvas.'),
  { checklist: z.string(), itens: z.array(z.string()).min(1) },
  async ({ checklist, itens }) => {
    const b = await api('PATCH', `/api/blocos/${checklist}`, { itens, acrescentar: true })
    return `Checklist ${b.id}:\n${itensTexto(b)}`
  })

ferramenta('marcar_item', naLingua('Marca um item de checklist do canvas: andamento ao começar, feito ao terminar, pendente para desfazer.',
    'Marks a canvas checklist item: andamento when starting, feito when finished, pendente to undo.',
    'Marca un ítem de checklist del canvas: andamento al empezar, feito al terminar, pendente para deshacer.'),
  { checklist: z.string(), item: z.number().int().describe(naLingua('número do item', 'item number', 'número del ítem')), estado: z.enum(['andamento', 'feito', 'pendente']).default('feito') },
  async ({ checklist, item, estado }) => {
    const b = await api('POST', `/api/blocos/${checklist}/marcar`, { item, estado })
    const feitos = b.itens.filter((i) => i.estado === 'feito').length
    return `${b.titulo}: item ${item} -> ${estado} (${feitos}/${b.itens.length} feitos)`
  })

ferramenta('ver_canvas', naLingua('Lista o que está no canvas: terminais (id, tipo, status) e blocos (notas e checklists com o estado dos itens).',
    'Lists what is on the canvas: terminals (id, type, status) and blocks (notes and checklists with the state of their items).',
    'Lista lo que está en el canvas: terminales (id, tipo, estado) y bloques (notas y checklists con el estado de los ítems).'), {},
  async () => {
    const c = await api('GET', '/api/terminais')
    const ts = c.terminais.map(linhaTerminal).join('\n') || '(nenhum)'
    const bs = c.blocos.map((b) => (b.tipo === 'nota' ? `nota ${b.id}: ${b.titulo}` : `checklist ${b.id}: ${b.titulo}\n${itensTexto(b)}`)).join('\n\n') || '(nenhum)'
    return `Terminais:\n${ts}\n\nBlocos:\n${bs}`
  })

ferramenta('abrir_git', naLingua('Abre uma janela do Git no canvas (status, branch, commits e um terminal na pasta), ligada ao seu chat. Use antes de commit, push ou deploy para o usuário acompanhar.',
    'Opens a Git window on the canvas (status, branch, commits and a terminal in the folder), connected to your chat. Use it before a commit, push or deploy so the user can follow along.',
    'Abre una ventana de Git en el canvas (estado, rama, commits y un terminal en la carpeta), conectada a tu chat. Úsala antes de un commit, push o deploy para que el usuario lo siga.'),
  { pasta: z.string().optional().describe(naLingua('pasta do repositório; padrão: a pasta atual', 'repository folder; default: the current folder', 'carpeta del repositorio; por defecto: la carpeta actual')) },
  async ({ pasta }) => {
    const t = await api('POST', '/api/terminais', { tipo: 'git', titulo: 'Git', cwd: pasta || process.cwd(), pai: ORIGEM.terminal, pidPai: ORIGEM.pidPai })
    return `Janela do Git ${t.id} aberta em ${t.cwd}`
  })

ferramenta('abrir_terminal', naLingua('Abre um trabalhador visível no canvas (Claude, Codex ou PowerShell), ligado a você. Dê uma tarefa completa: o que fazer, arquivos e como conferir. Depois use esperar_terminal e ler_terminal. Com tipo putty, abre uma sessão salva do PuTTY (SSH num servidor) para você mandar comandos com mandar_terminal.',
    'Opens a worker visible on the canvas (Claude, Codex or PowerShell), connected to you. Give it a complete task: what to do, files and how to check. Then use esperar_terminal and ler_terminal. With type putty, it opens a saved PuTTY session (SSH to a server) for you to send commands with mandar_terminal.',
    'Abre un trabajador visible en el canvas (Claude, Codex o PowerShell), conectado a ti. Dale una tarea completa: qué hacer, archivos y cómo comprobar. Luego usa esperar_terminal y ler_terminal. Con tipo putty, abre una sesión guardada de PuTTY (SSH a un servidor) para que mandes comandos con mandar_terminal.'),
  {
    tipo: z.enum(['claude', 'codex', 'shell', 'putty']).default('claude'),
    titulo: z.string().describe(naLingua('nome curto do trabalhador', 'short name of the worker', 'nombre corto del trabajador')),
    tarefa: z.string().optional().describe(naLingua('pedido inicial (Claude e Codex)', 'initial request (Claude and Codex)', 'pedido inicial (Claude y Codex)')),
    pasta: z.string().optional(),
    sessao: z.string().optional().describe(naLingua('com tipo putty: nome da sessão salva no PuTTY', 'with type putty: name of the session saved in PuTTY', 'con tipo putty: nombre de la sesión guardada en PuTTY')),
  },
  async ({ tipo, titulo, tarefa, pasta, sessao }) => {
    if (tipo === 'putty') {
      const { sessoes } = await api('GET', '/api/putty')
      if (!sessoes.includes(sessao)) throw new Error(`sessão do PuTTY não encontrada; as salvas são: ${sessoes.join(', ') || '(nenhuma)'}`)
    }
    const t = await api('POST', '/api/terminais', { tipo, titulo, putty: tipo === 'putty' ? sessao : undefined, prompt: tarefa, cwd: pasta || process.cwd(), pai: ORIGEM.terminal, pidPai: ORIGEM.pidPai })
    return `Terminal ${t.id} (${t.tipo}) aberto em ${t.cwd}`
  })

ferramenta('trazer_sessao', naLingua('Traz para o canvas, como seu trabalhador, uma sessão do Claude que você abriu fora do canvas: ela fecha lá e continua num terminal ligado a você. Use quando o painel avisar que ela parou pedindo permissão ou resposta; o usuário não responde a sessões abertas por agentes, quem responde é você (esperar_terminal, ler_terminal e mandar_terminal).',
    'Brings to the canvas, as your worker, a Claude session you opened outside the canvas: it closes there and continues in a terminal connected to you. Use it when the panel says it stopped asking for permission or an answer; the user does not answer sessions opened by agents, you do (esperar_terminal, ler_terminal and mandar_terminal).',
    'Trae al canvas, como tu trabajador, una sesión de Claude que abriste fuera del canvas: se cierra allá y continúa en un terminal conectado a ti. Úsala cuando el panel avise que se detuvo pidiendo permiso o respuesta; el usuario no responde a sesiones abiertas por agentes, quien responde eres tú (esperar_terminal, ler_terminal y mandar_terminal).'),
  { sessao: z.string().describe(naLingua('id completo da sessão, como veio no aviso do painel', 'full session id, as it came in the panel notice', 'id completo de la sesión, como vino en el aviso del panel')) },
  async ({ sessao }) => {
    const t = await api('POST', '/api/migrar', { sessao, pai: ORIGEM.terminal })
    return `Sessão ${sessao} agora é o trabalhador ${t.id} no canvas, ligado a você. Veja o pedido com esperar_terminal ou ler_terminal (id ${t.id}) e responda com mandar_terminal.`
  })

ferramenta('esperar_terminal', naLingua('Espera um terminal do canvas parar (até N segundos) e devolve a tela. Repita enquanto vier "trabalhando".',
    'Waits for a canvas terminal to stop (up to N seconds) and returns the screen. Repeat while it returns "trabalhando".',
    'Espera a que un terminal del canvas se detenga (hasta N segundos) y devuelve la pantalla. Repite mientras devuelva "trabalhando".'),
  { id: z.string(), segundos: z.number().int().min(5).max(540).default(100) },
  async ({ id, segundos }) => {
    const t = await api('GET', `/api/terminais/${id}/esperar?segundos=${segundos}`, null, (segundos + 15) * 1000)
    return `${linhaTerminal(t)}\n---\n${t.tela}`
  })

ferramenta('ler_terminal', naLingua('Lê as últimas linhas da tela de um terminal do canvas.', 'Reads the last lines of a canvas terminal\'s screen.', 'Lee las últimas líneas de la pantalla de un terminal del canvas.'),
  { id: z.string(), linhas: z.number().int().min(5).max(400).default(60) },
  async ({ id, linhas }) => {
    const t = await api('GET', `/api/terminais/${id}/tela?linhas=${linhas}`)
    return `${linhaTerminal(t)}\n---\n${t.tela}`
  })

ferramenta('mandar_terminal', naLingua('Manda uma mensagem ou comando para um terminal do canvas, como se fosse digitado.',
    'Sends a message or command to a canvas terminal, as if typed.',
    'Manda un mensaje o comando a un terminal del canvas, como si se escribiera.'),
  { id: z.string(), texto: z.string() },
  async ({ id, texto }) => (await api('POST', `/api/terminais/${id}/entrada`, { texto })).resultado)

ferramenta('fechar_terminal', naLingua('Fecha um terminal do canvas (encerra o processo).', 'Closes a canvas terminal (ends the process).', 'Cierra un terminal del canvas (termina el proceso).'),
  { id: z.string() },
  async ({ id }) => { await api('DELETE', `/api/terminais/${id}`); return 'fechado' })

await server.connect(new StdioServerTransport())
