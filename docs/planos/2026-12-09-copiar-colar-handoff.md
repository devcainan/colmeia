# Copiar e colar entre Colmeias, handoff manual e página de Configurações

Data: 09/12/2026. Estado: aprovado pelo usuário em 09/12/2026. Passou pela leitura de um revisor; o que decidimos depois
dela está em "Decisões nossas", no fim.

## Por quê

O usuário quer poder tirar uma sessão de um canvas e continuar o trabalho em outro, inclusive na Colmeia de outro PC, sem
ter que explicar tudo de novo para um Claude novo. A inspiração é o n8n: selecionar nós, Ctrl+C copia o JSON deles, e o
Ctrl+V em qualquer outro n8n da mesma versão recria os nós exatamente como estavam. O mesmo vale para notas, checklists e o
resto do quadro, que não precisam de handoff: basta a estrutura em JSON.

Junto veio um incômodo de hoje: o usuário precisa pedir à mão para o Claude usar o MCP da Colmeia (criar nota,
checklist etc.). Toda sessão aberta dentro da Colmeia deve já vir sabendo usar o MCP, e as regras desse uso devem ser
editáveis numa página de Configurações, junto com o limite do handoff automático.

Causa achada do incômodo: neste PC o MCP `painel` não está cadastrado no Claude (`claude mcp list` não o mostra; só o
Codex o tem, em `~/.codex/config.toml`). O README manda cadastrar com `claude mcp add` em cada PC, e o cadastro se perdeu.
As regras moram no `~/.claude/CLAUDE.md` e no `~/.codex/AGENTS.md`, falando de ferramentas que o Claude não tem.

## Objetivos

1. Toda sessão de Claude ou Codex que a Colmeia abre já vem com o MCP `painel` ligado e com as regras de uso dele.
2. Aba **Configurações** na Colmeia: regras do MCP editáveis e o handoff automático (ligado e limite).
3. Botão direito num terminal de Claude/Codex ou numa sessão de fora: **Gerar handoff**. Abre uma janela que mostra o
   handoff completo da sessão; o botão **Copiar** (ou Ctrl+C com a janela aberta) põe o JSON na área de transferência.
   A sessão leva junto as notas, checklists e imagens ligadas a ela no canvas.
4. **Ctrl+C** com notas, checklists, formas (inclusive imagens) e widgets selecionados copia o JSON deles.
5. **Ctrl+V** no canvas de qualquer Colmeia reconhece esse JSON: recria os itens no ponto do mouse, com as ligações entre
   eles, e, se for uma sessão, abre um agente novo que começa lendo o handoff.

## Como a cópia viaja (resposta do usuário)

Só pela área de transferência: Ctrl+C grava um JSON que só a Colmeia sabe ler, e o Ctrl+V no canvas de outra Colmeia
reconhece o formato e o conteúdo e converte em itens. O JSON é autossuficiente: não depende de internet, de rede entre as
Colmeias nem de arquivo do PC de origem (imagens vão embutidas). Levar o texto de um PC ao outro é com o usuário (mesmo
navegador com as duas Colmeias abertas, ou acesso remoto que compartilha a área de transferência). Não há envio direto
entre servidores.

## Fora do escopo

- Copiar terminal PowerShell ou janela do Git (não têm conversa).
- Fechar a sessão original depois de gerar o handoff: o usuário fecha à mão se quiser.
- Regras por projeto, por agente ou com histórico de versões.
- Regras para sessões abertas fora da Colmeia (essas continuam como estão).
- Ctrl+Z da colagem de uma sessão (terminais já ficam fora do desfazer).

## O que não pode acontecer (mesmo funcionando)

- O handoff interromper o agente original ou aparecer como mensagem no chat dele.
- A cópia da conversa usada para escrever o handoff aparecer como sessão nova na Colmeia.
- Ctrl+C dentro de um terminal deixar de interromper o agente.
- Colar um texto comum (que não é da Colmeia) mudar de comportamento: continua virando caixa de texto.

## Restrições

- A Colmeia abre por `http://IP` (Tailscale ou LAN), que não é contexto seguro: `navigator.clipboard` não existe ali.
  Copiar tem que acontecer dentro de um gesto do usuário, pelo evento `copy` (`e.clipboardData.setData`) ou
  `document.execCommand('copy')`. Ler no Ctrl+V pelo evento `paste` já funciona (é o que o canvas usa hoje).
- Mudança em `servidor/` só vale depois de reiniciar a Colmeia: parar o node da porta 5190, encerrar os processos que ele
  deixa nos terminais e rodar o `Colmeia.vbs`. Reiniciar fecha os terminais do canvas do usuário: os testes rodam numa
  segunda Colmeia (cópia do repositório em outra porta, com `.canvas.json` e `.chave` próprios) e a Colmeia de verdade só
  reinicia uma vez, no fim, na hora que o usuário escolher.
- Linha de comando do Windows tem limite de ~32 mil caracteres: texto grande vai por arquivo, não por argumento.
- O repositório já tem trabalho sem commit nos mesmos arquivos (fase 1 do ECC). Commit só quando o usuário pedir.

## Caminhos considerados

**Como as regras e o MCP chegam às sessões**
- (a) **Escolhido.** A Colmeia passa o MCP e as regras ao abrir cada processo (`abrirProcesso` em
  `servidor/terminais.mjs`). Vale para terminal novo, reaberto, retomado, troca de chat do handoff automático e sessão
  colada, em qualquer PC, sem depender do cadastro do PC.
- (b) Descartado: regras no campo `instructions` do próprio MCP. O Claude corta instruções longas de MCP (nesta sessão as
  de outros MCPs chegaram com "[truncated]"); as regras já têm ~2 mil caracteres e, editáveis, vão crescer. As
  `instructions` atuais do MCP (sobre `ver_imagens`) continuam como estão.

**Quem escreve o handoff** (o usuário deixou a escolha conosco)
- (A) **Escolhido.** Uma cópia da conversa em segundo plano: `claude -p --resume <id> --fork-session
  --no-session-persistence` e `codex exec fork <id> --ephemeral`. Não toca no agente original, funciona com o terminal
  fechado e com sessão de fora, não deixa sessão nova gravada. Leva 30 a 60 s e gasta uma resposta em tokens.
- (B) Descartado: digitar o pedido no próprio terminal, como o handoff automático. Só com o agente parado e suja o chat.
- (C) Descartado: montar do histórico (pedidos, respostas, commits). Na hora e de graça, mas sai um apanhado, não um
  handoff pensado.

**Formato da área de transferência:** um JSON só para tudo, com marca e versão (como o n8n). Sessão entra pelo botão
"Gerar handoff" (o texto demora a ficar pronto, e o Ctrl+C do terminal é interromper); o resto entra pelo Ctrl+C.

## Como fica

### 1. Configurações e regras em toda sessão

- Aba nova **Configurações** em `src/App.tsx`, depois de Histórico.
  - **Regras do MCP:** uma caixa de texto grande com as regras, botão **Salvar** e botão **Voltar ao padrão**. Aviso
    curto: "Valem para as sessões que a Colmeia abrir depois de salvar. As já abertas seguem com as regras de quando
    abriram."
  - **Handoff automático:** ligado e limite (mil tokens), os mesmos controles do popover "Contexto" da barra do canvas.
    O popover sai do canvas (uma configuração num lugar só).
- Guardado no `.canvas.json`, ao lado de `handoff`: `regras: string | null` (null = padrão). O padrão fica numa constante
  no servidor. Tamanho máximo das regras: 20 mil caracteres.
- Texto padrão: a seção "Canvas do painel (MCP `painel`)" do `~/.claude/CLAUDE.md` de hoje, com redação que sirva aos
  dois agentes (onde hoje diz `TaskCreate` no Claude e `update_plan` no Codex, citar os dois).
- `abrirProcesso`, para `claude`:
  - `--mcp-config` com `{"mcpServers":{"painel":{"command":<node>,"args":[<caminho absoluto de servidor/mcp.mjs>]}}}`.
  - `--append-system-prompt-file <arquivo>` com as regras, gravado em `~/.painel-agentes/regras.md` ao salvar (e na
    primeira vez a partir do padrão).
  - No modo `attach` (sessão em segundo plano) não há como passar nada: fica como está.
- `abrirProcesso`, para `codex`: `-c mcp_servers.painel.command=...`, `-c mcp_servers.painel.args=[...]` e as regras por
  `-c developer_instructions=...` (conferir que a versão instalada, 0.164.0, aceita essa chave; se não aceitar, achar a
  equivalente antes de seguir).
- Ferramentas do `painel` liberadas sem pedir permissão (junto do `--allowedTools` que já existe): `criar_nota`,
  `editar_nota`, `criar_checklist`, `adicionar_itens`, `marcar_item`, `ver_canvas`, `ver_imagens`, `abrir_git`,
  `abrir_pagina`, `mostrar_video`. Continuam pedindo: `abrir_terminal`, `mandar_terminal`, `fechar_terminal`,
  `trazer_sessao`, `esperar_terminal`, `ler_terminal` (as que mexem em outros terminais).
- O cadastro global do MCP (`claude mcp add --scope user painel ...`, passo do README) continua: sem ele, a sessão que um
  agente abre por conta própria não carrega o `mcp.mjs`, não grava a marca do `COLMEIA_DONO` e não aparece presa embaixo
  dele. Neste PC o cadastro sumiu e será refeito. Conferir o que o Claude faz com o mesmo nome vindo do cadastro e do
  `--mcp-config`, e tratar.
- Depois de funcionando: a seção "Canvas do painel" sai do `~/.claude/CLAUDE.md` e do `~/.codex/AGENTS.md` deste PC, para
  não brigar com as regras editadas na página. A seção "Checklist das demandas" fica.

### 2. Gerar handoff

- Item **Gerar handoff** no botão direito de:
  - terminal `claude` ou `codex` que já tem conversa (`t.sessao`); sem conversa, o item aparece desabilitado com
    "ainda sem conversa";
  - nó de sessão de fora (`sessao`), Claude ou Codex.
- Ao clicar, abre uma janela no meio da tela (no estilo do `Confirmar.tsx`): "Gerando o handoff de <nome>…" com
  indicador. Quando chega, a janela mostra o texto numa caixa (dá para ler e ajustar) e os botões **Copiar** e
  **Fechar**. Copiar (ou Ctrl+C com a janela aberta e nada selecionado na caixa) põe na área de transferência o JSON com
  o item `sessao` (abaixo), usando o texto da caixa, mais as notas, checklists e formas ligadas ao nó da sessão, com as
  ligações até ela. Mostra "Copiado. Cole com Ctrl+V no canvas de qualquer Colmeia." Os bytes das imagens são buscados
  enquanto o handoff é gerado, porque o evento de copiar não pode esperar download.
- Servidor: `POST /api/handoff { sessao, agente, pasta }` roda a cópia da conversa na pasta da sessão, com tempo máximo
  de 10 min, e devolve `{ texto }`. Um por sessão de cada vez.
  - Conferido em 09/12/2026: conversa do Claude com 350 mil tokens de contexto gerou em 3 min 12 s com o mesmo modelo,
    sem o sufixo [1m]; por isso o tempo máximo subiu de 5 para 10 min. Conversa pequena: 24 s (Claude) e 9 s (Codex).
  - Claude: `claude -p --resume <id> --fork-session --no-session-persistence --strict-mcp-config --tools "" "<pedido>"`.
  - Codex: `codex exec fork <id> --ephemeral "<pedido>"`, lendo a última mensagem (conferir a opção de saída do
    `codex exec`).
  - Ambiente sem `PAINEL_TERMINAL` e `COLMEIA_DONO`, para a cópia não ser vista como filha de um terminal.
  - Mesmo modelo da sessão (`--model`), para caber o contexto dela (o limite do handoff automático vai até 950 mil).
  - **Conferir antes de construir o resto**, rodando de verdade numa sessão grande: se a API recusa `--tools ""` com
    histórico que tem chamadas de ferramenta (se recusar, manter as ferramentas e negar todas por permissão no `-p`), e
    se a cópia aguenta o tamanho do contexto.
- Pedido: escrever um handoff completo, em português, para outro agente continuar sem perguntar nada: objetivo, o que
  já foi feito, decisões e porquês, arquivos mexidos, estado de cada item da checklist, pasta e branch, como conferir o
  estado atual, e o próximo passo exato. Não citar ids do canvas (notas e checklists ganham ids novos no destino).
  Responder só com o handoff em Markdown.

### 3. Formato da área de transferência

```json
{
  "colmeia": "canvas",
  "versao": 1,
  "itens": [
    { "tipo": "sessao", "agente": "claude", "titulo": "...", "pasta": "C:/...", "handoff": "# ...", "x": 0, "y": 0 },
    { "tipo": "bloco", "bloco": { "tipo": "nota", "titulo": "...", "texto": "...", "abas": [], "itens": [], "cor": "" }, "x": 0, "y": 0, "w": 300, "h": 200 },
    { "tipo": "forma", "forma": { "tipo": "imagem", "cor": "", "texto": "" }, "arquivo": "data:image/png;base64,...", "x": 340, "y": 0, "w": 640, "h": 480 },
    { "tipo": "widget", "widget": { "tipo": "cronometro", "titulo": "...", "config": {} }, "x": 0, "y": 260 }
  ],
  "ligacoes": [[1, 2]]
}
```

- Posições relativas ao canto de cima à esquerda do grupo copiado; ids não viajam (o destino cria novos).
- `ligacoes` só entre itens copiados, por índice em `itens` (inclui as ligações entre a sessão e o que veio com ela).
- Imagem e vídeo vão embutidos (`data:`), porque o arquivo mora no PC de origem. Vídeo acima de 20 MB fica fora da cópia,
  com aviso.
- Widget: `config` como está, menos o estado do cronômetro (zera `inicio` e `acumulado`).

### 4. Ctrl+C e Ctrl+V

- **Ctrl+C:** evento `copy` na janela. Se não estiver digitando (mesma regra `digitando()` do colar) e houver nós
  selecionados que não sejam terminal, monta o JSON e grava com `e.clipboardData.setData('text/plain', ...)`.
  Terminais selecionados são ignorados (o Ctrl+C deles continua indo para o terminal).
- **Ctrl+V:** no `colar` de `Canvas.tsx`, antes da imagem e do texto: se o texto é JSON com `colmeia: "canvas"`, recria.
  - Versão maior que a conhecida: aviso "cópia de uma Colmeia mais nova; atualize esta" e não cola.
  - Itens no ponto do mouse (`ondeColar()`), mantendo a disposição.
  - Notas e checklists por `POST /api/blocos` (já aceita `posicao`, `abas`, `itens`, `cor`), formas por
    `POST /api/formas/imagem` + `POST /api/formas`, widgets por `POST /api/widgets` + `PATCH`, ligações por
    `POST /api/ligacoes`. O Ctrl+Z desfaz a colagem de blocos e formas (os passos já existem em `historico.ts`).
  - Sessão: primeiro uma confirmação (estilo `Confirmar.tsx`, Enter confirma): "Abrir a sessão colada em <pasta>?" com
    as primeiras linhas do handoff. Motivo: qualquer texto copiado de qualquer lugar pode trazer esse JSON, e ele abre um
    agente. Confirmado: `POST /api/terminais` com `{ tipo, cwd: pasta, titulo, handoff, pastaReserva }`. O servidor grava o handoff em
    `~/.painel-agentes/handoffs/<id>-colado.md` e abre o agente com o pedido: "Você continua um trabalho começado em
    outra sessão. Leia primeiro <arquivo> e siga dali." Se a pasta não existe neste PC, abre na `pastaReserva` (a pasta
    padrão do canvas) e o pedido avisa qual era a original. Título: o original com "(colado)". Depois o canvas cria as
    notas, checklists e formas que vieram junto (antes do terminal), liga cada uma ao terminal novo, e o pedido de
    abertura já traz os ids novos das checklists dele ("Suas checklists no canvas: <título> (id ...)").
  - Validar tudo na entrada do servidor: `tipo` só `claude` ou `codex`, handoff até 200 KB, textos cortados como já se
    corta hoje.
- Uma função só lê e valida o JSON (texto → itens ou nulo), com um teste pequeno por `assert` (JSON da Colmeia, texto
  comum, versão nova, campos faltando).

## O que fica para quem construir

- Rota própria para Configurações (`GET/PUT /api/config`) ou extensão do `PUT /api/canvas`: tanto faz, contanto que as
  regras não viajem em toda atualização do canvas.
- Como o terminal Codex descobre o id da conversa dele, se hoje não descobre (o `ciclo` só faz isso para Claude). Se
  não der, "Gerar handoff" fica desabilitado em terminal Codex e funciona na sessão de fora do Codex.
- O que acontece se o usuário também tem o `painel` cadastrado no Claude com `claude mcp add` (mesmo nome duas vezes):
  conferir e tratar.
- Texto exato dos avisos e da janela.

## Decisões nossas (o usuário pode corrigir)

- Quem escreve o handoff: uma cópia da conversa em segundo plano (caminho A).
- A sessão leva junto as notas, checklists e imagens ligadas a ela (o n8n cola o nó exatamente como estava).
- Confirmação antes de abrir uma sessão colada.
- Quais ferramentas do `painel` ficam liberadas sem pedir permissão (lista acima).
- O cadastro global do MCP continua e é refeito neste PC; as regras saem do `CLAUDE.md` e do `AGENTS.md`.
- Uma caixa só de regras para Claude e Codex.
- O popover "Contexto" sai da barra do canvas e vai para Configurações.
- Vídeo acima de 20 MB fica fora da cópia; cronômetro colado começa zerado.
- Testes numa segunda Colmeia; a de verdade reinicia uma vez, no fim, na hora do usuário.

## Adendo de 10/12/2026: PuTTY no canvas (aprovado pelo usuário)

Botão direito no fundo do canvas > **PuTTY**: submenu com as sessões salvas no PuTTY deste PC (registro
`HKCU\Software\SimonTatham\PuTTY\Sessions`). Cada uma abre um terminal do canvas rodando `plink -load <sessão>`:
endereço, porta e chaves já aceitas vêm da sessão; usuário e senha se digitam no terminal. Só nome de sessão salva é
aceito (o nome vai como argumento do plink). Sem sessão salva: "Nenhuma sessão salva no PuTTY". A janela normal do PuTTY
não serve: abriria na tela do PC da Colmeia, não no navegador de quem usa. Fora: criar/editar sessão pela Colmeia,
guardar senha, Gerar handoff e Ctrl+C de terminal PuTTY. Depois de reiniciar a Colmeia, o terminal reabre e pede a senha.

