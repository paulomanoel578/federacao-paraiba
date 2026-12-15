"""Gera a lista de municipios da Paraiba com o ponto do marcador no mapa SVG.

Usa a MESMA projecao de tools/gerar_mapa.py (viewBox 0 0 1000 600), para que os
marcadores caiam sobre public/marca/mapa-paraiba.svg.

Uso: python tools/gerar_centroides.py public/dados/municipios-pb.geojson src/features/mapa/municipios-pb.json
"""
import json
import math
import sys
from pathlib import Path

feats = json.loads(Path(sys.argv[1]).read_text(encoding="utf-8"))["features"]


def aneis(g):
    return [p[0] for p in ([g["coordinates"]] if g["type"] == "Polygon" else g["coordinates"])]


pts = [p for f in feats for r in aneis(f["geometry"]) for p in r]
k = math.cos(math.radians(sum(p[1] for p in pts) / len(pts)))
x0 = min(p[0] for p in pts) * k
y1 = max(p[1] for p in pts)
x1 = max(p[0] for p in pts) * k
y0 = min(p[1] for p in pts)
esc = min(968 / (x1 - x0), 568 / (y1 - y0))


def projetar(p):
    return 16 + (p[0] * k - x0) * esc, 16 + (y1 - p[1]) * esc


def centroide(f):
    """Centroide ponderado pela area de todos os aneis externos, ja projetados."""
    area_total = cx = cy = 0.0
    for anel in aneis(f["geometry"]):
        q = [projetar(p) for p in anel]
        a = sx = sy = 0.0
        for (xa, ya), (xb, yb) in zip(q, q[1:] + q[:1]):
            c = xa * yb - xb * ya
            a += c
            sx += (xa + xb) * c
            sy += (ya + yb) * c
        if abs(a) < 1e-9:
            continue
        area_total += a / 2
        cx += sx / 6
        cy += sy / 6
    return round(cx / area_total, 1), round(cy / area_total, 1)


def dentro(x, y, anel):
    c = False
    for (xa, ya), (xb, yb) in zip(anel, anel[1:] + anel[:1]):
        if (ya > y) != (yb > y) and x < (xb - xa) * (y - ya) / (yb - ya) + xa:
            c = not c
    return c


# O marcador precisa cair dentro do proprio municipio (cidades finas podem ter o centroide fora).
fora = [f["properties"]["name"] for f in feats
        if not any(dentro(*centroide(f), [projetar(p) for p in a]) for a in aneis(f["geometry"]))]
if fora:
    sys.exit(f"Centroide fora do municipio: {fora}. Ajuste o ponto desses municipios.")

saida = sorted(
    ({"codigo": f["properties"]["id"], "nome": f["properties"]["name"], "x": c[0], "y": c[1]}
     for f in feats for c in [centroide(f)]),
    key=lambda m: m["nome"],
)
Path(sys.argv[2]).parent.mkdir(parents=True, exist_ok=True)
Path(sys.argv[2]).write_text(json.dumps(saida, ensure_ascii=False, indent=0) + "\n", encoding="utf-8")
print(len(saida), "municipios")
