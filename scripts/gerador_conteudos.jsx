// gerador_conteudos.jsx - gerador FIXO de posts de conteúdo (Anjos) a partir de um JSON de lote.
// Nunca escrever um JSX novo por post: toda decisão de design vai no JSON; todo erro técnico é corrigido AQUI.
// Uso (via rodar_conteudos.ps1): $.global.CONTEUDO_AUTO = { json: 'C:/.../lote.json', previa: 'C:/.../previas' }; $.evalFile(este arquivo)
// Resultado em $.global.CONTEUDO_AUTO_RESULT (texto).
(function () {
    var VERSAO = '1.1';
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
        entrelinha: 1.15, espaco_tinta: 24, sublinhado_dist: 12, sublinhado_esp: 3,
        logo_largura: 230, logo_topo_base: 1240, logo_topo_topo: 41,
        grad: { topo: { altura: 540, opacidade: 72 }, base: { altura: 270, opacidade: 65 } }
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

    // ---------- fotografia ----------
    function colocarFoto(doc, L, idx, s, nomePost) {
        var left = AX(idx, 0), top = AY(0);
        if (!s.foto) {
            // sem foto ou imagem que depende de IA: quadro verde neon do tamanho da prancheta
            var q = L.images.pathItems.rectangle(top, left, W, H);
            q.stroked = false; q.filled = true; q.fillColor = rgb('neon');
            q.name = (s.foto_ia ? 'IMAGEM IA - PENDENTE: ' : 'SEM FOTO: ') + (s.foto_nota || nomePost);
            rel.avisos.push(nomePost + ' slide ' + (idx + 1) + ': ' + (s.foto_ia ? 'imagem com IA pendente (quadro verde)' : 'sem foto (quadro verde)') + (s.foto_nota ? ' - ' + s.foto_nota : ''));
            return;
        }
        var g = L.images.groupItems.add(); g.name = 'Fotografia original';
        var pi = g.placedItems.add(); pi.file = new File(s.foto);
        var iw = pi.width, ih = pi.height, e = s.enquadramento || {};
        var escala, x, y;
        if (e.largura) {            // enquadramento absoluto aprendido de um final: frações da prancheta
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
    // Marcação: *trecho* = destaque (fonte/cor de destaque). \n = quebra de linha dentro do mesmo texto.
    function parseMarcacao(txt) {
        var limpo = '', faixas = [], dentro = false, ini = 0, i, ch;
        txt = String(txt).replace(/\r\n/g, '\n').replace(/\n/g, '\r');
        for (i = 0; i < txt.length; i++) {
            ch = txt.charAt(i);
            if (ch === '*') { if (dentro) faixas.push([ini, limpo.length]); else ini = limpo.length; dentro = !dentro; }
            else limpo += ch;
        }
        return { texto: limpo, faixas: faixas };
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
        // conferir se a fonte foi mesmo aplicada (o Illustrator pode cair em Myriad sem avisar)
        // caractere sem glifo na fonte cai em Myriad sem avisar (ex.: a Classy Vogue não tem letras acentuadas)
        try {
            var nb = nomeFonte(t.fonte || 'light'), nd = nomeFonte(t.destaque || 'bold'), ruins = '';
            for (var q = 0; q < tf.characters.length; q++) {
                var real = tf.characters[q].characterAttributes.textFont.name, chq = tf.characters[q].contents;
                if (real !== nb && real !== nd && chq !== '\r' && chq !== ' ' && ruins.indexOf(chq) < 0) ruins += chq;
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
        var txs = b.textos || [], topoTinta = null, baseTinta = null;
        for (i = 0; i < txs.length; i++) {
            var t = txs[i], c = criarTexto(L, t), tf = c.tf, tb = tinta(tf);
            var esp = (i === 0) ? 0 : ((t.espaco !== undefined) ? t.espaco : PAD.espaco_tinta);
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
            var tb3 = tinta(tf), alt = tb3[1] - tb3[3];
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
        if (!itens.length) return;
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
        var alvo = g ? g : itens[0], gb = alvo.geometricBounds, esq = gb[0] - AX(idx, 0), dir = gb[2] - AX(idx, 0);
        if (esq < 60 || dir > W - 60) rel.avisos.push(nomePost + ' slide ' + (idx + 1) + ': bloco "' + (alvo.name || '') + '" passa da margem lateral (esq=' + Math.round(esq) + ', dir=' + Math.round(dir) + ')');
        if (topoFinal + alturaBloco > 1225) rel.avisos.push(nomePost + ' slide ' + (idx + 1) + ': bloco "' + (alvo.name || '') + '" invade a faixa da logo (base=' + Math.round(topoFinal + alturaBloco) + ')');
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
        } else { rel.avisos.push('elemento desconhecido: ' + e.tipo); return; }
        if (e.opacidade !== undefined) it.opacity = e.opacidade;
        it.name = e.nome || e.tipo;
    }

    // ---------- logo ----------
    function logo(doc, L, idx, caminho, cfg) {
        if (cfg === false || !caminho) return;
        cfg = cfg || {};
        var pi = L['Logo oficial'].placedItems.add(); pi.file = new File(caminho);
        var lw = cfg.largura || PAD.logo_largura, k = lw / pi.width;
        pi.width = lw; pi.height = pi.height * k;
        var topo = (cfg.y !== undefined) ? cfg.y : ((cfg.posicao === 'topo') ? PAD.logo_topo_topo : PAD.logo_topo_base);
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
            var logoArq = (post.logo !== undefined) ? post.logo : lote.logo;
            for (i = 0; i < n; i++) {
                var s = post.slides[i], j;
                colocarFoto(doc, L, i, s, nomePost);
                gradientes(doc, L, i, s, n);
                for (j = 0; j < (s.elementos || []).length; j++) elemento(doc, L, i, s.elementos[j]);
                for (j = 0; j < (s.blocos || []).length; j++) bloco(doc, L, i, s.blocos[j], nomePost);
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
