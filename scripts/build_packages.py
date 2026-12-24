#!/usr/bin/env python3
"""Build v2.1.1 — gera pacotes SEPARADOS por navegador.

Motivo: no MV3 o Chrome rejeita a chave 'background.scripts' (erro
"'background.scripts' requires manifest version of 2 or lower") e o
Firefox não suporta 'background.service_worker'. A declaração dupla no
mesmo manifest deixava uma mensagem de erro na página chrome://extensions
(ainda que o Chrome funcionasse usando o service worker).

Saída (em download/ do repositório):
  - conta-comigo/               → pasta p/ Chromium (service_worker only)
  - conta-comigo-firefox/       → pasta p/ Firefox (event page + gecko id)
  - conta-comigo-chrome-2.1.1.zip
  - conta-comigo-firefox-2.1.1.zip
  (o zip antigo conta-comigo-extension.zip é removido)
"""
import json, os, shutil, zipfile, sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from cc_build import DL as OUT, SRC, version  # noqa: E402

FF  = os.path.join(OUT, "conta-comigo-firefox")
OLD_ZIP = os.path.join(OUT, "conta-comigo-extension.zip")
# VERSION=x.y.z por argumento; padrão = versão do manifest.json da fonte
VERSION = version()
ZIP_CHROME = os.path.join(OUT, f"conta-comigo-chrome-{VERSION}.zip")
ZIP_FF     = os.path.join(OUT, f"conta-comigo-firefox-{VERSION}.zip")
ZIP_OPERA  = os.path.join(OUT, f"conta-comigo-opera-{VERSION}.zip")

# Pastas/arquivos que vão para os zips de extensão (manifest na raiz).
INCLUDE = [
    "manifest.json", "background.js", "game.html", "popup.html",
    "newtab.html", "options.html", "icons", "css", "js", "audio", "_locales",
]
# demo.html, web/, loja/ ficam FORA do pacote de instalação das lojas.

def load_manifest(path):
    with open(path, encoding="utf-8") as f:
        return json.load(f)

def write_manifest(path, data):
    with open(path, "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, indent=2)
        f.write("\n")

def zip_dir(src_dir, zip_path, include):
    if os.path.exists(zip_path):
        os.remove(zip_path)
    with zipfile.ZipFile(zip_path, "w", zipfile.ZIP_DEFLATED) as z:
        for item in include:
            p = os.path.join(src_dir, item)
            if os.path.isfile(p):
                z.write(p, item)
            elif os.path.isdir(p):
                for root, _, files in os.walk(p):
                    for f in sorted(files):
                        fp = os.path.join(root, f)
                        arc = os.path.relpath(fp, src_dir)
                        z.write(fp, arc)
    return zip_path

def zip_opera():
    """Opera não aceita extensão que troca a página inicial: sai do pacote o
    chrome_url_overrides (e a página da nova aba). O resto é igual ao do Chrome."""
    m = load_manifest(os.path.join(SRC, "manifest.json"))
    del m["chrome_url_overrides"]
    zip_dir(SRC, ZIP_OPERA, [i for i in INCLUDE if i not in ("manifest.json", "newtab.html")])
    with zipfile.ZipFile(ZIP_OPERA, "a", zipfile.ZIP_DEFLATED) as z:
        z.writestr("manifest.json", json.dumps(m, ensure_ascii=False, indent=2) + "\n")
    print(f"[OK] Opera:    {ZIP_OPERA} ({os.path.getsize(ZIP_OPERA)//1024} KB)")

def main():
    # ---------- 1) Build CHROMIUM = pasta fonte (já com manifest corrigido)
    m = load_manifest(os.path.join(SRC, "manifest.json"))
    assert m["version"] == VERSION, f"versão da fonte: {m['version']}"
    assert "scripts" not in m["background"], "build Chromium não pode ter background.scripts"
    assert "browser_specific_settings" not in m, "build Chromium não deve ter gecko id"
    zip_dir(SRC, ZIP_CHROME, INCLUDE)
    print(f"[OK] Chromium: {ZIP_CHROME} ({os.path.getsize(ZIP_CHROME)//1024} KB)")

    # ---------- 2) Build FIREFOX = cópia + manifest event page
    if os.path.exists(FF):
        shutil.rmtree(FF)
    shutil.copytree(SRC, FF,
                    ignore=shutil.ignore_patterns("demo.html", "web", "loja"))
    mf_path = os.path.join(FF, "manifest.json")
    mf = load_manifest(mf_path)
    mf["background"] = {"scripts": ["background.js"]}          # event page MV3
    # Mínimo 128.0 (ESR): event pages do MV3 estáveis a partir do Firefox 121;
    # o CSS do jogo usa dvh e backdrop-filter (103+). O ESR 128 é a base
    # estável de longo prazo, com suporte de Firefox para Android igual.
    mf["browser_specific_settings"] = {
        "gecko": {
            "id": "conta-comigo@klivfy.com",
            "strict_min_version": "128.0",
            # Obrigatório no AMO para envios novos desde 03/11/2025:
            # declara que a extensão não coleta dados.
            "data_collection_permissions": {"required": ["none"]},
        },
        # v2.5: declara compatibilidade com o Firefox para Android (AMO)
        "gecko_android": {"strict_min_version": "128.0"},
    }
    mf.pop("service_worker", None)
    write_manifest(mf_path, mf)
    zip_dir(FF, ZIP_FF, INCLUDE)
    print(f"[OK] Firefox:  {ZIP_FF} ({os.path.getsize(ZIP_FF)//1024} KB)")

    zip_opera()

    # ---------- 3) Remove zips de versões anteriores (mantém só a atual)
    import glob as _glob
    for old in _glob.glob(os.path.join(OUT, "conta-comigo-chrome-*.zip")) + \
               _glob.glob(os.path.join(OUT, "conta-comigo-firefox-*.zip")) + \
               _glob.glob(os.path.join(OUT, "conta-comigo-opera-*.zip")) + \
               [OLD_ZIP]:
        if os.path.abspath(old) != os.path.abspath(ZIP_CHROME) and \
           os.path.abspath(old) != os.path.abspath(ZIP_FF) and \
           os.path.abspath(old) != os.path.abspath(ZIP_OPERA) and os.path.exists(old):
            os.remove(old)
            print(f"[OK] removido pacote antigo: {os.path.basename(old)}")

    # ---------- 4) Validação final
    for label, path, bg_must, top_must, must_not in [
        ("chrome",  os.path.join(SRC, "manifest.json"),
         {"service_worker"}, set(), ("scripts", "browser_specific_settings")),
        ("firefox", mf_path,
         {"scripts"}, {"browser_specific_settings"}, ("service_worker",)),
    ]:
        d = load_manifest(path)
        bg = d["background"]
        missing = (bg_must - set(bg)) | (top_must - set(d))
        leaked  = [k for k in must_not if k in d or k in bg]
        assert not missing, f"{label}: faltando {missing}"
        assert not leaked,  f"{label}: sobrando {leaked}"
        print(f"[OK] manifest {label} validado: background={bg}")
    print("[DONE] builds v" + VERSION + " geradas e validadas.")

if __name__ == "__main__":
    main()
