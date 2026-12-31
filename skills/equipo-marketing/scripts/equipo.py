#!/usr/bin/env python3
"""Parte del equipo de marketing que habla con el publicador, las métricas y el grupo de Telegram del proyecto.

equipo.py <equipo.json> estado            métricas y propuestas sin responder (JSON); solo lee
equipo.py <equipo.json> grupo [--saludar] comprueba el bot y el grupo designado; con --saludar escribe en él
equipo.py <equipo.json> entregar <id>     manda el video al grupo para aprobar
equipo.py <equipo.json> avisar <texto>    mensaje simple al grupo
equipo.py <equipo.json> aprobar <id>      lo programa en el publicador, en el siguiente día libre
equipo.py <equipo.json> descartar <id>
equipo.py <equipo.json> escuchar          atiende las órdenes del grupo (telegram.aprobacion = escucha)

Lo que habla con Telegram necesita en el entorno las dos variables que nombra equipo.json (telegram.token y telegram.grupo).
"""
import json, os, re, sqlite3, sys, urllib.error, urllib.parse, urllib.request, uuid
from contextlib import closing
from datetime import datetime, timedelta, timezone
from pathlib import Path
from zoneinfo import ZoneInfo

NOMBRES = {"facebook": "Facebook", "instagram": "Instagram", "tiktok": "TikTok", "youtube": "YouTube", "linkedin": "LinkedIn"}


def pedir(url, datos=None, cabeceras=None, plazo=60):
    with urllib.request.urlopen(urllib.request.Request(url, data=datos, headers=cabeceras or {}), timeout=plazo) as r:
        return json.load(r)


class Equipo:
    def __init__(self, archivo):
        self.cfg = json.loads(Path(archivo).read_text(encoding="utf-8"))
        pub = self.cfg["publicador"]
        self.zona, self.cuenta = ZoneInfo(self.cfg["zona"]), pub["cuenta"]
        self.config = Path(pub["config"]).expanduser()
        self.turno = self.config / "entrada" / pub["carpeta"]
        self.url = pub.get("url", "http://127.0.0.1:3040") + "/v1/publicaciones"
        self._panel = None

    def panel(self):
        """Lo que el proyecto puso en el panel del publicador: su bot, su grupo y su hora. Vacío si no tiene o no contesta."""
        if self._panel is None:
            try:
                self._panel = pedir(f"{self.url.rsplit('/', 1)[0]}/equipo?cuenta={urllib.parse.quote(self.cuenta)}",
                                    cabeceras={"Authorization": f"Bearer {self.entorno().get('PUBLICADOR_TOKEN', '')}"}, plazo=20)
            except (OSError, ValueError):
                self._panel = {}
        return self._panel

    def entorno(self):
        out = {}
        for linea in (self.config / ".env").read_text(encoding="utf-8").splitlines():
            if "=" in linea and not linea.strip().startswith("#"):
                k, v = linea.split("=", 1)
                out[k.strip()] = v.strip().strip("\"'")
        try:  # la página conectada en el panel del publicador manda sobre la del .env
            with closing(sqlite3.connect(f"{(self.config / 'publicador.db').as_uri()}?mode=ro", uri=True)) as db:
                token, extra = db.execute("SELECT access_token, extra_json FROM tokens WHERE cuenta=? AND canal='facebook' AND access_token<>''", (self.cuenta,)).fetchone()
            extra, cta = json.loads(extra), re.sub(r"\W", "_", self.cuenta).upper()
            out.update({"META_PAGE_TOKEN_" + cta: token, "META_PAGE_ID_" + cta: extra["pageId"], "IG_USER_ID_" + cta: extra.get("igUserId") or ""})
        except (sqlite3.Error, TypeError, ValueError, KeyError):  # sin base o sin conectar: queda lo del .env
            pass
        return out

    def carpeta(self, id_):
        if not re.fullmatch(r"r\d{8}", id_):
            sys.exit("Ese identificador no es válido.")
        d = self.turno / id_
        if not (d / "post.json").is_file():
            sys.exit(f"No encuentro la propuesta {id_}.")
        return d

    def metricas(self, env):
        """Resultados de cada pieza publicada, unidos con su tema y sus escenas. Usa lo que el permiso del token deje leer: sin
        instagram_manage_insights no hay vistas ni retención de Instagram."""
        cta = re.sub(r"\W", "_", self.cuenta).upper()

        def leer(url, **cab):
            try:
                return pedir(url, cabeceras=cab, plazo=20)
            except (OSError, ValueError):  # red caída, demora, falta un permiso o respuesta rara: sin esa métrica, pero el turno sigue
                return {}

        def grafo(ruta, **q):
            return leer(f"https://graph.facebook.com/v26.0/{ruta}?{urllib.parse.urlencode({**q, 'access_token': env.get('META_PAGE_TOKEN_' + cta, '')})}")

        ig, pagina = env.get("IG_USER_ID_" + cta), env.get("META_PAGE_ID_" + cta)
        en_ig = {m["id"]: m for m in grafo(f"{ig}/media", fields="id,caption,media_product_type,timestamp,like_count,comments_count", limit=25).get("data", [])} if ig else {}
        en_fb = {v["id"]: v for v in grafo(f"{pagina}/videos", fields="id,views,length", limit=25).get("data", [])} if pagina else {}
        permiso, filas = bool(en_ig), []
        lista = leer(f"{self.url}?cuenta={urllib.parse.quote(self.cuenta)}&limite=30", Authorization=f"Bearer {env.get('PUBLICADOR_TOKEN', '')}") or []
        for p in lista:
            ids = [d for d in p.get("destinos", []) if d["canal"] in ("facebook", "instagram") and d["estado"] == "publicado" and not d.get("historia")]
            if not ids or len(filas) >= 12:
                continue
            detalle = leer(f"{self.url}/{p['id']}", Authorization=f"Bearer {env.get('PUBLICADOR_TOKEN', '')}")
            externo = {d["canal"]: d.get("id_externo") for d in detalle.get("destinos", [])}
            archivo = next((m.get("archivo") or "" for m in detalle.get("medios", [])), "")
            texto = next((d.get("texto") or "" for d in detalle.get("destinos", []) if d["canal"] in ("instagram", "facebook")), "")
            v, m = en_fb.get(externo.get("facebook"), {}), en_ig.get(externo.get("instagram"), {})
            fila = {"fecha": (p.get("programadaPara") or p.get("creadaEn") or "")[:10], "texto": texto[:140], **self.guion(archivo),
                    "duracion_s": v.get("length"), "vistas_facebook": v.get("views"), "likes_instagram": m.get("like_count"), "comentarios_instagram": m.get("comments_count")}
            if m and permiso:
                reel = m.get("media_product_type") == "REELS"
                datos = grafo(f"{m['id']}/insights", metric="views,reach,shares,saved" + (",ig_reels_avg_watch_time" if reel else "")).get("data", [])
                permiso = bool(datos)  # si el permiso falta para una, falta para todas: no insiste
                for x in datos:
                    fila[{"views": "vistas_instagram", "reach": "alcance_instagram", "shares": "compartidos_instagram", "saved": "guardados_instagram"}.get(x["name"], x["name"])] = x["values"][0]["value"]
                if "ig_reels_avg_watch_time" in fila:
                    fila["segundos_vistos"] = round(fila.pop("ig_reels_avg_watch_time") / 1000, 1)
                    if fila["duracion_s"]:
                        fila["retencion_pct"] = round(100 * fila["segundos_vistos"] / fila["duracion_s"])
            filas.append({k: x for k, x in fila.items() if x is not None})
        # Aparte y no unidos a su pieza: el video llega a TikTok como borrador y quien lo publica puede cambiarle el día y el texto.
        tiktok = (leer(f"{self.url.rsplit('/', 1)[0]}/tiktok/videos?cuenta={urllib.parse.quote(self.cuenta)}", Authorization=f"Bearer {env.get('PUBLICADOR_TOKEN', '')}") or []) if "tiktok" in self.cfg["publicador"]["canales"] else []
        videos = [{"fecha": datetime.fromisoformat(v["fecha"].replace("Z", "+00:00")).astimezone(self.zona).date().isoformat(), "texto": v["titulo"][:140], "duracion_s": v["duracion"],
                   **{k: v[k] for k in ("vistas", "likes", "comentarios", "compartidos")}} for v in tiktok[:12]]
        return {"seguidores_instagram": grafo(ig, fields="followers_count").get("followers_count") if ig else None, "publicados": filas,
                "estadisticas_de_instagram": permiso, "videos_tiktok": videos}

    def guion(self, archivo):
        """Tema y escenas de un reel del equipo, si el archivo es suyo."""
        m = re.search(r"/(r\d{8})/", archivo)
        f = Path.home() / "equipo-marketing/proyectos" / self.cfg["proyecto"] / m[1] / "propuesta.json" if m else None
        try:
            p = json.loads(f.read_text(encoding="utf-8"))
            return {"tema": p.get("tema"), "escenas": [e.get("plantilla") for e in p.get("escenas", [])], "titular": " ".join(p["escenas"][0].get("titular", []))}
        except (AttributeError, OSError, ValueError, LookupError, TypeError):
            return {}

    def estado(self):
        pendientes = [d.name for d in sorted(self.turno.glob("r*"))
                      if (d / "entregado").exists() and not (d / "aprobado").exists() and not (d / "descartado").exists()]
        return {"pendientes": pendientes, "metricas": self.metricas(self.entorno())}

    def grupo_id(self):
        return (self.panel().get("telegram") or {}).get("grupo") or os.environ[self.cfg["telegram"]["grupo"]]

    def telegram(self, metodo, campos=None, video=None, plazo=60):
        limite, cuerpo = uuid.uuid4().hex, b""
        for k, v in (campos or {}).items():
            cuerpo += f'--{limite}\r\nContent-Disposition: form-data; name="{k}"\r\n\r\n{v}\r\n'.encode()
        if video:
            cuerpo += f'--{limite}\r\nContent-Disposition: form-data; name="video"; filename="reel.mp4"\r\nContent-Type: video/mp4\r\n\r\n'.encode() + video.read_bytes() + b"\r\n"
        cuerpo += f"--{limite}--\r\n".encode()
        try:
            token = (self.panel().get("telegram") or {}).get("token") or os.environ[self.cfg["telegram"]["token"]]
            return pedir(f"https://api.telegram.org/bot{token}/{metodo}", cuerpo if campos else None,
                         {"Content-Type": f"multipart/form-data; boundary={limite}"} if campos else None, plazo)["result"]
        except urllib.error.HTTPError as e:  # sin la URL: lleva el token
            sys.exit(f"Telegram respondió {e.code}: {e.read().decode(errors='replace')[:200]}")

    def decir(self, texto):
        self.telegram("sendMessage", {"chat_id": self.grupo_id(), "text": texto[:4000]})

    def grupo(self, saludar=False):
        tg = self.cfg["telegram"]
        chat = self.telegram("getChat", {"chat_id": self.grupo_id()})
        if chat["type"] not in ("group", "supergroup"):
            sys.exit(f"El chat designado no es un grupo (es {chat['type']}). Pon en {tg['grupo']} el id del grupo que aprueba.")
        propio = bool(self.panel().get("telegram"))  # a ese bot lo atiende el publicador
        webhook = bool(self.telegram("getWebhookInfo").get("url"))
        if not propio and webhook != (tg["aprobacion"] == "webhook"):
            sys.exit("Este bot ya entrega sus mensajes a una app: usa telegram.aprobacion = webhook y reenvía /aprobar_ y /descartar_ a equipo.py."
                     if webhook else "Este bot no tiene webhook: usa telegram.aprobacion = escucha.")
        if saludar:
            self.decir(f"Este grupo quedó designado para aprobar los reels de {self.cfg['marca']['nombre']}. Cada noche llegará una propuesta con sus "
                       "órdenes /aprobar_… y /descartar_…. Nada se publica sin una respuesta desde aquí.")
        return f"Grupo designado: {chat.get('title')} · bot @{self.telegram('getMe')['username']} · aprobación por {'el publicador' if propio else tg['aprobacion']}"

    def entregar(self, id_):
        d = self.carpeta(id_)
        if (d / "entregado").exists():
            return "Ya estaba entregado."
        self.telegram("sendVideo", {"chat_id": self.grupo_id(), "caption": (d / "resumen.txt").read_text(encoding="utf-8")[:1000],
                                    "supports_streaming": "true"}, d / "9x16.mp4", 180)
        (d / "entregado").touch()
        return f"Entregado {id_}."

    def siguiente_hueco(self, ocupados, ahora):
        hora = self.panel().get("horaPublicar")
        h, m = map(int, self.cfg["publicador"]["hora"].split(":")) if hora is None else (hora, 0)
        dia = ahora.astimezone(self.zona).replace(hour=h, minute=m, second=0, microsecond=0)
        while dia <= ahora + timedelta(minutes=15) or dia.date() in ocupados:
            dia += timedelta(days=1)
        return dia

    def aprobar(self, id_):
        d = self.carpeta(id_)
        if (d / "aprobado").exists():
            return f"{id_} ya estaba aprobado: sale el {(d / 'aprobado').read_text()}."
        if (d / "descartado").exists():
            return f"{id_} ya estaba descartado."
        cab = {"Authorization": f"Bearer {self.entorno()['PUBLICADOR_TOKEN']}"}
        ocupados = {datetime.fromisoformat(p["programadaPara"].replace("Z", "+00:00")).astimezone(self.zona).date()
                    for p in pedir(f"{self.url}?cuenta={urllib.parse.quote(self.cuenta)}&limite=100", cabeceras=cab)
                    if p.get("programadaPara") and not all(d.get("historia") for d in p.get("destinos") or [{}])}  # una historia no ocupa el día del reel
        post, ahora = json.loads((d / "post.json").read_text(encoding="utf-8")), datetime.now(timezone.utc)
        # Un video a pedido puede traer su hora; si ya pasó, toma el siguiente día libre como los demás.
        pedida = datetime.fromisoformat(post["programadaPara"].replace("Z", "+00:00")).astimezone(self.zona) if post.get("programadaPara") else None
        fecha = pedida if pedida and pedida > ahora else self.siguiente_hueco(ocupados, ahora)
        post["programadaPara"] = fecha.isoformat()
        try:
            # La clave evita publicarlo dos veces si la respuesta se pierde y se vuelve a aprobar.
            pedir(self.url, json.dumps(post).encode(), {**cab, "Content-Type": "application/json", "Idempotency-Key": f"equipo-{self.cfg['proyecto']}-{id_}"})
        except urllib.error.HTTPError as e:
            sys.exit(f"El publicador lo rechazó ({e.code}): {e.read().decode(errors='replace')[:300]}")
        cuando = fecha.strftime("%d/%m a las %H:%M")
        (d / "aprobado").write_text(cuando)
        canales = [x["canal"] for x in post.get("destinos", [])]
        nombres = [NOMBRES.get(c, c) for c in canales if c != "tiktok"]
        directos = " y ".join(filter(None, [", ".join(nombres[:-1]), *nombres[-1:]]))
        return f"Aprobado {id_}: sale el {cuando}{' en ' + directos if directos else ''}." + (
            " En TikTok te llega como borrador para publicarlo tú." if "tiktok" in canales else "")

    def descartar(self, id_):
        d = self.carpeta(id_)
        if (d / "aprobado").exists():
            return f"{id_} ya está programado; para detenerlo usa el panel del publicador."
        (d / "descartado").touch()
        return f"Descartado {id_}. No se publica."

    def atender(self, mensaje):
        """Respuesta a un mensaje, o None. Solo obedece al grupo designado."""
        if str(mensaje.get("chat", {}).get("id")) != str(self.grupo_id()):
            return None
        orden = re.fullmatch(r"/(aprobar|descartar)_(r\d{8})(@\w+)?", (mensaje.get("text") or "").strip())
        if not orden:
            return None
        try:
            return getattr(self, orden[1])(orden[2])
        except SystemExit as e:
            return str(e)
        except (OSError, ValueError, KeyError) as e:
            return f"No se pudo {orden[1]} {orden[2]}: {type(e).__name__}. Vuelve a intentarlo."

    def escuchar(self):
        if self.panel().get("telegram"):
            return  # lo atiende el publicador; dos a la vez se quitarían los mensajes
        marca = Path.home() / "equipo-marketing/proyectos" / self.cfg["proyecto"] / "telegram.offset"
        desde = int(marca.read_text()) if marca.exists() else 0
        for u in self.telegram("getUpdates", {"offset": desde, "timeout": 45, "allowed_updates": '["message"]'}, plazo=60):
            marca.parent.mkdir(parents=True, exist_ok=True)
            marca.write_text(str(u["update_id"] + 1))
            respuesta = self.atender(u.get("message") or {})
            if respuesta:
                self.decir(respuesta)


def main(argv):
    if len(argv) < 2:
        sys.exit(__doc__)
    e, accion, resto = Equipo(argv[0]), argv[1], argv[2:]
    if accion == "estado":
        print(json.dumps(e.estado(), ensure_ascii=False))
    elif accion == "grupo":
        print(e.grupo("--saludar" in resto))
    elif accion == "avisar" and resto:
        e.decir(resto[0])
    elif accion == "escuchar":
        e.escuchar()
    elif accion in ("entregar", "aprobar", "descartar") and len(resto) == 1:
        print(getattr(e, accion)(resto[0]))
    else:
        sys.exit(__doc__)


if __name__ == "__main__":
    main(sys.argv[1:])
