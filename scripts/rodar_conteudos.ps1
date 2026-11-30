# Gera os posts de um lote JSON no Illustrator com o gerador fixo (um .ai por post, sem janelas).
# Uso:
#   powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\rodar_conteudos.ps1 -Json ".\lotes\lote - <data>.json" [-Previa "C:\...\pasta temporária"]
# Posts cujo .ai já existe não são refeitos. Para refazer um post: apagar o .ai dele e rodar de novo.
param(
    [Parameter(Mandatory = $true)][string]$Json,
    [string]$Previa = "",
    [string]$Script = ""
)
$ErrorActionPreference = "Stop"
try { [Console]::OutputEncoding = [System.Text.Encoding]::UTF8 } catch {}
if (-not $Script) { $Script = Join-Path (Split-Path -Parent $MyInvocation.MyCommand.Path) "gerador_conteudos.jsx" }
$jsJson   = ((Resolve-Path -LiteralPath $Json).Path   -replace '\\', '/') -replace "'", "\'"
$jsScript = ((Resolve-Path -LiteralPath $Script).Path -replace '\\', '/') -replace "'", "\'"
$jsPrev = ""
if ($Previa) {
    New-Item -ItemType Directory -Force -Path $Previa | Out-Null
    $jsPrev = ((Resolve-Path -LiteralPath $Previa).Path -replace '\\', '/') -replace "'", "\'"
}
$code = @"
`$.global.CONTEUDO_AUTO = { json: '$jsJson', previa: '$jsPrev' };
`$.global.CONTEUDO_AUTO_RESULT = '';
`$.evalFile(new File('$jsScript'));
`$.global.CONTEUDO_AUTO_RESULT;
"@
$inicio = Get-Date
$ai = New-Object -ComObject Illustrator.Application
$resultado = $ai.DoJavaScript($code)
Write-Output $resultado
Write-Output ("`nTempo: {0:n0}s" -f ((Get-Date) - $inicio).TotalSeconds)
