# Colmeia

**A central dos seus agentes de IA.** Acompanhe ao vivo as sessões do **Claude Code** e do **Codex** que rodam na sua máquina e trabalhe com elas num **canvas no estilo n8n**: os terminais dos agentes ficam abertos lado a lado, ligados a notas, checklists, janelas do Git e widgets.

Os agentes também mexem no canvas sozinhos, pelo MCP `painel`: criam notas e checklists, marcam itens, abrem a janela do Git antes de um deploy e abrem terminais trabalhadores ligados a eles.

**Instalar no Windows** (PowerShell): `irm https://raw.githubusercontent.com/devcainan/colmeia/main/install.ps1 | iex` · Página do projeto: [devcainan.github.io/colmeia](https://devcainan.github.io/colmeia/)

![Canvas com um terminal do Claude ligado a uma checklist, uma nota, botões rápidos e cronômetro, mais a calculadora e a janela do Git](docs/imagens/canvas.png)

> As capturas usam nomes de sessões e projetos de exemplo e o topo no estilo **Pílula flutuante**.

## O que tem

### Ao vivo (Sala de controle)

Um bloco grande por sessão aberta, com **quem espera você primeiro**: a faixa de cima diz o estado (trabalhando, esperando você e por quê: permissão, pergunta ou tarefa `[validar]`), o bloco mostra o que ela está fazendo agora, o uso do plano, o gasto do dia e os subagentes. Cada sessão tem **Ver no canvas**, que abre o canvas já centrado nela. No alto ficam o plano do Claude num anel grande (com a tag Pro ou Max), o gasto do dia e os contadores; embaixo, as sessões fechadas nas últimas 24 h, a atividade ao vivo e as checklists de cada agente sendo marcadas em tempo real.

![Aba Ao vivo](docs/imagens/ao-vivo.png)

### Canvas

- **Terminais de verdade** (Claude, Codex, PowerShell, Git e PuTTY) dentro do canvas: dá para ver a resposta e digitar direto no terminal. Colar, rolar e selecionar texto funcionam em qualquer zoom.
- **Áudio vira texto**: solte um áudio (ogg do WhatsApp, mp3, m4a, wav) em cima de um terminal e o que foi falado entra no campo de digitação, com `[Áudio: nome · duração]` na frente e sem Enter. Quem transcreve é o Whisper (whisper.cpp, modelo large-v3-turbo) no próprio PC: o áudio não sai da máquina. Na primeira vez a Colmeia baixa o transcritor (~560 MB, em `%LOCALAPPDATA%\Colmeia\whisper`, com o hash conferido); depois, um minuto de áudio leva por volta de um minuto no processador.
- **Reiniciar sessão** (botão direito num terminal rodando): fecha o processo e abre de novo no mesmo nó. O Claude volta na mesma conversa, já com as regras atuais das Configurações; o Codex começa conversa nova; o PuTTY pede a senha de novo (a não ser que já entre sem senha).
- **PuTTY no canvas**: botão direito no fundo (ou num terminal, e aí o PuTTY nasce ligado a ele) > PuTTY lista as sessões salvas no PuTTY deste PC; cada uma abre um terminal com o `plink` (o PuTTY de linha de comando), usando endereço, porta e chaves já aceitas da sessão. Usuário e senha se digitam no terminal (o PuTTY não guarda senha). Sessões novas se criam no próprio PuTTY.
- **PuTTY sem senha** (botão direito no PuTTY já logado > Entrar sem senha daqui em diante): a Colmeia cria uma chave SSH deste PC (fica em `%LOCALAPPDATA%\Colmeia\putty`, fora do projeto), coloca a parte pública no `~/.ssh/authorized_keys` do servidor por essa sessão e testa entrar com ela. Daí em diante o PuTTY entra sozinho ao abrir, ao abrir de novo e quando a Colmeia reinicia. Nenhuma senha é guardada; para cortar o acesso, apague no servidor a linha que termina em `colmeia@<nome do PC>`.
- **Atalho do servidor**: `wscript abrir.vbs <sessão do PuTTY>` liga a Colmeia, se estiver parada, e abre o canvas com um Claude e esse PuTTY ligados, num frame à direita de tudo. Se o par já existe, só vai até ele (e abre de novo o que estiver fechado). Sem a sessão, só abre a Colmeia. Para um atalho na Área de Trabalho, aponte para `wscript.exe` com `"<pasta da Colmeia>\abrir.vbs" NomeDaSessao`.
- **Notas e checklists** ligadas a um terminal arrastando do ponto, como no n8n. *Enviar* manda a nota para o agente; *Executar* manda a checklist e o agente marca cada item. A nota tem abas como o Bloco de Notas do Windows 11: + cria, duplo clique renomeia, x ou botão do meio fecha. Nota tem fundo azul e checklist verde; o botão direito troca a cor.
- **Vídeos e imagens dos agentes**: com o `mostrar_video`, o agente põe no canvas o que gerou (por exemplo, 5 versões de um vídeo), ligado a ele. Cada vídeo tem *Escolher esta versão*, e a escolha chega no terminal do agente.
- **Imagens ligadas ao agente**: cole uma imagem no canvas e ligue-a a um terminal do Claude ou do Codex (pelos pontos que aparecem ao passar o mouse). Quando o pedido citar a imagem, o agente a vê com o `ver_imagens`.
- **Páginas para testar**: com o `abrir_pagina`, o agente abre no canvas a página que quer que você teste (um localhost, um preview), num navegador embutido ligado a ele. Um clique libera a página; tem endereço, recarregar e abrir em outra aba.
- **Organizar**: um clique monta um frame por agente, com as notas e checklists à esquerda, o terminal no centro (subagentes, trabalhadores, vídeos e os PuTTY e PowerShell ligados a ele embaixo) e o Git e os widgets à direita. O resto vai numa fila embaixo. Ctrl+Z desfaz.
- **Ir até o agente**: o botão de mira no dock lista os agentes e leva a visão até o frame de cada um. Tab vai ao próximo, Shift+Tab ao anterior e, segurando Tab, as setas andam só entre os que estão trabalhando. Com um terminal selecionado, o Tab fica com ele.
- **Janela do Git**: branch, à frente/atrás, arquivos alterados, últimos commits e um terminal na pasta.
- **Líder e trabalhadores**: o líder abre trabalhadores ligados a ele, espera, lê a tela de cada um e junta o resultado.
- **Subagentes** aparecem embaixo da sessão ou do terminal que os abriu e seguem junto quando ele é movido. Clique duplo num subagente abre o detalhe dele.
- **Migrar**: sessões abertas fora do painel são fechadas e retomadas dentro do canvas (`claude --resume`), continuando do ponto onde estavam.
- **Reabre sozinho**: ao reiniciar o painel, os terminais voltam e quem estava trabalhando recebe o pedido de continuar.
- **Passagem de contexto**: um Claude que passa do limite (350 mil tokens por padrão, ajustável em Configurações) escreve um resumo e continua num chat novo, no mesmo nó.
- **Widgets opcionais e ajustáveis** (botão direito › Widgets): validações pendentes, deploy (GitHub Actions), produção no ar (status, tempo de resposta e versão), botões rápidos que digitam no terminal ligado, cronômetro e calculadora (com teclado e as últimas contas).
- **Formas**: frame, retângulo, texto, imagem, vídeo (arraste um MP4 para o quadro) e lápis. O frame tem fundo sólido e sem borda, com cor e tom no botão direito, e o nome dele fica do mesmo tamanho na tela em qualquer zoom.
- **Atalhos**: Ctrl+Z e Ctrl+Shift+Z, Delete apaga o que estiver selecionado (terminal ou cronômetro contando pede confirmação), Espaço alinha os nós selecionados, Ctrl+roda dá zoom só no canvas, botão direito abre o menu do canvas, do nó ou da ligação, e a tesoura no meio corta uma ligação.

### Uso

Janela de contexto por sessão, divisão do uso entre Claude e Codex, limite do plano do Codex, os **mesmos limites do `/usage` do Claude Code** (sessão de 5 h e semana), uso por modelo, uso do dia por sessão e tipos de token.

![Aba Uso](docs/imagens/uso.png)

### Histórico

Uma caixa de entrada: a lista das sessões do período à esquerda (busca por título, projeto, branch ou pedido, e os filtros de agente e projeto do topo) e, à direita, tudo da sessão escolhida, com **Ver no canvas**.

**Excluir sessão** (no Ao vivo, no Histórico e no detalhe, só para sessão fechada): a conversa, os subagentes e os dados dela vão para a Lixeira do Windows, de onde dá para recuperar.

![Aba Histórico](docs/imagens/historico.png)

## Rodar

Feito e testado no Windows 10 com Node 24, Claude Code e Codex instalados.

**Com o instalador** (Windows 10 ou 11), num PowerShell:

```
irm https://raw.githubusercontent.com/devcainan/colmeia/main/install.ps1 | iex
```

Ele instala o Git e o Node 22+ pelo winget se faltarem, clona em `%USERPROFILE%\colmeia` (mude com `$env:COLMEIA_PASTA`), roda o `npm install` (que já traz o Postgres do login, só para esta pasta: sem instalador à parte, sem serviço no Windows e sem pedir administrador), põe a Colmeia para subir sozinha quando você entra no Windows e abre o navegador já com a chave. Rodar de novo atualiza a pasta sem apagar nada. Para só instalar, sem ligar a partida: `$env:COLMEIA_SEM_PARTIDA='1'` antes. macOS e Linux ainda não têm instalador.

**À mão:**

```
git clone https://github.com/devcainan/colmeia.git
cd colmeia
npm install
npm start
```

Para mexer no código com a página recarregando sozinha, use `npm run dev`. Esse modo não atende pelo domínio.

O terminal mostra o endereço com a chave, por exemplo `http://192.168.0.10:5190/?chave=...`. Em **Configurações > Outros aparelhos** ficam os endereços deste PC (rede local e Tailscale), cada um com o botão de copiar.

**Topo da tela:** as abas, o que está trabalhando e o que espera você (agente pedindo permissão ou tarefa `[validar]`; um clique leva ao canvas), o uso do plano do Claude com a tag do plano (Pro, Max 5x ou Max 20x), o tema e a engrenagem das Configurações. Os filtros de agente e projeto aparecem só em Ao vivo, Uso e Histórico. São seis estilos de topo para escolher em Configurações > Aparência; cada aparelho guarda o seu:
- **Pílula flutuante** (o das capturas): sem barra, três pílulas soltas por cima da página e do canvas. À esquerda a marca e a conexão; no meio as abas, com o funil dos filtros; à direita quem espera você, quem está trabalhando e o anel do plano, que abre um menu com o tema e as Configurações. O canvas usa a tela inteira, por baixo das pílulas.
- **Clássico**, **Barra de comando** (Ctrl+K), **Trilho lateral**, **Duas linhas** e **Sala de controle** (cada agente aberto vira uma bolinha no topo).

**Configurações** (a engrenagem no topo):
- **Aparência**: tema claro ou escuro e o estilo do topo, só para este aparelho.
- **Servidores**: as sessões salvas no PuTTY, quais já entram sem senha e com que login. Cada uma tem *Abrir no canvas* (um Claude com o PuTTY ligado, ou vai até o par que já existe), *Atalho* (cria o atalho na Área de Trabalho) e *Esquecer o login* (volta a pedir senha). Também mostra a chave SSH deste PC, para liberar à mão em outro servidor.
- **Outros aparelhos**: os endereços para copiar. Sem contas, cada um leva a chave; com contas, quem abre entra com o login.
- **Pessoas e login** e **Servidor e domínio**: veja [Login e domínio](#login-e-domínio).
- **Acesso e segurança**: a chave, quem pode abrir, a porta e os últimos acessos de fora.
- **Regras dos agentes** e **Passagem de contexto**: como antes.
- **Versão**: o commit em uso, *Procurar agora* no GitHub e o botão *Atualizar* quando há versão nova.

- Pela rede, as rotas `/api/*` só respondem com a chave ou, depois de criada a conta do dono, com o login. Pelo próprio PC (127.0.0.1), a leitura não pede chave enquanto não há contas nem domínio.
- Terminais, canvas, blocos, ligações, formas e widgets pedem a chave **sempre**, até no 127.0.0.1, porque abrem processos.
- A chave fica em `.chave`. Apague o arquivo para gerar outra.
- `PAINEL_DIAS=7 npm run dev` muda o período lido (padrão: 30 dias).
- `npm run conferir` lê tudo uma vez e imprime o resumo no terminal, sem subir a tela.
- **Atualizar**: a cada 5 minutos o painel confere o GitHub. Quando há versão nova, aparece o botão *Atualizar* no topo: ele faz `git pull`, roda `npm install` se as dependências mudaram e reinicia o painel (os terminais reabrem sozinhos; a saída passa a ir para `painel.log`). Se você mudou à mão um arquivo que a versão nova também muda, o Git recusa e nada é mexido.

## Login e domínio

Quem entra na Colmeia usa os terminais do servidor, com tudo que eles alcançam. Adicione só gente de confiança.

**Login.** Em **Configurações > Pessoas e login**, crie a conta do dono: nome, e-mail ou usuário, e o QR para o aplicativo autenticador (Google Authenticator, Authy, Microsoft Authenticator, 1Password). Não há senha. Para entrar, a pessoa digita o e-mail ou usuário e depois o código de 6 dígitos do celular.

- O dono adiciona cada pessoa e manda para ela um link, que vale uma vez e por 48 horas. Ao ser removida, ela perde o acesso na hora.
- Cada conta tem 8 códigos de recuperação, para quando o celular some. Guarde-os fora do celular.
- Cinco códigos errados travam a conta por 15 minutos, e o tempo dobra a cada novo bloqueio. Um código usado não vale de novo.
- Com contas, a chave só abre no próprio PC. Os agentes a usam para falar com a Colmeia.
- As contas ficam num Postgres que só atende neste PC, com os dados em `.postgres/`. Ele liga junto com a Colmeia e continua ligado quando ela fecha. As contas não entram no Backup das Configurações.

**Domínio.** Em **Configurações > Servidor e domínio**, escreva o domínio e siga os passos: o registro que precisa existir no DNS, os comandos do [Caddy](https://caddyserver.com) (que cuida do HTTPS) e a opção de fechar a porta da Colmeia para fora. **Conferir** diz o que já está certo. Pelo domínio, só se entra com login e por HTTPS.

Por enquanto isso funciona em servidor Windows; Linux ainda não.

## MCP `painel`

Ferramentas: `criar_nota` (com abas, se quiser), `editar_nota`, `criar_checklist`, `adicionar_itens`, `marcar_item`, `mostrar_video`, `ver_imagens`, `abrir_pagina`, `ver_canvas`, `abrir_git`, `abrir_terminal`, `trazer_sessao`, `esperar_terminal`, `ler_terminal`, `mandar_terminal` e `fechar_terminal`. O que o agente cria nasce ligado ao nó dele no canvas.

Toda sessão com o MCP, aberta no canvas ou fora dele, sabe que está na Colmeia e que um terminal PuTTY do canvas é um servidor já logado: ela manda comandos com `mandar_terminal` e lê a resposta com `esperar_terminal`. Se não houver um aberto, `abrir_terminal` com tipo `putty` abre uma sessão salva. Se a tela pedir senha, o agente para e pede ao usuário; ele nunca digita senha. Sessões que já estavam abertas só passam a saber disso quando começam de novo.

Você só fala com o agente. Sessão que ele abre fora do canvas aparece presa embaixo dele; se ela parar pedindo permissão, o painel avisa o agente (não você), e ele a traz como trabalhador com `trazer_sessao` e responde.

Todo Claude e Codex que a Colmeia abre já vem com o MCP ligado e com as **regras de uso** dele, sem cadastro no PC. As regras ficam na aba **Configurações** (Salvar vale para as sessões abertas depois; *Voltar ao padrão* volta ao texto de `servidor/regras-padrao.md`). As ferramentas que só mexem no canvas (notas, checklists, imagens, Git, páginas e vídeos) rodam sem pedir permissão; as que mexem em outros terminais continuam pedindo.

O cadastro abaixo continua valendo para as sessões que os agentes abrem por conta própria (fora dos terminais do canvas): sem ele, elas não carregam o MCP e não aparecem presas embaixo de quem as abriu.

Claude Code:

```
claude mcp add --scope user painel -- node C:/caminho/colmeia/servidor/mcp.mjs
```

Codex (`~/.codex/config.toml`):

```toml
[mcp_servers.painel]
command = "node"
args = ["C:/caminho/colmeia/servidor/mcp.mjs"]
```

Os terminais Claude abertos pelo painel também podem usar o `servidor/equipe.mjs` pela linha de comando (`abrir`, `lista`, `esperar`, `tela`, `mandar`, `marcar`, `fechar`).

## Copiar e colar entre Colmeias

Como no n8n: a cópia é um JSON que só a Colmeia lê, levado pela área de transferência. Ele não depende de rede entre as Colmeias nem de arquivo do PC de origem (imagens vão embutidas).

- **Ctrl+C** com notas, checklists, formas (inclusive imagens) e widgets selecionados copia tudo, com as ligações entre eles. Terminais selecionados ficam de fora: o Ctrl+C dentro de um terminal continua interrompendo. Vídeo acima de 20 MB fica fora da cópia; cronômetro copiado começa zerado.
- **Gerar handoff** (botão direito num terminal Claude que já tem conversa, ou numa sessão de fora do Claude ou do Codex; terminal Codex do canvas ainda não tem): uma cópia da conversa escreve o handoff em segundo plano, sem interromper o agente e sem gravar sessão nova. A janela mostra o texto (dá para ajustar) e *Copiar* leva a sessão junto com as notas, checklists e imagens ligadas a ela. Leva de 30 s a alguns minutos, conforme o tamanho da conversa.
- **Ctrl+V** no canvas de qualquer Colmeia recria os itens no ponto do mouse. Uma sessão pede confirmação e abre um agente novo que começa lendo o handoff, já ligado às notas e checklists que vieram com ela (o agente recebe os ids novos das checklists). Se a pasta da sessão não existe neste PC, ela abre na pasta padrão do canvas e o agente é avisado. Texto comum continua virando caixa de texto.

## De onde vêm os dados (só leitura)

| Fonte | Arquivo |
|---|---|
| Sessões abertas do Claude | `~/.claude/sessions/<pid>.json` (status `busy`/`idle`, pid vivo) |
| Conversas do Claude | `~/.claude/projects/<proj>/<id>.jsonl` e `<id>/subagents/agent-*.jsonl` |
| Conversas do Codex | `~/.codex/sessions/AAAA/MM/DD/rollout-*.jsonl` e `~/.codex/session_index.jsonl` |
| Limites do plano do Claude | `claude -p /usage` a cada 3 minutos, numa pasta própria (a conversa gravada é apagada). Desde o Claude Code 2.1.345 ele não traz mais as porcentagens: aí valem os `rate_limits` do status line dos Claude abertos pela Colmeia (sessão de 5 h e semana; só Pro e Max, depois da primeira resposta). Quem já tem um status line seu continua com o dele, e a Colmeia não liga o dela |
| Tipo do plano (Pro, Max) | `~/.claude.json` (`oauthAccount`); nenhum token é lido |

- Tokens do Claude: `message.usage` contado uma vez por `message.id`, porque a mesma resposta vem em várias linhas.
- Tokens do Codex: `token_count.total_token_usage` acumulado; o cache lido é descontado da entrada.
- Um fork do Codex começa com o histórico do pai copiado. O leitor ignora esse trecho até a thread própria começar (`thread_settings_applied`).
- Status do Codex é deduzido: tarefa começada e não terminada, com o arquivo mexido há menos de 10 min, conta como trabalhando.
- A leitura é incremental: cada arquivo é lido só do ponto onde parou. Os 30 dias (cerca de 1,2 GB) levam uns 5 s na primeira vez.
- O painel nunca escreve na conversa do Claude Code nem intercepta mensagens; os terminais do canvas são processos próprios dele. A única exceção é **Excluir sessão**, quando você pede: os arquivos daquela sessão vão para a Lixeira.

## Custo estimado

- Tabela em `servidor/precos.json` (US$ por milhão de tokens, preço padrão da API). Editar o arquivo relê tudo sozinho.
- Claude: o custo é calculado por resposta, separando entrada, saída, cache gravado de 5 min e de 1 h (`usage.cache_creation`) e cache lido. Modo rápido conta 2×; Haiku 5.5 acima de 100 mil tokens usa a faixa cara.
- Codex: entrada sem cache, cache lido e saída (que já inclui o raciocínio).
- Dólar: AwesomeAPI (USD-BRL), a cada hora, salvo em `.cotacao` para quando estiver sem rede. `PAINEL_DOLAR=5.5` fixa um valor.
- É quanto custaria pela API. Quem usa assinatura não paga por token; o "custo real" é o valor do plano.

## Estrutura

- `servidor/leitor.mjs`: lê os arquivos das sessões e monta o resumo.
- `servidor/porteiro.mjs`, `servidor/acesso.mjs`, `servidor/contas.mjs` e `servidor/banco.mjs`: quem entra (chave ou login), as contas e o Postgres delas. `servidor/dominio.mjs`: confere o DNS e o HTTPS.
- `servidor/plugin.mjs`: rotas `/api/*` e SSE (`/api/eventos`) dentro do próprio Vite.
- `servidor/terminais.mjs`: terminais (node-pty + xterm headless), WebSocket, blocos, ligações, formas, Git e passagem de contexto. Estado do canvas em `.canvas.json`.
- `servidor/widgets.mjs`: widgets do canvas (deploy pelo GitHub Actions com a credencial do Git Credential Manager em memória, produção, botões e cronômetro).
- `servidor/uso-plano.mjs` e `servidor/status-plano.mjs`: limites do plano do Claude (status line e `/usage`).
- `install.ps1`: instalador do Windows. `site/`: a página do projeto (GitHub Pages).
- `servidor/mcp.mjs` e `servidor/equipe.mjs`: MCP `painel` e linha de comando do líder.
- `src/`: React 19, Tailwind 4, shadcn, React Flow (`@xyflow/react`), xterm.js, `motion` e Recharts.

## Licença

MIT. Veja o arquivo [LICENSE](LICENSE).
