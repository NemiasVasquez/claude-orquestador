"""python3 equipo_test.py"""
import json, os, socket, sqlite3, sys, tempfile, unittest
from datetime import date, datetime, timezone
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
sys.dont_write_bytecode = True
import equipo

PLANTILLA = json.loads((Path(__file__).parent.parent / "plantillas/equipo.json").read_text(encoding="utf-8"))


class Pruebas(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        cfg = {**PLANTILLA, "publicador": {**PLANTILLA["publicador"], "config": tmp.name}}
        Path(tmp.name, "equipo.json").write_text(json.dumps(cfg), encoding="utf-8")
        Path(tmp.name, ".env").write_text("PUBLICADOR_TOKEN=x\n")
        self.e = equipo.Equipo(Path(tmp.name, "equipo.json"))
        self.e._panel = {}  # sin nada configurado en el panel
        d = self.e.turno / "r20261228"
        d.mkdir(parents=True)
        (d / "post.json").write_text('{"cuenta": "miproyecto", "destinos": [{"canal": "facebook"}, {"canal": "tiktok"}, {"canal": "youtube"}]}')
        os.environ.update(TELEGRAM_BOT_TOKEN="t", TELEGRAM_CHAT_ID="-100123")
        self.enviado = []

        def falso(url, datos=None, cabeceras=None, plazo=60):
            if datos:
                self.enviado.append((json.loads(datos), cabeceras))
                return {}
            return []
        equipo.pedir = falso

    def test_hueco(self):
        ahora = datetime(2026, 12, 28, 12, tzinfo=timezone.utc)  # 7:00 en Lima
        self.assertEqual(self.e.siguiente_hueco(set(), ahora).isoformat(), "2026-12-28T18:00:00-05:00")
        self.assertEqual(self.e.siguiente_hueco({date(2026, 12, 28), date(2026, 12, 29)}, ahora).day, 30)
        self.assertEqual(self.e.siguiente_hueco(set(), datetime(2026, 12, 28, 23, tzinfo=timezone.utc)).day, 29)

    def test_aprobar_una_sola_vez(self):
        self.assertRegex(self.e.aprobar("r20261228"), "Aprobado .* en Facebook y YouTube. En TikTok")
        self.assertIn("ya estaba", self.e.aprobar("r20261228"))
        self.assertEqual(len(self.enviado), 1)
        self.assertEqual(self.enviado[0][1]["Idempotency-Key"], "equipo-mi-proyecto-r20261228")
        self.assertIn("ya está programado", self.e.descartar("r20261228"))

    def test_una_historia_no_ocupa_el_dia(self):
        previo, dia = equipo.pedir, self.e.siguiente_hueco(set(), datetime.now(timezone.utc)).isoformat()
        def con(historia):
            equipo.pedir = lambda u, datos=None, cabeceras=None, **k: previo(u, datos, cabeceras, **k) if datos else [{"programadaPara": dia, "destinos": [{"canal": "facebook", "historia": historia}]}]
        con(True)
        self.e.aprobar("r20261228")
        self.assertEqual(self.enviado[-1][0]["programadaPara"], dia)
        (self.e.carpeta("r20261228") / "aprobado").unlink()
        con(False)
        self.e.aprobar("r20261228")
        self.assertNotEqual(self.enviado[-1][0]["programadaPara"], dia)

    def test_un_pedido_sale_en_su_fecha(self):
        f = self.e.carpeta("r20261228") / "post.json"
        for pedida, igual in (("2099-12-31T20:30:00.000Z", True), ("2020-01-01T10:00:00Z", False)):
            f.write_text(json.dumps({"cuenta": "miproyecto", "destinos": [], "programadaPara": pedida}))
            self.e.aprobar("r20261228")
            self.assertEqual(self.enviado[-1][0]["programadaPara"] == "2099-12-31T15:30:00-05:00", igual)
            (f.parent / "aprobado").unlink()

    def test_descartado_no_se_publica(self):
        self.e.descartar("r20261228")
        self.assertIn("ya estaba descartado", self.e.aprobar("r20261228"))
        self.assertEqual(self.enviado, [])

    def test_solo_obedece_al_grupo_designado(self):
        orden = lambda chat, texto="/aprobar_r20261228@mi_bot": self.e.atender({"chat": {"id": chat}, "text": texto})
        self.assertIsNone(orden(-100999))
        self.assertIsNone(orden(-100123, "hola"))
        self.assertIsNone(orden(-100123, "/aprobar_r20261228;ls"))
        self.assertEqual(self.enviado, [])
        self.assertIn("No encuentro", orden(-100123, "/aprobar_r20990101"))
        self.assertIn("Aprobado", orden(-100123))

    def test_grupo_designado(self):
        def con(tipo, webhook):
            self.e.telegram = lambda metodo, *_a, **_k: {"getChat": {"type": tipo, "title": "Equipo"}, "getWebhookInfo": {"url": webhook}, "getMe": {"username": "mi_bot"}}[metodo]
            return self.e.grupo()
        self.assertIn("Equipo", con("supergroup", ""))
        for tipo, webhook in (("private", ""), ("group", "https://x")):
            with self.assertRaises(SystemExit):
                con(tipo, webhook)

    def test_entorno_prefiere_la_pagina_del_panel(self):
        with tempfile.TemporaryDirectory() as tmp:
            self.e.config = Path(tmp)
            (Path(tmp) / ".env").write_text("PUBLICADOR_TOKEN=p\nMETA_PAGE_TOKEN_MIPROYECTO=viejo\n", encoding="utf-8")
            self.assertEqual(self.e.entorno()["META_PAGE_TOKEN_MIPROYECTO"], "viejo")
            db = sqlite3.connect(Path(tmp) / "publicador.db")
            db.execute("CREATE TABLE tokens(cuenta, canal, access_token, extra_json)")
            db.execute("INSERT INTO tokens VALUES('miproyecto', 'facebook', 'nuevo', '{\"pageId\": \"1\", \"igUserId\": \"2\"}')")
            db.commit()
            db.close()
            self.assertEqual(self.e.entorno(), {"PUBLICADOR_TOKEN": "p", "META_PAGE_TOKEN_MIPROYECTO": "nuevo", "META_PAGE_ID_MIPROYECTO": "1", "IG_USER_ID_MIPROYECTO": "2"})

    def test_el_panel_manda_en_telegram_y_hora(self):
        pedidos = []
        def red(url, datos=None, cabeceras=None, plazo=60):
            pedidos.append(url)
            if url.endswith("/v1/equipo?cuenta=miproyecto"):
                return {"activo": True, "horaPublicar": 20, "telegram": {"token": "del-panel", "grupo": "-7"}}
            return {"result": {"type": "group", "username": "b", "url": ""}}
        equipo.pedir = red
        self.e._panel = None
        self.e.cfg["telegram"]["aprobacion"] = "webhook"
        self.assertIn("el publicador", self.e.grupo())
        self.assertEqual(self.e.grupo_id(), "-7")
        self.assertTrue(all("botdel-panel/" in u for u in pedidos[1:]))
        antes = len(pedidos)
        self.e.escuchar()
        self.assertEqual(len(pedidos), antes)
        self.assertEqual(self.e.siguiente_hueco(set(), datetime(2026, 12, 28, 6, tzinfo=timezone.utc)).hour, 20)

    def test_metricas_sin_red(self):
        def cae(*_a, **_k):
            raise socket.timeout("demora")
        equipo.pedir = cae
        self.assertEqual(self.e.metricas({"IG_USER_ID_MIPROYECTO": "1", "META_PAGE_ID_MIPROYECTO": "2"}), {"seguidores_instagram": None, "publicados": [], "estadisticas_de_instagram": False, "videos_tiktok": []})

    def test_metricas_unidas_a_cada_pieza(self):
        permitido, insights = True, []

        def red(url, datos=None, cabeceras=None, plazo=60):
            if url.endswith("/p1") or url.endswith("/p2"):
                n = url[-1]
                return {"medios": [{"archivo": f"x/{n}.mp4"}], "destinos": [{"canal": "facebook", "texto": "Hola", "id_externo": "f" + n}, {"canal": "instagram", "texto": "Hola", "id_externo": "i" + n}]}
            if url.endswith("/v1/tiktok/videos?cuenta=miproyecto"):
                return [{"titulo": "", "fecha": "2026-12-27T00:29:18.000Z", "url": "u", "portada": "", "duracion": 14, "vistas": 473, "likes": 14, "comentarios": 0, "compartidos": 0}]
            if "v1/publicaciones" in url:
                ok = [{"canal": "facebook", "estado": "publicado"}, {"canal": "instagram", "estado": "publicado"}]
                return [{"id": "p1", "programadaPara": "2026-12-26T23:00:00Z", "destinos": ok}, {"id": "p2", "programadaPara": "2026-12-25T23:00:00Z", "destinos": ok},
                        {"id": "p3", "programadaPara": "2026-12-30T23:00:00Z", "destinos": [{"canal": "facebook", "estado": "pendiente"}]}]
            if "/insights" in url:
                insights.append(url)
                if not permitido:
                    raise OSError("sin permiso")
                return {"data": [{"name": "views", "values": [{"value": 90}]}, {"name": "ig_reels_avg_watch_time", "values": [{"value": 6000}]}]}
            if "/media" in url:
                return {"data": [{"id": "i1", "media_product_type": "REELS", "like_count": 3}, {"id": "i2", "media_product_type": "REELS", "like_count": 1}]}
            return {"data": [{"id": "f1", "views": 7, "length": 12.0}]} if "/videos" in url else {"followers_count": 22}
        equipo.pedir = red
        env = {"IG_USER_ID_MIPROYECTO": "1", "META_PAGE_ID_MIPROYECTO": "2"}
        r = self.e.metricas(env)
        self.assertEqual(len(r["publicados"]), 2)
        self.assertEqual({k: r["publicados"][0][k] for k in ("vistas_facebook", "vistas_instagram", "segundos_vistos", "retencion_pct", "likes_instagram")},
                         {"vistas_facebook": 7, "vistas_instagram": 90, "segundos_vistos": 6.0, "retencion_pct": 50, "likes_instagram": 3})
        self.assertNotIn("retencion_pct", r["publicados"][1])
        self.assertEqual(r["videos_tiktok"], [{"fecha": "2026-12-26", "texto": "", "duracion_s": 14, "vistas": 473, "likes": 14, "comentarios": 0, "compartidos": 0}])
        permitido, insights = False, []
        r = self.e.metricas(env)
        self.assertEqual((len(r["publicados"]), r["estadisticas_de_instagram"], len(insights)), (2, False, 1))

    def test_identificador(self):
        for malo in ("../x", "r2026", "r20261228;ls", "r20990101", "r20261228\n"):
            with self.assertRaises(SystemExit):
                self.e.aprobar(malo)


unittest.main()
