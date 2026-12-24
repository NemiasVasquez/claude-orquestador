"""Avisa si una pieza nueva repite la estructura de las publicadas (compara la composición, no el tema ni el color).

Uso: python -I variedad.py <nueva.png> [<nueva-2.png> ...] --contra <anterior.png> [...] [--limite 0.75]
Sale con código 1 si alguna llega al límite. Calibrado con 41 piezas reales: portadas de una misma plantilla dan
0.81-0.96 y diseños distintos, 0.65 como máximo. Es una alarma: la decisión se toma mirando las piezas.
"""
import sys
from pathlib import Path

from PIL import Image, ImageFilter

COLS, FILAS = 24, 30


def estructura(ruta):
    """Mapa de dónde hay contenido: bordes por celda, sin importar el color del fondo."""
    im = Image.open(ruta).convert("L").resize((COLS * 10, FILAS * 10))
    bordes = im.filter(ImageFilter.FIND_EDGES).crop((2, 2, COLS * 10 - 2, FILAS * 10 - 2)).resize((COLS * 10, FILAS * 10))
    celdas = bordes.point(lambda v: 255 if v > 24 else 0).resize((COLS, FILAS), Image.BOX).filter(ImageFilter.GaussianBlur(1))
    v = list(celdas.tobytes())
    media = sum(v) / len(v)
    v = [x - media for x in v]
    norma = sum(x * x for x in v) ** 0.5 or 1
    return [x / norma for x in v]


def parecido(a, b):
    return sum(x * y for x, y in zip(a, b))


def main(argv):
    limite = 0.75
    if "--limite" in argv:
        i = argv.index("--limite")
        limite = float(argv[i + 1])
        del argv[i:i + 2]
    if "--contra" not in argv:
        print(__doc__)
        return 2
    i = argv.index("--contra")
    nuevas, viejas = argv[:i], argv[i + 1:]
    if not nuevas or not viejas:
        print(__doc__)
        return 2
    mapas = {v: estructura(v) for v in viejas}
    repite = False
    for n in nuevas:
        e = estructura(n)
        cerca, r = max(((v, parecido(e, m)) for v, m in mapas.items()), key=lambda x: x[1])
        repite |= r >= limite
        print(f"{'REPITE' if r >= limite else 'ok    '} {r:.2f}  {Path(n).name}  ~  {Path(cerca).parent.name}/{Path(cerca).name}")
    return 1 if repite else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
