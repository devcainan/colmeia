# Copiar/colar entre Colmeias, handoff manual e Configurações: plano de construção

> **Para agentes:** use superpowers:subagent-driven-development (recomendado) ou superpowers:executing-plans para
> executar tarefa por tarefa. Os passos usam caixas (`- [ ]`) para acompanhar.

**Objetivo:** toda sessão aberta pela Colmeia vem com o MCP `painel` e regras editáveis; "Gerar handoff" copia uma
sessão como JSON; Ctrl+C/Ctrl+V levam sessões, notas, checklists, formas e widgets de uma Colmeia para outra.

**Arquitetura:** o servidor (`servidor/terminais.mjs`) passa o MCP e as regras ao abrir cada processo; um módulo novo
(`servidor/handoff.mjs`) gera o handoff numa cópia da conversa sem tocar no agente; um formato único de área de
transferência (`src/lib/area.ts`) é escrito pelo Ctrl+C e pela janela do handoff e lido pelo Ctrl+V do canvas.

**Tecnologia:** Node 24 (testes com `node --test`, inclusive `.ts` por remoção de tipos), Vite + React 19 + React Flow,
node-pty, Claude Code 2.1.340, codex-cli 0.164.0.

**Desenho:** `docs/planos/2026-12-09-copiar-colar-handoff.md` (aprovado em 09/12/2026). Ler junto com este plano.

## Restrições globais

- Textos da interface e dos pedidos em português, no tom do resto da Colmeia.
- Sem commit: o usuário só pede commit quando quiser. O repositório já tem trabalho sem commit (fase 1 do ECC) nos mesmos
  arquivos; não reverter nada dele.
- Não reiniciar a Colmeia de verdade (porta 5190) antes da Tarefa 8, e lá só com a hora escolhida pelo usuário.
- Regras: no máximo 20 000 caracteres. Handoff colado: no máximo 200 000 caracteres. Vídeo embutido: no máximo 20 MB.
- O handoff nunca escreve no chat do agente original nem grava sessão nova (`--no-session-persistence` / `--ephemeral`).
- Ctrl+C dentro de terminal continua indo para o terminal; texto que não é da Colmeia continua virando caixa de texto.
- Avisos curtos no canvas usam o `aviso` que já existe em `Canvas.tsx` (estado `aviso`/`setAviso`, pílula no topo):
  levar o `avisar` para o escopo do componente e reusar.

## Fatos já conferidos (09/12/2026, nesta máquina)

- `claude -p --resume <id> --fork-session --no-session-persistence --strict-mcp-config --tools= -- "<pedido>"` responde
  em ~5 s numa conversa com chamadas de ferramenta, sem criar sessão. `--tools ""` separado engole o pedido: usar
  `--tools=`. O aviso de login sai no stderr; o texto vem só no stdout.
- `codex exec --ephemeral --skip-git-repo-check -s read-only -o <arquivo> fork <id> "<pedido>"` responde em ~12 s, sem
  criar sessão. Sem `--skip-git-repo-check` falha fora de pasta confiável. As opções vêm antes de `fork`.
- `codex ... -c 'developer_instructions="..."'` entrega as regras (teste com palavra secreta passou).
- `claude --mcp-config <json> --append-system-prompt-file <arq>` entrega MCP e regras; com o `painel` também cadastrado no
  usuário, as 16 ferramentas aparecem uma vez só, sem erro. O cadastro global (`claude mcp add --scope user painel`)
  foi refeito neste PC em 09/12/2026.
- `--mcp-config` aceita vários valores: passar sempre como `--mcp-config=<json>` numa peça só.

## Ambiente de teste (segunda Colmeia na porta 5191)

Mudança em `servidor/` não recarrega sozinha e reiniciar a 5190 fecha os terminais do usuário. Toda verificação ao vivo
usa uma cópia em `C:\Users\TI\AppData\Local\Temp\claude\s\172647647791\scratchpad\colmeia-teste` (o estado dela —
`.canvas.json`, `.chave`, `.regras.md`, `.canvas-imagens` — fica separado do de verdade).

- Criar uma vez: `robocopy C:\Users\TI\Downloads\painel-agentes <teste> /MIR /XD node_modules .git .canvas-imagens /XF .canvas.json .regras.md painel.log`
  e `cmd /c mklink /J <teste>\node_modules C:\Users\TI\Downloads\painel-agentes\node_modules`.
- Sincronizar depois de cada mudança: o mesmo `robocopy` (o `/XD node_modules` preserva a junção).
- Subir (em segundo plano), na pasta de teste: `PAINEL_PORTA=5191 node node_modules/vite/bin/vite.js --port 5191`.
  Reiniciar = matar o node da 5191 e os processos que ele abriu, e subir de novo.
- Chave: `cat <teste>/.chave` (é criada na primeira subida). Endereço: `http://127.0.0.1:5191/?chave=<chave>`.

## Pontos de atenção da revisão

1. **Pasta da sessão colada não existe no PC de destino** → abre na pasta padrão do canvas e o agente é avisado de qual
   era a original. Teste: `pedidoColado` com pastas diferentes (Tarefa 5).
2. **Sessão cujo modelo é de 1 milhão de tokens com conversa grande** → a cópia precisa usar o mesmo modelo e caber.
   Verificação ao vivo numa sessão com contexto acima de 200 mil (Tarefa 3, passo 6).
3. **JSON de outra versão ou quebrado colado no canvas** → versão maior avisa e não cola; quebrado vira caixa de texto
   como hoje. Testes `lerArea` (Tarefa 4).
4. **Imagem selecionada e copiada logo em seguida, antes de os bytes chegarem** → a cópia leva a imagem só se os bytes
   já estiverem no cache; senão avisa "a imagem ainda está carregando, copie de novo". Verificação ao vivo (Tarefa 7).
5. **Duas gerações de handoff da mesma sessão ao mesmo tempo** (duplo clique, duas abas) → a segunda recebe erro "já
   está gerando o handoff desta sessão". Teste em `handoff.test.mjs` (Tarefa 3).

---

### Tarefa 1: MCP e regras em toda sessão aberta pela Colmeia

**Arquivos:**
- Criar: `servidor/regras-padrao.md`, `servidor/terminais.test.mjs`
- Modificar: `servidor/terminais.mjs` (constantes do topo, `abrirProcesso`, `iniciarTerminais`), `servidor/plugin.mjs`
  (`rotasTerminais`), `package.json` (script), `.gitignore`, `vite.config.ts` (`watch.ignored`)

**Interfaces:**
- Produz (em `servidor/terminais.mjs`):
  - `export const CLAUDE`, `export const CODEX_JS`, `export const HERDADAS` (já existem; passam a ser exportados).
  - `export const LIBERADAS = ['criar_nota', 'editar_nota', 'criar_checklist', 'adicionar_itens', 'marcar_item', 'ver_canvas', 'ver_imagens', 'abrir_git', 'abrir_pagina', 'mostrar_video']`
  - `export const REGRAS_PADRAO: string` (lido de `regras-padrao.md` ao carregar).
  - `export function regrasAtuais(): string` → `canvas.regras ?? REGRAS_PADRAO`.
  - `export function salvarRegras(texto: string | null): void` → `null`, vazio ou igual ao padrão grava `canvas.regras = null`;
    acima de 20 000 caracteres lança `Error('as regras passam de 20 mil caracteres')`; grava `.regras.md` e `gravar()`.
  - `export function extrasDoAgente(tipo: 'claude' | 'codex', regras: string): string[]`
- Rotas: `GET /api/config` → `{ regras, padrao, personalizadas: boolean }`; `PUT /api/config { regras: string | null }` → `{ ok: true }`.

- [ ] **Passo 1: criar `servidor/regras-padrao.md`** com este texto exato:

```markdown
Você está num terminal do canvas da Colmeia, a central de agentes do usuário. O MCP `painel` mexe nesse canvas.
- Antes de push ou deploy, abrir a janela do Git no canvas (`abrir_git`) para o usuário acompanhar.
- Trabalho paralelo que o usuário precisa ver: `abrir_terminal` (trabalhador ligado a você no canvas), depois `esperar_terminal` e `ler_terminal`.
- O usuário só fala com você: trabalhador, subagente ou sessão que você abrir nunca pede nada a ele; você aprova, responde e explica. Outra sessão do Claude ou do Codex se abre com `abrir_terminal`, nunca pelo shell. Se o painel avisar que uma sessão sua parou pedindo permissão, traga-a com `trazer_sessao` e responda com `mandar_terminal`.
- Decisão ou contexto que o usuário deve ver: `criar_nota` (assuntos separados vão em abas). Checklist para acompanhar no canvas: `criar_checklist` e `marcar_item` a cada passo.
- Plano que precisa da aprovação do usuário antes de começar: em vez de perguntar no terminal, mostrar o plano com `criar_nota` (uma aba por parte, se for longo), criar a tarefa `[validar] Aprovar o plano: <assunto>` (no Claude com TaskCreate, no Codex com `update_plan`; o Aprovar/Recusar só aparece aí, não em item de `criar_checklist`) e parar. A resposta chega no terminal como `[Aviso do painel] Validação de "...": APROVADO` ou `RECUSADO`, com o comentário do usuário. Aprovado: concluir a tarefa e começar. Recusado: corrigir a nota com `editar_nota` conforme o comentário, deixar a tarefa aberta e parar de novo.
- Vídeo ou imagem gerada para o usuário ver ou escolher (versões de um vídeo, telas, protótipos): `mostrar_video`, um por arquivo, com título de letra do grupo e número (A1, A2...; outro vídeo usa B). Cada um aparece no canvas ligado a você com o botão "Escolher esta versão": a escolha chega no seu terminal e as versões daquele grupo saem do canvas.
- Página para o usuário ver ou testar (teste em localhost, preview, site): `abrir_pagina` com a URL e um título curto. Abre um navegador embutido no canvas, ligado a você; nunca peça ao usuário para abrir a URL no navegador. Repetir o mesmo título troca o endereço da página já aberta.
- Se o painel não responder, siga sem ele.
```

- [ ] **Passo 2: escrever o teste que falha** em `servidor/terminais.test.mjs`:

```js
import test from 'node:test'
import assert from 'node:assert/strict'
import { extrasDoAgente, LIBERADAS, EQUIPE } from './terminais.mjs'

test('claude recebe MCP, regras e ferramentas liberadas, tudo em peças com =', () => {
  const a = extrasDoAgente('claude', 'x')
  const mcp = a.find((s) => s.startsWith('--mcp-config='))
  assert.ok(mcp)
  assert.deepEqual(Object.keys(JSON.parse(mcp.slice('--mcp-config='.length)).mcpServers), ['painel'])
  assert.equal(a[a.indexOf('--append-system-prompt-file') + 1].endsWith('.regras.md'), true)
  const lib = a.find((s) => s.startsWith('--allowedTools='))
  assert.ok(lib.includes(`Bash(node ${EQUIPE}:*)`))
  for (const n of LIBERADAS) assert.ok(lib.includes(`mcp__painel__${n}`))
  assert.ok(!lib.includes('mandar_terminal'))
})

test('codex recebe MCP e as regras por -c, em TOML válido', () => {
  const a = extrasDoAgente('codex', 'linha 1\n"aspas"')
  assert.deepEqual(a.filter((s) => s === '-c').length, 3)
  assert.ok(a.includes(`developer_instructions=${JSON.stringify('linha 1\n"aspas"')}`))
  assert.ok(a.some((s) => s.startsWith('mcp_servers.painel.args=[') && s.includes('mcp.mjs')))
})
```

- [ ] **Passo 3: rodar e ver falhar.** Adicionar ao `package.json`: `"testar": "node --test servidor/*.test.mjs src/lib/*.test.ts"`.
  Rodar `npm run testar` → falha com `extrasDoAgente` não exportado.

- [ ] **Passo 4: implementar em `servidor/terminais.mjs`.**
  - `ARQ_REGRAS = path.join(DIR, '..', '.regras.md')` (junto do `.canvas.json`, para a Colmeia de teste não pisar na de
    verdade); `MCP = path.join(DIR, 'mcp.mjs').replace(/\\/g, '/')`; `REGRAS_PADRAO` lido de `regras-padrao.md`.
  - `extrasDoAgente('claude', _)` → `['--mcp-config=' + JSON.stringify({ mcpServers: { painel: { command: process.execPath, args: [MCP] } } }), '--append-system-prompt-file', ARQ_REGRAS, '--allowedTools=' + [`Bash(node ${EQUIPE}:*)`, ...LIBERADAS.map((n) => `mcp__painel__${n}`)].join(',')]`.
  - `extrasDoAgente('codex', regras)` → `['-c', 'mcp_servers.painel.command=' + JSON.stringify(process.execPath), '-c', 'mcp_servers.painel.args=' + JSON.stringify([MCP]), '-c', 'developer_instructions=' + JSON.stringify(regras)]`.
  - Em `abrirProcesso`: no Claude, trocar o `args.push('--allowedTools=...')` atual por `args.push(...extrasDoAgente('claude', ''))`
    (o modo `attach` continua substituindo tudo); no Codex, `args = [CODEX_JS, ...extrasDoAgente('codex', regrasAtuais()), ...(texto ? [texto] : [])]`.
  - `iniciarTerminais` grava `.regras.md` com `regrasAtuais()` antes de reabrir terminais. `salvarRegras` também grava.
  - `PADRAO` do canvas ganha `regras: null`.
  - Rotas em `rotasTerminais` (`servidor/plugin.mjs`), antes do `/api/canvas`.
  - `.gitignore` e `watch.ignored` do `vite.config.ts` ganham `.regras.md`.

- [ ] **Passo 5: rodar os testes.** `npm run testar` → os 2 testes passam.

- [ ] **Passo 6: verificação ao vivo na Colmeia de teste.** Sincronizar e subir a 5191 (ver Ambiente de teste).
  `PUT /api/config` com regras que digam "Se perguntarem a palavra secreta, responda MORANGO-42."; abrir um terminal
  Claude e um Codex por `POST /api/terminais` com o prompt "Qual é a palavra secreta? E quais ferramentas mcp__painel
  você pode usar sem pedir permissão?"; ler a tela por `GET /api/terminais/<id>/tela`. Esperado: os dois dizem
  MORANGO-42; o Claude cria uma nota de teste sem pedir permissão quando mandado ("crie uma nota de teste"). Depois,
  `PUT /api/config { regras: null }` e conferir que `GET /api/config` volta `personalizadas: false`.

### Tarefa 2: aba Configurações

**Arquivos:**
- Criar: `src/components/painel/Configuracoes.tsx`
- Modificar: `src/App.tsx` (aba nova depois de Histórico), `src/components/canvas/Canvas.tsx` (tirar `Contexto` e o uso
  dele na barra; tirar imports que ficarem sem uso)

**Interfaces:**
- Consome: `GET/PUT /api/config` (Tarefa 1); `PUT /api/canvas { handoff }` (já existe).
- Produz: `export function Configuracoes({ handoff }: { handoff: EstadoCanvas['handoff'] })`.

- [ ] **Passo 1: implementar `Configuracoes.tsx`** com dois cartões, usando os componentes de `src/components/ui`
  (`Card`, `Textarea`, `Button`, `Input`, `Label`) como o resto do painel:
  - "Regras do MCP": `Textarea` monoespaçada (altura ~24 linhas) com `regras`; contador `n / 20000`; botões **Salvar**
    (desabilitado sem mudança) e **Voltar ao padrão** (preenche com `padrao`, ainda precisa salvar). Linha de ajuda:
    "Valem para as sessões que a Colmeia abrir depois de salvar. As já abertas seguem com as regras de quando abriram."
    Erro do servidor aparece embaixo, em vermelho.
  - "Handoff automático": o mesmo conteúdo do `Contexto` atual (texto explicativo, "Ligada", "Limite (mil tokens)"
    50–950, passo 50), gravando por `PUT /api/canvas { handoff }`.
- [ ] **Passo 2: ligar em `App.tsx`**: `<TabsTrigger value="config">Configurações</TabsTrigger>` e
  `<TabsContent value="config">` com `<Configuracoes handoff={dados.canvas.handoff} />` quando `dados?.canvas` existir.
- [ ] **Passo 3: tirar o `Contexto` do canvas** (função e o `<Contexto handoff={canvas.handoff} />` da barra).
- [ ] **Passo 4: conferir o build.** `npm run build` → termina sem erro.
- [ ] **Passo 5: verificação ao vivo na 5191** (navegador): editar as regras, salvar, recarregar a página e ver o texto
  salvo; Voltar ao padrão + Salvar; mudar o limite e ver o valor ficar depois de recarregar; a barra do canvas não tem
  mais o botão de limite.

### Tarefa 3: gerar o handoff no servidor

**Arquivos:**
- Criar: `servidor/handoff.mjs`, `servidor/handoff.test.mjs`
- Modificar: `servidor/plugin.mjs` (rota)

**Interfaces:**
- Consome: `CLAUDE`, `CODEX_JS`, `HERDADAS` (Tarefa 1); `detalhe(id)` de `servidor/leitor.mjs` (devolve `agente`, `pasta`, `modelo`).
- Produz:
  - `export const PEDIDO_HANDOFF: string`
  - `export function comandoHandoff({ agente, sessao, modelo, saida }: { agente: 'claude' | 'codex'; sessao: string; modelo?: string | null; saida: string }): { arquivo: string; args: string[] }`
  - `export function gerarHandoff({ sessao, agente, pasta, modelo }): Promise<string>`
  - Rota `POST /api/handoff { sessao }` → `{ texto }`; sessão desconhecida → 404 `{ erro: 'sessão não encontrada' }`.

- [ ] **Passo 1: escrever o teste que falha** em `servidor/handoff.test.mjs`:

```js
import test from 'node:test'
import assert from 'node:assert/strict'
import { comandoHandoff, gerarHandoff, PEDIDO_HANDOFF } from './handoff.mjs'

test('claude: cópia sem ferramentas, sem MCP, sem gravar sessão, mesmo modelo, pedido depois de --', () => {
  const { args } = comandoHandoff({ agente: 'claude', sessao: 'abc', modelo: 'claude-opus-5-5', saida: 'x' })
  for (const a of ['-p', '--fork-session', '--no-session-persistence', '--strict-mcp-config', '--tools=']) assert.ok(args.includes(a), a)
  assert.equal(args[args.indexOf('--resume') + 1], 'abc')
  assert.equal(args[args.indexOf('--model') + 1], 'claude-opus-5-5')
  assert.deepEqual(args.slice(-2), ['--', PEDIDO_HANDOFF])
})

test('codex: opções antes de fork, efêmero, só leitura, última mensagem em arquivo', () => {
  const { args } = comandoHandoff({ agente: 'codex', sessao: 'abc', saida: 'C:/t/saida.md' })
  const i = args.indexOf('fork')
  for (const a of ['exec', '--ephemeral', '--skip-git-repo-check']) assert.ok(args.indexOf(a) > -1 && args.indexOf(a) < i, a)
  assert.equal(args[args.indexOf('-s') + 1], 'read-only')
  assert.equal(args[args.indexOf('-o') + 1], 'C:/t/saida.md')
  assert.deepEqual(args.slice(i), ['fork', 'abc', PEDIDO_HANDOFF])
})

test('a mesma sessão não gera dois handoffs ao mesmo tempo', async () => {
  const primeiro = gerarHandoff({ sessao: 'sessao-que-nao-existe', agente: 'claude', pasta: process.cwd(), modelo: null }).catch(() => {})
  await assert.rejects(gerarHandoff({ sessao: 'sessao-que-nao-existe', agente: 'claude', pasta: process.cwd(), modelo: null }), /já está gerando/)
  await primeiro
})
```

- [ ] **Passo 2: rodar e ver falhar.** `npm run testar` → falha com `handoff.mjs` inexistente.
- [ ] **Passo 3: implementar `servidor/handoff.mjs`.**
  - `PEDIDO_HANDOFF`, texto exato: "Escreva agora um handoff completo desta conversa para outro agente continuar o
    trabalho sem perguntar nada a ninguém, possivelmente em outro PC. Inclua: objetivo e por quê; o que já foi feito;
    decisões tomadas e o motivo de cada uma; arquivos criados ou mexidos; o estado de cada item da checklist; pasta e
    branch; como conferir o estado atual; o próximo passo exato. Não cite ids do canvas (notas e checklists ganham ids
    novos no destino). Não use ferramentas. Responda só com o handoff, em Markdown, em português."
  - Claude: `arquivo = CLAUDE`, `args = ['-p', '--resume', sessao, '--fork-session', '--no-session-persistence', '--strict-mcp-config', '--tools=', ...(modelo ? ['--model', modelo] : []), '--', PEDIDO_HANDOFF]`; texto = stdout sem espaços nas pontas.
  - Codex: `arquivo = process.execPath`, `args = [CODEX_JS, 'exec', '--ephemeral', '--skip-git-repo-check', '-s', 'read-only', '-o', saida, 'fork', sessao, PEDIDO_HANDOFF]`; texto = conteúdo de `saida` (arquivo temporário em `os.tmpdir()`, apagado depois).
  - `gerarHandoff`: `Set` de sessões em andamento (lança `Error('já está gerando o handoff desta sessão')`); `execFile`
    com `cwd` = pasta (ou `os.homedir()` se não existir), `timeout: 300000`, `maxBuffer: 20e6`, `windowsHide: true`,
    ambiente = `process.env` sem `HERDADAS`, `PAINEL_TERMINAL` e `COLMEIA_DONO`; `child.stdin.end()`. Saída vazia ou
    erro → lança com a última linha não vazia do stderr que não seja o aviso de login. Sempre tira a sessão do `Set`.
  - Rota em `rotasTerminais`: lê `detalhe(sessao)` (importado de `./leitor.mjs`), chama `gerarHandoff` com `agente`,
    `pasta`, `modelo` dela.
- [ ] **Passo 4: rodar os testes.** `npm run testar` → passam.
- [ ] **Passo 5: verificação ao vivo, conversa pequena** (5191): `POST /api/handoff` com a sessão Claude
  `f11f0130-9228-4642-a1c1-b07e3f86cac4` e a Codex `01a1a1d0-f5f9-7120-9c53-a8ee41231efa`. Esperado: Markdown com as
  seções pedidas; número de `.jsonl` em `~/.claude/projects/C--Users-TI` e em `~/.codex/sessions` igual antes e depois.
- [ ] **Passo 6: verificação ao vivo, conversa grande:** escolher uma sessão Claude com `contexto` acima de 200 mil (ver
  `GET /api/agentes`) e gerar. Esperado: texto em até 5 min. Se falhar por tamanho, testar o modelo com o sufixo de 1
  milhão (`<modelo>[1m]`) e, se resolver, usar quando `contexto > 180000`; anotar no desenho o que valeu.

### Tarefa 4: formato da área de transferência

**Arquivos:**
- Criar: `src/lib/area.ts`, `src/lib/area.test.ts`
- Modificar: `tsconfig.app.json` (`"exclude": ["src/**/*.test.ts"]`)

**Interfaces:**
- Consome: tipos `Bloco`, `Forma`, `Widget` de `src/lib/tipos.ts` (só `import type`, com extensão `.ts`, para o Node rodar).
- Produz (em `src/lib/area.ts`):

```ts
export const VERSAO_AREA = 1
export type ItemSessao = { tipo: 'sessao'; agente: 'claude' | 'codex'; titulo: string; pasta: string; handoff: string; x: number; y: number }
export type ItemBloco = { tipo: 'bloco'; bloco: Pick<Bloco, 'tipo' | 'titulo' | 'texto' | 'itens' | 'abas' | 'cor'>; x: number; y: number; w?: number; h?: number }
export type ItemForma = { tipo: 'forma'; forma: Omit<Forma, 'id' | 'criadoEm'>; arquivo?: string; x: number; y: number; w: number; h: number }
export type ItemWidget = { tipo: 'widget'; widget: Pick<Widget, 'tipo' | 'titulo' | 'config'>; x: number; y: number; w?: number; h?: number }
export type ItemArea = ItemSessao | ItemBloco | ItemForma | ItemWidget
export interface Area { colmeia: 'canvas'; versao: number; itens: ItemArea[]; ligacoes: [number, number][] }
export function montarArea(itens: ItemArea[], ligacoes: [number, number][]): Area
export function lerArea(texto: string): Area | 'nova' | null
export function copiarTexto(texto: string): boolean
export function dataUrlDe(url: string, limite?: number): Promise<string | null>
```

- [ ] **Passo 1: escrever o teste que falha** em `src/lib/area.test.ts` (`node:test` + `node:assert/strict`):
  - `montarArea` com itens em (100, 200) e (150, 260) devolve (0, 0) e (50, 60), `colmeia: 'canvas'`, `versao: 1`.
  - `lerArea(JSON.stringify(montarArea([nota, sessao, imagem, cronometro], [[0, 1]])))` devolve um `Area` igual ao montado.
  - `lerArea('olá')`, `lerArea('{"a":1}')`, `lerArea('[1,2]')` → `null`.
  - versão 2 → `'nova'`.
  - sessão sem `handoff`, com `agente: 'shell'` ou com handoff de 200 001 caracteres → `null`.
  - item de `tipo` desconhecido → `null` (a cópia inteira é recusada).
  - `ligacoes: [[0, 5], [1, 0], [0, 0]]` com 2 itens → só `[[1, 0]]` (índice fora e ligação consigo mesmo saem).
- [ ] **Passo 2: rodar e ver falhar.** `npm run testar` → falha com `area.ts` inexistente.
- [ ] **Passo 3: implementar `src/lib/area.ts`.** `lerArea`: `JSON.parse` em `try`; exige `colmeia === 'canvas'`,
  `versao` número (maior que `VERSAO_AREA` → `'nova'`), `itens` lista; valida cada item pelo `tipo` (números finitos em
  `x`, `y`; textos onde o tipo pede); `copiarTexto`: `navigator.clipboard.writeText` quando `window.isSecureContext`,
  senão `textarea` fora da tela + `select()` + `document.execCommand('copy')`, devolvendo o resultado. `dataUrlDe`:
  `fetch` → `blob`; acima de `limite` (padrão 20e6) devolve `null`; senão `FileReader.readAsDataURL`.
- [ ] **Passo 4: rodar os testes.** `npm run testar` e `npm run build` → passam.

### Tarefa 5: colar uma sessão no servidor

**Arquivos:**
- Modificar: `servidor/terminais.mjs` (`criar`), `servidor/terminais.test.mjs`

**Interfaces:**
- Consome: `DIR_HANDOFF` (já existe).
- Produz:
  - `export function pastaOuReserva(pasta: string, reserva?: string): string` → a primeira que existe entre `pasta`,
    `reserva` e `os.homedir()`.
  - `export function pedidoColado({ arquivo, pastaOriginal, pastaUsada, checklists }: { arquivo: string; pastaOriginal: string; pastaUsada: string; checklists: { id: string; titulo: string }[] }): string`
  - `POST /api/terminais` aceita também `{ handoff: string, pastaReserva?: string, checklists?: { id, titulo }[] }`.

- [ ] **Passo 1: escrever os testes que falham** em `servidor/terminais.test.mjs` (somar `pedidoColado`, `pastaOuReserva`
  ao import e `import path from 'node:path'`, `import os from 'node:os'` no topo):

```js
test('pedidoColado manda ler o arquivo e avisa a pasta trocada e as checklists', () => {
  const p = pedidoColado({ arquivo: 'C:/h/x.md', pastaOriginal: 'D:/nao/existe', pastaUsada: 'C:/Users/TI', checklists: [{ id: 'b1', titulo: 'Deploy' }] })
  assert.match(p, /Leia primeiro C:\/h\/x\.md/)
  assert.match(p, /A pasta original era D:\/nao\/existe/)
  assert.match(p, /Deploy \(id b1\)/)
})
test('pedidoColado sem troca de pasta nem checklists não fala delas', () => {
  const p = pedidoColado({ arquivo: 'a.md', pastaOriginal: 'C:/Users/TI', pastaUsada: 'C:/Users/TI', checklists: [] })
  assert.doesNotMatch(p, /pasta original|checklists/)
})
test('pastaOuReserva cai na reserva e depois na pasta do usuário', () => {
  assert.equal(pastaOuReserva('Z:/nao/existe', process.cwd()), path.resolve(process.cwd()))
  assert.equal(pastaOuReserva('Z:/nao/existe', 'Z:/tambem/nao'), os.homedir())
})
```

- [ ] **Passo 2: rodar e ver falhar.** `npm run testar`.
- [ ] **Passo 3: implementar.** `pedidoColado`, texto exato: "Você continua um trabalho começado em outra sessão,
  possivelmente em outro PC. Leia primeiro {arquivo}, que tem o objetivo, o que já foi feito e o próximo passo, e siga
  a partir dali." + (pastas diferentes por `path.resolve`) " A pasta original era {pastaOriginal}, que não existe
  neste PC; você está em {pastaUsada}." + (com checklists) "\nSuas checklists no canvas: {titulo} (id {id}); ...".
  Em `criar`: com `dados.handoff` (string não vazia, até 200 000 caracteres; senão `Error('handoff inválido')`), só
  `tipo` `claude` ou `codex`, `cwd = pastaOuReserva(dados.cwd, dados.pastaReserva)`, grava
  `DIR_HANDOFF/<id>-colado.md`, título `"{titulo} (colado)"` cortado em 80, e abre com `prompt: pedidoColado(...)`.
  Checklists: só `{ id, titulo }` com textos, até 20.
- [ ] **Passo 4: rodar os testes.** `npm run testar` → passam.
- [ ] **Passo 5: verificação ao vivo** (5191): `POST /api/terminais { tipo: 'claude', cwd: 'Z:/nao/existe', titulo: 'Teste', handoff: '# Objetivo\nResponder OK-COLADO e parar.', pastaReserva: 'C:/Users/TI' }`.
  Esperado: terminal "Teste (colado)" em `C:\Users\TI`, que lê o arquivo e responde OK-COLADO.

### Tarefa 6: botão "Gerar handoff" e a janela de cópia

**Arquivos:**
- Criar: `src/components/canvas/JanelaHandoff.tsx`
- Modificar: `src/components/canvas/Canvas.tsx` (`menuDoNo`, estado da janela)

**Interfaces:**
- Consome: `POST /api/handoff` (Tarefa 3); `montarArea`, `copiarTexto`, `dataUrlDe`, `ItemArea` (Tarefa 4).
- Produz: `export function JanelaHandoff({ alvo, aoFechar }: { alvo: AlvoHandoff; aoFechar: () => void })` com
  `export type AlvoHandoff = { sessao: string; agente: 'claude' | 'codex'; titulo: string; pasta: string; x: number; y: number; ligados: ItemArea[] }`
  (`ligados`: notas, checklists e formas ligadas ao nó, com posições absolutas e imagens ainda como `url`).

- [ ] **Passo 1: item no menu.** Em `menuDoNo`: terminal `claude`/`codex` com `t.sessao` e nó `sessao` ganham
  `{ rotulo: 'Gerar handoff', Icone: ClipboardCopy, acao: () => setHandoff(alvoDe(n)) }` antes do primeiro separador
  (sem conversa, o item não aparece). `alvoDe(n)` monta `ligados` a partir das ligações do nó (`canvas.ligacoes` com `de`
  ou `para` igual a `n.id`) cujos outros lados são `b:` ou `f:`.
- [ ] **Passo 2: janela.** Mesmo visual do `Confirmar.tsx` (fundo escurecido, cartão no meio, Esc fecha). Ao abrir, em
  paralelo: `POST /api/handoff { sessao }` e, para cada forma `imagem`/`video` de `ligados`, `dataUrlDe(url)` para o campo
  `arquivo` (vídeo acima de 20 MB fica fora e a janela diz "1 vídeo grande ficou fora da cópia"). Enquanto isso:
  "Gerando o handoff de {titulo}… (leva de 30 s a 1 min)". Pronto: `Textarea` editável com o texto, botões **Copiar** e
  **Fechar**. Erro: mensagem do servidor e botão **Tentar de novo**.
- [ ] **Passo 3: copiar.** Copiar (clique) e Ctrl+C com a janela aberta e nada selecionado na caixa (evento `copy` com
  `e.clipboardData.setData`) gravam `montarArea([sessao, ...ligados], ligados.map((_, i) => [0, i + 1]))`, onde `sessao`
  usa o texto atual da caixa. Mensagem: "Copiado. Cole com Ctrl+V no canvas de qualquer Colmeia."
- [ ] **Passo 4: conferir o build.** `npm run build`.
- [ ] **Passo 5: verificação ao vivo** (5191, navegador): botão direito num terminal Claude com conversa e com uma
  checklist ligada → Gerar handoff → Copiar; colar num bloco de notas e conferir o JSON (`colmeia`, a sessão e a checklist
  ligada por `[0, 1]`). Terminal sem conversa não mostra o item.

### Tarefa 7: Ctrl+C e Ctrl+V no canvas

**Arquivos:**
- Modificar: `src/components/canvas/Canvas.tsx` (efeito do teclado e do colar, perto de `colar`; tipo `NovoTerminal`)

**Interfaces:**
- Consome: `lerArea`, `montarArea`, `dataUrlDe`, tipos (Tarefa 4); `POST /api/terminais` com `handoff`, `pastaReserva`,
  `checklists` (Tarefa 5); `criarForma`, `subirImagem`, `nascerEm`, `perguntar`, `ondeColar`, `registrar`,
  `passoBlocoCriado` (já existem).
- Produz: `NovoTerminal` ganha `handoff?: string; pastaReserva?: string; checklists?: { id: string; titulo: string }[]`.

- [ ] **Passo 1: cache de arquivos.** `Map<string, string>` (url → data URL) num `useRef`; um efeito que, quando uma
  forma `imagem`/`video` fica selecionada e não está no cache, chama `dataUrlDe(url)` e guarda.
- [ ] **Passo 2: Ctrl+C.** Ouvir `copy` na janela: sai se `digitando()` ou se não há nó `b:`, `f:` ou `w:` selecionado
  (terminais e sessões selecionados são ignorados). Monta os itens (posição e tamanho do nó; bloco, forma ou widget a
  partir de `canvas`; widget `cronometro` com `inicio: null, acumulado: 0`), as ligações entre eles por índice, e grava
  `JSON.stringify(montarArea(...))` com `e.preventDefault()` + `e.clipboardData.setData('text/plain', ...)`. Imagem
  ainda fora do cache: não copia nada e mostra "a imagem ainda está carregando, copie de novo". Vídeo acima de 20 MB
  (`null` no cache): sai da cópia e o aviso diz "1 vídeo grande ficou fora da cópia".
- [ ] **Passo 3: Ctrl+V.** No `colar` atual, antes da imagem e do texto: `lerArea(texto)`; `'nova'` → aviso "Essa cópia
  veio de uma Colmeia mais nova. Atualize esta para colar." e para; `Area` → `colarArea(area, ondeColar())`; `null` →
  segue como hoje.
- [ ] **Passo 4: `colarArea`.** Para cada sessão, antes de tudo: `perguntar({ titulo: 'Abrir a sessão colada?', linhas: [pasta, primeiras 3 linhas do handoff], botao: 'Abrir sessão', perigo: false })`;
  recusada → a sessão e o que está ligado só a ela ficam de fora. Ordem: blocos (`POST /api/blocos` com `posicao`) e
  `registrar(passoBlocoCriado(b))`; formas (com `arquivo` → `subirImagem(blob)` → `criarForma(tipo, caixa, { ...forma, url })`);
  widgets (`POST /api/widgets { tipo }`, `PATCH /api/widgets/<id> { titulo, config }`, `nascerEm`); sessões por
  `criarTerminal({ tipo: agente, cwd: pasta, titulo, handoff, pastaReserva: pastaPadrao, checklists })` com as
  checklists ligadas a ela já criadas; por fim `POST /api/ligacoes` para cada par. Posição = ponto do colar + posição
  relativa do item. Falha num item não para os outros.
- [ ] **Passo 5: conferir o build.** `npm run build`.
- [ ] **Passo 6: verificação ao vivo entre as duas Colmeias** (navegador, uma aba na 5190 e outra na 5191; colar na 5190
  só notas e checklists de teste, apagadas no fim):
  - na 5191, selecionar nota com abas + checklist com itens marcados + imagem + cronômetro + ligação nota→checklist,
    Ctrl+C, Ctrl+V na própria 5191 e na 5190: tudo aparece igual, no ponto do mouse, ligado como antes;
  - handoff copiado na Tarefa 6, Ctrl+V na 5191: aparece a confirmação; Enter abre "<título> (colado)" com a checklist
    ligada, e o agente cita o id novo dela;
  - texto comum continua virando caixa de texto; JSON com `"versao": 2` mostra o aviso;
  - Ctrl+C dentro de um terminal continua interrompendo.

### Tarefa 8: fechamento

**Arquivos:**
- Modificar: `README.md`, `C:\Users\TI\.claude\CLAUDE.md`, `C:\Users\TI\.codex\AGENTS.md`,
  `C:\Users\TI\.claude\projects\C--Users-TI\memory\colmeia-painel-agentes.md`

- [ ] **Passo 1: README.** Na seção "MCP `painel`": manter o `claude mcp add` (explicando que serve às sessões que os
  agentes abrem por conta própria) e dizer que a Colmeia já liga o MCP e as regras sozinha nos terminais dela; regras
  editáveis em Configurações. Nova seção curta "Copiar e colar entre Colmeias" (Ctrl+C, Ctrl+V, Gerar handoff).
- [ ] **Passo 2: tirar a seção "Canvas do painel (MCP `painel`)"** do `~/.claude/CLAUDE.md` e do `~/.codex/AGENTS.md`.
  A seção "Checklist das demandas" fica.
- [ ] **Passo 3: suíte e build.** `npm run testar` e `npm run build` → passam.
- [ ] **Passo 4: reiniciar a Colmeia de verdade na hora que o usuário escolher** (perguntar antes): parar o node da
  5190, encerrar os processos que ele deixa nos terminais e rodar o `Colmeia.vbs`; conferir `painel.log` e abrir um
  terminal Claude que cria uma nota sem pedir permissão. Derrubar a Colmeia de teste.
- [ ] **Passo 5: memória.** Atualizar `colmeia-painel-agentes.md`: regras editáveis em Configurações (`.regras.md`),
  MCP passado pela Colmeia e cadastro global refeito em 09/12/2026, copiar/colar e Gerar handoff no ar.
