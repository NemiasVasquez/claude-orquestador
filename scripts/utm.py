#!/usr/bin/env python3
"""Arma enlaces con UTM y revisa que los textos de redes los lleven. Convención: guias/utm.md.

  utm.py crear <url> --red youtube --contenido vid-12 --campana organico_2026_12 [--medio social]
  utm.py revisar <dominio> <archivo...> [--sin-enlace]

revisar acepta el JSON del publicador (destinos con canal y texto) y .md o .txt: la red sale del nombre del archivo
(facebook.md) o de un título dentro del texto («## Facebook»). Sale con código 1 si algo no se puede seguir.
"""
import argparse
import json
import re
import sys
from pathlib import Path
from urllib.parse import parse_qsl, urlencode, urlsplit, urlunsplit

ENLACE = {"facebook", "youtube", "linkedin", "x", "threads", "whatsapp", "telegram"}  # el texto lleva el enlace
SIN_ENLACE = {"instagram", "tiktok"}  # el texto no se puede tocar: el enlace va en la bio
PROPIA = {"web", "blog"}  # la UTM en enlaces internos borra el origen real de la visita
REDES = ENLACE | SIN_ENLACE | PROPIA
VALOR = re.compile(r"[a-z0-9_.-]+")


def crear(url, red, contenido, campana=None, medio="social"):
    partes = urlsplit(url)
    if partes.scheme != "https" or not partes.netloc:
        raise ValueError("la URL debe empezar con https://")
    if medio != "bio" and not campana:
        raise ValueError("falta --campana")
    utm = {"utm_source": red, "utm_medium": medio, "utm_campaign": campana, "utm_content": contenido}
    utm = {k: v for k, v in utm.items() if v}
    malos = [f"{k}={v}" for k, v in utm.items() if not VALOR.fullmatch(v)]
    if malos:
        raise ValueError(f"solo minúsculas sin tildes, números, guiones y puntos: {', '.join(malos)}")
    otros = [(k, v) for k, v in parse_qsl(partes.query, keep_blank_values=True) if not k.startswith("utm_")]
    return urlunsplit((partes.scheme, partes.netloc, partes.path or "/", urlencode(otros + list(utm.items())), partes.fragment))


def problemas_enlace(url, red):
    q = dict(parse_qsl(urlsplit(url if "://" in url else f"https://{url}").query, keep_blank_values=True))
    if red in PROPIA:
        return ["un enlace interno no lleva UTM"] if any(k.startswith("utm_") for k in q) else []
    if red in SIN_ENLACE:
        return []  # ahí es solo texto para copiar
    necesarios = ["utm_source", "utm_medium", "utm_content"] + ([] if q.get("utm_medium") == "bio" else ["utm_campaign"])
    faltan = [k for k in necesarios if not q.get(k)]
    if faltan:
        return [f"falta {', '.join(faltan)}"]
    malos = [f"{k}={q[k]}" for k in necesarios if not VALOR.fullmatch(q[k])]
    if malos:
        return [f"valor inválido: {', '.join(malos)}"]
    return [f"utm_source={q['utm_source']} en un texto de {red}"] if red and q["utm_source"] != red else []


def revisar_texto(texto, red, dominio, sin_enlace=False):
    patron = rf"(?<![\w@./=%-])(?:https?://)?(?:[\w-]+\.)*{re.escape(dominio)}(?![\w-]|\.\w)[^\s\"'<>()\[\]`]*"
    urls = [m.group().rstrip(".,;:!?*_") for m in re.finditer(patron, texto, re.I)]
    salida = [f"{p}: {u}" for u in urls for p in problemas_enlace(u, red)]
    if red in ENLACE and not urls and not sin_enlace:
        salida.append(f"no hay ningún enlace a {dominio}")
    return salida


def textos(archivo):
    """Pares (red, texto). La red es None si no se puede saber."""
    contenido = archivo.read_text(encoding="utf-8")
    if archivo.suffix == ".json":
        destinos = json.loads(contenido).get("destinos")
        if not isinstance(destinos, list):
            raise ValueError("el JSON no tiene destinos")
        return [(d["canal"], d.get("texto", "")) for d in destinos if not d.get("historia")]
    if archivo.name == "texto.md":  # la versión web de una noticia (crear-noticias)
        return [("web", contenido)]
    nombre = re.split(r"[-_.]", archivo.stem.lower())
    red = next((r for r in REDES if r in nombre), None)
    if red:
        return [(red, contenido)]
    partes, actual = [(None, [])], None
    for linea in contenido.splitlines():
        titulo = re.sub(r"[^a-z]", "", linea.lower())
        if titulo in REDES:
            actual = titulo
            partes.append((actual, []))
        else:
            partes[-1][1].append(linea)
    return [(r, "\n".join(t)) for r, t in partes if r or any(t)]


def main(argv=None):
    for f in (sys.stdout, sys.stderr):
        f.reconfigure(encoding="utf-8")
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = p.add_subparsers(dest="accion", required=True)
    c = sub.add_parser("crear")
    c.add_argument("url")
    c.add_argument("--red", required=True)
    c.add_argument("--contenido", required=True)
    c.add_argument("--campana")
    c.add_argument("--medio", default="social")
    r = sub.add_parser("revisar")
    r.add_argument("dominio")
    r.add_argument("archivos", nargs="+", type=Path)
    r.add_argument("--sin-enlace", action="store_true", help="la pieza no invita a la web, a propósito")
    a = p.parse_args(argv)
    if a.accion == "crear":
        try:
            print(crear(a.url, a.red, a.contenido, a.campana, a.medio))
        except ValueError as e:
            p.error(str(e))
        return 0
    fallas = 0
    for archivo in a.archivos:
        try:
            lista = [(red, x) for red, t in textos(archivo) for x in revisar_texto(t, red, a.dominio.lower(), a.sin_enlace)]
        except (OSError, ValueError, KeyError) as e:
            lista = [(None, f"no se pudo leer ({e})")]
        for red, problema in lista:
            print(f"FALTA  {archivo} [{red or 'sin red'}] {problema}")
        fallas += len(lista)
    print(f"{fallas} enlaces por corregir." if fallas else f"UTM en orden: {len(a.archivos)} archivos.")
    return 1 if fallas else 0


if __name__ == "__main__":
    sys.exit(main())
