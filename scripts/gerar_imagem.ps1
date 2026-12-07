# Gera UMA imagem com IA pelo Codex instalado no computador, usando o login do ChatGPT (creditos do plano).
# Nunca usa API key: a variavel OPENAI_API_KEY e retirada do processo antes de chamar o Codex.
#
# Verificar a conexao (obrigatorio antes de gerar qualquer imagem de um lote; nao gasta creditos):
#   powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\gerar_imagem.ps1 -Verificar
#
# Gerar:
#   powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\gerar_imagem.ps1 `
#       -PromptArquivo "C:\...\prompt.txt" -Referencias "C:\...\produto.png;C:\...\cenario.jpg" -Saida "G:\...\Post 01 - X\ia - post 01.png"
#
# -Referencias: caminhos separados por ponto e virgula, na ordem em que o prompt cita ("imagem 1", "imagem 2").
# Saida: STATUS (OK / FALHA), ARQUIVO, DIMENSOES, TEMPO, REGISTRO (arquivo .ia.txt ao lado da imagem, com o pedido,
# as referencias e o prompt que o modelo realmente enviou ao gerador de imagem).
# Codigo de saida: 0 = ok, 2 = verificacao falhou (nao gerar), 3 = geracao falhou.
param(
    [switch]$Verificar,
    [string]$Prompt = "",
    [string]$PromptArquivo = "",
    [string[]]$Referencias = @(),
    [string]$Saida = "",
    # 2026-12-07: modelo de texto economico. A qualidade da imagem vem do gerador (imagegen), nao do modelo de texto,
    # que so repassa o pedido e as referencias. Astra + 4 idas e voltas gastavam ~120-250 mil tokens por imagem.
    [string]$Modelo = "gpt-6.1-terra",
    [string]$Esforco = "low",
    [int]$LadoMaxRef = 2048,
    [switch]$AnexarNoModelo,
    [string]$Proporcao = "4:5",
    [string]$Tamanho = "",
    [int]$TempoMaximo = 480,
    [switch]$Sobrescrever
)
$ErrorActionPreference = "Stop"
try { [Console]::OutputEncoding = [System.Text.Encoding]::UTF8 } catch {}
$utf8 = New-Object System.Text.UTF8Encoding $false
$pastaCodex = Join-Path $env:USERPROFILE ".codex"

function Find-CodexExe {
    $pacote = Get-AppxPackage -Name "OpenAI.Codex" -ErrorAction SilentlyContinue | Sort-Object Version -Descending | Select-Object -First 1
    if ($pacote) {
        $exe = Join-Path $pacote.InstallLocation "app\resources\codex.exe"
        if (Test-Path -LiteralPath $exe) { return @{ Exe = $exe; Origem = "app Codex $($pacote.Version)" } }
    }
    $cmd = Get-Command codex -ErrorAction SilentlyContinue
    if ($cmd) { return @{ Exe = $cmd.Source; Origem = "codex no PATH" } }
    return $null
}

# Roda o Codex sem janela, sem OPENAI_API_KEY, com entrada e saida em UTF-8.
function Invoke-Codex([string]$Exe, [string]$Argumentos, [string]$Entrada, [int]$Segundos, [string]$Pasta) {
    $psi = New-Object System.Diagnostics.ProcessStartInfo
    $psi.FileName = $Exe
    $psi.Arguments = $Argumentos
    $psi.UseShellExecute = $false
    $psi.CreateNoWindow = $true
    $psi.RedirectStandardInput = $true
    $psi.RedirectStandardOutput = $true
    $psi.RedirectStandardError = $true
    $psi.StandardOutputEncoding = $utf8
    $psi.StandardErrorEncoding = $utf8
    if ($Pasta) { $psi.WorkingDirectory = $Pasta }
    foreach ($v in @("OPENAI_API_KEY", "OPENAI_BASE_URL", "CODEX_API_KEY")) {
        if ($psi.EnvironmentVariables.ContainsKey($v)) { $psi.EnvironmentVariables.Remove($v) }
    }
    $p = [System.Diagnostics.Process]::Start($psi)
    $saidaT = $p.StandardOutput.ReadToEndAsync()
    $erroT = $p.StandardError.ReadToEndAsync()
    if ($Entrada) {
        $bytes = $utf8.GetBytes($Entrada)
        $p.StandardInput.BaseStream.Write($bytes, 0, $bytes.Length)
        $p.StandardInput.BaseStream.Flush()
    }
    $p.StandardInput.Close()
    $terminou = $p.WaitForExit($Segundos * 1000)
    if (-not $terminou) { try { $p.Kill() } catch {} }
    return @{ Terminou = $terminou; Codigo = $(if ($terminou) { $p.ExitCode } else { -1 }); Saida = $saidaT.Result; Erro = $erroT.Result }
}

# ---------- 1. Verificacao (sempre, antes de qualquer geracao) ----------
$falhas = @(); $avisos = @(); $linhas = @()
$codex = Find-CodexExe
if (-not $codex) {
    $falhas += "Codex nao encontrado (app OpenAI.Codex nao instalado e 'codex' fora do PATH)."
} else {
    $linhas += "Codex: $($codex.Origem)"
    $v = Invoke-Codex $codex.Exe "--version" "" 30 ""
    if (-not $v.Terminou -or $v.Codigo -ne 0) { $falhas += "O Codex nao respondeu a '--version'." } else { $linhas += "Versao: $($v.Saida.Trim())" }
    $l = Invoke-Codex $codex.Exe "login status" "" 30 ""
    $txtLogin = ("$($l.Saida) $($l.Erro)").Trim()
    if ($txtLogin -match "ChatGPT") { $linhas += "Login: ChatGPT (plano)" }
    elseif ($txtLogin -match "(?i)api key") { $falhas += "O Codex esta logado com API key, nao com o plano do ChatGPT. Abrir o app Codex e entrar com a conta do ChatGPT." }
    else { $falhas += "Login do Codex nao confirmado como ChatGPT: '$txtLogin'. Abrir o app Codex e entrar na conta." }
    $cache = Join-Path $pastaCodex "models_cache.json"
    if (Test-Path -LiteralPath $cache) {
        $txtCache = [System.IO.File]::ReadAllText($cache)
        if ($txtCache -match ('"slug"\s*:\s*"' + [regex]::Escape($Modelo) + '"')) { $linhas += "Modelo: $Modelo disponivel" }
        else { $falhas += "Modelo '$Modelo' nao aparece na lista de modelos do Codex (models_cache.json). Conferir o nome do modelo atual no app." }
    } else { $avisos += "Lista de modelos (models_cache.json) nao encontrada; nao deu para conferir o modelo '$Modelo'." }
    if (-not (Test-Path -LiteralPath (Join-Path $pastaCodex "skills\.system\imagegen\SKILL.md"))) {
        $avisos += "Habilidade 'imagegen' do Codex nao encontrada em .codex\skills\.system; a ferramenta de imagem pode ter mudado de lugar."
    } else { $linhas += "Ferramenta de imagem: imagegen presente" }
    if ($env:OPENAI_API_KEY) { $avisos += "Existe OPENAI_API_KEY no ambiente; ela e ignorada por este script (a geracao usa so o plano)." }
}
Write-Output "VERIFICACAO"
foreach ($x in $linhas) { Write-Output "  OK    $x" }
foreach ($x in $avisos) { Write-Output "  AVISO $x" }
foreach ($x in $falhas) { Write-Output "  FALHA $x" }
if ($falhas.Count -gt 0) { Write-Output "STATUS: FALHA NA VERIFICACAO - nao gerar imagens; deixar o quadro verde e avisar o usuario."; exit 2 }
if ($Verificar) { Write-Output "STATUS: OK - conexao pronta para gerar."; exit 0 }

# ---------- 2. Entradas ----------
if ($PromptArquivo) { $Prompt = [System.IO.File]::ReadAllText((Resolve-Path -LiteralPath $PromptArquivo).Path, $utf8) }
if (-not $Prompt.Trim()) { Write-Output "STATUS: FALHA - prompt vazio (-Prompt ou -PromptArquivo)."; exit 3 }
if (-not $Saida) { Write-Output "STATUS: FALHA - falta -Saida."; exit 3 }
if ((Test-Path -LiteralPath $Saida) -and -not $Sobrescrever) { Write-Output "STATUS: FALHA - ja existe: $Saida (apagar ou usar -Sobrescrever)."; exit 3 }
$refs = @(); foreach ($r in $Referencias) { foreach ($um in ($r -split ";")) { if ($um.Trim()) { $refs += $um.Trim() } } }
foreach ($r in $refs) { if (-not (Test-Path -LiteralPath $r)) { Write-Output "STATUS: FALHA - referencia nao encontrada: $r"; exit 3 } }

$trabalho = Join-Path ([System.IO.Path]::GetTempPath()) ("conteudos-ia-" + [guid]::NewGuid().ToString("N").Substring(0, 8))
New-Item -ItemType Directory -Force -Path $trabalho | Out-Null
$argRefs = ""; $listaRefs = ""; $n = 0; $caminhosRef = @()
foreach ($r in $refs) {
    $n++
    $nome = "referencia_$n" + [System.IO.Path]::GetExtension($r).ToLower()
    $destRef = Join-Path $trabalho $nome
    Copy-Item -LiteralPath $r -Destination $destRef
    # referencia grande: reduz para no maximo $LadoMaxRef px no lado maior (menos tokens, mesma informacao)
    try {
        Add-Type -AssemblyName System.Drawing
        $im = [System.Drawing.Image]::FromFile($destRef); $wR = $im.Width; $hR = $im.Height; $im.Dispose()
        $ffR = Get-Command ffmpeg -ErrorAction SilentlyContinue
        if ($ffR -and [math]::Max($wR, $hR) -gt $LadoMaxRef) {
            $menor = Join-Path $trabalho ("menor_" + $nome)
            $esc = if ($wR -ge $hR) { "scale=$($LadoMaxRef):-2" } else { "scale=-2:$($LadoMaxRef)" }
            & $ffR.Source -hide_banner -loglevel error -y -i $destRef -vf "${esc}:flags=lanczos" -q:v 2 $menor
            if (Test-Path -LiteralPath $menor) { Move-Item -LiteralPath $menor -Destination $destRef -Force }
        }
    } catch {}
    if ($AnexarNoModelo) { $argRefs += " -i `"$destRef`"" }
    $caminhosRef += ($destRef -replace '\\', '/')
    $listaRefs += "- imagem $n = $nome`n"
}

$refsJs = ($caminhosRef | ForEach-Object { '"' + $_ + '"' }) -join ', '
$pedido = "Gere UMA imagem com a ferramenta nativa de geracao de imagem do Codex. Faca isso numa UNICA chamada exec, sem ler arquivos, " +
    "sem abrir o SKILL.md da imagegen, sem listar pastas e sem copiar o resultado (o script recolhe a imagem sozinho):`n" +
    "  await tools.image_gen__imagegen({referenced_image_paths: [$refsJs], transparent_background: false, prompt: <PROMPT>})`n" +
    "<PROMPT> = o texto de 'Formato' + 'PEDIDO' abaixo, repassado como esta (pode traduzir para ingles; nao resuma, nao acrescente nem tire instrucoes). " +
    "Depois da chamada, responda apenas: OK.`n`n" +
    "Nao escreva codigo, nao use script, nao use API key, nao peca confirmacao e nao faca perguntas.`n" +
    "Formato: vertical, proporcao $Proporcao, fotografia realista em alta qualidade. Sem texto, sem logotipo, sem marca d'agua, a menos que o pedido diga o contrario.`n"
if ($n -gt 0) {
    $pedido += "`nForam anexadas $n imagem(ns) de referencia, nesta ordem:`n$listaRefs" +
        "Essas imagens vao para o gerador em referenced_image_paths, na mesma ordem; o pedido diz o papel de cada uma.`n"
}
$pedido += "`nPEDIDO:`n$($Prompt.Trim())`n`n" +
    ""

# ---------- 3. Geracao ----------
$inicio = Get-Date
$argumentos = "exec$argRefs -m $Modelo -c model_reasoning_effort=$Esforco -s workspace-write --skip-git-repo-check -C `"$trabalho`" -o `"$(Join-Path $trabalho 'resposta.txt')`" -"
$r = Invoke-Codex $codex.Exe $argumentos $pedido $TempoMaximo $trabalho
$segundos = [int]((Get-Date) - $inicio).TotalSeconds

$imagem = Join-Path $trabalho "imagem.png"
# sessao do PROPRIO job (a cujo cwd e a pasta de trabalho): evita pegar imagem ou registro de outra geracao simultanea
$dia = Join-Path $pastaCodex ("sessions\" + $inicio.ToString("yyyy\\MM\\dd"))
$log = $null; $sessao = ""
foreach ($c in (Get-ChildItem -LiteralPath $dia -Filter "rollout-*.jsonl" -ErrorAction SilentlyContinue | Where-Object { $_.LastWriteTime -ge $inicio })) {
    try {
        $fsM = New-Object System.IO.FileStream($c.FullName, [System.IO.FileMode]::Open, [System.IO.FileAccess]::Read, [System.IO.FileShare]::ReadWrite)
        $srM = New-Object System.IO.StreamReader($fsM, $utf8); $primeira = $srM.ReadLine(); $srM.Close(); $fsM.Close()
        $meta = (ConvertFrom-Json $primeira).payload
        if ($meta.cwd -and ($meta.cwd.TrimEnd('\') -ieq $trabalho.TrimEnd('\'))) { $log = $c; $sessao = $meta.id; break }
    } catch {}
}
if (-not (Test-Path -LiteralPath $imagem)) {
    $pastaImgs = Join-Path $pastaCodex "generated_images"
    if ($sessao -and (Test-Path -LiteralPath (Join-Path $pastaImgs $sessao))) { $pastaImgs = Join-Path $pastaImgs $sessao }
    $novo = Get-ChildItem -LiteralPath $pastaImgs -Recurse -Filter *.png -ErrorAction SilentlyContinue |
        Where-Object { $_.LastWriteTime -ge $inicio } | Sort-Object LastWriteTime -Descending | Select-Object -First 1
    if ($novo) { Copy-Item -LiteralPath $novo.FullName -Destination $imagem }
}
if (-not (Test-Path -LiteralPath $imagem)) {
    $motivo = if (-not $r.Terminou) { "tempo esgotado ($TempoMaximo s)" } else { "o Codex terminou (codigo $($r.Codigo)) sem gerar imagem" }
    $fim = ("$($r.Saida)`n$($r.Erro)").Trim(); if ($fim.Length -gt 1200) { $fim = $fim.Substring($fim.Length - 1200) }
    if ($fim -match '(?i)usage limit[^
]*?(try again at [0-9: ]+(AM|PM)?)') { $motivo = "LIMITE DO PLANO DO CHATGPT atingido ($($Matches[1])) - parar as geracoes, deixar quadro verde e gerar depois que a janela renovar" }
    Write-Output "STATUS: FALHA - $motivo"
    Write-Output "PASTA DE TRABALHO: $trabalho"
    Write-Output "FIM DA SAIDA DO CODEX:`n$fim"
    exit 3
}
Add-Type -AssemblyName System.Drawing
$bmp = [System.Drawing.Image]::FromFile($imagem); $larg = $bmp.Width; $alt = $bmp.Height; $bmp.Dispose()
$kb = [int]((Get-Item -LiteralPath $imagem).Length / 1024)
if ($kb -lt 80 -or $larg -lt 700) { Write-Output "STATUS: FALHA - imagem gerada pequena demais (${larg}x${alt}, $kb KB). PASTA DE TRABALHO: $trabalho"; exit 3 }

# -Tamanho "1080x1920": amplia a imagem do gerador para o tamanho final (em 9:16 o gerador entrega 941x1672).
$original = "${larg}x${alt}"
if ($Tamanho -match '^(\d+)x(\d+)$') {
    $tw = [int]$Matches[1]; $th = [int]$Matches[2]
    if ([math]::Abs(($larg / $alt) - ($tw / $th)) -gt 0.02) {
        Write-Output "AVISO: a imagem saiu ${larg}x${alt}, proporcao diferente de $Tamanho; nao foi ampliada."
    } elseif ($larg -ne $tw -or $alt -ne $th) {
        $ampliada = Join-Path $trabalho "imagem_final.png"
        $ff = Get-Command ffmpeg -ErrorAction SilentlyContinue
        if ($ff) { & $ff.Source -hide_banner -loglevel error -y -i $imagem -vf "scale=${tw}:${th}:flags=lanczos" $ampliada }
        if (-not (Test-Path -LiteralPath $ampliada)) {
            $src = [System.Drawing.Image]::FromFile($imagem)
            $dst = New-Object System.Drawing.Bitmap($tw, $th)
            $gr = [System.Drawing.Graphics]::FromImage($dst)
            $gr.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
            $gr.DrawImage($src, 0, 0, $tw, $th); $gr.Dispose(); $src.Dispose()
            $dst.Save($ampliada, [System.Drawing.Imaging.ImageFormat]::Png); $dst.Dispose()
        }
        $imagem = $ampliada; $larg = $tw; $alt = $th
        $kb = [int]((Get-Item -LiteralPath $imagem).Length / 1024)
    }
}

$pastaSaida = Split-Path -Parent $Saida
if ($pastaSaida) { New-Item -ItemType Directory -Force -Path $pastaSaida | Out-Null }
Copy-Item -LiteralPath $imagem -Destination $Saida -Force

# ---------- 4. Registro (o que foi pedido e o que o modelo realmente enviou ao gerador) ----------
$chamadas = @(); $tokens = ""
if ($log) {
    try {
        $fs = New-Object System.IO.FileStream($log.FullName, [System.IO.FileMode]::Open, [System.IO.FileAccess]::Read, [System.IO.FileShare]::ReadWrite)
        $sr = New-Object System.IO.StreamReader($fs, $utf8)
        while ($null -ne ($linha = $sr.ReadLine())) {
            if ($linha.Length -lt 200000 -and $linha -match "image_gen__imagegen" -and $linha -match '"custom_tool_call"') {
                try { $chamadas += (ConvertFrom-Json $linha).payload.input } catch {}
            }
            if ($linha.Length -lt 20000 -and $linha -match '"token_count"' -and $linha -match '"total_token_usage"') {
                try { $u = (ConvertFrom-Json $linha).payload.info.total_token_usage; $tokens = "entrada $($u.input_tokens) (cache $($u.cached_input_tokens)), saida $($u.output_tokens)" } catch {}
            }
        }
        $sr.Close(); $fs.Close()
    } catch {}
}
$registro = [System.IO.Path]::ChangeExtension($Saida, $null).TrimEnd(".") + ".ia.txt"
$txt = "IMAGEM GERADA COM IA`n" +
    "Data: $($inicio.ToString('yyyy-MM-dd HH:mm'))  |  Modelo: $Modelo ($Esforco)  |  Tokens: $tokens  |  $($codex.Origem)  |  ${larg}x${alt} (gerador: $original)  |  $segundos s`n" +
    "Arquivo: $Saida`n`nREFERENCIAS:`n" + $(if ($refs.Count) { ($refs | ForEach-Object { "- $_" }) -join "`n" } else { "(nenhuma)" }) +
    "`n`nPEDIDO (prompt da skill):`n$($Prompt.Trim())`n`nPROMPT ENVIADO AO GERADOR DE IMAGEM PELO MODELO:`n" +
    $(if ($chamadas.Count) { $chamadas -join "`n---`n" } else { "(nao foi possivel ler do registro do Codex)" }) +
    "`n`nREVISAO HUMANA: (aprovada / trocada - por que)`n"
[System.IO.File]::WriteAllText($registro, $txt, $utf8)
Remove-Item -LiteralPath $trabalho -Recurse -Force -ErrorAction SilentlyContinue

Write-Output "STATUS: OK"
Write-Output "ARQUIVO: $Saida"
Write-Output "DIMENSOES: ${larg}x${alt} ($kb KB)"
Write-Output "TEMPO: $segundos s  |  chamadas ao gerador: $($chamadas.Count)  |  tokens: $tokens"
Write-Output "REGISTRO: $registro"
exit 0
