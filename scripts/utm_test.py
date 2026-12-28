import json
import sys
import tempfile
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from utm import crear, revisar_texto, textos  # noqa: E402

BUENO = "https://www.sitio.com/a?utm_source=facebook&utm_medium=social&utm_campaign=c&utm_content=p1"


class Utm(unittest.TestCase):
    def test_crear(self):
        self.assertEqual(crear("https://www.sitio.com/a?b=1&utm_source=viejo#x", "facebook", "p1", "c"),
                         "https://www.sitio.com/a?b=1&utm_source=facebook&utm_medium=social&utm_campaign=c&utm_content=p1#x")
        self.assertEqual(crear("https://sitio.com", "youtube", "linkinbio", medio="bio"),
                         "https://sitio.com/?utm_source=youtube&utm_medium=bio&utm_content=linkinbio")
        for malo in (("http://sitio.com", "facebook", "p", "c"), ("https://sitio.com", "Facebook", "p", "c"), ("https://sitio.com", "facebook", "p", None)):
            with self.assertRaises(ValueError):
                crear(*malo)

    def test_revisar(self):
        r = lambda texto, red: revisar_texto(texto, red, "sitio.com")
        self.assertEqual(r(f"Míralo aquí: {BUENO}.", "facebook"), [])
        self.assertIn("falta", r("Entra a https://sitio.com/a", "facebook")[0])
        self.assertIn("falta", r(f"{BUENO} o www.sitio.com", "facebook")[0])  # Facebook también enlaza el dominio suelto
        self.assertIn("en un texto de youtube", r(BUENO, "youtube")[0])
        self.assertIn("inválido", r(BUENO.replace("=c&", "=Mi%20Campa&"), "facebook")[0])
        self.assertIn("no hay ningún enlace", r("Hola", "facebook")[0])
        self.assertEqual(revisar_texto("Hola", "facebook", "sitio.com", sin_enlace=True), [])
        self.assertEqual(r("Más en sitio.com (enlace en la bio)", "instagram"), [])
        self.assertIn("interno", r(BUENO, "web")[0])
        self.assertEqual(r("Escribe a hola@sitio.com, no a misitio.com ni sitio.com.pe", "web"), [])

    def test_leer_archivos(self):
        with tempfile.TemporaryDirectory() as d:
            j, m, c = Path(d, "post.json"), Path(d, "facebook.md"), Path(d, "copy.txt")
            j.write_text(json.dumps({"destinos": [{"canal": "facebook", "texto": "a"}, {"canal": "instagram", "texto": "", "historia": True}]}), encoding="utf-8")
            Path(d, "texto.md").write_text("w", encoding="utf-8")
            self.assertEqual(textos(Path(d, "texto.md")), [("web", "w")])
            m.write_text("hola", encoding="utf-8")
            c.write_text("Guion\n\n## Facebook\nuno\n\nTIKTOK:\ndos", encoding="utf-8")
            self.assertEqual(textos(j), [("facebook", "a")])
            self.assertEqual(textos(m), [("facebook", "hola")])
            self.assertEqual([r for r, _ in textos(c)], [None, "facebook", "tiktok"])


if __name__ == "__main__":
    unittest.main()
