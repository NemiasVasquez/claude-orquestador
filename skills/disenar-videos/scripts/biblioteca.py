#!/usr/bin/env python3
"""Trae las skills privadas de iPool23 con el token de la persona. Guía: ../referencias/biblioteca-externa.md

biblioteca.py guardar         guarda el token que está copiado en el portapapeles (o el que llega por la entrada) sin mostrarlo
biblioteca.py lista           qué skills abre tu token
biblioteca.py traer [skill]   baja una skill, o todas, a una carpeta privada fuera de los repos e imprime dónde quedó

Cada persona o proyecto usa el token que le dio iPool23, y ve lo que ese token permita. Se toma de la variable IPOOL23_TOKEN (gestor de
secretos) o, si no está, del archivo que deja «guardar». BIBLIOTECA_CARPETA cambia dónde se guarda la copia.
Un token puede abrir más que las skills: este programa solo las lista y las descarga.
"""
import io, json, os, re, subprocess, sys, urllib.error, urllib.request, zipfile
from pathlib import Path

API = "https://www.pooldeza.com/api/docs/v1"
RAIZ = "skills/propias-de-iasd/"
TOKEN = Path.home() / ".config/biblioteca-ipool23/token"
CACHE = Path(os.environ.get("BIBLIOTECA_CARPETA") or Path.home() / ".cache/biblioteca-ipool23")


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


def pedir(ruta, que):
    token = os.environ.get("IPOOL23_TOKEN", "").strip() or (TOKEN.read_text().strip() if TOKEN.is_file() else "")
    if not token:
        sys.exit("Falta el token: créalo en https://www.pooldeza.com/admin/docs/tokens, cópialo y corre «biblioteca.py guardar».")
    pedido = urllib.request.Request(API + ruta, headers={"Authorization": f"Bearer {token}", "User-Agent": "biblioteca-orquestador"})
    try:
        with urllib.request.build_opener(SinRedirigir).open(pedido, timeout=90) as r:
            return r.read()
    except urllib.error.HTTPError as e:
        sys.exit(f"Tu token no abre {que}: caducó, lo revocaron o no incluye ese permiso. Pídelo a iPool23." if e.code in (401, 403) else f"La biblioteca respondió {e.code} para {que}.")
    except urllib.error.URLError as e:
        sys.exit(f"No se pudo conectar con la biblioteca: {e.reason}")


def lista():
    carpetas = json.loads(pedir("/tree", "la lista de skills"))["data"]["folders"]
    return sorted(c["path"][len(RAIZ):] for c in carpetas if c["path"].startswith(RAIZ) and "/" not in c["path"][len(RAIZ):])


def traer(skill):
    if not re.fullmatch(r"[a-z0-9-]+", skill):
        sys.exit("El nombre de una skill lleva solo minúsculas, números y guiones.")
    CACHE.mkdir(parents=True, exist_ok=True, mode=0o700)
    with zipfile.ZipFile(io.BytesIO(pedir(f"/zip?path={RAIZ}{skill}", skill))) as z:
        z.extractall(CACHE)  # descarta las rutas absolutas y con ".."
    return CACHE / skill


if __name__ == "__main__":
    accion, *resto = sys.argv[1:] or [""]
    if accion == "guardar" and not resto:
        print(guardar(portapapeles() if sys.stdin is None or sys.stdin.isatty() or sys.platform == "win32" else sys.stdin.read()))
    elif accion == "lista" and not resto:
        print("\n".join(lista()))
    elif accion == "traer" and len(resto) < 2:
        for s in resto or lista():
            print(traer(s))
    else:
        sys.exit(__doc__)
