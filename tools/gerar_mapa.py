"""Gera o mapa da Paraiba em SVG com os municipios da federacao destacados.

Uso: python3 tools/gerar_mapa.py public/dados/municipios-pb.geojson public/marca/mapa-paraiba.svg
     python3 tools/gerar_mapa.py public/dados/municipios-pb.geojson public/marca/mapa-paraiba-escuro.svg --escuro

--escuro: fundo da página inicial. Mesma projeção, sem destaques nem títulos (as UMPs vêm do banco) e mais leve.
"""
import json
import math
import sys
from pathlib import Path

SEDES = {"João Pessoa", "Cabedelo", "Santa Rita", "Cruz do Espírito Santo", "Mamanguape"}

feats = json.loads(Path(sys.argv[1]).read_text(encoding="utf-8"))["features"]


def aneis(g):
    return [p[0] for p in ([g["coordinates"]] if g["type"] == "Polygon" else g["coordinates"])]


pts = [p for f in feats for r in aneis(f["geometry"]) for p in r]
k = math.cos(math.radians(sum(p[1] for p in pts) / len(pts)))
x0, x1 = min(p[0] for p in pts) * k, max(p[0] for p in pts) * k
y0, y1 = min(p[1] for p in pts), max(p[1] for p in pts)
esc = min(968 / (x1 - x0), 568 / (y1 - y0))


def caminho(f):
    return "".join(
        "M" + "L".join(f"{16 + (p[0] * k - x0) * esc:.1f},{16 + (y1 - p[1]) * esc:.1f}" for p in r) + "Z"
        for r in aneis(f["geometry"]))


if "--escuro" in sys.argv:
    def leve(r):
        pts_ = [(round(16 + (p[0] * k - x0) * esc), round(16 + (y1 - p[1]) * esc)) for p in r]
        sem_repetir = [p for i, p in enumerate(pts_) if i == 0 or p != pts_[i - 1]]
        return "M" + "L".join(f"{x},{y}" for x, y in sem_repetir) + "Z"

    d = "".join(leve(r) for f in feats for r in aneis(f["geometry"]))
    Path(sys.argv[2]).write_text(
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 600">'
        f'<path d="{d}" fill="#002F6C" stroke="#0050B5" stroke-width="1.2" stroke-linejoin="round"/></svg>\n',
        encoding="utf-8")
    sys.exit()

corpo = ""
for f in sorted(feats, key=lambda f: f["properties"]["name"] in SEDES):
    nome = f["properties"]["name"]
    cor, traco = ("#D6001C", "#FFFFFF") if nome in SEDES else ("#F5F6F8", "#C9CED8")
    corpo += f'<path d="{caminho(f)}" fill="{cor}" stroke="{traco}" stroke-width="0.8"><title>{nome}</title></path>'
Path(sys.argv[2]).write_text(
    f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 600" role="img" '
    f'aria-label="Mapa da Paraíba">{corpo}</svg>\n', encoding="utf-8")
