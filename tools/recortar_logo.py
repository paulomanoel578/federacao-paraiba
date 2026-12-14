"""Recorta o fundo da logo original e gera as variacoes em PNG.

Uso: python3 tools/recortar_logo.py <imagem_original> <pasta_saida> <pasta_fontes>
"""
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont
from scipy import ndimage

origem, saida, fontes = (Path(a) for a in sys.argv[1:4])
img = Image.open(origem).convert("RGB")
a = np.asarray(img).astype(int)
# Forma = pixels coloridos ou escuros. Brancos cercados pela forma (emblema) sao mantidos.
forma = ((a.max(2) - a.min(2)) > 60) | (a.max(2) < 110)
forma = ndimage.binary_opening(forma)
rotulos, n = ndimage.label(forma)
areas = ndimage.sum(forma, rotulos, range(1, n + 1))
forma = np.isin(rotulos, 1 + np.where(areas > 40)[0])
forma = ndimage.binary_fill_holes(forma)
alfa = Image.fromarray((forma * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(0.7))
logo = img.copy()
logo.putalpha(alfa)
logo = logo.crop(alfa.point(lambda v: 255 if v > 20 else 0).getbbox())
logo.save(saida / "logo.png")

icone = Image.new("RGBA", (512, 512), "white")
m = logo.copy()
m.thumbnail((420, 420), Image.LANCZOS)
icone.alpha_composite(m, ((512 - m.width) // 2, (512 - m.height) // 2))
icone.save(saida / "icone-app.png")

h = Image.new("RGBA", (1280, 440), (0, 0, 0, 0))
m = logo.copy()
m.thumbnail((420, 420), Image.LANCZOS)
h.alpha_composite(m, (10, (440 - m.height) // 2))
d = ImageDraw.Draw(h)
f = lambda peso, t: ImageFont.truetype(str(fontes / f"cabin-latin-{peso}-normal.woff"), t)
d.text((460, 80), "FEDERAÇÃO", font=f(700, 100), fill="#002F6C")
d.text((460, 185), "PARAÍBA", font=f(700, 120), fill="#002F6C")
d.text((465, 325), "de Mocidades · UMP", font=f(400, 60), fill="#002F6C")
h.save(saida / "logo-horizontal.png")
