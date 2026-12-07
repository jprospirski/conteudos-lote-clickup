# Anexa os PNG de um lote aos cards do ClickUp, direto na API, com o token pessoal do usuario.
# O envio fica registrado no nome do dono do token.
# Uso:
#   powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\enviar_clickup.ps1 -Verificar
#   powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\enviar_clickup.ps1 -Json ".\lotes\envio - <data>.json"
# JSON: { "workspace_id": "9007112267", "envios": [ { "task_id": "17txe6ym6a8", "arquivo": "G:/.../post 01.png" } ] }
# Token: variavel de ambiente CLICKUP_TOKEN ou o arquivo %USERPROFILE%\.clickup\token.txt (uma linha, pk_...).
# O token NUNCA entra na pasta da skill (repositorio publico) nem aparece na saida.
# Saida: uma linha por arquivo e "<json> - resultado.json" com task_id, arquivo, nome e url de cada anexo
# (as urls entram no comentario de cada card, criado depois pela conexao do ClickUp).
# Cada execucao cria anexos novos: nao repetir um envio que deu certo. -Pular "<resultado.json>" pula o que ja foi.
param(
    [string]$Json = "",
    [switch]$Verificar,
    [string]$Pular = ""
)
$ErrorActionPreference = "Stop"
try { [Console]::OutputEncoding = [System.Text.Encoding]::UTF8 } catch {}

$token = $env:CLICKUP_TOKEN
if (-not $token) {
    $arqToken = Join-Path $env:USERPROFILE ".clickup\token.txt"
    if (Test-Path -LiteralPath $arqToken) { $token = (Get-Content -LiteralPath $arqToken -TotalCount 1) }
}
if ($token) { $token = $token.Trim() }
if (-not $token) {
    Write-Output "STATUS: SEM TOKEN"
    Write-Output ("Crie o arquivo " + (Join-Path $env:USERPROFILE ".clickup\token.txt") + " com o token pessoal do ClickUp (pk_...) em uma linha.")
    exit 2
}
$cab = @{ Authorization = $token }
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12

function Mostrar-Dono {
    $u = (Invoke-RestMethod -Method Get -Uri "https://api.clickup.com/api/v2/user" -Headers $cab).user
    Write-Output ("Token de: " + $u.username + " (id " + $u.id + ")")
}

if ($Verificar) {
    try { Mostrar-Dono; Write-Output "STATUS: OK" } catch { Write-Output ("STATUS: ERRO - " + $_.Exception.Message); exit 1 }
    exit 0
}
if (-not $Json) { Write-Output "STATUS: ERRO - informe -Json ou -Verificar"; exit 1 }

$caminhoJson = (Resolve-Path -LiteralPath $Json).Path
$lote = Get-Content -LiteralPath $caminhoJson -Raw -Encoding UTF8 | ConvertFrom-Json
$feitos = @{}
# sem o workspace a API responde "Not found" (SHARD_006) em parte dos cards: "workspace_id" no JSON vira ?team_id=
$sufixoWs = ""
if ($lote.workspace_id) { $sufixoWs = "?team_id=" + $lote.workspace_id }
if ($Pular -and (Test-Path -LiteralPath $Pular)) {
    foreach ($r in (Get-Content -LiteralPath $Pular -Raw -Encoding UTF8 | ConvertFrom-Json)) { if ($r.url) { $feitos[$r.task_id + "|" + $r.arquivo] = $r } }
}
$inicio = Get-Date
try { Mostrar-Dono } catch { Write-Output ("STATUS: ERRO - token recusado: " + $_.Exception.Message); exit 1 }

$temp = Join-Path ([IO.Path]::GetTempPath()) ("clickup_envio_" + [Guid]::NewGuid().ToString("N"))
New-Item -ItemType Directory -Force -Path $temp | Out-Null
$resultado = @(); $erros = 0; $n = 0
try {
    foreach ($e in $lote.envios) {
        $n++
        $chave = $e.task_id + "|" + $e.arquivo
        if ($feitos.ContainsKey($chave)) { $resultado += $feitos[$chave]; Write-Output ("JA ENVIADO  " + $e.task_id + "  " + (Split-Path -Leaf $e.arquivo)); continue }
        if (-not (Test-Path -LiteralPath $e.arquivo)) { $erros++; $resultado += [pscustomobject]@{ task_id = $e.task_id; arquivo = $e.arquivo; nome = ""; url = ""; erro = "arquivo nao existe" }; Write-Output ("ERRO  " + $e.task_id + "  arquivo nao existe: " + $e.arquivo); continue }
        $nome = Split-Path -Leaf $e.arquivo
        # nome do anexo sem travessao (o curl do Windows troca por um caractere invalido)
        $nomeAnexo = ($nome -replace [char]0x2014, "-") -replace [char]0x2013, "-"
        # copia com nome simples: caminho com virgula, ponto e virgula ou acento atrapalha o -F do curl
        $ext = [IO.Path]::GetExtension($nome)
        $copia = Join-Path $temp ("arq" + $n + $ext)
        Copy-Item -LiteralPath $e.arquivo -Destination $copia
        $nomeForm = $nomeAnexo -replace '"', "'"
        $argsCurl = @("-s", "-S", "-X", "POST", "-H", ("Authorization: " + $token),
            "-F", ("attachment=@" + $copia + ";filename=`"" + $nomeForm + "`""),
            ("https://api.clickup.com/api/v2/task/" + $e.task_id + "/attachment" + $sufixoWs))
        $bruto = & curl.exe @argsCurl 2>&1 | Out-String
        $resp = $null
        try { $resp = $bruto | ConvertFrom-Json } catch {}
        if ($resp -and $resp.url) {
            $resultado += [pscustomobject]@{ task_id = $e.task_id; arquivo = $e.arquivo; nome = $nomeAnexo; url = $resp.url; erro = "" }
            Write-Output ("OK  " + $e.task_id + "  " + $nomeAnexo + "  " + $resp.url)
        } else {
            $erros++
            $msg = ($bruto.Trim() -replace [regex]::Escape($token), "***")
            if ($msg.Length -gt 300) { $msg = $msg.Substring(0, 300) }
            $resultado += [pscustomobject]@{ task_id = $e.task_id; arquivo = $e.arquivo; nome = $nomeAnexo; url = ""; erro = $msg }
            Write-Output ("ERRO  " + $e.task_id + "  " + $nomeAnexo + "  " + $msg)
        }
    }
} finally {
    Remove-Item -LiteralPath $temp -Recurse -Force -ErrorAction SilentlyContinue
}
$saida = [IO.Path]::ChangeExtension($caminhoJson, $null).TrimEnd(".") + " - resultado.json"
[IO.File]::WriteAllText($saida, (ConvertTo-Json -InputObject @($resultado) -Depth 4), (New-Object System.Text.UTF8Encoding($false)))
Write-Output ""
Write-Output ("STATUS: " + $(if ($erros) { "PARCIAL - " + $erros + " erro(s); repetir so os que falharam com -Pular `"" + $saida + "`"" } else { "OK" }))
Write-Output ("Resultado: " + $saida)
Write-Output ("Tempo: {0:n0}s" -f ((Get-Date) - $inicio).TotalSeconds)
if ($erros) { exit 1 }
