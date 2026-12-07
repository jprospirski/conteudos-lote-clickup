# Le um card de conteudos do ClickUp direto na API (sem gastar chamadas da conexao MCP):
# card + subcards "POST NN", com descricao, comentarios e lista de anexos; opcionalmente baixa os anexos.
# Uso:
#   powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\ler_card.ps1 -Card 17txe6yen6y -Workspace 9007112267 -Saida "C:\...\temp\card" [-Baixar]
# Saida: <Saida>\card.md (briefing de todos os posts, para ler de uma vez) e, com -Baixar, <Saida>\<id do subcard>\<anexos>.
# Token: CLICKUP_TOKEN ou %USERPROFILE%\.clickup\token.txt. Sem -Workspace a API responde "Not found" (SHARD_006) em parte dos cards.
# Mover status pela API: PUT /api/v2/task/<id>?team_id=<ws> com {"status":"..."} (ver SKILL.md, 6A).
param(
    [Parameter(Mandatory = $true)][string]$Card,
    [Parameter(Mandatory = $true)][string]$Workspace,
    [Parameter(Mandatory = $true)][string]$Saida,
    [switch]$Baixar
)
$ErrorActionPreference = "Stop"
try { [Console]::OutputEncoding = [System.Text.Encoding]::UTF8 } catch {}
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
$token = $env:CLICKUP_TOKEN
if (-not $token) { $a = Join-Path $env:USERPROFILE ".clickup\token.txt"; if (Test-Path -LiteralPath $a) { $token = (Get-Content -LiteralPath $a -TotalCount 1) } }
if (-not $token) { Write-Output "STATUS: SEM TOKEN"; exit 2 }
$cab = @{ Authorization = $token.Trim() }
function Api([string]$caminho) {
    $sep = "?"; if ($caminho.Contains("?")) { $sep = "&" }
    $bytes = (Invoke-WebRequest -UseBasicParsing -Uri ("https://api.clickup.com/api/v2/" + $caminho + $sep + "team_id=" + $Workspace) -Headers $cab).RawContentStream.ToArray()
    return ([Text.Encoding]::UTF8.GetString($bytes) | ConvertFrom-Json)
}
function Data([string]$ms) { if (-not $ms) { return "" }; return ([DateTimeOffset]::FromUnixTimeMilliseconds([int64]$ms)).ToLocalTime().ToString("yyyy-MM-dd HH:mm") }

New-Item -ItemType Directory -Force -Path $Saida | Out-Null
$c0 = Api ("task/" + $Card + "?include_subtasks=true&include_markdown_description=true")
$md = New-Object System.Collections.Generic.List[string]
$md.Add("# " + $c0.name + "  (" + $c0.id + ")")
$md.Add("lista: " + $c0.list.name + " | status: " + $c0.status.status + " | alterado: " + (Data $c0.date_updated))
$md.Add(""); $md.Add($c0.markdown_description); $md.Add("")
$subs = @($c0.subtasks | Where-Object { $_.name -match '^\s*POST\s*\d+' -and $_.name -notmatch 'TEMPLATE|POST\s*00' } | Sort-Object name)
$baixados = 0
foreach ($s in $subs) {
    $t = Api ("task/" + $s.id + "?include_markdown_description=true")
    $tipo = ""; if ($t.custom_item_id) { $tipo = " | tipo: " + $t.custom_item_id }
    $md.Add("---"); $md.Add("## " + $t.name.Trim() + "  (" + $t.id + ")")
    $md.Add("status: " + $t.status.status + " | alterado: " + (Data $t.date_updated) + $tipo)
    $md.Add(""); $md.Add($t.markdown_description); $md.Add("")
    $com = @((Api ("task/" + $s.id + "/comment")).comments)
    if ($com.Count) { $md.Add("### Comentarios") ; foreach ($c in ($com | Sort-Object date)) { $md.Add("- [" + (Data $c.date) + "] " + $c.user.username + ": " + ($c.comment_text.Trim() -replace "\s*\n\s*", " / ")) } ; $md.Add("") }
    if (@($t.attachments).Count) {
        $md.Add("### Anexos")
        foreach ($a in $t.attachments) {
            $md.Add("- " + $a.title + "  (" + [math]::Round($a.size / 1MB, 1) + " MB)")
            if ($Baixar) {
                $p = Join-Path $Saida $s.id; New-Item -ItemType Directory -Force -Path $p | Out-Null
                $o = Join-Path $p $a.title
                if (-not (Test-Path -LiteralPath $o)) { & curl.exe -s -f -L -o $o $a.url; $baixados++ }
            }
        }
        $md.Add("")
    }
}
$arq = Join-Path $Saida "card.md"
[IO.File]::WriteAllLines($arq, $md, (New-Object System.Text.UTF8Encoding($false)))
Write-Output ("STATUS: OK | posts: " + $subs.Count + " | anexos baixados: " + $baixados + " | " + $arq)
