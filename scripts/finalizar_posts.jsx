// finalizar_posts.jsx - fecha os posts aprovados pelo usuario: religa as fotos para a pasta assets,
// salva o editavel final como "post NN.ai" e exporta um PNG 1080x1350 por prancheta (pelo Illustrator).
// Uso (via finalizar_posts.ps1): $.global.FINALIZAR_AUTO = { json: 'C:/.../finalizar.json' }; $.evalFile(este arquivo)
// JSON: { "posts": [ { "numero": "01", "origem": ".../post 01 v5 (ajustes).ai", "destino": ".../post 01.ai", "assets": ".../assets" } ] }
// Nao apaga nada: a limpeza das versoes antigas e feita depois, fora daqui, com o resultado conferido.
// Resultado em $.global.FINALIZAR_AUTO_RESULT (texto).
(function () {
    var VERSAO = '1.0';
    var AUTO = $.global.FINALIZAR_AUTO || {};
    var rel = { ok: [], avisos: [], erros: [] };

    function lerJSON(caminho) {
        var f = new File(caminho); f.encoding = 'UTF-8';
        if (!f.open('r')) throw new Error('não abriu o JSON: ' + caminho);
        var t = f.read(); f.close();
        if (t.charCodeAt(0) === 0xFEFF) t = t.substr(1);
        return eval('(' + t + ')');
    }
    function igual(a, b) { return Math.abs(a - b) <= 0.5; }

    function finalizar(p) {
        var nome = 'Post ' + p.numero;
        var origem = new File(p.origem), destino = new File(p.destino), assets = new Folder(p.assets);
        if (!origem.exists) { rel.erros.push(nome + ': origem não existe: ' + p.origem); return; }
        if (!assets.exists) { rel.erros.push(nome + ': pasta assets não existe: ' + p.assets); return; }
        if (destino.exists && destino.fsName !== origem.fsName) { rel.erros.push(nome + ': o destino já existe: ' + destino.fsName); return; }
        var doc = null, i;
        try {
            doc = app.open(origem);
            var religadas = 0;
            for (i = 0; i < doc.placedItems.length; i++) {
                var it = doc.placedItems[i], f = null;
                try { f = it.file; } catch (e0) { throw new Error('vínculo quebrado no item "' + it.name + '"'); }
                if (f.parent.fsName === assets.fsName) continue;
                var alvo = new File(assets.fsName + '/' + File.decode(f.name));
                if (!alvo.exists) throw new Error('a foto não está em assets: ' + File.decode(f.name));
                var antes = [it.left, it.top, it.width, it.height];
                it.relink(alvo);
                if (!igual(it.width, antes[2]) || !igual(it.height, antes[3])) { it.width = antes[2]; it.height = antes[3]; }
                if (!igual(it.left, antes[0]) || !igual(it.top, antes[1])) { it.left = antes[0]; it.top = antes[1]; }
                if (!igual(it.left, antes[0]) || !igual(it.top, antes[1]) || !igual(it.width, antes[2]) || !igual(it.height, antes[3]))
                    rel.avisos.push(nome + ': a foto ' + File.decode(f.name) + ' mudou de posição ou tamanho ao religar - conferir');
                religadas++;
            }
            app.redraw();
            var so = new IllustratorSaveOptions();
            so.pdfCompatible = false; so.compressed = true; so.embedLinkedFiles = false;
            doc.saveAs(destino, so);
            var pasta = destino.parent.fsName, n = doc.artboards.length, pngs = [];
            var base = File.decode(destino.name).replace(/\.ai$/i, '');
            for (i = 0; i < n; i++) {
                doc.artboards.setActiveArtboardIndex(i);
                var o = new ExportOptionsPNG24();
                o.artBoardClipping = true; o.antiAliasing = true; o.transparency = false; o.horizontalScale = 100; o.verticalScale = 100;
                // o Illustrator troca espaço por hífen no nome exportado: exporta com nome simples e renomeia
                var tmp = new File(pasta + '/_exp_' + p.numero + '_' + (i + 1) + '.png');
                doc.exportFile(tmp, ExportType.PNG24, o);
                var fim = (n > 1) ? (base + '_' + doc.artboards[i].name + '.png') : (base + '.png');
                var jaTem = new File(pasta + '/' + fim); if (jaTem.exists) jaTem.remove();
                tmp = new File(pasta + '/_exp_' + p.numero + '_' + (i + 1) + '.png');
                if (!tmp.exists) throw new Error('PNG não exportado (prancheta ' + (i + 1) + ')');
                if (!tmp.rename(fim)) throw new Error('não renomeou o PNG para ' + fim);
                pngs.push(fim);
            }
            doc.close(SaveOptions.DONOTSAVECHANGES); doc = null;
            rel.ok.push(nome + ': ' + destino.fsName + ' | fotos religadas para assets: ' + religadas + ' | PNG: ' + pngs.join('; '));
        } catch (e) {
            rel.erros.push(nome + ': ' + e + (e.line ? ' (linha ' + e.line + ')' : ''));
            try { if (doc) doc.close(SaveOptions.DONOTSAVECHANGES); } catch (e2) { }
        }
    }

    var antigo = app.userInteractionLevel, saida = [];
    try {
        app.userInteractionLevel = UserInteractionLevel.DONTDISPLAYALERTS;
        var lote = lerJSON(AUTO.json);
        for (var k = 0; k < lote.posts.length; k++) finalizar(lote.posts[k]);
    } catch (e) { rel.erros.push('GERAL: ' + e + (e.line ? ' (linha ' + e.line + ')' : '')); }
    app.userInteractionLevel = antigo;

    saida.push('STATUS: ' + (rel.erros.length ? (rel.ok.length ? 'PARCIAL' : 'ERRO') : (rel.ok.length ? 'OK' : 'NADA A FAZER')) + '  (finalizador v' + VERSAO + ')');
    function sec(t, l) { if (l.length) { saida.push(''); saida.push(t); for (var i = 0; i < l.length; i++) saida.push('  ' + l[i]); } }
    sec('FINALIZADOS', rel.ok); sec('AVISOS', rel.avisos); sec('ERROS', rel.erros);
    $.global.FINALIZAR_AUTO_RESULT = saida.join('\n');
})();
