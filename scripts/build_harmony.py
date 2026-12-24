#!/usr/bin/env python3
"""Prepara o jogo para o app HarmonyOS NEXT (native/harmonyos).

Copia a PWA sem service worker (capacitor_www, o mesmo dos apps Android e iOS) para
entry/src/main/resources/rawfile/www e gera os ícones. Nada disso entra no Git.

Uso: python3 scripts/build_harmony.py
"""
import os, sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from cc_build import ROOT, capacitor_www, draw_icon  # noqa: E402

H = os.path.join(ROOT, "native", "harmonyos")
capacitor_www(os.path.join(H, "entry", "src", "main", "resources", "rawfile", "www"), "HarmonyOS")
for pasta, nome, lado in (("AppScope/resources/base/media", "app_icon.png", 1024),
                          ("entry/src/main/resources/base/media", "icon.png", 1024)):
    destino = os.path.join(H, pasta)
    os.makedirs(destino, exist_ok=True)
    draw_icon(lado).save(os.path.join(destino, nome), optimize=True)
print("[OK] HarmonyOS: jogo e ícones em", H)
