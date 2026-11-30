# Referências visuais e IA autorizada

Usar este fluxo quando o briefing fornecer uma referência visual, solicitar uma data comemorativa ou autorizar expressamente um fundo, cenário, grafismo ou ambientação com IA.

## Delimitar a autorização

- Registrar exatamente o que a IA pode gerar ou alterar: fundo, textura, moldura, fitas, objetos decorativos, pessoas, iluminação ou ambiente.
- Tratar a autorização como restrita ao conteúdo e aos elementos mencionados. Não estendê-la à fotografia real, ao produto, à logo ou a outros posts.
- Preservar fotografias de clientes, pessoas e produtos quando o briefing pedir originalidade. Permitir apenas enquadramento, máscara, recorte e posicionamento determinísticos.
- Manter campos comerciais, preços, CTA e logo oficial fora da imagem gerada. Títulos temáticos artísticos aprovados, como lettering 3D, podem ser gerados como PNG separado com grafia exata; seguir [montagem com assets PNG](../../shared-scripts/illustrator-assets-png.md).

## Decompor a referência antes de gerar

Descrever a referência por características observáveis, sem copiar marcas ou conteúdo protegido:

1. proporção, grade e posição do foco principal;
2. paleta, luminosidade e contraste;
3. textura e materialidade do fundo;
4. molduras, recortes, fitas, sombras e sobreposições;
5. quantidade, escala, posição e recorte dos objetos decorativos;
6. áreas negativas reservadas para logo e texto;
7. elementos proibidos, como marcas d'água, selo de IA, ícones, datas e textos da referência.

Não aceitar uma semelhança genérica quando o usuário pedir fidelidade. Comparar relações concretas: fundo claro ou escuro, moldura vertical ou quase quadrada, quantidade e escala dos objetos, entrada pelas bordas, intensidade das cores e distribuição do espaço vazio.

## Separar os papéis das imagens

- **Referência visual:** orientar composição, materialidade, escala, cor e atmosfera. Não copiar fotografia, pessoas, logo, textos, marcas d'água ou selos.
- **Alvo de edição:** versão já aprovada que deve ser refinada sem perder os aspectos que funcionam.
- **Fotografia real:** inserir depois da geração, como camada original preservada.
- **Produto real:** manter invariantes de forma, cor, tecido, proporção, acabamento, etiquetas e demais detalhes.

Ao refinar um fundo, fornecer ao gerador tanto o alvo de edição quanto a referência visual e nomear explicitamente o papel de cada imagem.

## Construir um fundo substituível

Para posts com fotografia encaixada em moldura:

- gerar o fundo na proporção final do post;
- criar uma abertura simples e previsível para a foto, preferencialmente retangular e preenchida por uma cor neutra uniforme;
- especificar posição e tamanho aproximados da moldura e da abertura;
- preservar as bordas, rasgos, fitas e sombras fora da abertura;
- reservar área limpa para a logo e área negativa suficiente para os textos;
- inserir a foto original posteriormente por máscara, recorte ou substituição de preenchimento;
- conferir se o corte preserva rostos, mãos e a interação principal.

Se a ferramenta separar a abertura da moldura em uma camada editável, substituir somente a abertura. Não cobrir a borda de papel com a fotografia.

## Gerar e iterar

1. Gerar apenas os elementos autorizados, sem alterar fotografia real ou logo oficial e sem incorporar dados comerciais. Um título artístico aprovado pode conter o texto exato da campanha em um PNG independente.
2. Inspecionar o resultado lado a lado com a referência.
3. Listar diferenças específicas antes de pedir nova geração.
4. Refinar uma versão existente quando ela já tiver qualidades aprovadas; não reiniciar sem necessidade.
5. Repetir no prompt os invariantes e os elementos proibidos.
6. Interromper a geração quando o fundo estiver aprovado e montar as camadas fiéis de forma determinística.

Em fundos da Anjos, usar `#004B69` como base. Admitir variações de luminosidade e reflexos derivados quando a referência exigir mais energia, desde que o azul continue reconhecível como identidade da marca. Usar `#D2AE6D` apenas como acento, não como superfície dominante.

## Manter o arquivo editável

- Inserir a Logo Anjos-02 exclusivamente pelo PNG oficial, como imagem única preservada.
- Criar os campos comerciais e textos informativos como caixas editáveis em Humanist 521 e Classy Vogue. Vincular títulos artísticos aprovados como PNGs separados, sem refazer seu efeito em vetor ou texto vivo. Conferir a grafia do título gerado e não rasterizar os dados comerciais no fundo.
- Manter fotografia, fundo, logo e textos em camadas separadas sempre que a ferramenta permitir.
- Antes de iniciar uma nova transação de edição, ler o estado mais recente do arquivo para preservar ajustes manuais feitos pelo usuário.
- Alterar somente as camadas solicitadas. Não reconstruir o projeto a partir de uma versão anterior depois que o usuário editar o arquivo.
- Gerar prévia e obter aprovação antes de salvar alterações permanentes no projeto compartilhado.

## Datas comemorativas

Usar a data comemorativa como contexto emocional, sem substituir a identidade Anjos por uma paleta temática genérica. Priorizar:

- fotografia real e afetuosa como foco;
- fundo especial coerente com a referência e a autorização de IA;
- saudação principal curta em Classy Vogue;
- apoio em Humanist 521;
- logo oficial discreta e com contraste;
- poucos elementos decorativos em grande escala, quando a referência pedir essa linguagem.

Não inserir data, CTA, slogan, ícone, selo de IA ou ornamento que não conste do briefing.

## Conferir antes de entregar

- A semelhança com a referência está baseada em composição e materialidade, não em copiar conteúdo indevido.
- A IA alterou somente os elementos autorizados.
- A fotografia e o produto permanecem fiéis.
- Não há marca d'água, selo de IA, texto ou ícone herdado da referência.
- A abertura da moldura integra a foto sem cobrir bordas ou cortar a interação principal.
- Logo oficial e título artístico estão corretos e separados do fundo; campos comerciais permanecem em texto editável.
- Ajustes manuais mais recentes do usuário foram preservados.
- A prévia final foi aprovada antes da gravação definitiva.
