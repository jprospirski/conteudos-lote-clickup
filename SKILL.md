---
name: conteudos-lote-clickup
description: Gera os posts de conteúdo (feed estático e carrossel) da Anjos Colchões & Sofás como arquivos .ai editáveis no Illustrator, a partir do ID de um card "Conteúdos - <Unidade> - [MÊS]" do ClickUp (subtarefas "POST NN - Título") - lê briefing, anexos e comentários, baixa e converte as fotos, mostra uma prévia para o humano corrigir, grava o JSON do lote e roda o gerador fixo gerador_conteudos.jsx, aplicando a identidade visual da Anjos. Aprende com cada correção humana (aprendizados.md). Usar quando o usuário mandar o ID de um card de conteúdos da Anjos, pedir "gera os posts", "produz os conteúdos de <mês>", "cria os editáveis do card", ou quando corrigir/ensinar algo sobre posts da Anjos.
---

# Conteúdos Anjos em lote: ClickUp → prévia → JSON → Illustrator (Windows e macOS)

Fluxo: ID do card → ler posts, anexos e comentários → pasta no Drive → fotos na pasta de cada post → **prévia para o humano corrigir** → `lotes/lote - <data>.json` → `rodar_conteudos.ps1` (Windows) ou `rodar_conteudos.sh` (macOS) gera um `.ai` por post → relatar → **gravar o que foi aprendido**.

O arquivo gerado é uma primeira versão dentro do padrão. O chefe de design ajusta e exporta. Quanto mais perto do padrão sair, menos ajuste — por isso a skill aprende com cada correção.

## Três regras que não se quebram

1. **Nunca escrever um JSX novo por post.** Toda decisão de design vai no JSON; o Illustrator só roda `scripts/gerador_conteudos.jsx`. Era o JSX inédito por post que travava o Illustrator e gastava créditos na IA anterior. Se o gerador não souber fazer algo, melhorar o gerador (uma vez, testado) ou deixar para o ajuste manual e avisar.
2. **O card é do produtor de conteúdo.** Texto da arte copiado ao pé da letra. Não sugerir título, não reescrever, não questionar foto nem legenda. Dúvida real de leitura vai na prévia, como pergunta curta.
3. **Toda indicação humana é gravada na hora** em `aprendizados.md` (seção "Autoaprendizado"). Um erro só pode acontecer uma vez.

## 0. Antes de tudo

Atualizar a skill em silêncio: `git -C "<pasta da skill>" pull --ff-only -q`. Se falhar (sem internet, alteração local), seguir com a versão atual e avisar o usuário em uma linha. Se atualizou, reler este `SKILL.md`.

Ver o `Platform` do ambiente (`win32` = Windows, `darwin` = macOS) e usar em todo o fluxo os comandos e caminhos do sistema certo:

| | Windows | macOS |
|---|---|---|
| Executor | `rodar_conteudos.ps1` (PowerShell + COM) | `rodar_conteudos.sh` (bash + AppleScript) |
| Raiz do Drive | `G:\Meu Drive` | `~/Library/CloudStorage/GoogleDrive-<conta>/Meu Drive` |
| Baixar anexo | `curl.exe -s -f -o` | `curl -s -f -o` |
| HEIC → PNG | `ffmpeg` (seção 2) | `sips -s format png "X.HEIC" --out "X.png"` |
| Miniatura para olhar a foto | `ffmpeg -i foto -vf scale=420:-1 mini.jpg` | `sips -Z 420 foto --out mini.jpg` |
| Validar o JSON | `ConvertFrom-Json` | `python3 -m json.tool "<json>" >/dev/null` |
| Illustrator responde? | `Get-Process Illustrator \| Select Responding, MainWindowTitle` | `osascript -e 'with timeout of 15 seconds' -e 'tell application id "com.adobe.illustrator" to get version' -e 'end timeout'` (erro `-1712` = travado) |
| Estrutura de um `.ai` | `inspecionar.ps1 -Arquivo ... -Saida ...` | `inspecionar.sh --arquivo ... --saida ...` |
| Medir textos de finais | `medir_textos.jsx` via `DoJavaScript` | `medir_textos.sh --saida ... <arquivos>` |

**macOS — raiz do Drive:** não fixar o caminho. Localizar com `find ~/Library/CloudStorage/GoogleDrive-*/"Meu Drive" -maxdepth 2 -type d -name "02. Clientes" -path "*Ampliar Digital*"`, ignorar montagens antigas (`GoogleDrive-<conta> (data)`) e usar o caminho exatamente como o `find` devolveu — a pasta pode se chamar `Ampliar Digital ` com espaço no final. Os nomes vêm em Unicode decomposto (NFD): normalizar antes de comparar com nomes do ClickUp. Todo caminho `G:\Meu Drive\...` deste arquivo, das referências e dos aprendizados vale no Mac trocando a raiz. No JSON, os caminhos começam com `/Users/<usuário>/Library/CloudStorage/...`.

**O executor do macOS foi escrito no Windows, copiando o método da skill `campanha-lote-clickup` (que roda em Mac), e ainda não foi usado num lote real em Mac.** Na primeira vez: rodar um lote pequeno, conferir e anotar o resultado nos aprendizados (seção 5); depois apagar este parágrafo. O macOS pode pedir permissão para o Terminal controlar o Illustrator (Ajustes do Sistema → Privacidade e Segurança → Automação); erro `-1743` = pedir ao usuário para liberar ali e rodar de novo.

**Onde fica `aprendizados.md`:** no Drive, para todos os computadores lerem e gravarem a mesma memória — `<Raiz do Drive>/Ampliar Digital/02. Clientes/_Materiais Gerais - Anjos/ID Anjos/_Skill conteúdos em lote/aprendizados.md`. Toda menção a `aprendizados.md` neste arquivo é a esse arquivo do Drive; não criar outro na pasta da skill. Se ele não aparecer, esperar o Drive sincronizar e avisar o usuário antes de seguir.

- Ler **`aprendizados.md` inteiro**. Ele vale mais que as referências.
- Ler `references/identidade.md` e `references/composicao-instagram.md` (regras da marca, portadas da skill ID Anjos). `references/aprendizados-setembro-2026.md` traz as correções antigas do chefe de design. `references/banco-de-imagens.md` e `references/referencias-visuais-e-ia.md` só quando o post precisar.
- Onde `aprendizados.md` e uma referência divergirem (ex.: a referência fala em texto a partir de y=225; os finais aprovados começam em y≈136), vale `aprendizados.md`.
- Conferir que o Illustrator responde (comando da tabela acima). O usuário pode ter arquivos abertos: não fechar, salvar nem ativar nenhum deles.

## 1. Ler o card

Para o ID recebido:

1. `clickup_get_task` com `include: ["subtasks", "description"]`. Cliente/unidade = nome do card e da lista; mês = campo "Mês referente" ou o `[MÊS]` do nome.
2. Subtarefas válidas: `POST NN - Título`. Ignorar `POST 00`, `[TEMPLATE]`, `ENDEREÇO E HASHTAGS`, `PROCESSO DETALHADO`. Ordenar por `NN`.
3. Para cada post, em paralelo: `clickup_get_task` com `include: ["description", "attachments"]` **e** `clickup_get_task_comments` (os links de fotos e instruções de imagem ficam nos comentários).
4. Do `markdown_description`, separar:
   - **Formato** (estático / carrossel) — a quantidade de slides é a do Briefing design;
   - **Briefing design**: HL, subheadline, slides (título + texto de cada um), conceito;
   - **Legenda**: só para entender o post. Não vai na arte e não é conferida.
5. Fotos de cada post, nesta ordem: anexos do post → links/instruções dos comentários → pasta do post no Drive → banco de fotos (`references/banco-de-imagens.md`).

## 2. Pasta no Drive e fotos

```
G:\Meu Drive\Ampliar Digital\02. Clientes\<Cliente>\03 - Editáveis Conteúdos\<MM MMM - Conteúdos>\[<Unidade>\]Post NN - Título\post NN.ai
```

- Achar a pasta do cliente casando o nome da lista do ClickUp (sem acento/caixa). Unidades agrupadas têm subpasta (ex.: `Anjos - Cuiabá & Região\...\Nova Mutum`). Não achou ou achou mais de uma → perguntar.
- Pasta do post: `Post NN - <título curto>` — a parte do nome do card antes de `|`, sem `? : / \ * " < > |`.
- `post base.ai`: procurar na pasta do mês; se não houver, usar o mais recente de um mês anterior do mesmo cliente (ver `aprendizados.md`). Tem de ser 1080×1350 com a prancheta em (0,0).
- **Anexos**: `clickup_download_task_attachment` e baixar na hora com `curl.exe -s -f -o` (macOS: `curl`) para a pasta do post, com o nome original (a URL vale ~5 min e uma vez só).
- **HEIC**: converter para PNG na pasta do post. Windows: `ffmpeg -hide_banner -loglevel error -y -i "X.HEIC" -frames:v 1 -update 1 "X.png"`. macOS: `sips -s format png "X.HEIC" --out "X.png"` (já vem no sistema).
- **Link de pasta do Drive**: `get_file_metadata` + `search_files` (`parentId = '<id>'`) para saber o nome e o conteúdo; depois achar o caminho local na raiz do Drive e vincular o original, sem copiar.
- **Olhar as fotos antes de diagramar**: gerar miniaturas numa pasta temporária (Windows: `ffmpeg -i foto -vf scale=420:-1 mini.jpg`; macOS: `sips -Z 420 foto --out mini.jpg`) e ler. Decidir, por foto: onde está o espaço negativo, onde ficam nome bordado/etiqueta/rosto (não cobrir), e o enquadramento.
- **Imagem que depende de IA** (montagem, troca de cenário): não gerar. O slide sai com quadro verde neon e a instrução do card em `foto_nota`.
- Post sem foto nenhuma: quadro verde neon também (`"foto": ""`), nunca bloquear o lote por isso.

## 3. Diagramar (decisões que vão no JSON)

Seguir as referências e os padrões medidos em `aprendizados.md` seção 3. Resumo operacional:

- Uma mensagem por peça. Quebrar a frase **por significado**: preparação em Humanist Light/Roman, resolução emocional ou nome de produto em Classy Vogue (uma vez por peça), maior.
- Texto no espaço negativo da foto: topo (y≈140) quando o alto da foto é parede/fundo; base (`"ancora": "base", "y": 1150`) quando o produto ocupa o alto. Alinhado à esquerda em x=90 ou centralizado quando o produto está no eixo.
- Gradiente só onde há texto ou logo: topo 520–650 px / 70–80%; base 270 px / 65% só para a logo, 520–660 px / 80–84% quando há texto na base.
- Conferir largura antes de gravar: Classy ≈ `caracteres × tamanho × 0,51`; tem de dar ≤ 900.
- Classy Vogue não tem acentos: palavra acentuada fica na Humanist.
- Carrossel: capa com a cena mais aberta; slides internos com a mesma estrutura entre si; logo em todos.

## 4. Prévia para o humano (obrigatória)

Antes de gravar o JSON, mostrar por post, em texto curto:

- formato e nº de slides;
- o texto de cada slide **como vai sair**, com a quebra e a fonte de cada linha;
- a foto de cada slide (nome do arquivo) e onde o texto entra (topo/base, esquerda/centro);
- quadros verdes (imagem com IA / sem foto) com a instrução do card;
- só as dúvidas que mudam a arte: foto que falta e não tem instrução, erro de digitação evidente (pedir o "sim"), duas leituras possíveis de um mesmo briefing.

Não listar como dúvida o que `aprendizados.md` já resolveu. O humano corrige só o que a leitura não captou da intenção do produtor. **Cada correção dele é gravada em `aprendizados.md` antes de seguir** (seção "Autoaprendizado"). Gravar o JSON só depois da aprovação.

## 5. JSON do lote

Gravar em `lotes/lote - <AAAA-MM-DD> <Unidade> <MÊS>.json` (UTF-8 sem BOM, caminhos com `/`). A pasta `lotes/` é rascunho de cada computador e não vai para o git. Exemplo real completo (piloto de Nova Mutum, caminhos do Windows): `references/exemplo-lote.json`.

```json
{
  "lote": "Anjos Nova Mutum - Janeiro (card 17txe6ym6a7)",
  "arquivo_base": "G:/.../post base.ai",
  "logo": "G:/Meu Drive/Ampliar Digital/02. Clientes/_Materiais Gerais - Anjos/ID Anjos/logo_anjos_colchoes/Logo Anjos-02.png",
  "posts": [
    { "numero": "03", "titulo": "Atualitta", "clickup_id": "17txe6ym6aa",
      "pasta_saida": "G:/.../Nova Mutum/Post 03 - Atualitta",
      "slides": [
        { "foto": "G:/.../Post 03 - Atualitta/foto.png",
          "enquadramento": { "zoom": 1, "foco_x": 0.5, "foco_y": 0.5 },
          "gradientes": [ { "lado": "topo", "altura": 540, "opacidade": 74 }, { "lado": "base", "altura": 270, "opacidade": 65 } ],
          "blocos": [
            { "nome": "Título", "alinhar": "centro", "y": 150, "textos": [
              { "texto": "Colchão", "fonte": "light", "tamanho": 46 },
              { "texto": "Atualitta", "fonte": "classy", "tamanho": 170 } ] } ] } ] }
  ]
}
```

Tudo em px a partir do canto superior esquerdo de cada prancheta (1080×1350).

| Campo | O que faz |
|---|---|
| `slides` | 1 = estático; mais de 1 = carrossel (pranchetas lado a lado, `Post NN — Slide N`) |
| `foto` | caminho absoluto; `""` = quadro verde neon. Com `"foto_ia": true` + `"foto_nota"` o quadro sai nomeado `IMAGEM IA - PENDENTE: ...` |
| `enquadramento` | `{zoom, foco_x, foco_y}`: preenche a prancheta (cover) × zoom, levando o ponto de foco (fração da foto) ao centro. Ou `{x, y, largura}` em frações da prancheta, copiado de um final aprovado. Nunca deixa filete vazio |
| `gradientes` | lista de `{lado: "topo"|"base", altura, opacidade}`. Omitido = topo 540/72 + base 270/65. `[]` ou `false` = nenhum |
| `blocos[]` | `alinhar` (`esquerda`/`centro`/`direita`), `x` (padrão 90 / 540 / 990), `y`, `ancora` (`topo` = y é o topo da tinta; `base` = y é a base; `centro`), `nome` |
| `textos[]` | um por linha/estilo, empilhados com 24 px entre as tintas. `texto` (`\n` quebra dentro do mesmo texto; `*trecho*` = destaque), `fonte` (`light`, `roman`, `bold`, `classy` ou nome PostScript), `tamanho`, `cor` (`branco`, `ouro`, `azul`, `#RRGGBB`), `destaque` (fonte do trecho, padrão `bold`), `destaque_cor`, `espaco` (px até a linha anterior), `entrelinha` (padrão 1,15), `sublinhado` (`true` ou `"trecho"` = linha dourada embaixo) |
| `elementos[]` | `{tipo:"linha", x1,y1,x2,y2, cor, espessura}`, `{tipo:"retangulo", x,y,w,h, raio, cor, opacidade, contorno:{cor,espessura}, camada:"bg"}`, `{tipo:"ponto", x,y,d,cor}` |
| `logo` (no slide) | omitido = Logo-02 centralizada na base (y=1240, 230 px); `{"posicao":"topo"}`; `false` = sem logo |
| `incorporar_imagens` | padrão `false` (fotos vinculadas, arquivo leve). `true` se o arquivo for aberto fora do Drive |
| `pdf_compativel` | padrão `false` (arquivo de ~1 MB). `true` embute cópia das fotos e o arquivo passa de 40 MB |

Validar o JSON depois de gravar (Windows: `ConvertFrom-Json`; macOS: `python3 -m json.tool`).

## 6. Gerar e relatar

A partir da pasta da skill.

Windows:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File ".\scripts\rodar_conteudos.ps1" -Json ".\lotes\lote - <data>.json" -Previa "<pasta temporária>\previas"
```

macOS:

```bash
bash ./scripts/rodar_conteudos.sh --json "./lotes/lote - <data>.json" --previa "<pasta temporária>/previas"
```

- ~15 s por prancheta. Um `.ai` por post, salvo na pasta do post; o base nunca é alterado.
- Post cujo `.ai` já existe não é refeito (`JÁ EXISTIAM`). Para refazer: apagar o `.ai` e rodar de novo — **só depois de confirmar com o usuário** que ele não mexeu no arquivo.
- Saída: `STATUS`, `GERADOS`, `AVISOS`, `PENDÊNCIAS - NÃO GERADOS`, `ERROS NA GERAÇÃO`, `JÁ EXISTIAM`. Log em `lotes/relatorio_conteudos.txt`.
- **Conferência em uma passada só:** as prévias (JPEG 540 px) saem na pasta temporária, nunca na pasta de produção. Juntar em folhas de contato (`ffmpeg ... hstack`; no Mac sem `ffmpeg`, ler as prévias uma a uma) e olhar uma vez. Não reabrir os `.ai` para conferir.
- Tratar os `AVISOS` antes de entregar: `passa da margem lateral` / `invade a faixa da logo` → ajustar tamanho ou quebra no JSON; `GLIFO AUSENTE` → tirar o trecho da fonte; `GRADIENTE fora do esperado` → parar e investigar o gerador.
- Para corrigir um post: ajustar o JSON, apagar só aquele `.ai`, rodar de novo. **Registrar a causa em `aprendizados.md`** para o próximo lote já sair certo.
- Relatar ao usuário: posts gerados com o caminho, quadros verdes pendentes, o que ficou para ajuste manual e o que foi gravado nos aprendizados.

## 7. Autoaprendizado (a parte mais importante)

A skill ID Anjos nasceu assim: o chefe de design ia explicando e a skill ia guardando. Aqui funciona do mesmo jeito, e melhor: **nada do que um humano ensina pode se perder quando a conversa acaba.**

### Quando gravar

Gravar em `aprendizados.md` **na mesma resposta**, antes de continuar o trabalho, sempre que:

- o humano corrigir algo da prévia ou de um arquivo gerado ("o título é só isso", "essa foto não", "sobe o texto", "mais escuro");
- o humano explicar como a equipe trabalha, o que prefere ou o que não gosta — mesmo de passagem, mesmo sem pedir para guardar;
- o humano responder a uma dúvida que a skill fez (a mesma pergunta não se repete);
- um erro técnico aparecer e for resolvido (Illustrator, fonte, gradiente, conversão, ClickUp, Drive);
- um aviso do gerador levar a um ajuste no JSON que vale para outros posts.

### Como gravar

- Uma linha por aprendizado, no formato do arquivo: `- [data] regra. **Por quê:** ... **Origem:** ...`. Escrever a regra de forma que sirva para o próximo post, não só para este.
- Na seção certa (briefing, fotos, diagramação, gradientes, Illustrator, por unidade, correções do chefe).
- Se contradiz um item antigo, **substituir o antigo** (não deixar os dois).
- Decisão que só vale para um post (uma quebra específica, um enquadramento) não vira regra: vai só no JSON do lote. Na dúvida se é regra ou caso isolado, perguntar em uma linha: "Isso vale sempre ou só neste post?".
- Indicação direta de um humano grava sem pedir permissão. Dizer em uma linha o que foi gravado ("Anotado nos aprendizados: ...").
- Conclusão que a própria skill tirou comparando arquivos (seção abaixo) só vira regra depois do "sim" do humano.

### Erro técnico

Corrigir **no gerador** (`scripts/gerador_conteudos.jsx`), testar numa pasta temporária, subir a `VERSAO` e anotar em `aprendizados.md` seção 5 o sintoma, a causa e a correção. Scripts alterados chegam aos outros computadores por `git commit` + `git push`; sem permissão de push, avisar o usuário para pedir a quem mantém o repositório. Nunca contornar com um script avulso. Método que já está marcado como "comprovado" em `aprendizados.md` (ex.: o do gradiente) não é reaberto para experimentar alternativa.

### Aprender com os finais (quando o usuário pedir ou avisar que o lote foi finalizado)

1. Rodar `scripts/medir_textos.jsx` nos `.ai` finais (Windows: via `DoJavaScript`, como em `inspecionar.ps1`; macOS: `bash ./scripts/medir_textos.sh --saida "<txt>" "<post 01.ai>" "<post 02.ai>"`): ele devolve fonte, tamanho e posição real de cada texto, formas e gradientes. `scripts/inspecionar.ps1 -Arquivo ... -Saida ...` (macOS: `inspecionar.sh --arquivo ... --saida ...`) dá a estrutura completa (camadas, vínculos, stops). Os dois só leem e fecham sem salvar.
2. Comparar com o JSON do lote, post a post: o que o chefe mudou em tamanho, posição, quebra, fonte, gradiente, enquadramento, elementos.
3. Separar: **padrão que se repete em vários posts** (candidato a regra) × **ajuste de um post só**.
4. Mostrar a lista ao usuário e, com o "sim", gravar na seção 7 de `aprendizados.md`; se for um número padrão (espaço entre linhas, altura de gradiente, tamanho de logo), atualizar também o bloco `PAD` do gerador.
5. Enquadramento de foto aprovado: guardar como `{x, y, largura}` no aprendizado da unidade, para reaproveitar quando a mesma foto voltar.

### Manutenção

Quando `aprendizados.md` passar de ~200 linhas, consolidar: juntar itens repetidos, mover o que virou regra estável para a referência certa em `references/` e deixar no arquivo só o que é recente ou específico.

## 8. Arquivos da skill

```
<pasta da skill>/                 ← git (github.com/jprospirski/conteudos-lote-clickup)
├── SKILL.md                      este arquivo
├── README.md, instalar.sh        guia e instalador do macOS
├── references/                   regras da marca (portadas da ID Anjos) + exemplo-lote.json
├── scripts/gerador_conteudos.jsx    gerador fixo (foto + máscara, gradientes, textos, elementos, logo, prévia)
├── scripts/rodar_conteudos.ps1 / .sh   executa o lote no Illustrator (Windows / macOS)
├── scripts/inspecionar.ps1 / .sh + inspecionar_ai.jsx   estrutura de um .ai (somente leitura)
├── scripts/medir_textos.jsx + medir_textos.sh   posição real dos textos de um final (somente leitura)
├── scripts/_ai.sh                funções comuns dos executores do macOS
└── lotes/                        JSON de cada lote + relatorio_conteudos.txt (fora do git)

Drive: .../_Materiais Gerais - Anjos/ID Anjos/_Skill conteúdos em lote/aprendizados.md
                                  memória viva, compartilhada — ler sempre, gravar sempre
```

## 9. Fora do escopo por enquanto

- Geração/edição de imagem com IA (quadro verde no lugar) — expansão planejada.
- Reels, stories e campanhas com preço (campanhas: skill `campanha-lote-clickup`).
- Texto atrás do produto (máscara de silhueta), cartão de vidro com desfoque, ícones: ajuste manual do designer; avisar no relatório quando o briefing pedir.
