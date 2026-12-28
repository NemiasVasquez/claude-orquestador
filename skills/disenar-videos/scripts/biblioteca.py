#!/usr/bin/env python3
"""Trae las skills privadas de iPool23 con el token de la persona. Guía: ../referencias/biblioteca-externa.md

biblioteca.py guardar         guarda el token que está copiado en el portapapeles (o el que llega por la entrada) sin mostrarlo
biblioteca.py traer [skill]   baja una skill, o todas, a una carpeta privada fuera de los repos e imprime dónde quedó

El token se toma de la variable IPOOL23_TOKEN (gestor de secretos) o, si no está, del archivo que deja «guardar».
Abre más que las skills: este programa solo hace la descarga de las tres de la lista, y nada más.
"""
import io, os, subprocess, sys, urllib.error, urllib.request, zipfile
from pathlib import Path

URL = "https://www.pooldeza.com/api/docs/v1/zip?path=skills/propias-de-iasd/"
SKILLS = ("videos-empresa-top", "videos-iasd", "humanizar-texto")
TOKEN = Path.home() / ".config/biblioteca-ipool23/token"
CACHE = Path.home() / ".cache/biblioteca-ipool23"


class SinRedirigir(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *_):  # el token no viaja a otra dirección
        return None


def portapapeles():
    orden = {"win32": ["powershell", "-NoProfile", "-Command", "Get-Clipboard"], "darwin": ["pbpaste"]}.get(sys.platform, ["xclip", "-o", "-selection", "clipboard"])
    return subprocess.run(orden, capture_output=True, text=True, timeout=20).stdout


def guardar(texto):
    token = texto.strip()
    if not token.startswith("iasd_") or len(token) < 45 or len(token.split()) != 1:
        sys.exit("Eso no es un token de la biblioteca (empieza por iasd_). Cópialo de nuevo y repite.")
    TOKEN.parent.mkdir(parents=True, exist_ok=True, mode=0o700)
    TOKEN.unlink(missing_ok=True)
    with os.fdopen(os.open(TOKEN, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600), "w") as f:
        f.write(token)
    return f"Token guardado en {TOKEN}."


def bajar(skill):
    token = os.environ.get("IPOOL23_TOKEN", "").strip() or (TOKEN.read_text().strip() if TOKEN.is_file() else "")
    if not token:
        sys.exit("Falta el token: créalo en https://www.pooldeza.com/admin/docs/tokens, cópialo y corre «biblioteca.py guardar».")
    pedido = urllib.request.Request(URL + skill, headers={"Authorization": f"Bearer {token}", "User-Agent": "biblioteca-orquestador"})
    try:
        with urllib.request.build_opener(SinRedirigir).open(pedido, timeout=90) as r:
            return r.read()
    except urllib.error.HTTPError as e:
        sys.exit("El token no vale: caducó o lo revocaron. Crea otro." if e.code in (401, 403) else f"La biblioteca respondió {e.code} para {skill}.")
    except urllib.error.URLError as e:
        sys.exit(f"No se pudo conectar con la biblioteca: {e.reason}")


def traer(skill):
    if skill not in SKILLS:
        sys.exit(f"Solo se pueden traer: {', '.join(SKILLS)}")
    CACHE.mkdir(parents=True, exist_ok=True, mode=0o700)
    with zipfile.ZipFile(io.BytesIO(bajar(skill))) as z:
        z.extractall(CACHE)  # descarta las rutas absolutas y con ".."
    return CACHE / skill


if __name__ == "__main__":
    accion, *resto = sys.argv[1:] or [""]
    if accion == "guardar" and not resto:
        print(guardar(portapapeles() if sys.stdin is None or sys.stdin.isatty() or sys.platform == "win32" else sys.stdin.read()))
    elif accion == "traer" and len(resto) < 2:
        for s in resto or SKILLS:
            print(traer(s))
    else:
        sys.exit(__doc__)
