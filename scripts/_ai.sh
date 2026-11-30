#!/bin/bash
# Funções comuns dos executores do macOS (rodar_conteudos.sh, inspecionar.sh, medir_textos.sh).
# Não é para rodar sozinho: os outros scripts carregam este arquivo com "source".

# Caminho absoluto de um arquivo ou pasta cuja pasta-mãe existe.
abspath() { (cd "$(dirname "$1")" && printf '%s/%s' "$(pwd)" "$(basename "$1")"); }

# Escapa \ e ' para embutir um caminho em string JavaScript de aspas simples.
jsEscape() { printf '%s' "$1" | sed -e "s/\\\\/\\\\\\\\/g" -e "s/'/\\\\'/g"; }

# Roda um código ExtendScript no Illustrator e devolve o resultado em texto.
# O código vai como argumento (argv), sem passar por aspas do AppleScript.
# "with timeout" evita o limite padrão de 2 min dos Apple Events em lotes grandes.
rodar_js() {
    osascript - "$1" <<'APPLESCRIPT'
on run argv
    set jsCode to item 1 of argv
    with timeout of 7200 seconds
        tell application id "com.adobe.illustrator"
            set r to do javascript jsCode
        end tell
    end timeout
    if r is missing value then return ""
    return r as text
end run
APPLESCRIPT
}
