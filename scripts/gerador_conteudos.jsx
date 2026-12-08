// gerador_conteudos.jsx - gerador FIXO de posts de conteúdo (Anjos) a partir de um JSON de lote.
// Nunca escrever um JSX novo por post: toda decisão de design vai no JSON; todo erro técnico é corrigido AQUI.
// Uso (via rodar_conteudos.ps1): $.global.CONTEUDO_AUTO = { json: 'C:/.../lote.json', previa: 'C:/.../previas' }; $.evalFile(este arquivo)
// Resultado em $.global.CONTEUDO_AUTO_RESULT (texto).
(function () {
    var VERSAO = '2.1';
    var AUTO = $.global.CONTEUDO_AUTO || {};
    var W = 1080, H = 1350, PASSO = 1200;

    // ---------- padrões medidos nos finais aprovados (dez/2026) ----------
    var FONTES = {
        light: 'Humanist521BT-Light', roman: 'Humanist521BT-Roman', bold: 'Humanist521BT-Bold',
        italic: 'Humanist521BT-Italic', lightitalic: 'Humanist521BT-LightItalic',
        classy: 'ClassyVogueRegular'
    };
    var CORES = { branco: [255, 255, 255], ouro: [210, 174, 109], azul: [0, 75, 105], preto: [0, 0, 0], neon: [57, 255, 20] };
    var PAD = {
        // v2.0 (usuário, 2026-12-07): linhas do MESMO tamanho (mesmo com trecho em bold) = entrelinha igual ao tamanho
        // da fonte (40 pt -> 40 pt de base a base), dentro do mesmo texto (\n) e entre textos seguidos do mesmo tamanho.
        // Linha pequena acima/abaixo de uma bem maior continua no espaço óptico (8 / 22 px entre as tintas).
        entrelinha: 1.0, mesmo_tamanho_tol: 0.02, espaco_tinta: 14, espaco_tinta_sobe: 8, espaco_tinta_desce: 22,
         sublinhado_dist: 12, sublinhado_esp: 3,
        logo_largura: 230, logo_topo_base: 1240, logo_topo_topo: 41,
        grad: { topo: { altura: 540, opacidade: 72 }, base: { altura: 270, opacidade: 65 } },
        // ---- REGRAS PROVISÓRIAS (estudo ClickUp 2026, 2 clientes; aprendizados.md seção 11) ----
        // Ainda não são definitivas: podem mudar depois do estudo dos demais clientes. Trocar aqui ou em "padroes" no JSON.
        traco_largura: 116, traco_esp: 3, traco_dist: 26,      // traço dourado curto sob o bloco de texto
        // ---- GUIA DO ILLUSTRATOR (PNG enviado pelo usuário em 2026-12-05; aprendizados.md) ----
        // fora de x0..x1 e de logo_topo[0]..logo_base[1]: área de desconsideração (nenhum elemento);
        // logo_topo / logo_base: só a logo; y0..y1: textos e elementos; py0..py1: produto / informação relevante.
        guia: { x0: 90, x1: 990, y0: 135, y1: 1215, py0: 225, py1: 1125, logo_topo: [67.5, 135], logo_base: [1215, 1282.5] },
        guia_lado: 900,                                         // lado da área do produto (900x900)
        produto_largura: 900 / 1080, produto_largura_min: 0.72,      // fração da largura da prancheta ocupada pelo produto
        respiro_texto_produto: 70                              // px livres entre o texto e o produto
    };

    var rel = { geradas: [], avisos: [], pend: [], erros: [], existiam: [] };

    // ---------- utilitários ----------
    function trim(s) { return String(s).replace(/^\s+|\s+$/g, ''); }
    function lerJSON(caminho) {
        var f = new File(caminho);
        if (!f.exists) throw new Error('JSON não encontrado: ' + caminho);
        f.encoding = 'UTF-8'; f.open('r'); var t = f.read(); f.close();
        if (t.charCodeAt(0) === 0xFEFF) t = t.substring(1);
        return eval('(' + t + ')');
    }
    function rgb(c) {
        var v = c;
        if (typeof c === 'string') {
            if (CORES[c]) v = CORES[c];
            else if (c.charAt(0) === '#') v = [parseInt(c.substr(1, 2), 16), parseInt(c.substr(3, 2), 16), parseInt(c.substr(5, 2), 16)];
            else throw new Error('Cor desconhecida: ' + c);
        }
        var o = new RGBColor(); o.red = v[0]; o.green = v[1]; o.blue = v[2]; return o;
    }
    function nomeFonte(f) { return FONTES[f] ? FONTES[f] : f; }
    function fonte(f) { return app.textFonts.getByName(nomeFonte(f)); }
    function pendente(v) { return typeof v === 'string' && v.indexOf('PENDENTE') === 0; }
    function nomeLimpo(s) { return String(s).replace(/[\\\/:*?"<>|]/g, '').replace(/\s+/g, ' '); }

    // Coordenadas: o JSON usa px a partir do canto superior esquerdo de cada prancheta (y cresce para baixo).
    function AX(slideIdx, x) { return slideIdx * PASSO + x; }
    function AY(y) { return -y; }

    // "tinta" = contorno real dos glifos (o geometricBounds do texto inclui a caixa da fonte, não serve para alinhar)
    function tinta(tf) {
        try { var d = tf.duplicate(); var g = d.createOutline(); var b = g.geometricBounds; g.remove(); return b; }
        catch (e) { return tf.geometricBounds; }
    }

    // ---------- pré-checagem ----------
    function fontesDoPost(post) {
        var usados = {}, i, j, k;
        for (i = 0; i < post.slides.length; i++) {
            var bl = post.slides[i].blocos || [];
            for (j = 0; j < bl.length; j++) {
                var tx = bl[j].textos || [];
                for (k = 0; k < tx.length; k++) {
                    usados[nomeFonte(tx[k].fonte || 'light')] = 1;
                    if (String(tx[k].texto).indexOf('*') >= 0) usados[nomeFonte(tx[k].destaque || 'bold')] = 1;
                }
            }
        }
        return usados;
    }
    function checarPost(post, lote) {
        var p = [], n, i;
        if (!post.slides || !post.slides.length) p.push('sem slides');
        if (!post.pasta_saida || pendente(post.pasta_saida)) p.push('pasta_saida: ' + post.pasta_saida);
        var base = post.arquivo_base || lote.arquivo_base;
        if (!base || pendente(base) || !(new File(base)).exists) p.push('arquivo_base não encontrado: ' + base);
        var us = fontesDoPost(post);
        for (n in us) { try { app.textFonts.getByName(n); } catch (e) { p.push('fonte não instalada: ' + n); } }
        for (i = 0; post.slides && i < post.slides.length; i++) {
            var s = post.slides[i];
            if (pendente(s.foto)) p.push('slide ' + (i + 1) + ' foto: ' + s.foto);
            else if (s.foto && !(new File(s.foto)).exists) p.push('slide ' + (i + 1) + ' foto não encontrada: ' + s.foto);
            var bl = s.blocos || [];
            for (var j = 0; j < bl.length; j++) for (var k = 0; k < (bl[j].textos || []).length; k++)
                if (pendente(bl[j].textos[k].texto)) p.push('slide ' + (i + 1) + ' texto: ' + bl[j].textos[k].texto);
        }
        var logo = (post.logo !== undefined) ? post.logo : lote.logo;
        if (logo && !(new File(logo)).exists) p.push('logo não encontrada: ' + logo);
        return p;
    }

    // ---------- camadas ----------
    function camada(doc, nome) { try { return doc.layers.getByName(nome); } catch (e) { return null; } }
    function garantirCamadas(doc) {
        // pilha final, de baixo para cima: guides (intocada), images, bg, content, Logo oficial
        var nomes = ['images', 'bg', 'content', 'Logo oficial'], r = {}, i;
        for (i = 0; i < nomes.length; i++) {
            var l = camada(doc, nomes[i]);
            if (!l) { l = doc.layers.add(); l.name = nomes[i]; }
            l.locked = false; l.visible = true;
            l.zOrder(ZOrderMethod.BRINGTOFRONT);
            r[nomes[i]] = l;
        }
        return r;
    }

    // Guias em todas as pranchetas (pedido do usuário, 2026-12-08): a camada de guias do post base só cobre a prancheta 1.
    // Destranca a camada, copia o conteúdo dela para cada prancheta nova (mesmo deslocamento das pranchetas) e tranca de novo.
    function copiarGuias(doc, n) {
        if (n < 2) return;
        var g = null, i, k, nomes = { guides: 1, guias: 1, guide: 1, guia: 1 };
        for (i = 0; i < doc.layers.length; i++) if (nomes[String(doc.layers[i].name).toLowerCase()]) { g = doc.layers[i]; break; }
        if (!g) { rel.avisos.push('sem camada de guias (guides) no post base: guias só na prancheta 1'); return; }
        var tranc = g.locked, vis = g.visible, itens = [];
        g.locked = false; g.visible = true;
        for (k = 0; k < g.pageItems.length; k++) {
            var it = g.pageItems[k], b = it.geometricBounds;
            if (it.parent === g && b[0] < W && b[2] > 0) itens.push(it);   // só o que está na prancheta 1
        }
        for (i = 1; i < n; i++) for (k = 0; k < itens.length; k++) {
            var lk = itens[k].locked, hd = itens[k].hidden;
            itens[k].locked = false; itens[k].hidden = false;
            var c = itens[k].duplicate(g, ElementPlacement.PLACEATEND);
            c.translate(i * PASSO, 0);
            c.locked = lk; c.hidden = hd; itens[k].locked = lk; itens[k].hidden = hd;
        }
        g.locked = tranc; g.visible = vis;
    }

    // ---------- fotografia ----------
    function colocarFoto(doc, L, idx, s, nomePost) {
        var left = AX(idx, 0), top = AY(0);
        if (!s.foto) {
            // sem foto ou imagem que depende de IA: quadro verde neon do tamanho da prancheta
            var q = L.images.pathItems.rectangle(top, left, W, H);
            q.stroked = false; q.filled = true; q.fillColor = rgb('neon');
            q.name = (s.foto_ia ? 'IMAGEM IA - PENDENTE: ' : 'SEM FOTO: ') + (s.foto_nota || nomePost);
            rel.avisos.push(nomePost + ' slide ' + (idx + 1) + ': ' + (s.foto_ia ? 'imagem com IA pendente (quadro verde)' : 'sem foto (quadro verde)') + (s.foto_nota ? ' - ' + s.foto_nota : ''));
            return null;
        }
        var g = L.images.groupItems.add(); g.name = 'Fotografia original';
        var pi = g.placedItems.add(); pi.file = new File(s.foto);
        var iw = pi.width, ih = pi.height, e = s.enquadramento || {};
        var escala, x, y, cx = e.produto;   // cx = caixa do produto na foto [x0, y0, x1, y1], em frações da foto
        if (cx && cx.length === 4 && e.produto_largura !== false && !e.largura && e.zoom === undefined) {
            // REGRA PROVISÓRIA (ajustada pelo usuário em 2026-12-05): o produto preenche a guia central de 900x900 px
            // sem passar dela - nem na largura nem na altura (padroes.produto_largura / padroes.guia_lado)
            var alvoL = (typeof e.produto_largura === 'number') ? e.produto_largura : PAD.produto_largura;
            escala = Math.min((alvoL * W) / ((cx[2] - cx[0]) * iw), PAD.guia_lado / ((cx[3] - cx[1]) * ih));
            escala = Math.max(escala, W / iw, H / ih);   // a foto ainda precisa cobrir a prancheta
            // produto_x (px, v2.0): centro do produto na horizontal, para aproximar da posição vista na referência
            x = ((e.produto_x !== undefined) ? e.produto_x : W / 2) - ((cx[0] + cx[2]) / 2) * iw * escala;
            if (e.produto_topo !== undefined) y = e.produto_topo - cx[1] * ih * escala;          // topo do produto em y (px)
            else if (e.produto_base !== undefined) y = e.produto_base - cx[3] * ih * escala;     // base do produto em y (px)
            else y = H / 2 - ((cx[1] + cx[3]) / 2) * ih * escala;
        } else if (e.largura) {            // enquadramento absoluto aprendido de um final: frações da prancheta
            escala = (e.largura * W) / iw; x = e.x * W; y = e.y * H;
        } else {                    // cover * zoom, com o ponto de foco levado ao centro da prancheta
            escala = Math.max(W / iw, H / ih) * (e.zoom || 1);
            var fx = (e.foco_x === undefined) ? 0.5 : e.foco_x, fy = (e.foco_y === undefined) ? 0.5 : e.foco_y;
            x = W / 2 - fx * iw * escala; y = H / 2 - fy * ih * escala;
        }
        var nw = iw * escala, nh = ih * escala;
        if (nw < W || nh < H) { var c = Math.max(W / nw, H / nh); nw *= c; nh *= c; } // nunca deixar filete vazio
        x = Math.min(0, Math.max(W - nw, x)); y = Math.min(0, Math.max(H - nh, y));
        pi.width = nw; pi.height = nh; pi.position = [left + x, top - y];
        // a máscara é criada POR ÚLTIMO para ser o item superior do grupo
        var m = g.pathItems.rectangle(top, left, W, H); m.filled = false; m.stroked = false; m.clipping = true;
        g.clipped = true;
        if (cx && cx.length === 4) {    // onde o produto ficou na prancheta (px), para as conferências
            var k = nw / iw;
            return { x0: Math.max(0, x + cx[0] * iw * k), y0: Math.max(0, y + cx[1] * ih * k), x1: Math.min(W, x + cx[2] * iw * k), y1: Math.min(H, y + cx[3] * ih * k) };
        }
        return null;
    }

    // ---------- gradientes ----------
    // MÉTODO COMPROVADO (não trocar): cria o retângulo "deitado" (largura = altura final), aplica o gradiente
    // linear padrão (esquerda -> direita) e gira o OBJETO INTEIRO 90° levando o gradiente junto.
    // Depois do giro: stop 0 fica na BASE e stop 1 fica no TOPO. Não usar GradientColor.angle (é ignorado).
    function gradiente(doc, L, idx, lado, altura, opacidade, nome) {
        var gr = doc.gradients.add(); gr.type = GradientType.LINEAR;
        try { gr.name = nome; } catch (e) { }
        while (gr.gradientStops.length > 2) gr.gradientStops[gr.gradientStops.length - 1].remove();
        var s0 = gr.gradientStops[0], s1 = gr.gradientStops[1];
        s0.rampPoint = 0; s1.rampPoint = 100; s0.midPoint = 50;
        s0.color = rgb('preto'); s1.color = rgb('preto');
        if (lado === 'topo') { s0.opacity = 0; s1.opacity = opacidade; }   // escuro na borda superior
        else { s0.opacity = opacidade; s1.opacity = 0; }                   // escuro na borda inferior
        var r = L.bg.pathItems.rectangle(0, 0, altura, W);                  // deitado: w=altura, h=1080
        r.stroked = false; r.filled = true;
        var gc = new GradientColor(); gc.gradient = gr; r.fillColor = gc;
        r.rotate(90, true, true, true, true, Transformation.CENTER);
        r.position = [AX(idx, 0), (lado === 'topo') ? AY(0) : AY(H - altura)];
        r.name = nome;
        // auto-verificação: tem de continuar sendo gradiente, com o tamanho certo
        var b = r.geometricBounds, ok = (r.fillColor.typename === 'GradientColor') && Math.abs((b[2] - b[0]) - W) < 1 && Math.abs((b[1] - b[3]) - altura) < 1;
        if (!ok) rel.avisos.push('GRADIENTE fora do esperado em ' + nome + ' (conferir à mão e registrar em aprendizados.md)');
        return r;
    }
    function temTexto(s) {
        var bl = s.blocos || [], j, k;
        for (j = 0; j < bl.length; j++) for (k = 0; k < (bl[j].textos || []).length; k++) if (trim(bl[j].textos[k].texto || '')) return true;
        return false;
    }
    function gradientes(doc, L, idx, s, total) {
        var lista = s.gradientes, i;
        if (lista === undefined) lista = [{ lado: 'topo' }, { lado: 'base' }];
        if (!lista) return;
        for (i = 0; i < lista.length; i++) {
            var gcfg = lista[i], lado = (gcfg.lado === 'base' || gcfg.lado === 'inferior') ? 'base' : 'topo';
            var nome = 'Gradiente ' + (lado === 'topo' ? 'superior' : 'inferior') + (total > 1 ? ' ' + (idx + 1) : '');
            gradiente(doc, L, idx, lado, gcfg.altura || PAD.grad[lado].altura, (gcfg.opacidade === undefined) ? PAD.grad[lado].opacidade : gcfg.opacidade, nome);
        }
    }

    // ---------- textos ----------
    // Marcação: *trecho* = destaque (fonte/cor de destaque). _trecho_ = segundo destaque (fonte "destaque2", padrão roman;
    // v1.6, para "_Poltronas_ *Anjos*"). \n = quebra de linha dentro do mesmo texto.
    function parseMarcacao(txt) {
        var limpo = '', faixas = [], faixas2 = [], dentro = false, dentro2 = false, ini = 0, ini2 = 0, i, ch;
        txt = String(txt).replace(/\r\n/g, '\n').replace(/\n/g, '\r');
        for (i = 0; i < txt.length; i++) {
            ch = txt.charAt(i);
            if (ch === '*') { if (dentro) faixas.push([ini, limpo.length]); else ini = limpo.length; dentro = !dentro; }
            else if (ch === '_') { if (dentro2) faixas2.push([ini2, limpo.length]); else ini2 = limpo.length; dentro2 = !dentro2; }
            else limpo += ch;
        }
        return { texto: limpo, faixas: faixas, faixas2: faixas2 };
    }
    function criarTexto(L, t) {
        var m = parseMarcacao(t.texto), tam = t.tamanho || 52, tf = L.content.textFrames.add();
        tf.contents = m.texto;
        var a = tf.textRange.characterAttributes;
        a.textFont = fonte(t.fonte || 'light'); a.size = tam; a.fillColor = rgb(t.cor || 'branco');
        a.autoLeading = false; a.leading = tam * (t.entrelinha || PAD.entrelinha);
        a.tracking = t.tracking || 0;
        if (m.faixas.length) {
            var fd = fonte(t.destaque || 'bold'), cd = t.destaque_cor ? rgb(t.destaque_cor) : null, i, j;
            for (i = 0; i < m.faixas.length; i++) for (j = m.faixas[i][0]; j < m.faixas[i][1]; j++) {
                var ca = tf.characters[j].characterAttributes;
                ca.textFont = fd; if (cd) ca.fillColor = cd;
                if (t.destaque_tamanho) ca.size = t.destaque_tamanho;
            }
        }
        if (m.faixas2.length) {
            var fd2 = fonte(t.destaque2 || 'roman'), i2, j2;
            for (i2 = 0; i2 < m.faixas2.length; i2++) for (j2 = m.faixas2[i2][0]; j2 < m.faixas2[i2][1]; j2++) tf.characters[j2].characterAttributes.textFont = fd2;
        }
        // conferir se a fonte foi mesmo aplicada (o Illustrator pode cair em Myriad sem avisar)
        // caractere sem glifo na fonte cai em Myriad sem avisar (ex.: a Classy Vogue não tem letras acentuadas)
        try {
            var nb = nomeFonte(t.fonte || 'light'), nd = nomeFonte(t.destaque || 'bold'), nd2 = nomeFonte(t.destaque2 || 'roman'), ruins = '';
            for (var q = 0; q < tf.characters.length; q++) {
                var real = tf.characters[q].characterAttributes.textFont.name, chq = tf.characters[q].contents;
                if (real !== nb && real !== nd && real !== nd2 && chq !== '\r' && chq !== ' ' && ruins.indexOf(chq) < 0) ruins += chq;
            }
            if (ruins) rel.avisos.push('GLIFO AUSENTE em "' + m.texto.replace(/\r/g, ' ').substr(0, 30) + '": [' + ruins + '] não existe na fonte e caiu em outra - tirar esse trecho da fonte ou trocar a fonte');
        } catch (e) { }
        tf.name = m.texto.replace(/\r/g, ' ').substr(0, 40);
        return { tf: tf, limpo: m.texto, tam: tam };
    }
    function larguraDe(L, t, texto) {   // largura (avanço) de um trecho com os mesmos atributos, para posicionar sublinhado
        if (!texto) return 0;
        var tf = L.content.textFrames.add(); tf.contents = texto;
        var a = tf.textRange.characterAttributes; a.textFont = fonte(t.fonte || 'light'); a.size = t.tamanho || 52; a.tracking = t.tracking || 0;
        var b = tf.geometricBounds, w = b[2] - b[0]; tf.remove(); return w;
    }
    function bloco(doc, L, idx, b, nomePost) {
        var itens = [], cursor = 0, i, alinhar = b.alinhar || 'esquerda';
        var xRef = (b.x !== undefined) ? b.x : (alinhar === 'centro' ? W / 2 : (alinhar === 'direita' ? W - 90 : 90));
        var txs = b.textos || [], topoTinta = null, baseTinta = null, tintaEsq = null, tintaDir = null, ultimaBase = null;
        for (i = 0; i < txs.length; i++) {
            var t = txs[i], c = criarTexto(L, t), tf = c.tf, tb = tinta(tf);
            // espaço óptico (usuário, 2026-12-06): linha pequena ACIMA de linha grande parece mais longe - aproximar;
            // linha pequena ABAIXO de linha grande parece perto demais - afastar (v1.9)
            var desce = (i > 0) && ((txs[i - 1].tamanho || 52) >= 1.3 * (t.tamanho || 52));
            var sobe = (i > 0) && ((t.tamanho || 52) >= 1.3 * (txs[i - 1].tamanho || 52));
            var esp = (i === 0) ? 0 : ((t.espaco !== undefined) ? t.espaco : (sobe ? (PAD.espaco_tinta_sobe || 12) : (desce ? (PAD.espaco_tinta_desce || 34) : PAD.espaco_tinta)));
            if (t.traco_acima && i > 0) {     // v1.9: traço dourado curto ENTRE duas linhas do bloco (separa título do apoio)
                var ta = (typeof t.traco_acima === 'object') ? t.traco_acima : {};
                var tad = (ta.dist !== undefined) ? ta.dist : PAD.traco_dist, tae = ta.espessura || PAD.traco_esp, tal = ta.largura || PAD.traco_largura;
                var tax = (alinhar === 'centro') ? (xRef - tal / 2) : ((alinhar === 'direita') ? (xRef - tal) : xRef), tay = -(cursor + tad + tae / 2);
                var trc = L.content.pathItems.add(); trc.setEntirePath([[tax, tay], [tax + tal, tay]]);
                trc.filled = false; trc.stroked = true; trc.strokeWidth = tae; trc.strokeColor = rgb(ta.cor || 'ouro'); trc.name = 'Traço dourado';
                itens.push(trc); cursor += tad + tae; esp = tad;
            }
            // horizontal: alinha a TINTA ao x de referência
            var dx = (alinhar === 'centro') ? (xRef - (tb[0] + tb[2]) / 2) : ((alinhar === 'direita') ? (xRef - tb[2]) : (xRef - tb[0]));
            // vertical provisório: topo da tinta em "cursor + esp" (medido a partir de y=0)
            var dy = -(cursor + esp) - tb[1];
            tf.translate(dx, dy);
            // justificar TODOS os parágrafos (cada \n é um parágrafo); só o primeiro deixa as outras linhas tortas
            var just = (alinhar === 'centro') ? Justification.CENTER : ((alinhar === 'direita') ? Justification.RIGHT : Justification.LEFT);
            for (var pp = 0; pp < tf.paragraphs.length; pp++) { try { tf.paragraphs[pp].paragraphAttributes.justification = just; } catch (e) { } }
            // justificar muda a âncora do texto de ponto: realinhar pela tinta
            var tb2 = tinta(tf);
            var dx2 = (alinhar === 'centro') ? (xRef - (tb2[0] + tb2[2]) / 2) : ((alinhar === 'direita') ? (xRef - tb2[2]) : (xRef - tb2[0]));
            tf.translate(dx2, -(cursor + esp) - tb2[1]);
            // v2.0: mesmo tamanho da linha anterior (e sem "espaco" nem traço entre elas) = base a base igual ao tamanho
            var tamAnt = (i > 0) ? (txs[i - 1].tamanho || 52) : 0, tamAt = t.tamanho || 52;
            if (i > 0 && t.espaco === undefined && !t.traco_acima && ultimaBase !== null &&
                Math.abs(tamAt - tamAnt) <= PAD.mesmo_tamanho_tol * Math.max(tamAt, tamAnt)) {
                tf.translate(0, -(ultimaBase + tamAt) - tf.anchor[1]);
                var tbB = tinta(tf); esp = (-tbB[1]) - cursor;
            }
            var tb3 = tinta(tf), alt = tb3[1] - tb3[3];
            try { ultimaBase = -tf.anchor[1] + (tf.paragraphs.length - 1) * tamAt * (t.entrelinha || PAD.entrelinha); } catch (eB) { ultimaBase = null; }
            if (tintaEsq === null || tb3[0] < tintaEsq) tintaEsq = tb3[0];
            if (tintaDir === null || tb3[2] > tintaDir) tintaDir = tb3[2];
            if (topoTinta === null) topoTinta = cursor + esp;
            cursor = cursor + esp + alt; baseTinta = cursor;
            itens.push(tf);
            if (t.sublinhado) {     // linha dourada sob o texto inteiro ou sob um trecho
                var x1 = tb3[0], x2 = tb3[2];
                if (typeof t.sublinhado === 'string') {
                    var pos = c.limpo.lastIndexOf(t.sublinhado);
                    if (pos >= 0) {
                        // mede "início..fim do trecho" e "trecho": assim espaços no fim do prefixo não distorcem a conta
                        var ateFim = larguraDe(L, t, c.limpo.substring(0, pos + t.sublinhado.length)), trecho = larguraDe(L, t, t.sublinhado);
                        var origem = tf.geometricBounds[0];
                        x2 = origem + ateFim; x1 = x2 - trecho;
                    }
                }
                var ly = -(cursor + (t.sublinhado_dist || PAD.sublinhado_dist));
                var ln = L.content.pathItems.add(); ln.setEntirePath([[x1, ly], [x2, ly]]);
                ln.filled = false; ln.stroked = true; ln.strokeWidth = PAD.sublinhado_esp; ln.strokeColor = rgb(t.sublinhado_cor || 'ouro');
                ln.name = 'Linha dourada';
                itens.push(ln); cursor += (t.sublinhado_dist || PAD.sublinhado_dist) + PAD.sublinhado_esp;
            }
        }
        if (!itens.length) return null;
        if (b.traco) {     // REGRA PROVISÓRIA: traço dourado curto sob o bloco (um detalhe dourado por arte)
            var tc = (typeof b.traco === 'object') ? b.traco : {};
            var tl = tc.largura || PAD.traco_largura, te = tc.espessura || PAD.traco_esp, td = (tc.dist !== undefined) ? tc.dist : PAD.traco_dist;
            var tx1 = (alinhar === 'centro') ? (xRef - tl / 2) : ((alinhar === 'direita') ? (xRef - tl) : xRef);
            var ty = -(cursor + td + te / 2);
            var tr = L.content.pathItems.add(); tr.setEntirePath([[tx1, ty], [tx1 + tl, ty]]);
            tr.filled = false; tr.stroked = true; tr.strokeWidth = te; tr.strokeColor = rgb(tc.cor || 'ouro');
            tr.name = 'Traço dourado';
            itens.push(tr); cursor += td + te; baseTinta = cursor;
        }
        // posição final do bloco na prancheta
        var alturaBloco = baseTinta - topoTinta, y = (b.y !== undefined) ? b.y : 136, ancora = b.ancora || 'topo';
        var topoFinal = (ancora === 'base') ? (y - alturaBloco) : ((ancora === 'centro') ? (y - alturaBloco / 2) : y);
        var g = (itens.length > 1) ? L.content.groupItems.add() : null;
        for (i = 0; i < itens.length; i++) {
            itens[i].translate(AX(idx, 0), -(topoFinal - topoTinta));
            if (g) itens[i].move(g, ElementPlacement.PLACEATEND);
        }
        if (g) g.name = b.nome || 'Bloco de texto';
        // alerta de margens (texto fora de 90..990 ou invadindo a faixa da logo)
        // mede a TINTA das letras (a caixa do texto inclui a folga lateral da fonte e daria falso aviso)
        var alvo = g ? g : itens[0], gb = alvo.geometricBounds;
        var esq = (tintaEsq !== null) ? tintaEsq : gb[0] - AX(idx, 0), dir = (tintaDir !== null) ? tintaDir : gb[2] - AX(idx, 0);
        var G = PAD.guia;
        if (esq < G.x0 - 2 || dir > G.x1 + 2) rel.avisos.push(nomePost + ' slide ' + (idx + 1) + ': bloco "' + (alvo.name || '') + '" passa da guia lateral ' + G.x0 + '-' + G.x1 + ' (esq=' + Math.round(esq) + ', dir=' + Math.round(dir) + ')');
        if (topoFinal < G.y0 - 2) rel.avisos.push(nomePost + ' slide ' + (idx + 1) + ': bloco "' + (alvo.name || '') + '" sobe além da guia (topo=' + Math.round(topoFinal) + ', limite y=' + G.y0 + ')');
        if (topoFinal + alturaBloco > G.y1 + 2) rel.avisos.push(nomePost + ' slide ' + (idx + 1) + ': bloco "' + (alvo.name || '') + '" invade a faixa da logo (base=' + Math.round(topoFinal + alturaBloco) + ', limite y=' + G.y1 + ')');
        return { x0: esq, x1: dir, y0: topoFinal, y1: topoFinal + alturaBloco, nome: (alvo.name || '') };
    }

    // ---------- conferências das REGRAS PROVISÓRIAS (estudo ClickUp 2026; aprendizados.md seção 11) ----------
    // Só avisam; não mudam a arte. "conferir": false no slide desliga (ex.: capa de ambiente, plano aberto de propósito).
    // Desde a v1.5 (decisão do usuário, 2026-12-06): [regra provisória] = ajustar até sumir (P2, P9);
    // [preferência] = sugestão, a falta não reprova (P1 tamanho do produto, P4 detalhe dourado).
    function conferir(s, idx, total, nomePost, prod, caixas) {
        if (s.conferir === false) return;
        var base = nomePost + ' slide ' + (idx + 1) + ': ', onde = base + '[regra provisória] ', pref = base + '[preferência] ', i, j, k;
        if (prod) {
            var larg = (prod.x1 - prod.x0) / W;
            // mínimo por slide em enquadramento.produto_largura_min (ex.: poltrona inteira, sem sangrar: 0.77)
            var lmin = (s.enquadramento && s.enquadramento.produto_largura_min) || PAD.produto_largura_min;
            var gl = PAD.guia_lado, gx0 = PAD.guia.x0, gy0 = PAD.guia.py0, tol = 4;
            if (!s.plano_aberto) {
                if (prod.x0 < gx0 - tol || prod.x1 > gx0 + gl + tol || prod.y0 < gy0 - tol || prod.y1 > gy0 + gl + tol)
                    rel.avisos.push(pref + 'produto passa da área do produto da guia, de ' + gl + 'x' + gl + ' px (produto: x ' + Math.round(prod.x0) + '-' + Math.round(prod.x1) + ', y ' + Math.round(prod.y0) + '-' + Math.round(prod.y1) + '; guia: x ' + gx0 + '-' + (gx0 + gl) + ', y ' + gy0 + '-' + (gy0 + gl) + ') - reduzir ou reposicionar; close ou enquadramento intencional: "plano_aberto": true');
                else if (larg < lmin) rel.avisos.push(pref + 'produto ocupa ' + Math.round(larg * 100) + '% da largura (a guia permite ' + Math.round(gl / W * 100) + '%) - dá para aumentar');
            }
            // P9: produto centralizado pede texto centralizado (um aviso por slide)
            if (!s.plano_aberto && Math.abs((prod.x0 + prod.x1) / 2 - W / 2) <= 0.05 * W) {
                var bs = s.blocos || [];
                for (j = 0; j < bs.length; j++) {
                    if ((bs[j].textos || []).length && (bs[j].alinhar || 'esquerda') !== 'centro') {
                        rel.avisos.push(onde + 'produto centralizado e bloco "' + (bs[j].nome || (j + 1)) + '" alinhado à ' + (bs[j].alinhar || 'esquerda') + ' - padrão: texto centralizado ("alinhar": "centro")');
                        break;
                    }
                }
            }
            for (i = 0; i < caixas.length; i++) {
                var c = caixas[i];
                if (c.x1 <= prod.x0 || c.x0 >= prod.x1) continue;     // não se cruzam na horizontal
                var folga = Math.max(prod.y0 - c.y1, c.y0 - prod.y1);
                if (folga < 0) rel.avisos.push(onde + 'bloco "' + c.nome + '" está em cima do produto (' + Math.round(-folga) + ' px de sobreposição) - descer o produto ou reduzir o título');
                else if (folga < PAD.respiro_texto_produto) rel.avisos.push(onde + 'bloco "' + c.nome + '" a ' + Math.round(folga) + ' px do produto (meta: ' + PAD.respiro_texto_produto + ' px ou mais)');
            }
        }
        if (idx === 0 && temTexto(s)) {      // um detalhe dourado na capa / no estático
            var ouro = 0, bl = s.blocos || [], el = s.elementos || [];
            for (j = 0; j < bl.length; j++) {
                if (bl[j].traco) ouro++;
                for (k = 0; k < (bl[j].textos || []).length; k++) {
                    var t = bl[j].textos[k];
                    if (t.sublinhado || t.traco_acima || t.cor === 'ouro' || t.destaque_cor === 'ouro') ouro++;
                }
            }
            for (j = 0; j < el.length; j++) if (!el[j].cor || el[j].cor === 'ouro') ouro++;
            if (ouro === 0) rel.avisos.push(pref + 'nenhum detalhe dourado (padrão: um traço curto - "traco": true no bloco)');
            else if (ouro > 1) rel.avisos.push(pref + ouro + ' detalhes dourados (padrão: um só por arte)');
        }
    }

    // ---------- elementos simples ----------
    function elemento(doc, L, idx, e) {
        var alvo = (e.camada === 'bg') ? L.bg : L.content, it = null;
        if (e.tipo === 'linha') {
            it = alvo.pathItems.add(); it.setEntirePath([[AX(idx, e.x1), AY(e.y1)], [AX(idx, e.x2), AY(e.y2)]]);
            it.filled = false; it.stroked = true; it.strokeWidth = e.espessura || 3; it.strokeColor = rgb(e.cor || 'ouro');
        } else if (e.tipo === 'retangulo') {
            it = e.raio ? alvo.pathItems.roundedRectangle(AY(e.y), AX(idx, e.x), e.w, e.h, e.raio, e.raio) : alvo.pathItems.rectangle(AY(e.y), AX(idx, e.x), e.w, e.h);
            it.filled = !!e.cor; if (e.cor) it.fillColor = rgb(e.cor);
            it.stroked = !!e.contorno; if (e.contorno) { it.strokeColor = rgb(e.contorno.cor || 'ouro'); it.strokeWidth = e.contorno.espessura || 1; }
        } else if (e.tipo === 'ponto') {
            var d = e.d || 12; it = alvo.pathItems.ellipse(AY(e.y - d / 2), AX(idx, e.x - d / 2), d, d);
            it.stroked = false; it.filled = true; it.fillColor = rgb(e.cor || 'ouro');
        } else if (e.tipo === 'poligono') {     // v1.9: forma fechada por pontos [[x,y],...] (rabinho de balão, ícone simples)
            var pts = [], q; for (q = 0; q < e.pontos.length; q++) pts.push([AX(idx, e.pontos[q][0]), AY(e.pontos[q][1])]);
            it = alvo.pathItems.add(); it.setEntirePath(pts); it.closed = true; it.stroked = false; it.filled = true; it.fillColor = rgb(e.cor || 'ouro');
        } else { rel.avisos.push('elemento desconhecido: ' + e.tipo); return; }
        if (e.opacidade !== undefined) it.opacity = e.opacidade;
        it.name = e.nome || e.tipo;
    }

    // ---------- logo ----------
    function x0logo(cfg, lw) { return (cfg.x !== undefined) ? cfg.x : (W - lw) / 2; }
    function logo(doc, L, idx, caminho, cfg) {
        if (cfg === false || (!caminho && !(cfg && cfg.arquivo))) return;
        cfg = cfg || {};
        if (cfg.arquivo) caminho = cfg.arquivo;     // v1.9: variação da logo por slide (ex.: só 'Anjos', para compor com o nome da unidade)
        var pi = L['Logo oficial'].placedItems.add(); pi.file = new File(caminho);
        var lw = cfg.largura || PAD.logo_largura, k = lw / pi.width;
        pi.width = lw; pi.height = pi.height * k;
        // sem y explícito: logo centrada na área da logo da guia (faixa de cima ou de baixo)
        var zl = (cfg.posicao === 'topo') ? PAD.guia.logo_topo : PAD.guia.logo_base;
        var topo = (cfg.y !== undefined) ? cfg.y : (zl[0] + zl[1] - pi.height) / 2;
        if (pi.height > zl[1] - zl[0] + 1 || topo < zl[0] - 1 || topo + pi.height > zl[1] + 1) rel.avisos.push('slide ' + (idx + 1) + ': logo fora da área da logo da guia (y ' + Math.round(topo) + '-' + Math.round(topo + pi.height) + '; área y ' + zl[0] + '-' + zl[1] + ')');
        if (x0logo(cfg, lw) < PAD.guia.x0 || x0logo(cfg, lw) + lw > PAD.guia.x1) rel.avisos.push('slide ' + (idx + 1) + ': logo passa da guia lateral');
        var x = (cfg.x !== undefined) ? cfg.x : (W - lw) / 2;
        pi.position = [AX(idx, x), AY(topo)];
        pi.name = 'Logo Anjos-02 oficial';
        try { pi.embed(); } catch (e) { }   // logo incorporada: nunca fica com vínculo quebrado
        try { L['Logo oficial'].pageItems[0].name = 'Logo Anjos-02 oficial'; } catch (e2) { }
    }

    // ---------- prévia (JPEG pequeno, em pasta temporária, nunca na pasta de produção) ----------
    function previa(doc, post, pasta) {
        if (!pasta) return;
        var d = new Folder(pasta); if (!d.exists) d.create();
        for (var i = 0; i < doc.artboards.length; i++) {
            try {
                doc.artboards.setActiveArtboardIndex(i);
                var o = new ExportOptionsJPEG(); o.artBoardClipping = true; o.qualitySetting = 70; o.horizontalScale = 50; o.verticalScale = 50; o.antiAliasing = true;
                doc.exportFile(new File(pasta + '/post' + post.numero + '_' + (i + 1) + '.jpg'), ExportType.JPEG, o);
            } catch (e) { rel.avisos.push('prévia não exportada (post ' + post.numero + ' slide ' + (i + 1) + '): ' + e); }
        }
    }

    // ---------- um post ----------
    function gerarPost(post, lote) {
        var nomePost = 'Post ' + post.numero;
        var pasta = new Folder(post.pasta_saida);
        var arq = new File(post.pasta_saida + '/' + (post.arquivo || ('post ' + post.numero + '.ai')));
        if (arq.exists) { rel.existiam.push(nomePost + ': ' + arq.fsName); return; }
        var pend = checarPost(post, lote);
        if (pend.length) { rel.pend.push(nomePost + ' - ' + (post.titulo || '') + ':\n    - ' + pend.join('\n    - ')); return; }
        var baseF = new File(post.arquivo_base || lote.arquivo_base), i;
        for (i = 0; i < app.documents.length; i++) {
            try { if (app.documents[i].fullName.fsName === baseF.fsName) { rel.pend.push(nomePost + ': o arquivo-base está aberto no Illustrator; feche-o e rode de novo'); return; } } catch (e) { }
        }
        var doc = null;
        try {
            doc = app.open(baseF);
            if (doc.artboards.length < 1) throw new Error('base sem prancheta');
            var r0 = doc.artboards[0].artboardRect;
            if (Math.abs((r0[2] - r0[0]) - W) > 0.5 || Math.abs((r0[1] - r0[3]) - H) > 0.5) throw new Error('prancheta-base não é 1080x1350');
            if (Math.abs(r0[0]) > 0.5 || Math.abs(r0[1]) > 0.5) throw new Error('prancheta-base fora da origem (0,0)');
            var L = garantirCamadas(doc), n = post.slides.length;
            for (i = 0; i < n; i++) {
                if (i > 0) doc.artboards.add([i * PASSO, 0, i * PASSO + W, -H]);
                doc.artboards[i].name = (n > 1) ? (nomePost + ' — Slide ' + (i + 1)) : nomePost;
            }
            copiarGuias(doc, n);
            var logoArq = (post.logo !== undefined) ? post.logo : lote.logo;
            for (i = 0; i < n; i++) {
                var s = post.slides[i], j;
                var prod = colocarFoto(doc, L, i, s, nomePost), caixas = [], cb;
                gradientes(doc, L, i, s, n);
                for (j = 0; j < (s.elementos || []).length; j++) elemento(doc, L, i, s.elementos[j]);
                for (j = 0; j < (s.blocos || []).length; j++) { cb = bloco(doc, L, i, s.blocos[j], nomePost); if (cb) caixas.push(cb); }
                conferir(s, i, n, nomePost, prod, caixas);
                logo(doc, L, i, logoArq, s.logo);
            }
            app.redraw();
            if (!pasta.exists) pasta.create();
            var so = new IllustratorSaveOptions();
            // pdfCompatible embute uma cópia de cada foto vinculada (arquivo de 1 MB vira 50 MB): desligado por padrão
            so.pdfCompatible = !!((post.pdf_compativel !== undefined) ? post.pdf_compativel : lote.pdf_compativel); so.compressed = true;
            so.embedLinkedFiles = (post.incorporar_imagens !== undefined) ? !!post.incorporar_imagens : !!lote.incorporar_imagens;
            doc.saveAs(arq, so);
            previa(doc, post, AUTO.previa);
            doc.close(SaveOptions.DONOTSAVECHANGES); doc = null;
            rel.geradas.push(nomePost + ' - ' + (post.titulo || '') + ' (' + n + (n > 1 ? ' slides' : ' prancheta') + '): ' + arq.fsName);
        } catch (e) {
            rel.erros.push(nomePost + ': ' + e + (e.line ? ' (linha ' + e.line + ')' : ''));
            try { if (doc) doc.close(SaveOptions.DONOTSAVECHANGES); } catch (e2) { }
        }
    }

    // ---------- principal ----------
    var antigo = app.userInteractionLevel, saida = [];
    try {
        app.userInteractionLevel = UserInteractionLevel.DONTDISPLAYALERTS;
        var lote = lerJSON(AUTO.json);
        if (lote.padroes) { for (var k in lote.padroes) PAD[k] = lote.padroes[k]; }
        for (var p = 0; p < lote.posts.length; p++) gerarPost(lote.posts[p], lote);
    } catch (e) { rel.erros.push('GERAL: ' + e + (e.line ? ' (linha ' + e.line + ')' : '')); }
    app.userInteractionLevel = antigo;

    var status = rel.erros.length ? (rel.geradas.length ? 'PARCIAL' : 'ERRO') : (rel.pend.length ? (rel.geradas.length ? 'PARCIAL' : 'PENDÊNCIAS') : (rel.geradas.length ? 'OK' : 'NADA A FAZER'));
    saida.push('STATUS: ' + status + '  (gerador v' + VERSAO + ')');
    function sec(t, l) { if (l.length) { saida.push(''); saida.push(t); for (var i = 0; i < l.length; i++) saida.push('  ' + l[i]); } }
    sec('GERADOS', rel.geradas); sec('AVISOS', rel.avisos); sec('PENDÊNCIAS - NÃO GERADOS', rel.pend);
    sec('ERROS NA GERAÇÃO', rel.erros); sec('JÁ EXISTIAM - NÃO REFEITOS', rel.existiam);
    var txt = saida.join('\n');
    try {
        var lg = new File((new File(AUTO.json)).parent.fsName + '/relatorio_conteudos.txt'); lg.encoding = 'UTF-8';
        lg.open('a'); lg.write('\n===== ' + (new Date()).toString() + ' | ' + (new File(AUTO.json)).name + '\n' + txt + '\n'); lg.close();
    } catch (e3) { }
    $.global.CONTEUDO_AUTO_RESULT = txt;
})();
