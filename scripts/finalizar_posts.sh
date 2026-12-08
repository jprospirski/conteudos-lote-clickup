#!/bin/bash
# Fecha os posts aprovados no macOS: religa as fotos para assets, salva "post NN.ai" e exporta os PNG pelo Illustrator.
# Mesmo finalizar_posts.jsx do Windows (finalizar_posts.ps1), chamado por AppleScript.
# Uso:
#   bash ./scripts/finalizar_posts.sh --json "./lotes/finalizar - <data>.json"
# "origem" pode ser igual ao "destino" (o post já se chama post NN.ai): salva no lugar e exporta.
# Nao apaga nada.
set -u
here="$(cd "$(dirname "$0")" && pwd)"
# shellcheck source=_ai.sh
. "$here/_ai.sh"
JSON=""; SCRIPT="$here/finalizar_posts.jsx"
while [ $# -gt 0 ]; do
    case "$1" in
        --json|-Json|-json) JSON="${2:-}"; shift 2 ;;
        --script|-Script|-script) SCRIPT="${2:-}"; shift 2 ;;
        *) echo "Opção desconhecida: $1" >&2; exit 1 ;;
    esac
done
if [ -z "$JSON" ] || [ ! -f "$JSON" ]; then
    echo "Uso: bash finalizar_posts.sh --json \"./lotes/finalizar - <data>.json\"" >&2; exit 1
fi
jsJson="$(jsEscape "$(abspath "$JSON")")"
jsScript="$(jsEscape "$(abspath "$SCRIPT")")"
code="\$.global.FINALIZAR_AUTO = { json: '$jsJson' };
\$.global.FINALIZAR_AUTO_RESULT = '';
\$.evalFile(new File('$jsScript'));
\$.global.FINALIZAR_AUTO_RESULT;"
inicio=$(date +%s)
rodar_js "$code"
echo ""
echo "Tempo: $(( $(date +%s) - inicio ))s"
