# Fecha os posts aprovados: religa as fotos para assets, salva "post NN.ai" e exporta os PNG pelo Illustrator.
# Uso:
#   powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\finalizar_posts.ps1 -Json ".\lotes\finalizar - <data>.json"
# Nao apaga nada. A limpeza das versoes antigas vem depois, com o resultado conferido.
param(
    [Parameter(Mandatory = $true)][string]$Json,
    [string]$Script = ""
)
$ErrorActionPreference = "Stop"
try { [Console]::OutputEncoding = [System.Text.Encoding]::UTF8 } catch {}
if (-not $Script) { $Script = Join-Path (Split-Path -Parent $MyInvocation.MyCommand.Path) "finalizar_posts.jsx" }
$jsJson   = ((Resolve-Path -LiteralPath $Json).Path   -replace '\\', '/') -replace "'", "\'"
$jsScript = ((Resolve-Path -LiteralPath $Script).Path -replace '\\', '/') -replace "'", "\'"
$code = @"
`$.global.FINALIZAR_AUTO = { json: '$jsJson' };
`$.global.FINALIZAR_AUTO_RESULT = '';
`$.evalFile(new File('$jsScript'));
`$.global.FINALIZAR_AUTO_RESULT;
"@
$inicio = Get-Date
$ai = New-Object -ComObject Illustrator.Application
$resultado = $ai.DoJavaScript($code)
Write-Output $resultado
Write-Output ("`nTempo: {0:n0}s" -f ((Get-Date) - $inicio).TotalSeconds)
