#!/bin/bash
# Mede a tinta real dos textos de um ou mais .ai finais (somente leitura) e grava em texto. macOS.
# Usado no passo "Aprender com os finais" da skill.
# Uso: bash ./scripts/medir_textos.sh --saida "/pasta/temporaria/medidas.txt" "/caminho/post 01.ai" "/caminho/post 02.ai"
set -euo pipefail

SAIDA=""
LISTA=""
N=0
here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck source=_ai.sh
. "$here/_ai.sh"

while [ $# -gt 0 ]; do
    case "$1" in
        --saida|-Saida|-saida) SAIDA="${2:-}"; shift 2 ;;
        *)
            [ -f "$1" ] || { echo "Arquivo não encontrado: $1"; exit 1; }
            [ "$N" -gt 0 ] && LISTA="$LISTA, "
            LISTA="$LISTA'$(jsEscape "$(abspath "$1")")'"
            N=$((N + 1)); shift ;;
    esac
done
if [ -z "$SAIDA" ] || [ "$N" -eq 0 ]; then
    echo "Uso: bash medir_textos.sh --saida \"/caminho/medidas.txt\" \"/caminho/post 01.ai\" [mais arquivos]" >&2
    exit 2
fi

mkdir -p "$(dirname "$SAIDA")"
jsx="$(jsEscape "$here/medir_textos.jsx")"
sai="$(jsEscape "$(abspath "$SAIDA")")"

code="\$.global.MEDIR = { arquivos: [$LISTA], saida: '$sai' };
\$.evalFile(new File('$jsx'));
'Medidas de $N arquivo(s) em: $sai';"

rodar_js "$code"
