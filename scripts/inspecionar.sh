#!/bin/bash
# Inventaria um .ai (somente leitura) e grava o resultado em texto. macOS; equivale ao inspecionar.ps1.
# Uso: bash ./scripts/inspecionar.sh --arquivo "/caminho/post 01.ai" --saida "/pasta/temporaria/dump.txt"
set -euo pipefail

ARQUIVO=""
SAIDA=""
while [ $# -gt 0 ]; do
    case "$1" in
        --arquivo|-Arquivo|-arquivo) ARQUIVO="${2:-}"; shift 2 ;;
        --saida|-Saida|-saida) SAIDA="${2:-}"; shift 2 ;;
        *) echo "Argumento desconhecido: $1" >&2; exit 2 ;;
    esac
done
if [ -z "$ARQUIVO" ] || [ -z "$SAIDA" ]; then
    echo "Uso: bash inspecionar.sh --arquivo \"/caminho/post 01.ai\" --saida \"/caminho/dump.txt\"" >&2
    exit 2
fi

here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck source=_ai.sh
. "$here/_ai.sh"

[ -f "$ARQUIVO" ] || { echo "Arquivo não encontrado: $ARQUIVO"; exit 1; }
mkdir -p "$(dirname "$SAIDA")"

jsx="$(jsEscape "$here/inspecionar_ai.jsx")"
arq="$(jsEscape "$(abspath "$ARQUIVO")")"
sai="$(jsEscape "$(abspath "$SAIDA")")"

code="\$.global.INSP = { arquivo: '$arq', saida: '$sai' };
\$.global.INSP_RESULT = '';
\$.evalFile(new File('$jsx'));
\$.global.INSP_RESULT;"

rodar_js "$code"
