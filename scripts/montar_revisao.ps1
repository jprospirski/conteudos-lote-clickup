# Monta UMA pagina de revisao (revisao.html) para um ou mais lotes/clientes.
# As previas (postNN_i.jpg) e as referencias continuam no Drive de cada cliente; a pagina so aponta para elas (file:///G:/...).
# Uso:
#   powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\montar_revisao.ps1 -Config "C:\...\revisao.json"
# Config (UTF-8):
#   { "titulo": "Lotes JAN", "saida": "C:/.../pasta do projeto/Revisao - Lotes JAN",
#     "lotes": [ { "titulo": "Guaira JAN", "card": "17txe6yen5z", "pasta": "G:/.../01 JAN - Conteudos/_Revisao",
#                  "json": "C:/.../lotes/lote - <data>.json",
#                  "notas": [ "observacao do lote" ], "notas_posts": { "02": [ "o que o revisor vai notar neste post" ] },
#                  "aprovados": [ "01", "03" ] } ] }
# "aprovados" (opcional, rodada 2 em diante): posts ja aprovados numa rodada anterior. Vao para um bloco recolhido no fim do
# cliente e nao entram na contagem da rodada; comentario feito neles continua saindo no "Copiar correcoes".
# O humano comenta por slide e clica em "Copiar correcoes"; o bloco colado na conversa traz cliente, card, subcard, post e slide.
param([Parameter(Mandatory = $true)][string]$Config)
$ErrorActionPreference = "Stop"
$utf8 = New-Object System.Text.UTF8Encoding($false)
$cfg = [IO.File]::ReadAllText((Resolve-Path -LiteralPath $Config).Path, $utf8) | ConvertFrom-Json
$lotes = @(); $totalArtes = 0
foreach ($l in $cfg.lotes) {
    $info = @{}
    if ($l.json) {
        $lj = [IO.File]::ReadAllText((Resolve-Path -LiteralPath $l.json).Path, $utf8) | ConvertFrom-Json
        foreach ($p in $lj.posts) { $info[[string]$p.numero] = $p }
    }
    $grupos = [ordered]@{}
    Get-ChildItem -LiteralPath $l.pasta -Filter "post*_*.jpg" | Where-Object { $_.Name -match '^post(\d+)_(\d+)\.jpg$' } |
        Sort-Object { [int]($_.Name -replace '^post(\d+)_(\d+)\.jpg$', '$1') }, { [int]($_.Name -replace '^post(\d+)_(\d+)\.jpg$', '$2') } |
        ForEach-Object { $n = ($_.Name -replace '^post(\d+)_.*$', '$1'); if (-not $grupos.Contains($n)) { $grupos[$n] = New-Object System.Collections.ArrayList }; [void]$grupos[$n].Add($_.Name) }
    $posts = @()
    foreach ($n in $grupos.Keys) {
        $p = $info[$n]; $refs = @(); $np = @()
        if ($p -and $p.pasta_saida) {
            $ass = Join-Path $p.pasta_saida "assets"
            if (Test-Path -LiteralPath $ass) { $refs = @(Get-ChildItem -LiteralPath $ass -Filter "referencia*" | Sort-Object Name | ForEach-Object { "file:///" + ($_.FullName -replace '\\', '/') }) }
        }
        if ($l.notas_posts -and $l.notas_posts.$n) { $np = @($l.notas_posts.$n) }
        $titulo = ""; $id = ""; if ($p) { $titulo = [string]$p.titulo; $id = [string]$p.clickup_id }
        $aprov = (@($l.aprovados) | ForEach-Object { [string]$_ }) -contains $n
        $posts += [ordered]@{ numero = $n; titulo = $titulo; id = $id; slides = @($grupos[$n]); refs = @($refs); notas = @($np); aprovado = $aprov }
        $totalArtes += $grupos[$n].Count
    }
    $lotes += [ordered]@{ titulo = [string]$l.titulo; card = [string]$l.card; base = ("file:///" + (($l.pasta -replace '\\', '/').TrimEnd('/'))); notas = @($l.notas | Where-Object { $_ }); posts = @($posts) }
}
if ($totalArtes -eq 0) { Write-Output "STATUS: FALHA - nenhuma previa encontrada"; exit 2 }
$dados = [ordered]@{ titulo = [string]$cfg.titulo; gerado = (Get-Date).ToString("yyyy-MM-dd HH:mm"); lotes = @($lotes) }
$js = ($dados | ConvertTo-Json -Depth 8 -Compress)
$modelo = [IO.File]::ReadAllText((Join-Path $PSScriptRoot "revisao_modelo.html"), $utf8)
$i = $modelo.IndexOf("/*DADOS*/"); $f = $modelo.IndexOf("/*FIM*/")
New-Item -ItemType Directory -Force -Path $cfg.saida | Out-Null
$saida = Join-Path $cfg.saida "revisao.html"
[IO.File]::WriteAllText($saida, ($modelo.Substring(0, $i) + $js + $modelo.Substring($f + 7)), $utf8)
Write-Output ("STATUS: OK | lotes: " + $lotes.Count + " | artes: " + $totalArtes + " | " + $saida)
