#!/usr/bin/env python3
# Gera UMA imagem com IA pelo Codex do computador, com o login do ChatGPT (limites do plano) - versao macOS
# (porta do gerar_imagem.ps1, mesmo pedido, mesmo registro .ia.txt). Nunca usa API key: OPENAI_API_KEY,
# OPENAI_BASE_URL e CODEX_API_KEY sao retiradas do processo do Codex.
#
# Verificar a conexao (obrigatorio antes da primeira imagem de cada lote; nao gasta creditos):
#   python3 scripts/gerar_imagem.py --verificar
# Gerar:
#   python3 scripts/gerar_imagem.py --prompt-arquivo "<temp>/prompt post NN.txt" \
#       --referencias "<guia>;<produto>;<cenario>" --proporcao 9:16 --tamanho 1080x1920 \
#       --saida "<pasta do post>/assets/<Produto> EXTENDED IA.png"
# Codigo de saida: 0 = ok, 2 = verificacao falhou (nao gerar), 3 = geracao falhou.
import argparse, glob, json, os, re, shutil, subprocess, sys, tempfile, time, uuid
from datetime import datetime

CODEX_DIR = os.path.expanduser("~/.codex")
CANDIDATOS = [
    "/Applications/ChatGPT.app/Contents/Resources/codex-cli/bin/codex",   # Codex embutido no app ChatGPT
    "/Applications/Codex.app/Contents/Resources/codex",
    os.path.expanduser("~/Applications/ChatGPT.app/Contents/Resources/codex-cli/bin/codex"),
]


def achar_codex():
    for c in CANDIDATOS:
        if os.path.isfile(c) and os.access(c, os.X_OK):
            return c, ("app ChatGPT" if "ChatGPT.app" in c else "app Codex")
    c = shutil.which("codex")
    return (c, "codex no PATH") if c else (None, "")


def env_limpo():
    e = dict(os.environ)
    for v in ("OPENAI_API_KEY", "OPENAI_BASE_URL", "CODEX_API_KEY"):
        e.pop(v, None)
    return e


def rodar(args, entrada=None, segundos=30, cwd=None):
    try:
        r = subprocess.run(args, input=(entrada.encode("utf-8") if entrada else None), capture_output=True,
                           timeout=segundos, cwd=cwd, env=env_limpo())
        return True, r.returncode, r.stdout.decode("utf-8", "replace"), r.stderr.decode("utf-8", "replace")
    except subprocess.TimeoutExpired as e:
        return False, -1, (e.stdout or b"").decode("utf-8", "replace"), (e.stderr or b"").decode("utf-8", "replace")


def dimensoes(arq):
    ok, cod, out, _ = rodar(["sips", "-g", "pixelWidth", "-g", "pixelHeight", arq])
    w = re.search(r"pixelWidth:\s*(\d+)", out); h = re.search(r"pixelHeight:\s*(\d+)", out)
    return (int(w.group(1)), int(h.group(1))) if w and h else (0, 0)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--verificar", action="store_true")
    ap.add_argument("--prompt", default="")
    ap.add_argument("--prompt-arquivo", default="")
    ap.add_argument("--referencias", action="append", default=[])
    ap.add_argument("--saida", default="")
    ap.add_argument("--modelo", default="gpt-6.1-terra")   # 2026-12-07: modelo economico, so repassa ao gerador
    ap.add_argument("--esforco", default="low")
    ap.add_argument("--lado-max-ref", type=int, default=2048)
    ap.add_argument("--anexar-no-modelo", action="store_true")
    ap.add_argument("--proporcao", default="4:5")
    ap.add_argument("--tamanho", default="")
    ap.add_argument("--tempo-maximo", type=int, default=480)
    ap.add_argument("--sobrescrever", action="store_true")
    a = ap.parse_args()

    # ---------- 1. Verificacao ----------
    falhas, avisos, linhas = [], [], []
    exe, origem = achar_codex()
    if not exe:
        falhas.append("Codex nao encontrado (app ChatGPT/Codex sem o codex-cli e 'codex' fora do PATH).")
    else:
        linhas.append(f"Codex: {origem} ({exe})")
        ok, cod, out, err = rodar([exe, "--version"])
        if not ok or cod != 0:
            falhas.append("O Codex nao respondeu a '--version'.")
        else:
            linhas.append("Versao: " + out.strip())
        ok, cod, out, err = rodar([exe, "login", "status"])
        txt = (out + " " + err).strip()
        if "ChatGPT" in txt:
            linhas.append("Login: ChatGPT (plano)")
        elif re.search(r"(?i)api key", txt):
            falhas.append("O Codex esta logado com API key, nao com o plano do ChatGPT. Abrir o ChatGPT/Codex e entrar com a conta.")
        else:
            falhas.append(f"Login do Codex nao confirmado como ChatGPT: '{txt}'. Abrir o ChatGPT/Codex e entrar na conta.")
        cache = os.path.join(CODEX_DIR, "models_cache.json")
        if os.path.isfile(cache):
            if re.search(r'"slug"\s*:\s*"' + re.escape(a.modelo) + '"', open(cache, encoding="utf-8", errors="replace").read()):
                linhas.append(f"Modelo: {a.modelo} disponivel")
            else:
                falhas.append(f"Modelo '{a.modelo}' nao aparece em models_cache.json. Conferir o nome do modelo atual no app.")
        else:
            avisos.append(f"models_cache.json nao encontrado; nao deu para conferir o modelo '{a.modelo}'.")
        if os.path.isfile(os.path.join(CODEX_DIR, "skills", ".system", "imagegen", "SKILL.md")):
            linhas.append("Ferramenta de imagem: imagegen presente")
        else:
            avisos.append("Habilidade 'imagegen' nao encontrada em ~/.codex/skills/.system; a ferramenta de imagem pode ter mudado de lugar.")
        if os.environ.get("OPENAI_API_KEY"):
            avisos.append("Existe OPENAI_API_KEY no ambiente; ela e ignorada (a geracao usa so o plano).")
    print("VERIFICACAO")
    for x in linhas: print("  OK    " + x)
    for x in avisos: print("  AVISO " + x)
    for x in falhas: print("  FALHA " + x)
    if falhas:
        print("STATUS: FALHA NA VERIFICACAO - nao gerar imagens; deixar o quadro verde e avisar o usuario.")
        sys.exit(2)
    if a.verificar:
        print("STATUS: OK - conexao pronta para gerar.")
        sys.exit(0)

    # ---------- 2. Entradas ----------
    prompt = open(a.prompt_arquivo, encoding="utf-8-sig").read() if a.prompt_arquivo else a.prompt
    if not prompt.strip():
        print("STATUS: FALHA - prompt vazio (--prompt ou --prompt-arquivo)."); sys.exit(3)
    if not a.saida:
        print("STATUS: FALHA - falta --saida."); sys.exit(3)
    if os.path.exists(a.saida) and not a.sobrescrever:
        print(f"STATUS: FALHA - ja existe: {a.saida} (apagar ou usar --sobrescrever)."); sys.exit(3)
    refs = [p.strip() for r in a.referencias for p in r.split(";") if p.strip()]
    for r in refs:
        if not os.path.isfile(r):
            print(f"STATUS: FALHA - referencia nao encontrada: {r}"); sys.exit(3)

    trabalho = os.path.realpath(tempfile.mkdtemp(prefix="conteudos-ia-"))
    caminhos, lista, arg_refs = [], "", []
    for n, r in enumerate(refs, 1):
        ext = os.path.splitext(r)[1].lower()
        if ext in (".heic", ".heif", ".webp", ".tif", ".tiff"):
            ext = ".png"
        nome = f"referencia_{n}{ext}"
        dest = os.path.join(trabalho, nome)
        if ext == os.path.splitext(r)[1].lower():
            shutil.copyfile(r, dest)
        else:
            rodar(["sips", "-s", "format", "png", r, "--out", dest], segundos=60)
        w, h = dimensoes(dest)
        if max(w, h) > a.lado_max_ref:   # referencia grande: menos tokens, mesma informacao
            rodar(["sips", "-Z", str(a.lado_max_ref), dest], segundos=60)
        if a.anexar_no_modelo:
            arg_refs += ["-i", dest]
        caminhos.append(dest)
        lista += f"- imagem {n} = {nome}\n"

    refs_js = ", ".join(json.dumps(c) for c in caminhos)
    pedido = ("Gere UMA imagem com a ferramenta nativa de geracao de imagem do Codex. Faca isso numa UNICA chamada exec, sem ler arquivos, "
              "sem abrir o SKILL.md da imagegen, sem listar pastas e sem copiar o resultado (o script recolhe a imagem sozinho):\n"
              f"  await tools.image_gen__imagegen({{referenced_image_paths: [{refs_js}], transparent_background: false, prompt: <PROMPT>}})\n"
              "<PROMPT> = o texto de 'Formato' + 'PEDIDO' abaixo, repassado como esta (pode traduzir para ingles; nao resuma, nao acrescente nem tire instrucoes). "
              "Depois da chamada, responda apenas: OK.\n\n"
              "Nao escreva codigo, nao use script, nao use API key, nao peca confirmacao e nao faca perguntas.\n"
              f"Formato: vertical, proporcao {a.proporcao}, fotografia realista em alta qualidade. Sem texto, sem logotipo, sem marca d'agua, a menos que o pedido diga o contrario.\n")
    if caminhos:
        pedido += (f"\nForam anexadas {len(caminhos)} imagem(ns) de referencia, nesta ordem:\n{lista}"
                   "Essas imagens vao para o gerador em referenced_image_paths, na mesma ordem; o pedido diz o papel de cada uma.\n")
    pedido += f"\nPEDIDO:\n{prompt.strip()}\n\n"

    # ---------- 3. Geracao ----------
    inicio = time.time(); inicio_dt = datetime.now()
    args = [exe, "exec"] + arg_refs + ["-m", a.modelo, "-c", f"model_reasoning_effort={a.esforco}", "-s", "workspace-write",
                                       "--skip-git-repo-check", "-C", trabalho, "-o", os.path.join(trabalho, "resposta.txt"), "-"]
    terminou, cod, out, err = rodar(args, entrada=pedido, segundos=a.tempo_maximo, cwd=trabalho)
    segundos = int(time.time() - inicio)

    imagem = os.path.join(trabalho, "imagem.png")
    # sessao do PROPRIO job (cwd = pasta de trabalho): nao pega imagem de outra geracao simultanea
    log, sessao = None, ""
    for c in glob.glob(os.path.join(CODEX_DIR, "sessions", "*", "*", "*", "rollout-*.jsonl")):
        if os.path.getmtime(c) < inicio - 5:
            continue
        try:
            meta = json.loads(open(c, encoding="utf-8").readline()).get("payload", {})
            if meta.get("cwd") and os.path.realpath(meta["cwd"]).rstrip("/") == trabalho.rstrip("/"):
                log, sessao = c, meta.get("id", ""); break
        except Exception:
            pass
    if not os.path.isfile(imagem):
        pasta_imgs = os.path.join(CODEX_DIR, "generated_images")
        if sessao and os.path.isdir(os.path.join(pasta_imgs, sessao)):
            pasta_imgs = os.path.join(pasta_imgs, sessao)
        novos = [p for p in glob.glob(os.path.join(pasta_imgs, "**", "*.png"), recursive=True) if os.path.getmtime(p) >= inicio - 5]
        if novos:
            shutil.copyfile(max(novos, key=os.path.getmtime), imagem)
    if not os.path.isfile(imagem):
        motivo = f"tempo esgotado ({a.tempo_maximo} s)" if not terminou else f"o Codex terminou (codigo {cod}) sem gerar imagem"
        fim = (out + "\n" + err).strip()[-1200:]
        m = re.search(r"(?i)usage limit[^\n]*?(try again at [0-9: ]+(AM|PM)?)", fim)
        if m:
            motivo = f"LIMITE DO PLANO DO CHATGPT atingido ({m.group(1)}) - parar as geracoes, deixar quadro verde e gerar depois que a janela renovar"
        print(f"STATUS: FALHA - {motivo}\nPASTA DE TRABALHO: {trabalho}\nFIM DA SAIDA DO CODEX:\n{fim}")
        sys.exit(3)

    larg, alt = dimensoes(imagem)
    kb = os.path.getsize(imagem) // 1024
    if kb < 80 or larg < 700:
        print(f"STATUS: FALHA - imagem gerada pequena demais ({larg}x{alt}, {kb} KB). PASTA DE TRABALHO: {trabalho}"); sys.exit(3)

    original = f"{larg}x{alt}"
    m = re.match(r"^(\d+)x(\d+)$", a.tamanho)
    if m:
        tw, th = int(m.group(1)), int(m.group(2))
        if abs(larg / alt - tw / th) > 0.02:
            print(f"AVISO: a imagem saiu {larg}x{alt}, proporcao diferente de {a.tamanho}; nao foi ampliada.")
        elif (larg, alt) != (tw, th):
            rodar(["sips", "-z", str(th), str(tw), imagem], segundos=60)   # sips -z = altura largura
            larg, alt = dimensoes(imagem); kb = os.path.getsize(imagem) // 1024

    os.makedirs(os.path.dirname(os.path.abspath(a.saida)), exist_ok=True)
    shutil.copyfile(imagem, a.saida)

    # ---------- 4. Registro ----------
    chamadas, tokens = [], ""
    if log:
        try:
            for linha in open(log, encoding="utf-8", errors="replace"):
                if len(linha) < 200000 and "image_gen__imagegen" in linha and '"custom_tool_call"' in linha:
                    try: chamadas.append(json.loads(linha)["payload"]["input"])
                    except Exception: pass
                if len(linha) < 20000 and '"token_count"' in linha and '"total_token_usage"' in linha:
                    try:
                        u = json.loads(linha)["payload"]["info"]["total_token_usage"]
                        tokens = f"entrada {u.get('input_tokens')} (cache {u.get('cached_input_tokens')}), saida {u.get('output_tokens')}"
                    except Exception: pass
        except Exception:
            pass
    registro = os.path.splitext(a.saida)[0] + ".ia.txt"
    txt = ("IMAGEM GERADA COM IA\n"
           f"Data: {inicio_dt:%Y-%m-%d %H:%M}  |  Modelo: {a.modelo} ({a.esforco})  |  Tokens: {tokens}  |  {origem} (macOS)  |  {larg}x{alt} (gerador: {original})  |  {segundos} s\n"
           f"Arquivo: {a.saida}\n\nREFERENCIAS:\n" + ("\n".join("- " + r for r in refs) if refs else "(nenhuma)") +
           f"\n\nPEDIDO (prompt da skill):\n{prompt.strip()}\n\nPROMPT ENVIADO AO GERADOR DE IMAGEM PELO MODELO:\n" +
           ("\n---\n".join(chamadas) if chamadas else "(nao foi possivel ler do registro do Codex)") +
           "\n\nREVISAO HUMANA: (aprovada / trocada - por que)\n")
    open(registro, "w", encoding="utf-8").write(txt)
    shutil.rmtree(trabalho, ignore_errors=True)
    print(f"STATUS: OK\nARQUIVO: {a.saida}\nDIMENSOES: {larg}x{alt} ({kb} KB)\nTEMPO: {segundos} s  |  chamadas ao gerador: {len(chamadas)}  |  tokens: {tokens}\nREGISTRO: {registro}")


if __name__ == "__main__":
    main()
