#!/bin/bash
# Gera os posts de um lote JSON no Illustrator com o gerador fixo (macOS, via AppleScript).
# Equivalente ao rodar_conteudos.ps1 do Windows: um .ai por post, sem janelas.
# Uso:
#   bash ./scripts/rodar_conteudos.sh --json "./lotes/lote - <data>.json" [--previa "/pasta/temporaria/previas"]
#   bash ./scripts/rodar_conteudos.sh "./lotes/lote - <data>.json"          (forma curta)
# Opcional: --script "/caminho/gerador_conteudos.jsx" (padrão: ao lado deste arquivo)
# Posts cujo .ai já existe não são refeitos. Para refazer um post: apagar o .ai dele e rodar de novo.
set -euo pipefail

JSON=""
PREVIA=""
SCRIPT=""
while [ $# -gt 0 ]; do
    case "$1" in
        --json|-Json|-json) JSON="${2:-}"; shift 2 ;;
        --previa|-Previa|-previa) PREVIA="${2:-}"; shift 2 ;;
        --script|-Script|-script) SCRIPT="${2:-}"; shift 2 ;;
        *) if [ -z "$JSON" ]; then JSON="$1"; shift; else echo "Argumento desconhecido: $1" >&2; exit 2; fi ;;
    esac
done

if [ -z "$JSON" ]; then
    echo "Uso: bash rodar_conteudos.sh --json \"./lotes/lote - <data>.json\" [--previa \"<pasta temporária>\"]" >&2
    exit 2
fi

here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck source=_ai.sh
. "$here/_ai.sh"
[ -n "$SCRIPT" ] || SCRIPT="$here/gerador_conteudos.jsx"

[ -f "$JSON" ]   || { echo "STATUS: BLOQUEADO"; echo "JSON não encontrado: $JSON"; exit 1; }
[ -f "$SCRIPT" ] || { echo "STATUS: BLOQUEADO"; echo "Script não encontrado: $SCRIPT"; exit 1; }

jsJson="$(jsEscape "$(abspath "$JSON")")"
jsScript="$(jsEscape "$(abspath "$SCRIPT")")"
jsPrev=""
if [ -n "$PREVIA" ]; then
    mkdir -p "$PREVIA"
    jsPrev="$(jsEscape "$(cd "$PREVIA" && pwd)")"
fi

code="\$.global.CONTEUDO_AUTO = { json: '$jsJson', previa: '$jsPrev' };
\$.global.CONTEUDO_AUTO_RESULT = '';
\$.evalFile(new File('$jsScript'));
\$.global.CONTEUDO_AUTO_RESULT;"

inicio=$(date +%s)
resultado="$(rodar_js "$code")"

echo "$resultado"
echo
echo "Tempo: $(( $(date +%s) - inicio ))s"
