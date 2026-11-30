# conteudos-lote-clickup

Skill do [Claude Code](https://claude.com/claude-code) que gera os posts de conteúdo (feed estático e carrossel) como arquivos `.ai` editáveis no Adobe Illustrator, a partir de um card de conteúdos do ClickUp.

Você passa o ID do card `Conteúdos - <Unidade> - [MÊS]`. O Claude lê o briefing, os anexos e os comentários de cada `POST NN`, coloca as fotos na pasta de cada post, mostra uma prévia para você corrigir e roda o Illustrator. Sai um `.ai` por post, já no padrão da marca, para o designer ajustar e exportar.

```
ID do card → ClickUp (briefing, anexos, comentários) → fotos na pasta do post → prévia → lote.json → Illustrator → post NN.ai
```

Irmã da [campanha-lote-clickup](https://github.com/jprospirski/campanha-lote-clickup) (campanhas de produto com preço).

## O que tem aqui

| Arquivo | Função |
|---|---|
| `SKILL.md` | Instruções da skill: leitura do card, fotos, diagramação, prévia, geração e autoaprendizado. |
| `instalar.sh` | **macOS** — instala ou atualiza a skill e confere o computador. |
| `references/` | Regras da marca (identidade, composição, banco de imagens) e `exemplo-lote.json`. |
| `scripts/gerador_conteudos.jsx` | Script fixo do Illustrator (ExtendScript) que monta os posts a partir do JSON. |
| `scripts/rodar_conteudos.ps1` | **Windows** — executa o lote no Illustrator via PowerShell (COM), sem janelas. |
| `scripts/rodar_conteudos.sh` | **macOS** — executa o lote no Illustrator via AppleScript (`osascript`), sem janelas. |
| `scripts/inspecionar.ps1` / `.sh` + `inspecionar_ai.jsx` | Estrutura de um `.ai` (somente leitura). |
| `scripts/medir_textos.jsx` + `medir_textos.sh` | Posição real dos textos de um final aprovado (somente leitura). |

## Requisitos

- **Windows** com PowerShell **ou macOS** (bash, `osascript` e `sips` já vêm no sistema)
- Adobe Illustrator com as fontes Humanist 521 BT (Light, Roman, Bold) e Classy Vogue
- Claude Code com os conectores do **ClickUp** e do **Google Drive** ativos
- Google Drive para computador (Windows: unidade `G:`; macOS: `~/Library/CloudStorage/GoogleDrive-<conta>/`)
- Windows: `ffmpeg` (converte fotos HEIC e gera miniaturas)

## Instalação

### macOS (um comando)

1. Instale o Adobe Illustrator, o [Claude Code](https://claude.com/claude-code) e o Google Drive para desktop (conta da Ampliar).
2. No Claude Code, ative os conectores do **ClickUp** e do **Google Drive**.
3. Abra o **Terminal** (Cmd + Espaço, digite "Terminal") e cole:

```bash
curl -fsSL https://raw.githubusercontent.com/jprospirski/conteudos-lote-clickup/main/instalar.sh | bash
```

O instalador baixa a skill e confere o Illustrator, o Claude Code e a pasta `ID Anjos` no Drive. Se aparecer um ✗, resolva o item e cole o comando de novo.

4. Feche e abra o Claude Code e mande `/conteudos-lote-clickup` com o ID do card.

**Atualização é automática:** toda vez que a skill roda, ela baixa a versão mais nova antes de começar.

### Windows

```powershell
git clone https://github.com/jprospirski/conteudos-lote-clickup.git "$env:USERPROFILE\.claude\skills\conteudos-lote-clickup"
```

Reinicie o Claude Code; a skill aparece como `/conteudos-lote-clickup`.

## Onde fica cada coisa

| O quê | Onde | Como chega aos outros computadores |
|---|---|---|
| Scripts, `SKILL.md`, `references/`, `README.md` | Este repositório | `git pull` |
| `aprendizados.md` (memória da skill: correções da equipe e erros resolvidos) | Drive: `02. Clientes/_Materiais Gerais - Anjos/ID Anjos/_Skill conteúdos em lote/` | Drive |
| Logo, fontes, banco de fotos, `post base.ai` | Drive | Drive |
| Lotes JSON e relatório | `lotes/` na pasta da skill, fora do git | Não sincronizam (rascunho de cada execução) |

A memória fica no Drive para que uma correção feita em um computador valha no lote seguinte de qualquer outro, sem depender de commit.

## Como usar

```
/conteudos-lote-clickup 17txe6ym6a7
```

Também funciona em linguagem natural: "gera os posts desse card", "produz os conteúdos de janeiro".

1. **Leitura** — cada subtarefa `POST NN - Título` vira um post. Texto da arte copiado ao pé da letra do "Briefing design".
2. **Fotos** — anexos do card, links dos comentários, pasta do post ou banco de fotos. HEIC vira PNG. Imagem que depende de IA ou que falta sai como **quadro verde neon**.
3. **Prévia** — texto de cada slide como vai sair, foto e posição. Nada é gravado sem a sua aprovação.
4. **Geração** — `rodar_conteudos.ps1` (Windows) ou `rodar_conteudos.sh` (macOS); cerca de 15 s por prancheta.
5. **Relatório** — o que foi gerado, avisos, pendências e o que foi anotado nos aprendizados.

Toda correção que você fizer na conversa é gravada na hora em `aprendizados.md`. Quando o designer finalizar um lote, peça "aprende com os finais": a skill mede o que ele mudou e propõe as regras novas.

## Rodar sem o Claude

Com um JSON de lote pronto (formato na seção 5 do `SKILL.md`, exemplo em `references/exemplo-lote.json`):

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File ".\scripts\rodar_conteudos.ps1" -Json ".\lotes\lote - Janeiro.json" -Previa "$env:TEMP\previas"   # Windows
```
```bash
bash ./scripts/rodar_conteudos.sh --json "./lotes/lote - Janeiro.json" --previa "/tmp/previas"                                            # macOS
```

## Problemas comuns

- **Illustrator travado** — Windows: `Get-Process Illustrator` mostra `Responding = False`. macOS: `osascript -e 'tell application id "com.adobe.illustrator" to get version'` não responde. Feche e reabra o Illustrator antes de rodar.
- **macOS: erro `-1743` / "Not authorized to send Apple events"** — libere o Terminal (ou o app onde o Claude Code roda) para controlar o Adobe Illustrator em Ajustes do Sistema → Privacidade e Segurança → Automação.
- **macOS: pasta do Drive não encontrada** — a pasta pode ter espaço no fim do nome (`Ampliar Digital `) e o Drive pode deixar montagens antigas `GoogleDrive-<conta> (data)`; a skill localiza a pasta certa sozinha.
- **`fonte não instalada`** — instale a fonte indicada (ficam em `ID Anjos/fontes` no Drive) e rode de novo.
- **Arquivo não foi refeito** — o gerador não sobrescreve `.ai` existente. Apague o arquivo e rode de novo.
- **Log** — cada execução acumula em `lotes/relatorio_conteudos.txt`.

## Ao alterar os scripts

Os scripts ficam só em `scripts/`. Erro técnico se corrige no gerador (nunca em script avulso por post), sobe-se a `VERSAO` e faz-se commit.
