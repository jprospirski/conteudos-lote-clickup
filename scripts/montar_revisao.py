#!/usr/bin/env python3
# Monta UMA pagina de revisao (revisao.html) para um ou mais lotes/clientes - versao multiplataforma (macOS e Windows).
# Mesmo config e mesmo modelo (revisao_modelo.html) do montar_revisao.ps1.
# Aceita config gravado em outro computador: caminhos G:/Meu Drive/... e C:/Users/.../lotes/... sao traduzidos
# para a raiz do Drive local e, se o JSON do lote nao existir, ele e procurado pelo nome em <pasta do config>/lotes/.
# Uso:
#   python3 scripts/montar_revisao.py --config "<...>/revisao.json" [--saida "<pasta onde gravar revisao.html>"]
import argparse, glob, json, os, re, sys, unicodedata
from datetime import datetime


AQUI = os.path.dirname(os.path.abspath(__file__))


def nfc(s):
    return unicodedata.normalize("NFC", s)


def chave(s):
    s = unicodedata.normalize("NFD", s)
    s = "".join(c for c in s if not unicodedata.combining(c))
    return s.strip().lower()


def raiz_drive():
    if os.name == "nt":
        return "G:/Meu Drive"
    cands = [d for d in glob.glob(os.path.expanduser("~/Library/CloudStorage/GoogleDrive-*/Meu Drive"))
             if not re.search(r"\(\d", d)]
    return cands[0] if cands else None


def resolver(caminho):
    """Traduz um caminho gravado em outro sistema para um caminho que existe aqui (ou None)."""
    if not caminho:
        return None
    c = caminho.replace("\\", "/")
    if os.path.exists(c):
        return c
    m = re.match(r"^[A-Za-z]:/Meu Drive/(.*)$", c) or re.match(r"^.*?/Meu Drive/(.*)$", c)
    if not m:
        return None
    raiz = raiz_drive()
    if not raiz:
        return None
    atual = raiz
    for parte in m.group(1).split("/"):
        if not parte:
            continue
        prox = os.path.join(atual, parte)
        if not os.path.exists(prox):
            try:
                achou = [n for n in os.listdir(atual) if chave(n) == chave(parte)]
            except OSError:
                return None
            if not achou:
                return None
            prox = os.path.join(atual, achou[0])
        atual = prox
    return atual


def url(caminho):
    p = os.path.abspath(caminho).replace("\\", "/")
    if not p.startswith("/"):
        p = "/" + p
    return "file://" + p


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--config", required=True)
    ap.add_argument("--saida", default="")
    a = ap.parse_args()
    cfg_path = os.path.abspath(a.config)
    cfg_dir = os.path.dirname(cfg_path)
    with open(cfg_path, encoding="utf-8-sig") as f:
        cfg = json.load(f)

    lotes, total, avisos = [], 0, []
    for l in cfg["lotes"]:
        info = {}
        jl = resolver(l.get("json", ""))
        if not jl and l.get("json"):
            nome = os.path.basename(l["json"].replace("\\", "/"))
            for d in (os.path.join(cfg_dir, "lotes"), cfg_dir, os.path.join(AQUI, "..", "lotes")):
                cand = [os.path.join(d, n) for n in (os.listdir(d) if os.path.isdir(d) else []) if nfc(n) == nfc(nome)]
                if cand:
                    jl = cand[0]
                    break
        if jl:
            with open(jl, encoding="utf-8-sig") as f:
                for p in json.load(f).get("posts", []):
                    info[str(p.get("numero"))] = p
        else:
            avisos.append(f"{l.get('titulo')}: JSON do lote nao encontrado ({l.get('json')})")

        pasta = resolver(l.get("pasta", ""))
        if not pasta:
            avisos.append(f"{l.get('titulo')}: pasta de previas nao encontrada ({l.get('pasta')})")
            continue
        grupos = {}
        for n in os.listdir(pasta):
            m = re.match(r"^post(\d+)_(\d+)\.jpg$", n)
            if m:
                grupos.setdefault(m.group(1), []).append((int(m.group(2)), n))
        posts = []
        for num in sorted(grupos, key=int):
            slides = [n for _, n in sorted(grupos[num])]
            p = info.get(num) or {}
            refs = []
            ps = resolver(p.get("pasta_saida", ""))
            if ps and os.path.isdir(os.path.join(ps, "assets")):
                ass = os.path.join(ps, "assets")
                refs = [url(os.path.join(ass, n)) for n in sorted(os.listdir(ass)) if chave(n).startswith("referencia")]
            np_ = (l.get("notas_posts") or {}).get(num) or []
            posts.append({"numero": num, "titulo": str(p.get("titulo", "")), "id": str(p.get("clickup_id", "")),
                          "slides": slides, "refs": refs, "notas": list(np_),
                          "aprovado": num in [str(x) for x in (l.get("aprovados") or [])]})
            total += len(slides)
        lotes.append({"titulo": l.get("titulo", ""), "card": l.get("card", ""), "base": url(pasta),
                      "notas": [x for x in (l.get("notas") or []) if x], "posts": posts})

    for x in avisos:
        print("AVISO: " + x)
    if total == 0:
        print("STATUS: FALHA - nenhuma previa encontrada")
        sys.exit(2)
    dados = {"titulo": cfg.get("titulo", ""), "gerado": datetime.now().strftime("%Y-%m-%d %H:%M"), "lotes": lotes}
    js = json.dumps(dados, ensure_ascii=False, separators=(",", ":")).replace("</", "<\\/")
    with open(os.path.join(AQUI, "revisao_modelo.html"), encoding="utf-8") as f:
        modelo = f.read()
    i, fim = modelo.index("/*DADOS*/"), modelo.index("/*FIM*/")
    saida_dir = a.saida or resolver(cfg.get("saida", "")) or cfg_dir
    os.makedirs(saida_dir, exist_ok=True)
    saida = os.path.join(saida_dir, "revisao.html")
    with open(saida, "w", encoding="utf-8") as f:
        f.write(modelo[:i] + js + modelo[fim + 7:])
    print(f"STATUS: OK | lotes: {len(lotes)} | artes: {total} | {saida}")


if __name__ == "__main__":
    main()
