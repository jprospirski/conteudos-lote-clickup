#!/bin/bash
# Instala ou atualiza a skill conteudos-lote-clickup no Claude Code (macOS).
# Uso: abrir o Terminal e colar:
#   curl -fsSL https://raw.githubusercontent.com/jprospirski/conteudos-lote-clickup/main/instalar.sh | bash
set -e
REPO="https://github.com/jprospirski/conteudos-lote-clickup.git"
DEST="$HOME/.claude/skills/conteudos-lote-clickup"
ok(){ printf "  \033[32m✓\033[0m %s\n" "$1"; }
falta(){ printf "  \033[31m✗\033[0m %s\n" "$1"; PROBLEMAS=1; }
PROBLEMAS=0

echo "== Skill de conteúdos em lote =="

if ! xcode-select -p >/dev/null 2>&1; then
  echo "O macOS vai pedir para instalar as 'Ferramentas de linha de comando'. Clique em Instalar,"
  echo "espere terminar e rode este comando de novo."
  xcode-select --install || true
  exit 1
fi

mkdir -p "$HOME/.claude/skills"
if [ -d "$DEST/.git" ]; then
  git -C "$DEST" pull --ff-only -q && ok "Skill atualizada"
elif [ -e "$DEST" ]; then
  echo "Já existe $DEST e não é uma instalação desta skill. Renomeie essa pasta e rode de novo."; exit 1
else
  git clone -q "$REPO" "$DEST" && ok "Skill instalada em $DEST"
fi

echo
echo "Conferindo o computador:"
ls -d /Applications/Adobe\ Illustrator*/ >/dev/null 2>&1 && ok "Adobe Illustrator" || falta "Adobe Illustrator não encontrado em Aplicativos"
command -v claude >/dev/null 2>&1 && ok "Claude Code" || falta "Claude Code não encontrado (instale em https://claude.com/claude-code)"
ID=$(find "$HOME/Library/CloudStorage" -maxdepth 6 -type d -name "ID Anjos" -path "*_Materiais Gerais - Anjos*" 2>/dev/null | grep -v "(" | head -1)
if [ -n "$ID" ]; then ok "Google Drive: pasta ID Anjos encontrada"
  [ -f "$ID/_Skill conteúdos em lote/aprendizados.md" ] && ok "Memória da skill (aprendizados.md)" || falta "aprendizados.md não encontrado em 'ID Anjos/_Skill conteúdos em lote' (espere o Drive sincronizar)"
  [ -f "$ID/logo_anjos_colchoes/Logo Anjos-02.png" ] && ok "Logo da Anjos" || falta "Logo Anjos-02.png não encontrada em 'ID Anjos/logo_anjos_colchoes'"
else falta "Pasta '_Materiais Gerais - Anjos/ID Anjos' não encontrada. Instale o Google Drive para desktop e entre na conta da Ampliar"; fi

echo
if [ "$PROBLEMAS" = 0 ]; then echo "Tudo pronto. Confira se as fontes Humanist 521 BT (Light, Roman e Bold) e Classy Vogue estão"
  echo "instaladas (ficam em 'ID Anjos/fontes' no Drive)."
  echo "Feche e abra o Claude Code e mande: /conteudos-lote-clickup <ID do card>"
else echo "Resolva os itens com ✗ e rode este comando de novo."; fi
