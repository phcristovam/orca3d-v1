"""Gera os ícones do app (tela inicial do iPhone/Android e favicon).

Uso: python scripts/make-icons.py   (grava em icons/)
"""
import os
from PIL import Image, ImageDraw, ImageFont

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "icons")
os.makedirs(OUT, exist_ok=True)

DEEP = (18, 61, 53)
MINT = (204, 239, 227)
CORAL = (224, 123, 84)
FONT = "C:/Windows/Fonts/segoeuib.ttf"


def star(draw, cx, cy, r, waist, fill):
    """Estrela de 4 pontas (o ✦ da marca)."""
    pts = []
    for i in range(8):
        ang = i * 3.14159265 / 4 - 3.14159265 / 2
        rad = r if i % 2 == 0 else r * waist
        from math import cos, sin
        pts.append((cx + rad * cos(ang), cy + rad * sin(ang)))
    draw.polygon(pts, fill=fill)


def icon(size, safe=1.0, rounded=False):
    """safe < 1 encolhe o desenho (ícone 'maskable' do Android precisa de margem)."""
    S = 1024
    img = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    if rounded:
        d.rounded_rectangle((0, 0, S - 1, S - 1), radius=230, fill=DEEP)
    else:
        d.rectangle((0, 0, S, S), fill=DEEP)
    k = safe
    star(d, S / 2, S / 2 - 95 * k, 270 * k, 0.30, MINT)
    font = ImageFont.truetype(FONT, round(250 * k))
    d.text((S / 2, S / 2 + 290 * k), "3D", font=font, fill=CORAL, anchor="mm")
    return img.resize((size, size), Image.Resampling.LANCZOS)


icon(180).convert("RGB").save(os.path.join(OUT, "apple-touch-icon.png"))   # iPhone (sem transparência)
icon(192).convert("RGB").save(os.path.join(OUT, "icon-192.png"))
icon(512).convert("RGB").save(os.path.join(OUT, "icon-512.png"))
icon(512, safe=0.78).convert("RGB").save(os.path.join(OUT, "icon-maskable-512.png"))
icon(64, rounded=True).save(os.path.join(OUT, "favicon-64.png"))
print("\n".join(sorted(os.listdir(OUT))))
