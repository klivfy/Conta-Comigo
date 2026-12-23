#!/usr/bin/env python3
"""Ícones do app de computador (Electron), a partir do mesmo desenho da marca (cc_build.py).

Grava em native/windows/build/:
  - icon.png (512×512): Linux (AppImage, .deb, .rpm e Snap);
  - appx/*.png: blocos da Microsoft Store. Sem eles o electron-builder usa os de exemplo,
    que a certificação recusa.

Uso: python3 scripts/gen_desktop_icons.py  (os PNGs ficam no Git, como o icon.ico)
"""
import os, sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from cc_build import ROOT, draw_icon, gradient  # noqa: E402
from PIL import Image  # noqa: E402

BUILD = os.path.join(ROOT, "native", "windows", "build")
os.makedirs(os.path.join(BUILD, "appx"), exist_ok=True)
draw_icon(512).save(os.path.join(BUILD, "icon.png"), optimize=True)
for nome, n in (("StoreLogo", 50), ("Square44x44Logo", 44), ("Square150x150Logo", 150)):
    draw_icon(n * 4).resize((n, n), Image.LANCZOS).save(os.path.join(BUILD, "appx", nome + ".png"), optimize=True)
# bloco largo: o ícone no centro, sobre o mesmo degradê
largo = gradient(310, 150)
marca = draw_icon(600, background=False).resize((150, 150), Image.LANCZOS)
largo.paste(marca, (80, 0), marca)
largo.save(os.path.join(BUILD, "appx", "Wide310x150Logo.png"), optimize=True)
print("[OK] icon.png e appx/ em", BUILD)
