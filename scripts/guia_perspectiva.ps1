# Desenha um guia de perspectiva em blocos (parede, piso, cabeceira encostada na parede, box, colchao)
# para anexar como referencia de geometria na geracao de imagem com IA.
# A face do PE do colchao (onde fica o bordado com o nome) sai em laranja; a cabeceira sai em azul.
#
# Uso:
#   powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\guia_perspectiva.ps1 -Saida "C:\...\assets\guia perspectiva.png" [-Vista esquerda|direita|frente]
#   [-Formato feed|storys] [-LarguraCama 1.93] [-ComprimentoCama 2.03] [-AlturaColchao 0.40] [-AlturaBox 0.36] [-Zonas]
#   [-Camera "x,y,z"] [-Alvo "x,y,z"] [-Foco 1500]
#   ou, pela tabela oficial de medidas:  -Modelo "Biancco" [-Tamanho king] [-Pes 15] [-Medidas "<medidas-colchoes.json>"]
# -Modelo  = nome do colchao na tabela oficial (medidas-colchoes.json, no Drive, pasta "_Skill conteudos em lote").
#            Preenche sozinho altura do colchao, do box e dos pes e a largura/comprimento do -Tamanho
#            (solteiro, "solteiro king", casal, queen, king). Parametro passado a mao vale mais que a tabela.
#            Modelo com mais de uma altura: usa a primeira e avisa (conferir na foto e passar -AlturaColchao).
#            A saida traz a linha FRASE, com as medidas por extenso, para colar no pedido de imagem.
# -Pes     = altura dos pes em cm (a ficha traz varias opcoes; sem o parametro, usa a primeira).
# -Vista   = lado do quadro em que aparece a FRENTE (pe) do colchao: esquerda, direita ou frente (vista frontal).
#            Escolher igual a foto oficial do produto.
# -Formato = feed (1080x1350, como antes) ou storys (1080x1920, formato do banco de fotos). No storys o conjunto
#            box + colchao e encaixado sozinho na AREA PRINCIPAL do modelo "expandir foto.psd"
#            (x 140-940, y 640-1280), deixando o respiro lateral de 140 px e a altura livre em cima e embaixo.
# -AlturaColchao / -AlturaBox = espessuras em metros, do produto que vai ser gerado.
# -Zonas   = grava tambem "<saida> - zonas.png", com as zonas do modelo por cima, so para conferencia humana
#            (nao enviar para a IA).
# Medidas em metros. Eixos: x = largura da cama, y = distancia da parede (0 = parede), z = altura.
param(
    [Parameter(Mandatory = $true)][string]$Saida,
    [ValidateSet("esquerda", "direita", "frente")][string]$Vista = "esquerda",
    [ValidateSet("feed", "storys")][string]$Formato = "feed",
    [double]$LarguraCama = 1.93,
    [double]$ComprimentoCama = 2.03,
    [double]$AlturaColchao = 0.40,
    [double]$AlturaBox = 0.36,
    [double]$AlturaPes = 0.06,
    [string]$Modelo = "",
    [string]$Tamanho = "king",
    [double]$Pes = 0,
    [string]$Medidas = "",
    [string]$Camera = "",
    [string]$Alvo = "",
    [double]$Foco = 0,
    [switch]$Zonas
)
$ErrorActionPreference = "Stop"
Add-Type -AssemblyName System.Drawing
$inv = [System.Globalization.CultureInfo]::InvariantCulture
function ConvertTo-Vetor([string]$t) { return @($t.Split(",") | ForEach-Object { [double]::Parse($_.Trim(), $inv) }) }

# ---------- medidas oficiais do modelo (tabela no Drive) ----------
$frase = ""
if ($Modelo) {
    if (-not $Medidas) {
        $achado = @(Resolve-Path "G:\Meu Drive\Ampliar Digital\02. Clientes\_Materiais Gerais - Anjos\ID Anjos\_Skill cont*\medidas-colchoes.json" -ErrorAction SilentlyContinue)
        if ($achado.Count -lt 1) { Write-Output "FALHA: medidas-colchoes.json nao encontrado; passe -Medidas com o caminho."; exit 2 }
        $Medidas = $achado[0].Path
    }
    $tab = Get-Content -LiteralPath $Medidas -Raw -Encoding UTF8 | ConvertFrom-Json
    function Limpar([string]$t) {
        $n = $t.Normalize([System.Text.NormalizationForm]::FormD)
        return (($n.ToCharArray() | Where-Object { [System.Globalization.CharUnicodeInfo]::GetUnicodeCategory($_) -ne "NonSpacingMark" }) -join "").ToLower().Trim()
    }
    $nomeModelo = Limpar $Modelo      # atencao: $alvo seria o mesmo que o parametro -Alvo (PowerShell ignora caixa)
    $prop = $tab.modelos.PSObject.Properties | Where-Object { (Limpar $_.Name) -eq $nomeModelo } | Select-Object -First 1
    if (-not $prop) { Write-Output ("FALHA: modelo '" + $Modelo + "' nao esta na tabela. Modelos: " + (($tab.modelos.PSObject.Properties | ForEach-Object { $_.Name }) -join ", ")); exit 2 }
    $md = $prop.Value
    $tam = $tab.tamanhos_m.PSObject.Properties | Where-Object { (Limpar $_.Name) -eq (Limpar $Tamanho) } | Select-Object -First 1
    if (-not $tam) { Write-Output ("FALHA: tamanho '" + $Tamanho + "' desconhecido (solteiro, solteiro king, casal, queen, king)."); exit 2 }
    if (@($md.tamanhos) -notcontains $tam.Name) { Write-Output ("AVISO: a ficha do " + $prop.Name + " nao traz o tamanho " + $tam.Name + " (tem: " + (@($md.tamanhos) -join ", ") + ").") }
    if (-not $PSBoundParameters.ContainsKey("LarguraCama")) { $LarguraCama = [double]$tam.Value[0] }
    if (-not $PSBoundParameters.ContainsKey("ComprimentoCama")) { $ComprimentoCama = [double]$tam.Value[1] }
    if (-not $PSBoundParameters.ContainsKey("AlturaColchao")) {
        $AlturaColchao = [double]@($md.colchao_cm)[0] / 100
        if (@($md.colchao_cm).Count -gt 1) { Write-Output ("AVISO: " + $prop.Name + " tem mais de uma altura de colchao (" + (@($md.colchao_cm) -join ", ") + " cm); usei " + @($md.colchao_cm)[0] + ". Conferir na foto e passar -AlturaColchao se for outra.") }
    }
    if (-not $PSBoundParameters.ContainsKey("AlturaBox")) {
        $AlturaBox = [double]@($md.box_cm)[0] / 100
        if (@($md.box_cm).Count -gt 1) { Write-Output ("AVISO: " + $prop.Name + " tem mais de uma altura de box (" + (@($md.box_cm) -join ", ") + " cm); usei " + @($md.box_cm)[0] + ".") }
    }
    if ($Pes -gt 0) { $AlturaPes = $Pes / 100 }
    elseif (-not $PSBoundParameters.ContainsKey("AlturaPes")) { $AlturaPes = [double]@($md.pes_cm)[0] / 100 }
    if ($md.obs -and ($md.obs -cmatch "CONFERIR")) { Write-Output ("AVISO: " + $md.obs) }
    $br = [System.Globalization.CultureInfo]::GetCultureInfo("pt-BR")
    function Em-Cm([double]$v) { return ([math]::Round($v * 100, 1)).ToString($br) }
    $total = $AlturaColchao + $AlturaBox + $AlturaPes
    $frase = "Medidas reais do " + $prop.Name + " (" + $tam.Name + "): " + $LarguraCama.ToString("0.00", $br) + " m de largura por " + $ComprimentoCama.ToString("0.00", $br) + " m de comprimento (do pe a cabeceira); colchao com " + (Em-Cm $AlturaColchao) + " cm de altura, sobre box de " + (Em-Cm $AlturaBox) + " cm com pes de " + (Em-Cm $AlturaPes) + " cm; altura total " + (Em-Cm $total) + " cm. O colchao tem " + ([math]::Round($AlturaColchao / $AlturaBox, 1)).ToString($br) + " vezes a altura do box. Manter essas proporcoes."
}

$W = 1080
if ($Formato -eq "storys") { $H = 1920 } else { $H = 1350 }
# zonas do modelo "expandir foto.psd" em 1080x1920 (medidas no arquivo em 2026-12-04)
$zArea = @(140, 640, 940, 1280)       # cinza 1: area principal
$zFaixa = @(0, 490, 1080, 1430)       # cinza 2: respiro
$zAlta = @(0, 200, 1080, 1717)        # cinza 3

$meio = $LarguraCama / 2
$pe = 0.14 + $ComprimentoCama            # y da face do pe
$zBox0 = $AlturaPes
$zBox1 = $zBox0 + $AlturaBox
$zCol1 = $zBox1 + $AlturaColchao
if (-not $Camera) {
    switch ($Vista) {
        "esquerda" { $cam = @(-2.5, ($pe + 3.3), 1.55) }
        "direita"  { $cam = @( 2.5, ($pe + 3.3), 1.55) }
        "frente"   { $cam = @( 0.0, ($pe + 3.9), 1.45) }
    }
} else { $cam = ConvertTo-Vetor $Camera }
if (-not $Alvo) { $mira = @(0.0, ($pe * 0.55), 1.02) } else { $mira = ConvertTo-Vetor $Alvo }
if ($Foco -le 0) { $Foco = 1500 }
$cx = $W / 2
$cy = $H / 2

function Sub3($a, $b) { return @(($a[0] - $b[0]), ($a[1] - $b[1]), ($a[2] - $b[2])) }
function Dot3($a, $b) { return ($a[0] * $b[0] + $a[1] * $b[1] + $a[2] * $b[2]) }
function Cross3($a, $b) { return @(($a[1] * $b[2] - $a[2] * $b[1]), ($a[2] * $b[0] - $a[0] * $b[2]), ($a[0] * $b[1] - $a[1] * $b[0])) }
function Norm3($a) { $n = [math]::Sqrt((Dot3 $a $a)); return @(($a[0] / $n), ($a[1] / $n), ($a[2] / $n)) }
$fw = Norm3 (Sub3 $mira $cam)
$rt = Norm3 (Cross3 $fw @(0, 0, 1))
$up = Cross3 $rt $fw
function Project($p) {
    $d = Sub3 $p $cam
    $z = Dot3 $d $fw
    if ($z -lt 0.05) { $z = 0.05 }
    $x = $script:cx + $script:Foco * (Dot3 $d $rt) / $z
    $y = $script:cy - $script:Foco * (Dot3 $d $up) / $z
    return New-Object System.Drawing.PointF([single]$x, [single]$y)
}

# No storys: encaixa box + colchao na area principal (escala em torno do centro + deslocamento).
if ($Formato -eq "storys") {
    $xs = @(); $ys = @()
    foreach ($x in @(-$meio, $meio)) { foreach ($y in @(0.14, $pe)) { foreach ($z in @($zBox0, $zCol1)) {
        $q = Project @($x, $y, $z); $xs += $q.X; $ys += $q.Y } } }
    # o respiro lateral vale para o produto e, no maximo, a cabeceira: ela entra na conta da largura
    foreach ($x in @((-$meio - 0.12), ($meio + 0.12))) { foreach ($y in @(0.0, 0.14)) { foreach ($z in @(0.0, ($zCol1 + 0.50))) {
        $q = Project @($x, $y, $z); $xs += $q.X } } }
    $bx0 = ($xs | Measure-Object -Minimum).Minimum; $bx1 = ($xs | Measure-Object -Maximum).Maximum
    $by0 = ($ys | Measure-Object -Minimum).Minimum; $by1 = ($ys | Measure-Object -Maximum).Maximum
    $s = [math]::Min(($zArea[2] - $zArea[0]) / ($bx1 - $bx0), ($zArea[3] - $zArea[1]) / ($by1 - $by0))
    $bcx = ($bx0 + $bx1) / 2; $bcy = ($by0 + $by1) / 2
    $acx = ($zArea[0] + $zArea[2]) / 2; $acy = ($zArea[1] + $zArea[3]) / 2
    $cx = $acx - $s * ($bcx - $W / 2)
    $cy = $acy - $s * ($bcy - $H / 2)
    $Foco = $Foco * $s
}

# faces: cada uma = 4 pontos, normal, cor
$faces = New-Object System.Collections.ArrayList
function Add-Bloco($x0, $x1, $y0, $y1, $z0, $z1, $corTopo, $corLado, $corFrente, $corPe) {
    $c = @{
        topo  = @(@($x0, $y0, $z1), @($x1, $y0, $z1), @($x1, $y1, $z1), @($x0, $y1, $z1));
        pe    = @(@($x0, $y1, $z0), @($x1, $y1, $z0), @($x1, $y1, $z1), @($x0, $y1, $z1));
        esq   = @(@($x0, $y0, $z0), @($x0, $y1, $z0), @($x0, $y1, $z1), @($x0, $y0, $z1));
        dir   = @(@($x1, $y0, $z0), @($x1, $y1, $z0), @($x1, $y1, $z1), @($x1, $y0, $z1));
        fundo = @(@($x0, $y0, $z0), @($x1, $y0, $z0), @($x1, $y0, $z1), @($x0, $y0, $z1))
    }
    $n = @{ topo = @(0, 0, 1); pe = @(0, 1, 0); esq = @(-1, 0, 0); dir = @(1, 0, 0); fundo = @(0, -1, 0) }
    $cor = @{ topo = $corTopo; pe = $(if ($corPe) { $corPe } else { $corFrente }); esq = $corLado; dir = $corLado; fundo = $corLado }
    foreach ($k in $c.Keys) {
        $pts = $c[$k]
        $centro = @((($pts[0][0] + $pts[2][0]) / 2), (($pts[0][1] + $pts[2][1]) / 2), (($pts[0][2] + $pts[2][2]) / 2))
        if ((Dot3 $n[$k] (Sub3 $cam $centro)) -le 0) { continue }      # face de costas para a camera
        $prof = Dot3 (Sub3 $centro $cam) $fw
        [void]$faces.Add(@{ Pts = $pts; Cor = $cor[$k]; Prof = $prof })
    }
}
$cinzaTopo = "#EDEDED"; $cinzaLado = "#BDBDBD"; $cinzaFrente = "#D4D4D4"
# cabeceira: encostada na parede (y de 0 a 0,14), mais larga e mais alta que o colchao - AZUL
Add-Bloco (-$meio - 0.12) ($meio + 0.12) 0.0 0.14 0.0 ($zCol1 + 0.50) "#7FA3C7" "#5B82A8" "#6C93B8" $null
# box (base)
Add-Bloco (-$meio) $meio 0.14 $pe $zBox0 $zBox1 $cinzaTopo "#A9A9A9" "#C4C4C4" $null
# pes do box (4 cantos), quando ha altura para eles
if ($zBox0 -ge 0.03) {
    $lp = 0.07
    foreach ($px in @((-$meio + 0.06), ($meio - 0.06 - $lp))) { foreach ($py in @(0.20, ($pe - 0.06 - $lp))) {
        Add-Bloco $px ($px + $lp) $py ($py + $lp) 0.0 $zBox0 "#5E5348" "#4A4038" "#53483F" $null } }
}
# colchao: face do pe em LARANJA (onde fica o bordado)
Add-Bloco (-$meio) $meio 0.14 $pe $zBox1 $zCol1 $cinzaTopo $cinzaLado $cinzaFrente "#E8833A"
# dois travesseiros junto da cabeceira
Add-Bloco (-$meio + 0.12) (-0.08) 0.16 0.62 $zCol1 ($zCol1 + 0.16) "#FAFAFA" "#DADADA" "#E6E6E6" $null
Add-Bloco (0.08) ($meio - 0.12) 0.16 0.62 $zCol1 ($zCol1 + 0.16) "#FAFAFA" "#DADADA" "#E6E6E6" $null
# criados-mudos encostados na parede
Add-Bloco (-$meio - 0.75) (-$meio - 0.22) 0.0 0.45 0.0 0.55 "#D9CDBD" "#B5A792" "#C6B9A6" $null
Add-Bloco ($meio + 0.22) ($meio + 0.75) 0.0 0.45 0.0 0.55 "#D9CDBD" "#B5A792" "#C6B9A6" $null

$bmp = New-Object System.Drawing.Bitmap($W, $H)
$g = [System.Drawing.Graphics]::FromImage($bmp)
$g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
function Get-Cor([string]$hex) { return [System.Drawing.ColorTranslator]::FromHtml($hex) }
$g.Clear((Get-Cor "#8E8474"))                                             # piso
# parede do fundo (plano y = 0), ate bem acima do quadro
$parede = @(@(-12, 0, 0), @(12, 0, 0), @(12, 0, 14), @(-12, 0, 14)) | ForEach-Object { Project $_ }
$g.FillPolygon((New-Object System.Drawing.SolidBrush((Get-Cor "#DCD6CC"))), [System.Drawing.PointF[]]$parede)
# linhas do piso: paralelas a parede e perpendiculares (mostram os pontos de fuga)
$fio = New-Object System.Drawing.Pen((Get-Cor "#7A7163"), 1.5)
for ($x = -8; $x -le 8; $x++) { $g.DrawLine($fio, (Project @($x, 0, 0)), (Project @($x, ($cam[1] - 0.6), 0))) }
for ($y = 0; $y -lt ($cam[1] - 0.6); $y++) { $g.DrawLine($fio, (Project @(-12, $y, 0)), (Project @(12, $y, 0))) }
$rodape = New-Object System.Drawing.Pen((Get-Cor "#6B6357"), 3)
$g.DrawLine($rodape, (Project @(-12, 0, 0)), (Project @(12, 0, 0)))
# blocos, do mais longe para o mais perto
$borda = New-Object System.Drawing.Pen((Get-Cor "#4A4A4A"), 2.5)
foreach ($f in ($faces | Sort-Object { $_.Prof } -Descending)) {
    $pts = [System.Drawing.PointF[]]($f.Pts | ForEach-Object { Project $_ })
    $g.FillPolygon((New-Object System.Drawing.SolidBrush((Get-Cor $f.Cor))), $pts)
    $g.DrawPolygon($borda, $pts)
}
$g.Dispose()
$pasta = Split-Path -Parent $Saida
if ($pasta) { New-Item -ItemType Directory -Force -Path $pasta | Out-Null }
$bmp.Save($Saida, [System.Drawing.Imaging.ImageFormat]::Png)

if ($Zonas -and $Formato -eq "storys") {
    $g = [System.Drawing.Graphics]::FromImage($bmp)
    $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
    $itens = @(
        @{ R = $zAlta;  Cor = "#FFFFFF"; Nome = "cinza 3 (altura para outros formatos)" },
        @{ R = $zFaixa; Cor = "#FFE14D"; Nome = "cinza 2 (respiro)" },
        @{ R = $zArea;  Cor = "#FF2D55"; Nome = "cinza 1 = area principal (produto)" },
        @{ R = @(0, 285, 1080, 1635); Cor = "#00D1FF"; Nome = "corte feed 4:5 centralizado" }
    )
    $fonte = New-Object System.Drawing.Font("Arial", 20, [System.Drawing.FontStyle]::Bold)
    foreach ($i in $itens) {
        $caneta = New-Object System.Drawing.Pen((Get-Cor $i.Cor), 5)
        $caneta.DashStyle = [System.Drawing.Drawing2D.DashStyle]::Dash
        $g.DrawRectangle($caneta, [int]$i.R[0] + 3, [int]$i.R[1], [int]($i.R[2] - $i.R[0]) - 6, [int]($i.R[3] - $i.R[1]))
        $g.DrawString($i.Nome, $fonte, (New-Object System.Drawing.SolidBrush((Get-Cor $i.Cor))), [single]($i.R[0] + 14), [single]($i.R[1] + 8))
    }
    $g.Dispose()
    $bmp.Save(([System.IO.Path]::ChangeExtension($Saida, $null).TrimEnd(".") + " - zonas.png"), [System.Drawing.Imaging.ImageFormat]::Png)
}
$bmp.Dispose()
Write-Output "GUIA: $Saida  ($Formato ${W}x${H}, vista $Vista, cama $LarguraCama x $ComprimentoCama m, colchao $AlturaColchao m, box $AlturaBox m, pes $AlturaPes m)"
if ($frase) { Write-Output "FRASE: $frase" }
