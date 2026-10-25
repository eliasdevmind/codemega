# Instala o Codemega compilado em D:\DevTools\codemega\<versão> e cria o atalho "Codemega" na Área de Trabalho.
# Rode depois de `bash codemega/compilar.sh`. O app aberto continua funcionando: cada versão fica na sua pasta.
#   powershell -NoProfile -ExecutionPolicy Bypass -File codemega\instalar.ps1
$ErrorActionPreference = "Stop"
$raiz = Split-Path -Parent $PSScriptRoot
$origem = Join-Path $raiz "packages\desktop\dist\win-unpacked"
if (-not (Test-Path (Join-Path $origem "Codemega.exe"))) { throw "Compile primeiro: bash codemega/compilar.sh" }
$versao = (Get-Content (Join-Path $origem "resources\codemega-cli.version") -Raw).Trim()
$commit = (git -C $raiz rev-parse --short HEAD).Trim()
$destino = "D:\DevTools\codemega\$versao-$commit"
if (Test-Path $destino) { Write-Host "Já instalado: $destino" } else {
  New-Item -ItemType Directory -Force $destino | Out-Null
  Copy-Item -Recurse -Force (Join-Path $origem "*") $destino
  Write-Host "Instalado em $destino"
}
$atalho = Join-Path ([Environment]::GetFolderPath("Desktop")) "Codemega.lnk"
$shell = New-Object -ComObject WScript.Shell
$lnk = $shell.CreateShortcut($atalho)
$lnk.TargetPath = Join-Path $destino "Codemega.exe"
$lnk.WorkingDirectory = $destino
$lnk.IconLocation = (Join-Path $destino "Codemega.exe") + ",0"
$lnk.Description = "Codemega — assistente de IA (código em D:\code\codemega)"
$lnk.Save()
Write-Host "Atalho: $atalho"
