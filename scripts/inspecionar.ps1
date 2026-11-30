# Inventaria um .ai (somente leitura) e grava o resultado em texto.
# Uso: powershell -NoProfile -ExecutionPolicy Bypass -File .\inspecionar.ps1 -Arquivo "C:\...\post 01.ai" -Saida "C:\...\dump.txt"
param(
    [Parameter(Mandatory = $true)][string]$Arquivo,
    [Parameter(Mandatory = $true)][string]$Saida
)
$ErrorActionPreference = "Stop"
try { [Console]::OutputEncoding = [System.Text.Encoding]::UTF8 } catch {}
$jsx = (Join-Path (Split-Path -Parent $MyInvocation.MyCommand.Path) "inspecionar_ai.jsx") -replace '\\', '/' -replace "'", "\'"
$arq = ((Resolve-Path -LiteralPath $Arquivo).Path -replace '\\', '/') -replace "'", "\'"
$sai = ($Saida -replace '\\', '/') -replace "'", "\'"
$code = @"
`$.global.INSP = { arquivo: '$arq', saida: '$sai' };
`$.global.INSP_RESULT = '';
`$.evalFile(new File('$jsx'));
`$.global.INSP_RESULT;
"@
$ai = New-Object -ComObject Illustrator.Application
Write-Output ($ai.DoJavaScript($code))
