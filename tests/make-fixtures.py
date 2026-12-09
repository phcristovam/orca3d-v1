"""Gera arquivos de teste para a calculadora (prints simulados, G-code e 3MF).

Uso: python tests/make-fixtures.py
Os arquivos vão para tests/fixtures/.
"""
import os
import zipfile
from PIL import Image, ImageDraw, ImageFont

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "fixtures")
os.makedirs(OUT, exist_ok=True)
FONT = "C:/Windows/Fonts/segoeui.ttf"
FONT_B = "C:/Windows/Fonts/segoeuib.ttf"


def legend(path, lines, dark=True, scale=1.0, pad=18):
    """Desenha um painel parecido com o resumo do Bambu Studio / Orca Slicer."""
    size = round(15 * scale)
    font = ImageFont.truetype(FONT, size)
    bold = ImageFont.truetype(FONT_B, size)
    line_h = round(size * 1.65)
    width = round(470 * scale)
    height = pad * 2 + line_h * len(lines)
    bg = (38, 40, 44) if dark else (255, 255, 255)
    fg = (235, 235, 235) if dark else (40, 40, 40)
    img = Image.new("RGB", (width, height), bg)
    d = ImageDraw.Draw(img)
    y = pad
    for line in lines:
        is_bold = line.startswith("**")
        wide = line.startswith("~")  # linha de estimativa: rótulo longo
        cols = line.strip("*~").split("|")
        xs = [pad, round((270 if wide else 150) * scale), round(310 * scale)]
        for i, col in enumerate(cols):
            d.text((xs[i] if i < len(xs) else xs[-1], y), col.strip(), fill=fg, font=bold if is_bold else font)
        y += line_h
    img.save(os.path.join(OUT, path))


# 1) Bambu Studio PT-BR, tema escuro, 1 filamento
legend("print-bambu-ptbr-escuro.png", [
    "**Filamento|Modelo|Total",
    "1  PLA Basic|12.34 m  36.71 g|12.34 m  36.71 g",
    "**Total|12.34 m  36.71 g|12.34 m  36.71 g",
    "Tempos de troca de filamento: 0",
    "Custo: 3,67",
    "**Estimativa",
    "~Tempo de preparação|5m42s",
    "~Tempo de impressão do modelo|1h46m",
    "~Tempo total:|1h52m",
])

# 2) Inglês, tema claro, 2 filamentos com descarga (purga)
legend("print-bambu-en-claro.png", [
    "**Filament|Model|Total",
    "1  PLA|8.10 m  24.15 g|9.02 m  26.90 g",
    "2  PLA|3.05 m  9.10 g|4.40 m  13.12 g",
    "**Total|11.15 m  33.25 g|13.42 m  40.02 g",
    "Filament change times: 12",
    "Cost: 4.00",
    "**Estimation",
    "~Prepare time|6m10s",
    "~Model printing time|3h05m",
    "~Total time:|3h11m",
], dark=False)

# 3) Impressão curta (menos de 1 hora) - quebrava a versão antiga
legend("print-curto-45min.png", [
    "**Filamento|Modelo|Total",
    "1  PETG|1.20 m  3.62 g|1.20 m  3.62 g",
    "**Total|1.20 m  3.62 g|1.20 m  3.62 g",
    "Custo: 0,36",
    "**Estimativa",
    "~Tempo de impressão do modelo|39m20s",
    "~Tempo total:|45m26s",
])

# Cartão do perfil de impressão no MakerWorld (simulado, tema escuro)
def makerworld(path, hours, grams, plates="1 Placa", chips=None, scale=1.0):
    s = scale
    font = ImageFont.truetype(FONT, round(12 * s))
    bold = ImageFont.truetype(FONT_B, round(13 * s))
    small = ImageFont.truetype(FONT_B, round(10 * s))
    img = Image.new("RGB", (round(400 * s), round(200 * s)), (36, 36, 36))
    d = ImageDraw.Draw(img)
    d.text((22 * s, 18 * s), "0.16mm camada, 3 paredes, 15% de preenchimento", fill=(235, 235, 235), font=bold)
    d.text((22 * s, 44 * s), "P1S,H2S,H2D,H2D Pro,A2L,P1P,X1 Carbon,A1 mini", fill=(220, 220, 220), font=font)
    d.text((22 * s, 70 * s), "Lançado 2026-03-14", fill=(150, 150, 150), font=font)
    y = 104 * s
    x = 22 * s
    for txt in [plates, hours, grams, "0.4mm"]:
        d.rectangle((x, y + 2 * s, x + 9 * s, y + 11 * s), outline=(200, 200, 200))  # ícone
        d.text((x + 16 * s, y), txt, fill=(230, 230, 230), font=bold)
        x += (16 + d.textlength(txt, font=bold) / s + 22) * s
    cx = 22 * s
    for chip in chips or [f"PLA | {grams}"]:
        w = d.textlength(chip, font=small) + 10 * s
        d.rounded_rectangle((cx, 134 * s, cx + w, 150 * s), radius=3 * s, fill=(90, 90, 90))
        d.text((cx + 5 * s, 136 * s), chip, fill=(235, 235, 235), font=small)
        cx += w + 6 * s
    img.save(os.path.join(OUT, path))


makerworld("print-makerworld-12h.png", "12.4 h", "132 g", chips=["PLA | 120 g", "PETG | 12 g"])
makerworld("print-makerworld-curto.png", "0.8 h", "9 g", plates="2 Placas")
makerworld("print-makerworld-inteiro.png", "7 h", "86 g")

# O print real do MakerWorld em telas com zoom do Windows (125% e 150%)
real = os.path.join(OUT, "print-makerworld-perfil.png")
if os.path.exists(real):
    im = Image.open(real)
    for pct in (125, 150):
        im.resize((im.width * pct // 100, im.height * pct // 100), Image.Resampling.LANCZOS).save(
            os.path.join(OUT, f"print-makerworld-perfil-{pct}.png"))
    # mesmo print com o ponto de "3.5 h" apagado: a calculadora deve desconfiar de 35 h para 49 g
    sem_ponto = im.convert("RGB")
    bg = sem_ponto.getpixel((128, 284))
    for x in range(134, 138):
        for y in range(290, 293):
            sem_ponto.putpixel((x, y), bg)
    sem_ponto.save(os.path.join(OUT, "print-makerworld-sem-ponto.png"))

# G-code do Bambu Studio / Orca (cabeçalho)
with open(os.path.join(OUT, "bambu.gcode"), "w", encoding="utf-8") as f:
    f.write("""; HEADER_BLOCK_START
; BambuStudio 01.09.07.52
; model printing time: 1h 46m 3s; total estimated time: 1h 52m 10s
; total layer number: 120
; total filament length [mm] : 12340.12
; total filament volume [cm^3] : 29680.01
; total filament weight [g] : 36.71
; filament_density: 1.24
; filament_diameter: 1.75
; max_z_height: 24.00
; HEADER_BLOCK_END
G28
G1 X10 Y10
""")

# G-code do PrusaSlicer / Orca (resumo no fim)
with open(os.path.join(OUT, "prusa.gcode"), "w", encoding="utf-8") as f:
    f.write("G28\n" + "G1 X1 Y1 E0.1\n" * 20000)
    f.write("""; filament used [mm] = 5120.33, 2210.40
; filament used [cm3] = 12.31, 5.32
; filament used [g] = 15.27, 6.60
; filament cost = 0.38, 0.17
; total filament used [g] = 21.87
; total filament cost = 0.55
; estimated printing time (normal mode) = 1d 2h 3m 4s
; estimated printing time (silent mode) = 1d 3h 10m 0s
""")

# G-code do Cura (só tempo em segundos e metros de filamento)
with open(os.path.join(OUT, "cura.gcode"), "w", encoding="utf-8") as f:
    f.write(""";FLAVOR:Marlin
;TIME:6720
;Filament used: 12.3456m
;Layer height: 0.2
G28
""")

# .gcode.3mf do Bambu Studio com 2 placas
slice_info = """<?xml version="1.0" encoding="UTF-8"?>
<config>
  <header>
    <header_item key="X-BBL-Client-Type" value="slicer"/>
  </header>
  <plate>
    <metadata key="index" value="1"/>
    <metadata key="prediction" value="6730"/>
    <metadata key="weight" value="36.71"/>
    <filament id="1" type="PLA" color="#FFFFFF" used_m="12.34" used_g="36.71" />
  </plate>
  <plate>
    <metadata key="index" value="2"/>
    <metadata key="prediction" value="2726"/>
    <metadata key="weight" value="3.62"/>
    <filament id="1" type="PETG" color="#000000" used_m="1.20" used_g="3.62" />
  </plate>
</config>
"""
with zipfile.ZipFile(os.path.join(OUT, "projeto.gcode.3mf"), "w", zipfile.ZIP_DEFLATED) as z:
    z.writestr("[Content_Types].xml", "<Types/>")
    z.writestr("Metadata/slice_info.config", slice_info)
    z.writestr("Metadata/plate_1.gcode", open(os.path.join(OUT, "bambu.gcode"), encoding="utf-8").read())

# .3mf de projeto NÃO fatiado (deve avisar o usuário)
with zipfile.ZipFile(os.path.join(OUT, "projeto-nao-fatiado.3mf"), "w", zipfile.ZIP_DEFLATED) as z:
    z.writestr("[Content_Types].xml", "<Types/>")
    z.writestr("3D/3dmodel.model", "<model/>")

print("\n".join(sorted(os.listdir(OUT))))