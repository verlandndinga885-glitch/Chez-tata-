#!/usr/bin/env python3
"""Prépare les ressources des applis (utilisé par le workflow GitHub).

- assets/ : icône, icône adaptative Android, écran de démarrage ORANGE + LOGO BLANC. Ces fichiers sont déjà fournis
  dans le dépôt et sont CONSERVÉS. S'ils manquent, ils sont recréés à partir de public/icons/icon-512.png.
- desktop/build/icon.png (512 px) pour l'appli PC Electron.
"""
import os
from PIL import Image

SRC = "public/icons/icon-512.png"
ORANGE = (234, 88, 12)

os.makedirs("assets", exist_ok=True)
os.makedirs("desktop/build", exist_ok=True)

img = Image.open(SRC).convert("RGBA")
flat = Image.alpha_composite(Image.new("RGBA", img.size, ORANGE + (255,)), img).convert("RGB")
flat.resize((512, 512), Image.LANCZOS).save("desktop/build/icon.png")

if not os.path.exists("assets/icon-only.png"):
    flat.resize((1024, 1024), Image.LANCZOS).save("assets/icon-only.png")
if not os.path.exists("assets/splash.png"):
    size = 2732
    splash = Image.new("RGB", (size, size), ORANGE)
    logo = flat.resize((900, 900), Image.LANCZOS)
    splash.paste(logo, ((size - 900) // 2, (size - 900) // 2))
    splash.save("assets/splash.png")
    splash.save("assets/splash-dark.png")
print("assets OK")
