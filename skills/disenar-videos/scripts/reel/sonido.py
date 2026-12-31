"""Música y efectos con la biblioteca privada de iPool23: python sonido.py pedido.json
pedido: { carpeta, salida, dur, musica, desde, efectos: [{ tipo, t, vol, dur?, texto? }] }. `teclado` suena de t a t+dur al ritmo del texto. Los nombres de nuestros efectos se traducen a los suyos."""
import json, math, sys
from pathlib import Path

import soundfile as sf

SUYOS = {"pop": "aparece", "tacha": "papel", "mensaje": "aviso", "brillo": "transforma"}

if __name__ == "__main__":
    p = json.loads(Path(sys.argv[1]).read_text(encoding="utf8"))
    sys.dont_write_bytecode = True  # la carpeta puede ser de solo lectura
    sys.path.insert(0, str(Path(p["carpeta"]) / "motor"))
    import efectos as e

    e.B = (Path(p["carpeta"]) / "recursos/sonido").as_posix() + "/"
    e.empieza(p["dur"], p["musica"], ss=p.get("desde", 0))
    for x in p["efectos"]:
        tipo, db = SUYOS.get(x["tipo"], x["tipo"]), 20 * math.log10(x.get("vol", 1))
        if tipo == "aire":
            if x["t"] > 0.1:
                e.aire(x["t"], db=-15 + db)
        elif tipo == "teclado":
            import teclado

            teclado.escribe(e.FX, x["t"], x["t"] + x.get("dur", 1), x.get("texto") or "x" * 20, -9 + db)
        else:
            e.sfx(tipo, x["t"], db)
    sf.write(str(Path(p["salida"]) / "musica.wav"), e.MU, e.SR)
    sf.write(str(Path(p["salida"]) / "efectos.wav"), e.FX, e.SR)
