// inspecionar_ai.jsx - leitura (somente leitura) da estrutura de um .ai de conteúdo.
// Uso: $.global.INSP = { arquivo: 'C:/.../post 01.ai', saida: 'C:/.../dump.txt' }; $.evalFile(este arquivo)
// Abre sem alertas, escreve o inventário em texto e fecha SEM salvar (só o documento que ele mesmo abriu).
(function () {
    var cfg = $.global.INSP || {};
    var out = [];
    function p(s) { out.push(s); }
    function r(n) { return Math.round(n * 100) / 100; }
    function cor(c) {
        if (!c) return 'null';
        var t = c.typename;
        if (t === 'RGBColor') return 'RGB(' + r(c.red) + ',' + r(c.green) + ',' + r(c.blue) + ')';
        if (t === 'CMYKColor') return 'CMYK(' + r(c.cyan) + ',' + r(c.magenta) + ',' + r(c.yellow) + ',' + r(c.black) + ')';
        if (t === 'GrayColor') return 'GRAY(' + r(c.gray) + ')';
        if (t === 'NoColor') return 'NONE';
        if (t === 'SpotColor') return 'SPOT(' + c.spot.name + ')';
        if (t === 'GradientColor') {
            var g = c.gradient, s = 'GRAD[' + g.name + ' tipo=' + g.type + ' ang=' + r(c.angle) + ' origem=' + r(c.origin[0]) + ',' + r(c.origin[1]) + ' len=' + r(c.length) + ' hilite=' + r(c.hiliteAngle) + '/' + r(c.hiliteLength);
            try { var m = c.matrix; s += ' matriz=' + r(m.mValueA) + ',' + r(m.mValueB) + ',' + r(m.mValueC) + ',' + r(m.mValueD) + ',' + r(m.mValueTX) + ',' + r(m.mValueTY); } catch (e) { }
            for (var i = 0; i < g.gradientStops.length; i++) {
                var st = g.gradientStops[i];
                s += ' | stop' + i + ' ramp=' + r(st.rampPoint) + ' mid=' + r(st.midPoint) + ' op=' + r(st.opacity) + ' ' + cor(st.color);
            }
            return s + ']';
        }
        return t;
    }
    function texto(tf, ind) {
        var c = tf.contents.replace(/\r/g, '\\r').replace(/\n/g, '\\n');
        p(ind + '  texto="' + c + '" tipo=' + tf.kind + ' just=' + (function () { try { return tf.paragraphs[0].paragraphAttributes.justification; } catch (e) { return '?'; } })());
        // trechos por estilo
        var chars = tf.characters, n = chars.length, ini = 0, ant = null;
        function chave(ch) {
            var a = ch.characterAttributes, f = '?';
            try { f = a.textFont.name; } catch (e) { }
            var ld = '?'; try { ld = a.autoLeading ? 'auto' : r(a.leading); } catch (e) { }
            return f + ' ' + r(a.size) + 'pt lead=' + ld + ' track=' + a.tracking + ' ' + cor(a.fillColor);
        }
        for (var i = 0; i <= n; i++) {
            var k = (i < n) ? chave(chars[i]) : null;
            if (k !== ant) {
                if (ant !== null) p(ind + '    [' + ini + '-' + i + '] "' + tf.contents.substring(ini, i).replace(/\r/g, '\\r') + '" ' + ant);
                ini = i; ant = k;
            }
        }
    }
    function item(it, ind) {
        var b = it.geometricBounds, t = it.typename;
        var s = ind + t + ' "' + it.name + '" x=' + r(b[0]) + ' y=' + r(b[1]) + ' w=' + r(b[2] - b[0]) + ' h=' + r(b[1] - b[3]) + ' op=' + r(it.opacity) + ' blend=' + it.blendingMode + (it.locked ? ' LOCK' : '') + (it.hidden ? ' HIDDEN' : '');
        if (t === 'PathItem') {
            s += (it.clipping ? ' CLIP' : '') + ' fill=' + (it.filled ? cor(it.fillColor) : 'no') + ' stroke=' + (it.stroked ? cor(it.strokeColor) + ' ' + r(it.strokeWidth) + 'pt' : 'no') + ' pts=' + it.pathPoints.length;
            p(s);
        } else if (t === 'PlacedItem') {
            var f = '?'; try { f = it.file.fsName; } catch (e) { f = '(sem arquivo)'; }
            p(s + ' LINK=' + f);
        } else if (t === 'RasterItem') {
            var f2 = ''; try { f2 = it.file.fsName; } catch (e) { f2 = '(incorporada)'; }
            p(s + ' RASTER ' + f2);
        } else if (t === 'TextFrame') {
            p(s); texto(it, ind);
        } else if (t === 'GroupItem') {
            p(s + (it.clipped ? ' CLIPPED' : '') + ' filhos=' + it.pageItems.length);
            for (var i = 0; i < it.pageItems.length; i++) if (it.pageItems[i].parent === it) item(it.pageItems[i], ind + '  ');
        } else if (t === 'SymbolItem') {
            p(s + ' SIMBOLO=' + it.symbol.name);
        } else if (t === 'CompoundPathItem') {
            var cf = ''; try { cf = ' fill=' + cor(it.pathItems[0].fillColor); } catch (e) { }
            p(s + cf + ' paths=' + it.pathItems.length);
        } else p(s);
    }
    function camada(l, ind) {
        p(ind + 'CAMADA "' + l.name + '"' + (l.locked ? ' LOCK' : '') + (l.visible ? '' : ' OCULTA') + ' itens=' + l.pageItems.length);
        var eraLock = l.locked, eraVis = l.visible;
        for (var i = 0; i < l.pageItems.length; i++) {
            try { if (l.pageItems[i].parent === l) item(l.pageItems[i], ind + '  '); } catch (e) { p(ind + '  (erro item ' + i + ': ' + e + ')'); }
        }
        for (var j = 0; j < l.layers.length; j++) camada(l.layers[j], ind + '  ');
    }
    var antigo = app.userInteractionLevel, doc = null, abriu = false;
    try {
        app.userInteractionLevel = UserInteractionLevel.DONTDISPLAYALERTS;
        var f = new File(cfg.arquivo);
        if (!f.exists) throw new Error('Arquivo não existe: ' + cfg.arquivo);
        for (var d = 0; d < app.documents.length; d++) { try { if (app.documents[d].fullName.fsName === f.fsName) doc = app.documents[d]; } catch (e) { } }
        if (!doc) { doc = app.open(f); abriu = true; }
        p('DOC ' + doc.name + ' cor=' + doc.documentColorSpace + ' unidade=' + doc.rulerUnits);
        for (var a = 0; a < doc.artboards.length; a++) {
            var ab = doc.artboards[a], rc = ab.artboardRect;
            p('PRANCHETA ' + a + ' "' + ab.name + '" x=' + r(rc[0]) + ' y=' + r(rc[1]) + ' w=' + r(rc[2] - rc[0]) + ' h=' + r(rc[1] - rc[3]));
        }
        for (var i = 0; i < doc.layers.length; i++) camada(doc.layers[i], '');
        p('SIMBOLOS: ' + (function () { var s = []; for (var i = 0; i < doc.symbols.length; i++) s.push(doc.symbols[i].name); return s.join(', '); })());
        p('GRADIENTES: ' + (function () { var s = []; for (var i = 0; i < doc.gradients.length; i++) s.push(doc.gradients[i].name); return s.join(', '); })());
    } catch (e) { p('ERRO: ' + e + (e.line ? ' linha ' + e.line : '')); }
    try { if (abriu && doc) doc.close(SaveOptions.DONOTSAVECHANGES); } catch (e) { }
    app.userInteractionLevel = antigo;
    var txt = out.join('\n');
    if (cfg.saida) { var o = new File(cfg.saida); o.encoding = 'UTF-8'; o.open('w'); o.write(txt); o.close(); }
    $.global.INSP_RESULT = cfg.saida ? ('OK ' + out.length + ' linhas') : txt;
})();
