---
name: conteudos-lote-clickup
description: Gera os posts de conteúdo (feed estático e carrossel) da Anjos Colchões & Sofás como arquivos .ai editáveis no Illustrator, a partir do ID de um card "Conteúdos - <Unidade> - [MÊS]" do ClickUp (subtarefas "POST NN - Título") - lê briefing, anexos e comentários, baixa e converte as fotos, mostra uma prévia para o humano corrigir, grava o JSON do lote e roda o gerador fixo gerador_conteudos.jsx, aplicando a identidade visual da Anjos. Aprende com cada correção humana (aprendizados.md). Usar quando o usuário mandar o ID de um card de conteúdos da Anjos, pedir "gera os posts", "produz os conteúdos de <mês>", "cria os editáveis do card", ou quando corrigir/ensinar algo sobre posts da Anjos.
---

# Conteúdos Anjos em lote: ClickUp → prévia → JSON → Illustrator (Windows e macOS)

**Ao abrir a skill:** ler `pendencias/pendencias.md` na pasta da skill no Drive (a mesma do `aprendizados.md`) e retomar o que estiver em aberto antes de começar outra coisa. Ao deixar um lote parado (revisão, imagem pendente, dúvida), registrar ali.

Fluxo: ID do card → ler posts, anexos e comentários → pasta no Drive → fotos em `assets` de cada post → **imagens com IA geradas e já aplicadas** → **prévia para o humano corrigir** → `lotes/lote - <data>.json` → `rodar_conteudos.ps1` (Windows) ou `rodar_conteudos.sh` (macOS) gera um `.ai` por post → relatar → **gravar o que foi aprendido**.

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
| Imagem com IA | `gerar_imagem.ps1 -Verificar` / `-PromptArquivo ...` | `python3 scripts/gerar_imagem.py --verificar` / `--prompt-arquivo ...` |
| Página de revisão | `montar_revisao.ps1 -Config ...` | `python3 scripts/montar_revisao.py --config ... --saida ...` |

**macOS — raiz do Drive:** não fixar o caminho. Localizar com `find ~/Library/CloudStorage/GoogleDrive-*/"Meu Drive" -maxdepth 2 -type d -name "02. Clientes" -path "*Ampliar Digital*"`, ignorar montagens antigas (`GoogleDrive-<conta> (data)`) e usar o caminho exatamente como o `find` devolveu — a pasta pode se chamar `Ampliar Digital ` com espaço no final. Os nomes vêm em Unicode decomposto (NFD): normalizar antes de comparar com nomes do ClickUp. Todo caminho `G:\Meu Drive\...` deste arquivo, das referências e dos aprendizados vale no Mac trocando a raiz. No JSON, os caminhos começam com `/Users/<usuário>/Library/CloudStorage/...`.

**Executor do macOS validado num lote real em 2026-12-08 (Itu SP JAN, 7 pranchetas em 18 s).** O macOS pode pedir permissão para o Terminal controlar o Illustrator (Ajustes do Sistema → Privacidade e Segurança → Automação); erro `-1743` = pedir ao usuário para liberar ali e rodar de novo.

**Onde fica `aprendizados.md`:** no Drive, para todos os computadores lerem e gravarem a mesma memória — `<Raiz do Drive>/Ampliar Digital/02. Clientes/_Materiais Gerais - Anjos/ID Anjos/_Skill conteúdos em lote/aprendizados.md`. Toda menção a `aprendizados.md` neste arquivo é a esse arquivo do Drive; não criar outro na pasta da skill. Se ele não aparecer, esperar o Drive sincronizar e avisar o usuário antes de seguir.

- Ler **`aprendizados.md` inteiro**. Ele vale mais que as referências.
- Ler `references/identidade.md` e `references/composicao-instagram.md` (regras da marca, portadas da skill ID Anjos). `references/aprendizados-setembro-2026.md` traz as correções antigas do chefe de design. `references/banco-de-imagens.md` e `references/referencias-visuais-e-ia.md` só quando o post precisar.
- Onde `aprendizados.md` e uma referência divergirem (ex.: a referência fala em texto a partir de y=225; os finais aprovados começam em y≈136), vale `aprendizados.md`.
- Conferir que o Illustrator responde (comando da tabela acima). O usuário pode ter arquivos abertos: não fechar, salvar nem ativar nenhum deles.

## 1. Ler o card

**Caminho padrão (API, não gasta chamadas do MCP, que tem teto de 1.000 por dia):** `powershell -NoProfile -ExecutionPolicy Bypass -File ".\scripts\ler_card.ps1" -Card <id> -Workspace <id do workspace> -Saida "<pasta temporária>" [-Baixar]` grava `card.md` (card + posts + comentários + lista de anexos) e, com `-Baixar`, os anexos por subcard. Ler do `card.md` só o Briefing design. Os passos abaixo pelo MCP valem quando não houver token (`%USERPROFILE%\.clickup\token.txt`).

**Referência do Instagram: capturar pelo Chrome do usuário.** Com a sessão aberta com `claude --chrome` (ferramentas `mcp__claude-in-chrome__*`; carregar antes a skill `claude-in-chrome`), abrir o link na sessão logada do usuário, tirar `zoom` da área da arte com `save_to_disk` (o `src` da imagem vem bloqueado) e salvar em `Post NN/assets/referencia slideN.png`; carrossel: avançar e printar cada slide; fechar a aba no fim. **Sem o Chrome conectado, a referência do Instagram trava o lote:** se o card de qualquer post traz um link `instagram.com` como referência e não há print dessa referência (anexo no card ou imagem `Referência*.png/jpg` em `assets` do post), **não gerar o lote**: parar logo após ler o card, listar os posts e links sem print e pedir os prints ao usuário. Só seguir quando todos chegarem, ou quando o usuário disser para um post específico que a referência pode ser ignorada. Print recebido é lido antes de diagramar, com o mesmo peso de uma referência anexada.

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

- **Pasta `assets`**: toda imagem usada no post fica em `Post NN - Título\assets\` — anexos do card, fotos convertidas, cópia das fotos do banco/Drive que entraram na arte, referências enviadas à IA e a imagem gerada (`<Produto> EXTENDED IA (Cliente).png` + `.ia.txt`). Na raiz da pasta do post fica só o `post NN.ai`. O `foto` do JSON aponta sempre para `assets`.
- Achar a pasta do cliente casando o nome da lista do ClickUp (sem acento/caixa). Unidades agrupadas têm subpasta (ex.: `Anjos - Cuiabá & Região\...\Nova Mutum`). Não achou ou achou mais de uma → perguntar.
- Pasta do post: `Post NN - <título curto>` — a parte do nome do card antes de `|`, sem `? : / \ * " < > |`.
- `post base.ai`: procurar na pasta do mês; se não houver, usar o mais recente de um mês anterior do mesmo cliente (ver `aprendizados.md`). Tem de ser 1080×1350 com a prancheta em (0,0).
- **Anexos**: `clickup_download_task_attachment` e baixar na hora com `curl.exe -s -f -o` (macOS: `curl`) para `assets`, com o nome original (a URL vale ~5 min e uma vez só).
- **HEIC**: converter para PNG em `assets`. Windows: `ffmpeg -hide_banner -loglevel error -y -i "X.HEIC" -frames:v 1 -update 1 "X.png"`. macOS: `sips -s format png "X.HEIC" --out "X.png"` (já vem no sistema).
- **Link de pasta do Drive**: `get_file_metadata` + `search_files` (`parentId = '<id>'`) para saber o nome e o conteúdo; depois achar o caminho local na raiz do Drive e **copiar para `assets`** só as fotos que entram no post ou servem de referência (não a pasta inteira).
- **Olhar as fotos antes de diagramar**: gerar miniaturas numa pasta temporária (Windows: `ffmpeg -i foto -vf scale=420:-1 mini.jpg`; macOS: `sips -Z 420 foto --out mini.jpg`) e ler. Decidir, por foto: onde está o espaço negativo, onde ficam nome bordado/etiqueta/rosto (não cobrir), e o enquadramento.
- **Imagem que depende de IA** (montagem, troca de cenário, ambientação): gerar conforme a seção 2A. Só fica com quadro verde neon (instrução do card em `foto_nota`) quando a verificação da conexão falha, quando a imagem é elaborada demais ou quando as duas tentativas não servem.
- Post sem foto nenhuma e sem pedido de imagem: quadro verde neon (`"foto": ""`), nunca bloquear o lote por isso.

## 2A. Imagem com IA (Codex + plano do ChatGPT)

A imagem é gerada pelo **Codex instalado no computador, logado com a conta do ChatGPT** — consome os limites do plano, **nunca API key**. O modelo de texto `gpt-6.1-terra` (esforço `low`) só repassa o pedido e as referências ao gerador de imagem (`image_gen`), numa única chamada, sem reescrever. A qualidade vem do gerador, não do modelo de texto. **Economia (2026-12-07):** com `gpt-6.2-astra` e 4 idas e voltas, cada imagem gastava 120–250 mil tokens e oito lotes em paralelo esgotaram ~95% da janela de 5 horas do ChatGPT. Por isso: uma geração por vez por agente, **no máximo 2 tentativas por imagem**, e IA só quando o card pede ou quando não há foto real que sirva (reaproveitar imagens de IA já aprovadas). O `.ia.txt` registra os tokens de cada geração. Tudo passa pelo script fixo `scripts/gerar_imagem.ps1` (Windows) ou `scripts/gerar_imagem.py` (macOS: `python3 scripts/gerar_imagem.py`, mesmas opções em minúsculas com hífen — `--verificar`, `--prompt-arquivo`, `--referencias`, `--proporcao`, `--tamanho`, `--saida`); não chamar o Codex de outro jeito e não escrever script avulso. No Mac o Codex é o embutido no app ChatGPT (`/Applications/ChatGPT.app/Contents/Resources/codex-cli/bin/codex`).

### Verificação antes de gerar (obrigatória, em todo lote que tenha imagem com IA)

Esse caminho pela assinatura não é uma API estável: o app Codex atualiza sozinho e o executável, o login ou o nome do modelo podem mudar. Por isso, **antes da primeira geração de cada lote**:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File ".\scripts\gerar_imagem.ps1" -Verificar
```

Confere, sem gastar créditos: (1) o `codex.exe` da versão instalada hoje; (2) que ele responde; (3) que o login é "ChatGPT" e não API key; (4) que o modelo existe na lista do Codex; (5) que a ferramenta de imagem está presente. O script repete essa verificação sozinho a cada geração e retira `OPENAI_API_KEY` do processo.

- `STATUS: OK` → pode gerar.
- `FALHA` (código de saída 2) → **não gerar nenhuma imagem**: todas as imagens com IA do lote saem com quadro verde, o lote segue normalmente e o usuário é avisado com a linha de falha. Nunca contornar com API key, outro modelo ou outro serviço sem o usuário pedir.
- `AVISO` → pode gerar; relatar o aviso.
- **A primeira imagem do lote é o teste real.** Se ela falhar (código 3), parar as gerações, deixar as demais em quadro verde e avisar. Causa e correção vão para `aprendizados.md` seção 5, e a correção vai no `gerar_imagem.ps1`.

### Montar o pedido

1. Ler `banco-de-prompts-ia.md` (no Drive, na mesma pasta do `aprendizados.md`) e escolher a **situação** que corresponde ao que o card pede. Usar o prompt do banco, trocando só o que está entre `<>`. Escrever prompt novo só quando nenhuma situação serve — e avisar na prévia.
2. **Referências sempre que existirem**: foto do produto (anexo do card, banco de fotos), foto do cenário (pasta citada nos comentários), foto de estilo. O prompt cita cada uma pelo número ("imagem 1", "imagem 2") e diz o papel dela. Olhar as referências antes (miniaturas) e escolher as que mostram melhor o produto.
3. Fidelidade do produto vai escrita no prompt, com a frase do banco (ex.: "Utilize o colchão da imagem 1 de referência anexada mantendo ao máximo sua consistência e características, mantendo ao máximo os detalhes de costura e bordado").
4. **Cama em cena nova (situações 2 e 3 do banco): gerar antes o guia de perspectiva em blocos** e usá-lo como **imagem 1, a base** do pedido. A IA erra a posição da cabeceira quando só recebe texto e fotos:

   ```powershell
   powershell -NoProfile -ExecutionPolicy Bypass -File ".\scripts\guia_perspectiva.ps1" -Saida "<pasta do post>\assets\guia perspectiva.png" -Vista direita -Formato storys -Modelo "<nome do colchão>" -Tamanho king
   ```

   `-Modelo` busca as **medidas oficiais** (altura do colchão, do box e dos pés; largura e comprimento do `-Tamanho`: `solteiro`, `"solteiro king"`, `casal`, `queen`, `king`) em `medidas-colchoes.json`, no Drive, na mesma pasta do `aprendizados.md` — 33 modelos das fichas técnicas. Não existe um modelo 3D por colchão: é este guia único, alimentado pela tabela. O script devolve uma linha `FRASE:` com as medidas por extenso: **colar essa frase no pedido de imagem**. Se avisar que o modelo tem mais de uma altura, conferir na foto do produto e passar `-AlturaColchao <m>`; `-Pes <cm>` troca a altura dos pés. Modelo fora da tabela: `-AlturaColchao` / `-AlturaBox` / `-LarguraCama` / `-ComprimentoCama` em metros, estimados pela foto e ditos como estimativa.

   `-Vista` = lado do quadro em que aparece a frente (pé) do colchão: `esquerda`, `direita` ou `frente`; escolher igual à foto oficial do produto. No guia, a face laranja é o pé (onde fica o bordado) e o bloco azul é a cabeceira, encostada na parede. O pedido diz o que cada bloco vira e manda não deixar vestígio dos blocos (modelo no banco, situação 2).
5. Pedir o espaço negativo de que a diagramação precisa (ex.: "parede lisa no terço superior").
6. Imagem **muito elaborada** (várias pessoas, montagem com muitos elementos, algo que o banco marca como "só humano"): não tentar por conta própria. Perguntar na prévia se o humano indica o prompt ou gera manualmente; quadro verde enquanto isso.

### Gerar e conferir

**Logo depois da análise do card, sem esperar aprovação**: assim que o briefing, os comentários e as fotos de um post foram lidos, a requisição de imagem é feita e o resultado já entra no post (`foto` do JSON). A prévia (seção 4) mostra a imagem pronta. Para cada imagem:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File ".\scripts\gerar_imagem.ps1" -PromptArquivo "<temp>\prompt post NN.txt" -Referencias "<guia>;<produto>;<cenário>" -Proporcao "9:16" -Tamanho 1080x1920 -Saida "<pasta do post>\assets\<Produto> EXTENDED IA (Cliente).png"
```

- Prompt gravado em arquivo UTF-8 numa pasta temporária. `-Referencias` separadas por `;`, na ordem citada no prompt. Carrossel: acrescentar ` slide N` ao nome.
- **Formato único: storys 9:16** (decisão do usuário, 04/12/2026). O gerador entrega 941×1672 e `-Tamanho 1080x1920` amplia. A mesma imagem serve ao feed: **não criar arquivo recortado** — enquadrar por zoom dentro da máscara com `enquadramento: {zoom, foco_x, foco_y}` no slide do JSON (partida: `zoom 1, foco_x 0.5, foco_y 0.456`). Zonas do modelo `expandir foto.psd`: produto (e no máximo a cabeceira) entre x 140 e 940; maior parte do produto em y 640–1280.
- **Nome**: `<Produto> EXTENDED IA.png`; com ` (Cliente)` no fim quando a referência veio do banco de fotos de um cliente. **Banco de fotos**: copiar a imagem (e o `.ia.txt`) para a pasta do produto em `_Materiais Gerais - AnjosBanco de Fotos` **só depois da primeira aprovação humana** do post.
- ~1,5 min por imagem. Cada geração gasta os limites do plano 3–5× mais rápido que um turno normal: **no máximo 2 tentativas por imagem**.
- Ao lado da imagem, em `assets`, fica o `.ia.txt` de mesmo nome: referências, pedido e o prompt que o modelo realmente enviou ao gerador. Não apagar — é a matéria-prima do banco de prompts.
- **Olhar a imagem gerada** (miniatura) antes de usar: produto fiel à referência (formato, cor, bordado, costura, etiqueta), sem texto/logotipo inventado, sem deformação, com o espaço para o texto. Não serve → ajustar o prompt uma vez e gerar de novo (apagar a anterior). Continuou ruim → quadro verde, e a tentativa vai para o relatório.
- Serviu → o caminho da imagem entra em `foto` no JSON, e o slide é diagramado como qualquer foto.

### Depois da revisão humana

A imagem inaceitável é identificada na revisão do post e trocada manualmente pelo designer. Quando o usuário contar o que aconteceu (ou no passo "Aprender com os finais"):

- gravar em `aprendizados.md` seção 9: qual imagem foi trocada, qual situação do banco foi usada, por quê foi trocada e o que resolveu;
- preencher a linha `REVISAO HUMANA` do `.ia.txt` daquela imagem;
- atualizar `banco-de-prompts-ia.md` (seção "Registro de uso" + selo da situação): situação aprovada sem retoque sobe de selo; pedido que falhou recebe a correção ou vai para a seção "Não tentar sozinha". Se o humano gerou manualmente com um prompt próprio, pedir o prompt e guardar no banco.

## 3. Diagramar (decisões que vão no JSON)

Seguir as referências e os padrões medidos em `aprendizados.md` seção 3. Resumo operacional:

- **Negrito (Humanist Bold) dentro da frase** = destaque ao direcionamento do post: marcar com `*trecho*` as 1–3 palavras que dizem para onde o post aponta (o gancho do mês — é o maior critério —, a marca que assina a frase), nas linhas em Light — nunca na linha em Classy. Pode haver mais de um destaque na frase, sem exagero; texto de apoio leva bold só quando o gancho está nele. Exemplos aprovados e o que ficou sem bold: `aprendizados.md`, "Quando aplicar negrito". Assinatura fixa: `"Quem *sente*, sabe."`. Mostrar os destaques na prévia.
- **Espaço entre linhas**: não passar `"espaco"` nos títulos. Gerador v2.0: **linhas do mesmo tamanho (mesmo com trecho em bold) ficam com entrelinha igual ao tamanho da fonte** — 40 pt → 40 pt de base a base —, tanto na quebra `\n` dentro de um texto quanto entre textos seguidos do mesmo `tamanho`; por isso, linhas que são a mesma frase levam o **mesmo** `tamanho`. Linha pequena acima de uma bem maior: 8 px entre as tintas; abaixo de uma bem maior: 22 px; tamanhos parecidos mas diferentes: 14 px. Texto de apoio logo abaixo do título: `"espaco": 30`. Traço dourado entre título e apoio: `"traco_acima": true` no texto de apoio.
- **Negrito no gancho em toda arte**, título em Roman quando o apoio é Light, nome de produto sempre em Classy, texto nunca sobre a modelo, um detalhe dourado por arte: ver a revisão de 07/12/2026 em `aprendizados.md`.
- **Logo**: `"logo": {"posicao": "topo"}` quando o conteúdo está todo na base; `"logo": {"arquivo": "<variação>", "largura", "x", "y"}` para outra variação (placa azul em fundo claro; só "Anjos" + unidade em Humanist Bold ao lado, sem logo no rodapé).
- **Uma arte por post.** Segunda opção (`post NN vN opção B.ai`) só quando o humano pedir; não virar prática.
- **Gradiente**: decidir a força pelo contraste do texto sobre a foto, slide a slide, **sem pesar a mão** (usuário clareou os gradientes fortes nos lotes JAN, 07/12/2026). Topo: 70–78% na borda como partida; 80–86% só com fundo claro ou movimentado atrás do texto; acima disso só com muita informação atrás (caso a caso). Base com texto: 72–80%. Na dúvida, o mais leve que ainda dá leitura.
- **Referência do post (quando houver): aproximar, não só inspirar.** Antes de montar o slide, ler a referência e escrever o mapa dela (no `notas_posts` da página de revisão): onde fica o bloco de texto (topo/base/lado, em fração da altura), alinhamento, hierarquia (qual linha é a maior, quantas linhas, onde entra o destaque), onde fica o produto/pessoa e que parte do quadro ocupa (close ou plano aberto, centro ou lado, sangrando ou com respiro), elementos (traço, pílula, caixa, balão) e o fundo (escuro, claro, gradiente). Depois levar cada item para o JSON: mesma posição e alinhamento do texto, mesma hierarquia de tamanhos, produto na mesma região (`enquadramento.produto` + `produto_x` / `produto_topo` / `produto_base` / `produto_largura` com a fração que ele ocupa na referência; ou `zoom` + `foco`), mesmos elementos com as cores e fontes da Anjos. Não copiar: o texto é o do card, a identidade é a da Anjos e a foto é a do post. O que o gerador não alcança fica para o ajuste manual e vai nas notas.
- Uma mensagem por peça. Quebrar a frase **por significado**: preparação em Humanist Light/Roman, resolução emocional ou nome de produto em Classy Vogue (uma vez por peça), maior.
- Texto no espaço negativo da foto: topo (y≈140) quando o alto da foto é parede/fundo; base (`"ancora": "base", "y": 1150`) quando o produto ocupa o alto. Alinhado à esquerda em x=90 ou centralizado quando o produto está no eixo.
- Gradiente só onde há texto ou logo: topo 520–650 px / 70–78%; base 270 px / 65% só para a logo, 520–660 px / 72–80% quando há texto na base.
- Conferir largura antes de gravar: Classy ≈ `caracteres × tamanho × 0,51`; tem de dar ≤ 900.
- Classy Vogue não tem acentos: palavra acentuada fica na Humanist.
- Carrossel: capa com a cena mais aberta; slides internos com a mesma estrutura entre si; logo em todos.

### Guia do Illustrator (obrigatória)

Prancheta 1080×1350. Referência visual: `guia illustrator.png` na pasta da skill no Drive; números em `PAD.guia` do gerador.

| Área | Posição (px) | O que entra |
|---|---|---|
| Desconsideração | x 0–90 e 990–1080; y 0–67,5 e 1282,5–1350 | Nenhum elemento (só a foto de fundo) |
| Logo | x 90–990; y 67,5–135 ou y 1215–1282,5 | Só a logo |
| Elementos visuais | x 90–990; y 135–1215 (900×1080) | Textos e elementos |
| Produto / informação relevante | x 90–990; y 225–1125 (900×900) | O produto centraliza e encaixa aqui |

Ao montar o JSON: `y` dos blocos de texto entre 135 e 1215; produto com `enquadramento.produto` (o gerador encaixa na área de 900×900); não passar `y` para a logo. O gerador avisa o que sair da área; foto que já veio em close ou detalhe fica como veio, com `"plano_aberto": true` — não propor expansão com IA (usuário, 2026-12-05).

### Regras provisórias do estudo ClickUp 2026

`aprendizados.md` seção 11 traz as regras tiradas do histórico de revisões (P1 a P9; estudo encerrado em 2026-12-06, 18 clientes). P1 (tamanho do produto) e P4 (detalhe dourado) são **preferência**: padrão da primeira geração, mas a falta não reprova. As demais **são provisórias**: valem como padrão da primeira geração, perdem para qualquer instrução humana e para as outras seções, e mudam de estado conforme o estudo dos demais clientes avança — ler o estado de cada uma antes de aplicar. O que elas pedem na diagramação:

- **Medir o produto na foto**: ao olhar a miniatura (com grade de 10% ajuda: `ffmpeg -i foto -vf "scale=500:-2,drawgrid=w=iw/10:h=ih/10:t=1:c=red@0.6" mini.jpg`), anotar a caixa do produto principal em frações da foto e gravar em `enquadramento.produto = [x0, y0, x1, y1]`. Sem `zoom`, o gerador amplia o produto até ele preencher a guia central de 900×900 px sem passar dela (P1, corrigida pelo usuário em 2026-12-05); `produto_topo` ou `produto_base` (px) dizem onde ele fica na vertical.
- **Texto fora do produto, 70 px de respiro** (P2): escolher `produto_topo`/`produto_base` e o tamanho do título para isso; o gerador confere e avisa.
- **Um traço dourado** (P4): `"traco": true` no bloco de título da capa ou do estático.
- Capa educativa/de ambiente e foto institucional: `"plano_aberto": true` no slide. Poltrona inteira: `"produto_largura_min": 0.77` e `"zoom": 1` no `enquadramento`.
- **Foto de colchão** (P3): bordado e etiquetas inteiros, sem cobrir com texto nem cortar; o ângulo é livre (vista frontal é aceita).
- **Nada alheio no quadro** (P7): escolher a foto mais limpa e enquadrar para tirar quadro, mesa, adesivo, fios, marca-d'água ou móvel de outra marca. Não retocar nem trocar a foto do card; se não der para tirar no enquadramento, dizer no relatório.
- **Fato conferido** (P8): conferir nome do modelo e medidas em `medidas-colchoes.json` e na foto. A arte sai com o texto do card; divergência vai em uma linha na prévia.
- **Produto centralizado, texto centralizado** (P9): `"alinhar": "centro"` nos blocos quando o produto está no centro; o gerador avisa.
- **Tendências do cliente**: antes de diagramar, ler a entrada do cliente na seção 6 de `aprendizados.md` (IA aceita ou não, vista do colchão, capa).
- Faixa de campanha (P5) e pílula em texto longo (P6): ver a seção 11.

## 4. Prévia para o humano (obrigatória)

Antes de gravar o JSON, mostrar por post, em texto curto:

- formato e nº de slides;
- o texto de cada slide **como vai sair**, com a quebra e a fonte de cada linha;
- a foto de cada slide (nome do arquivo) e onde o texto entra (topo/base, esquerda/centro);
- imagem com IA **já gerada**: a instrução do card, a situação do banco usada, as referências (nome dos arquivos), o caminho da imagem e o que conferir nela (ex.: letras pequenas do bordado) — o humano pode pedir outra versão ou dizer "essa eu gero"; o resultado da verificação da conexão;
- quadros verdes (sem foto, ou IA que não será gerada) com o motivo;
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
| `enquadramento` | `{zoom, foco_x, foco_y}`: preenche a prancheta (cover) × zoom, levando o ponto de foco (fração da foto) ao centro. Ou `{x, y, largura}` em frações da prancheta, copiado de um final aprovado. Ou `{produto: [x0, y0, x1, y1], produto_topo \| produto_base, produto_x}` (regra provisória P1): caixa do produto em frações da foto; `produto_x` (px) = centro do produto na horizontal (padrão 540), para seguir a posição da referência; sem `zoom`, o produto é ampliado até encostar na guia central de 900×900 px, na largura ou na altura (`produto_largura` troca o alvo da largura; `padroes.guia_lado` o lado da guia), e centralizado, com o topo ou a base no y pedido (px). `produto` junto com `zoom` ou `{x, y, largura}` não muda o enquadramento, só liga as conferências; o gerador avisa quando o produto passa da guia; `produto_largura_min` troca o mínimo conferido. Nunca deixa filete vazio |
| `plano_aberto`, `conferir` (no slide) | `"plano_aberto": true` = capa de ambiente/institucional, não cobra largura do produto. `"conferir": false` desliga os avisos `[regra provisória]` e `[preferência]` do slide |
| `gradientes` | lista de `{lado: "topo"|"base", altura, opacidade}`. Omitido = topo 540/72 + base 270/65. `[]` ou `false` = nenhum |
| `blocos[]` | `alinhar` (`esquerda`/`centro`/`direita`), `x` (padrão 90 / 540 / 990), `y`, `ancora` (`topo` = y é o topo da tinta; `base` = y é a base; `centro`), `nome`, `traco` (`true` ou `{largura, espessura, dist, cor}`: traço dourado curto sob o bloco, alinhado como ele — regra provisória P4; padrão 116 × 3 px, 26 px abaixo da tinta) |
| `textos[]` | um por linha/estilo, empilhados com 24 px entre as tintas. `texto` (`\n` quebra dentro do mesmo texto; `*trecho*` = destaque; `_trecho_` = segundo destaque, fonte `destaque2`, padrão `roman`), `fonte` (`light`, `roman`, `bold`, `classy` ou nome PostScript), `tamanho`, `cor` (`branco`, `ouro`, `azul`, `#RRGGBB`), `destaque` (fonte do trecho, padrão `bold`), `destaque_cor`, `espaco` (px até a linha anterior), `entrelinha` (padrão 1,15), `sublinhado` (`true` ou `"trecho"` = linha dourada embaixo) |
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
- Avisos `[regra provisória]` (texto em cima ou perto do produto, texto não centralizado com produto centralizado) são a **auto-revisão** das regras da seção 11 de `aprendizados.md`: ajustar o JSON e regerar o post até sumirem. Avisos `[preferência]` (tamanho do produto na guia, detalhe dourado) são sugestão: atender quando a foto e a intenção do post permitem; podem ficar, sem justificativa no relatório. Quando a foto não permite (close em que o produto ocupa o quadro todo), deixar e dizer no relatório qual aviso ficou e por quê — não esconder com `"conferir": false`.
- Para corrigir um post: ajustar o JSON, apagar só aquele `.ai`, rodar de novo. **Registrar a causa em `aprendizados.md`** para o próximo lote já sair certo.
- Relatar ao usuário: posts gerados com o caminho, **imagens geradas com IA (post, situação do banco, nº de tentativas) para ele conferir na revisão**, quadros verdes pendentes, o que ficou para ajuste manual e o que foi gravado nos aprendizados.

## 6A. Fechar e entregar (só depois do "ok" do usuário no lote)

Roda quando o usuário fecha o lote e pede o envio. Regras e histórico: `aprendizados.md` seção 12.

1. **Reler o card e os subcards.** Só seguir se o briefing estiver igual ao usado na geração (`date_updated` de cada subcard anterior à geração + textos do JSON batendo). Mudou: parar e mostrar a diferença.
2. **Copiar para `assets`** toda foto usada que esteja fora dela (raiz da pasta do post, banco de fotos, outro mês).
3. **Finalizar no Illustrator** — JSON `lotes/finalizar - <data>.json` com `{ "posts": [ { "numero", "origem" (o `.ai` aprovado), "destino" (`.../post NN.ai`), "assets" } ] }`:
   ```
   powershell -NoProfile -ExecutionPolicy Bypass -File ".\scripts\finalizar_posts.ps1" -Json ".\lotes\finalizar - <data>.json"
   ```
   macOS: `bash ./scripts/finalizar_posts.sh --json "./lotes/finalizar - <data>.json"`. Se o post já se chama `post NN.ai`, `origem` = `destino` (salva no lugar e exporta).
   Religa as fotos para `assets`, salva `post NN.ai` e exporta um PNG 1080×1350 por prancheta (`post NN.png`; carrossel: `post NN_Post NN — Slide N.png`). Não apaga nada. O destino não pode existir: renomear antes o `post NN.ai` antigo.
4. **Conferir os PNG** contra as prévias aprovadas (folha de contato) e só então **limpar**: na raiz do post ficam `post NN.ai`, o(s) PNG e `assets`; versões antigas e fotos soltas saem.
5. **ClickUp, pela conta do usuário.**
   - **Antes da primeira ação que deixe registro (anexo, comentário, status, edição), dizer em qual conta ela vai sair** (`clickup_get_user` no MCP; `-Verificar` no token) **e esperar o "ok" do usuário.** Conta diferente da do usuário → parar e avisar. (Itu SP JAN, 08/12/2026: tudo saiu pela conta "André Coutinho" sem o usuário saber.)
   - **Anexos, todos de uma vez** (Windows): JSON `lotes/envio - <data>.json` com `{ "workspace_id": "<id do workspace>", "envios": [ { "task_id": "<subcard>", "arquivo": "<PNG>" } ] }` (sem `workspace_id` a API responde "Not found" em parte dos cards) e
     ```
     powershell -NoProfile -ExecutionPolicy Bypass -File ".\scripts\enviar_clickup.ps1" -Verificar
     powershell -NoProfile -ExecutionPolicy Bypass -File ".\scripts\enviar_clickup.ps1" -Json ".\lotes\envio - <data>.json"
     ```
     Usa o token pessoal do usuário (`%USERPROFILE%\.clickup\token.txt` ou `CLICKUP_TOKEN`; nunca na pasta da skill, nunca na conversa). `-Verificar` mostra de quem é o token: conferir que é o usuário antes de enviar. As URLs dos anexos saem em `... - resultado.json`. Não repetir envio que deu certo (duplica o anexo); se falhar em parte, `-Pular "<resultado.json>"`.
   - **Sem token** (`STATUS: SEM TOKEN`) ou no macOS: pela conexão `clickup-jp` (conferir com `clickup_get_user`) — `clickup_request_attachment_upload` por PNG + POST do arquivo. Funciona, mas é lento.
   - **Comentário, sempre pela conexão `clickup-jp`**: um por subcard com `clickup_create_comment`: `Arte para revisão — Post NN` + `![nome](url do anexo)` de cada slide + os links. É assim que a imagem aparece aberta no comentário (pela API direta vira só link).
6. **Status "revisão"** no card e nos subcards dos posts, numa chamada só: `clickup_execute_operator` `task.update_many` com `task_ids` e `status_label`.
7. **Parar.** Não marcar o chefe de design: o usuário faz a leitura humana do card e do post no comentário.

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
├── scripts/finalizar_posts.ps1 / .sh + finalizar_posts.jsx   fecha o lote aprovado: religa fotos para assets, salva post NN.ai, exporta PNG — Windows / macOS
├── scripts/enviar_clickup.ps1    anexa os PNG do lote aos subcards pela API, com o token pessoal do usuário (fora do git) — só Windows
├── scripts/inspecionar.ps1 / .sh + inspecionar_ai.jsx   estrutura de um .ai (somente leitura)
├── scripts/medir_textos.jsx + medir_textos.sh   posição real dos textos de um final (somente leitura)
├── scripts/gerar_imagem.ps1 / .py   imagem com IA pelo Codex + plano do ChatGPT (verifica a conexão, gera, registra) — Windows / macOS
├── scripts/montar_revisao.ps1 / .py + revisao_modelo.html   página única de revisão — Windows / multiplataforma
├── scripts/guia_perspectiva.ps1  guia em blocos (cabeceira, colchão, parede, piso) para a IA acertar a posição da cama — só Windows
├── scripts/_ai.sh                funções comuns dos executores do macOS
└── lotes/                        JSON de cada lote + relatorio_conteudos.txt (fora do git)

Drive: .../_Materiais Gerais - Anjos/ID Anjos/_Skill conteúdos em lote/
  aprendizados.md                 memória viva, compartilhada — ler sempre, gravar sempre (seção 11 = regras provisórias do estudo)
  medidas-colchoes.json           medidas oficiais dos 33 colchões (fichas técnicas 2025), lidas pelo guia_perspectiva.ps1 -Modelo
  estudo-clickup-2026/            estudo das revisões de 2026 no ClickUp, por cliente (origem das regras provisórias)
  banco-de-prompts-ia.md          pedidos de imagem com IA por situação (fora do git: tem dados de cliente)
  estudo-prompts-codex/           estudo das gerações antigas do Codex, com os prompts literais
```

## 9. Fora do escopo por enquanto

- Reels, stories e campanhas com preço (campanhas: skill `campanha-lote-clickup`).
- Texto atrás do produto (máscara de silhueta), cartão de vidro com desfoque, ícones: ajuste manual do designer; avisar no relatório quando o briefing pedir.

## Revisão por página

Uma página só para todos os lotes da rodada (um ou vários clientes). As prévias continuam no Drive de cada cliente (`-Previa "<pasta do mês>\_Revisão"`); a página fica na **pasta do projeto**, fora do Drive, e aponta para elas.

1. Gravar `<pasta do projeto>\Revisão - <rodada>\revisao.json` (UTF-8): `titulo`, `saida` e, por lote, `titulo`, `card`, `pasta` (a `_Revisão` do cliente), `json` (o lote), `notas` (observações do lote) e `notas_posts` (por número de post: o que o revisor vai notar — onde a referência não foi seguida, imagem com IA, foto que faltou, dúvida). Essas notas são as mesmas do relatório do lote: escrevê-las aqui, não só na conversa.
2. `powershell -NoProfile -ExecutionPolicy Bypass -File ".\scripts\montar_revisao.ps1" -Config "<...>\revisao.json"` (macOS ou config vindo de outro computador: `python3 scripts/montar_revisao.py --config "<...>/revisao.json" --saida "<pasta do projeto>/Revisão - <rodada>"`, que traduz os caminhos para a raiz local) grava `revisao.html` ao lado (modelo: `scripts/revisao_modelo.html`). As imagens `referencia*` de `assets` aparecem ao lado das artes.
3. Rodar de novo depois de cada rodada do gerador. O humano comenta por slide e clica em "Copiar correções"; o bloco colado traz cliente, card, subcard, post e slide. Aplicar tudo numa rodada por lote e gravar cada correção em `aprendizados.md`. Arte sem comentário = aprovada.
   - **Rodada 2 em diante (pedido do usuário, 2026-12-08):** página nova em `Revisão - <rodada> - rodada N` e, por lote, `"aprovados": ["01", "03"]` no `revisao.json` com os posts já aprovados. Eles vão para um bloco recolhido no fim do cliente ("Já aprovados na rodada anterior") e não entram na contagem; só os posts refeitos ficam abertos. As notas de cada post dizem o que mudou em relação à rodada anterior.
4. No fechamento (6A), apagar as pastas `_Revisão`.
