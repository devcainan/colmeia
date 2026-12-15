# Colmeia: instala e deixa rodando neste PC (Windows 10 ou 11).
#
#   irm https://raw.githubusercontent.com/devcainan/colmeia/main/install.ps1 | iex
#
# O que faz:
#   1. confere o Git e o Node 22+ (instala pelo winget o que faltar);
#   2. baixa a Colmeia em %USERPROFILE%\colmeia (se já existe, atualiza);
#   3. instala as dependências e o Postgres do login (só desta pasta: não cria serviço no Windows);
#   4. liga a partida automática ao entrar no Windows, escondida, e sobe agora;
#   5. abre o painel no navegador, já com a chave de acesso.
#
# Opções (defina antes de rodar, no mesmo PowerShell):
#   $env:COLMEIA_PASTA = 'D:\colmeia'   outra pasta
#   $env:COLMEIA_SEM_PARTIDA = '1'      só instala: sem partida automática e sem subir agora
#
# Rodar de novo não apaga nada: atualiza a pasta e reinstala as dependências.

& {
  $ErrorActionPreference = 'Stop'
  $repo = 'https://github.com/devcainan/colmeia.git'
  $pasta = if ($env:COLMEIA_PASTA) { $env:COLMEIA_PASTA } else { Join-Path $HOME 'colmeia' }
  $porta = 5190
  # já instalada: a porta das Configurações (Acesso e segurança)
  try { $p = (Get-Content (Join-Path $pasta '.ajustes.json') -Raw | ConvertFrom-Json).acesso.porta; if ($p) { $porta = [int]$p } } catch { }

  function Passo($texto) { Write-Host "==> $texto" -ForegroundColor Cyan }
  function Tem($cmd) { [bool](Get-Command $cmd -ErrorAction SilentlyContinue) }
  # programa de fora (git, npm): vale o código de saída. O progresso que o git escreve no stderr não é erro,
  # mas com 'Stop' o PowerShell 5.1 pode tratá-lo como erro quando a saída é capturada
  function Rodar($cmd, [string[]]$argumentos, $erro) {
    $antes = $ErrorActionPreference
    $ErrorActionPreference = 'Continue'
    try { & $cmd @argumentos } finally { $ErrorActionPreference = $antes }
    if ($LASTEXITCODE) { throw "$erro (código $LASTEXITCODE)" }
  }
  function Garantir($cmd, $idWinget, $nome) {
    if (Tem $cmd) { return }
    if (-not (Tem 'winget')) { throw "O $nome não está instalado e este PC não tem o winget. Instale o $nome e rode de novo." }
    Passo "Instalando o $nome pelo winget"
    Rodar winget @('install', '--id', $idWinget, '-e', '--silent', '--accept-package-agreements', '--accept-source-agreements') "O winget não conseguiu instalar o $nome"
    # o PATH novo só vale em janelas novas: relê aqui para seguir sem fechar
    $env:Path = [Environment]::GetEnvironmentVariable('Path', 'Machine') + ';' + [Environment]::GetEnvironmentVariable('Path', 'User')
    if (-not (Tem $cmd)) { throw "O $nome foi instalado, mas ainda não aparece. Abra um PowerShell novo e rode o comando de novo." }
  }
  function NoAr {
    # 401: no ar, com "Pedir a chave também neste PC" ligado
    try { (Invoke-WebRequest -UseBasicParsing "http://127.0.0.1:$porta/api/historico" -TimeoutSec 3).StatusCode -eq 200 } catch { $r = $_.Exception.Response; [bool]($r -and [int]$r.StatusCode -eq 401) }
  }

  Write-Host ''
  Write-Host '  Colmeia: veja e conduza seus agentes de código num canvas' -ForegroundColor Yellow
  Write-Host ''

  # 1. Git e Node
  Garantir 'git' 'Git.Git' 'Git'
  Garantir 'node' 'OpenJS.NodeJS.LTS' 'Node.js'
  $versao = [version]((node -v) -replace '^v', '')
  if ($versao -lt [version]'22.12.0') { throw "A Colmeia precisa do Node 22.12 ou mais novo (este PC tem $(node -v)). Atualize com: winget upgrade OpenJS.NodeJS.LTS" }

  # 2. Baixa ou atualiza
  if (Test-Path (Join-Path $pasta '.git')) {
    Passo "Atualizando $pasta"
    try { Rodar git @('-C', $pasta, 'pull', '--ff-only') 'Não deu para atualizar (arquivos mudados à mão?)' } catch {
      $falha = $_
      # Só conserta repositório quebrado (o PC desligou no meio de um download, por exemplo): puxar de novo não resolve.
      # 0 = inteiro (mudança à mão, sem internet); 128 = o git nem abriu a pasta
      try { Rodar git @('-C', $pasta, 'fsck', '--connectivity-only', '--no-dangling', '--no-progress') 'quebrado' 2>$null | Out-Null } catch { }
      if ($LASTEXITCODE -in 0, 128) { throw $falha }
      Passo 'A cópia do Git nesta pasta está quebrada: baixando outra (a chave, o canvas e os ajustes não mudam)'
      $hora = Get-Date -Format 'yyyyMMddHHmmss'
      $novo = "$pasta-novo-$hora"
      $git = Join-Path $pasta '.git'
      $velho = "$git-quebrado-$hora"
      Rodar git @('clone', '--quiet', '--no-checkout', $repo, $novo) 'Não deu para baixar do GitHub'
      Move-Item -LiteralPath $git -Destination $velho -Force
      try { Move-Item -LiteralPath (Join-Path $novo '.git') -Destination $git -Force } catch { Move-Item -LiteralPath $velho -Destination $git -Force; throw }
      Remove-Item -LiteralPath $novo -Force
      # o que estiver diferente do GitHub (versão antiga ou mudança à mão) fica guardado no git stash
      Rodar git @('-C', $pasta, 'reset', '--quiet') 'Não deu para consertar o Git da pasta'
      Rodar git @('-C', $pasta, '-c', 'user.name=Colmeia', '-c', 'user.email=colmeia@localhost', 'stash', 'push', '--quiet') 'Não deu para guardar os arquivos mudados'
    }
  } elseif (Test-Path $pasta) {
    throw "A pasta $pasta já existe e não é a Colmeia. Escolha outra: `$env:COLMEIA_PASTA = 'C:\outra\pasta' e rode de novo."
  } else {
    Passo "Baixando a Colmeia em $pasta"
    Rodar git @('clone', $repo, $pasta) 'Não deu para baixar do GitHub'
  }

  # 3. Dependências (o node-pty já vem compilado para Windows: não precisa de Visual Studio)
  Passo 'Instalando as dependências (pode levar uns minutos)'
  Push-Location $pasta
  # npm.cmd: o npm.ps1 não roda com a política padrão do Windows (Restricted)
  try { Rodar npm.cmd @('install', '--no-fund', '--no-audit') 'O npm install falhou' } finally { Pop-Location }

  # O Postgres do login vem no npm install; ele só precisa das DLLs do Visual C++, que quase todo PC já tem.
  # Sem ele a Colmeia abre igual, só não dá para criar contas: por isso avisa em vez de parar
  if (-not (Test-Path (Join-Path $pasta 'node_modules\@embedded-postgres\windows-x64\native\bin\postgres.exe'))) {
    Write-Host '  Aviso: o Postgres do login não veio na instalação. A Colmeia funciona neste PC; para usar login e domínio, rode este comando de novo.' -ForegroundColor DarkYellow
  } elseif ('vcruntime140.dll', 'vcruntime140_1.dll', 'msvcp140.dll' | Where-Object { -not (Test-Path (Join-Path ([Environment]::SystemDirectory) $_)) }) {
    Passo 'Instalando o Visual C++ da Microsoft, que o Postgres do login usa (o Windows pode pedir permissão)'
    try { Rodar winget @('install', '--id', 'Microsoft.VCRedist.2015+.x64', '-e', '--silent', '--accept-package-agreements', '--accept-source-agreements') 'O winget não conseguiu instalar' }
    catch { Write-Host '  Aviso: não deu para instalar. Para usar login e domínio, instale https://aka.ms/vs/17/release/vc_redist.x64.exe e reinicie a Colmeia.' -ForegroundColor DarkYellow }
  }

  if (-not ((Tem 'claude') -or (Tem 'codex') -or (Test-Path (Join-Path $HOME '.local\bin\claude.exe')))) {
    Write-Host '  Aviso: não achei o Claude Code nem o Codex. A Colmeia mostra e conduz esses agentes: instale pelo menos um.' -ForegroundColor DarkYellow
  }

  if ($env:COLMEIA_SEM_PARTIDA -eq '1') {
    Write-Host ''
    Write-Host "Instalada em $pasta. Para subir: cd `"$pasta`"; npm start" -ForegroundColor Green
    return
  }

  # 4. Partida automática: escondida, a saída vai para painel.log (UTF-16: o wscript lê nomes de pasta com acento)
  $vbs = Join-Path ([Environment]::GetFolderPath('Startup')) 'Colmeia.vbs'
  # npm start, e não o modo de desenvolvimento: só ele atende pelo domínio
  $comando = 'cmd /c npm start >> painel.log 2>&1'
  @(
    "' Sobe a Colmeia escondida ao entrar no Windows; a saida vai para painel.log. Criado pelo install.ps1.",
    'Set sh = CreateObject("WScript.Shell")',
    "sh.CurrentDirectory = `"$pasta`"",
    "sh.Run `"$comando`", 0, False"
  ) | Set-Content -Path $vbs -Encoding Unicode
  Passo 'Partida automática ligada: a Colmeia sobe sozinha quando você entra no Windows'

  if (NoAr) {
    Write-Host "  A Colmeia já estava rodando. Se ela veio de outra pasta, reinicie o PC para subir a de $pasta." -ForegroundColor DarkYellow
  } else {
    if (Get-NetTCPConnection -LocalPort $porta -State Listen -ErrorAction SilentlyContinue) { throw "A porta $porta está ocupada por outro programa. Feche-o e rode de novo." }
    Passo 'Ligando a Colmeia'
    Start-Process wscript.exe -ArgumentList "`"$vbs`""
    $no = $false
    for ($i = 0; $i -lt 120 -and -not $no; $i++) { Start-Sleep -Seconds 1; $no = NoAr }
    if (-not $no) { throw "A Colmeia não respondeu em 2 minutos. Veja o que aconteceu em $pasta\painel.log" }
  }

  # 5. A chave nasce na primeira subida (.chave); com ela o painel abre de qualquer aparelho da rede
  $arqChave = Join-Path $pasta '.chave'
  $url = if (Test-Path $arqChave) { "http://localhost:$porta/?chave=$((Get-Content $arqChave -Raw).Trim())" } else { "http://localhost:$porta/" }
  Write-Host ''
  Write-Host 'Pronto. A Colmeia está rodando neste PC.' -ForegroundColor Green
  Write-Host "  Painel: $url"
  Write-Host '  De outro aparelho: crie a sua conta em Configurações > Pessoas e login; os endereços ficam em Outros aparelhos.'
  Write-Host '  De qualquer lugar, com um endereço seu: Configurações > Servidor e domínio.'
  Start-Process $url
}
