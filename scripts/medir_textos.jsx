// medir_textos.jsx - mede a "tinta" real (contorno dos glifos) de cada texto de um .ai final.
// Serve para aprender com os finais corrigidos: posição, tamanho e espaçamento óptico entre linhas.
// Uso: $.global.MEDIR = { arquivos: ['C:/.../post 01.ai', ...], saida: 'C:/.../medidas.txt' }; $.evalFile(este arquivo)
// Somente leitura: fecha SEM salvar os documentos que ele mesmo abriu.
(function () {
    var cfg = $.global.MEDIR || {}, out = [];
    function r(n) { return Math.round(n * 10) / 10; }
    function paradas(pi) {     // opacidade de cada parada do gradiente (o designer costuma clarear por aqui)
        try {
            if (!pi.filled || pi.fillColor.typename !== 'GradientColor') return '';
            var st = pi.fillColor.gradient.gradientStops, s = [];
            for (var q = 0; q < st.length; q++) s.push(r(st[q].rampPoint) + '%:' + r(st[q].opacity));
            return ' gradiente[' + s.join(' ') + ']';
        } catch (e) { return ''; }
    }
    function pranchetaDe(doc, b) {
        var cx = (b[0] + b[2]) / 2, cy = (b[1] + b[3]) / 2;
        for (var i = 0; i < doc.artboards.length; i++) { var a = doc.artboards[i].artboardRect; if (cx >= a[0] && cx <= a[2] && cy <= a[1] && cy >= a[3]) return i; }
        return 0;
    }
    var antigo = app.userInteractionLevel;
    app.userInteractionLevel = UserInteractionLevel.DONTDISPLAYALERTS;
    for (var k = 0; k < cfg.arquivos.length; k++) {
        var doc = null;
        try {
            var f = new File(cfg.arquivos[k]);
            doc = app.open(f);
            out.push('== ' + f.fsName);
            var n = doc.textFrames.length, lista = [];
            for (var i = 0; i < n; i++) lista.push(doc.textFrames[i]);
            for (var j = 0; j < lista.length; j++) {
                var tf = lista[j], fonte = '?', tam = 0;
                var ent = '';
                try { fonte = tf.characters[0].characterAttributes.textFont.name; tam = tf.characters[0].characterAttributes.size; } catch (e) { }
                try {     // entrelinha de cada linha (parágrafo) e tamanho dela: mostra a regra "entrelinha = tamanho"
                    var ls = [];
                    for (var pq = 0; pq < tf.paragraphs.length; pq++) {
                        var pc = tf.paragraphs[pq].characters[0].characterAttributes;
                        ls.push(r(pc.size) + '/' + (pc.autoLeading ? 'auto' : r(pc.leading)));
                    }
                    ent = ' linhas(tam/entrelinha)=' + ls.join(' ');
                } catch (e4) { }
                var b;
                try { var d = tf.duplicate(); var g = d.createOutline(); b = g.geometricBounds; g.remove(); } catch (e2) { b = tf.geometricBounds; }
                var ai = pranchetaDe(doc, b), a = doc.artboards[ai].artboardRect;
                out.push('  P' + (ai + 1) + ' "' + tf.contents.replace(/\r/g, '|') + '" ' + fonte + ' ' + r(tam) + 'pt  tinta: esq=' + r(b[0] - a[0]) + ' topo=' + r(a[1] - b[1]) + ' dir=' + r(b[2] - a[0]) + ' base=' + r(a[1] - b[3]) + ' (w=' + r(b[2] - b[0]) + ' h=' + r(b[1] - b[3]) + ')' + ent + (function () { try { return ' base1=' + r(a[1] - tf.anchor[1]); } catch (e5) { return ''; } })());
            }
            for (var p = 0; p < doc.pathItems.length; p++) {
                var pi = doc.pathItems[p];
                if (pi.layer.name === 'guides' || pi.clipping) continue;
                var pb = pi.geometricBounds, pa = doc.artboards[pranchetaDe(doc, pb)].artboardRect;
                out.push('  forma "' + pi.name + '" camada=' + pi.layer.name + ' esq=' + r(pb[0] - pa[0]) + ' topo=' + r(pa[1] - pb[1]) + ' w=' + r(pb[2] - pb[0]) + ' h=' + r(pb[1] - pb[3]) + ' op=' + r(pi.opacity) + (pi.stroked ? ' traço=' + r(pi.strokeWidth) : '') + paradas(pi));
            }
        } catch (e) { out.push('  ERRO: ' + e); }
        try { if (doc) doc.close(SaveOptions.DONOTSAVECHANGES); } catch (e3) { }
    }
    app.userInteractionLevel = antigo;
    var o = new File(cfg.saida); o.encoding = 'UTF-8'; o.open('w'); o.write(out.join('\n')); o.close();
    $.global.MEDIR_RESULT = 'OK ' + out.length + ' linhas';
})();
