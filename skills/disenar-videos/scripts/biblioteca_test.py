"""python3 biblioteca_test.py"""
import io, os, sys, tempfile, unittest, zipfile
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
sys.dont_write_bytecode = True
import biblioteca as b


class Pruebas(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.dir = Path(tmp.name)
        b.TOKEN, b.CACHE = self.dir / "conf/token", self.dir / "cache"

    def test_token(self):
        for malo in ("", "hola", "iasd_corto", "iasd_" + "a" * 43 + " otra cosa"):
            with self.assertRaises(SystemExit):
                b.guardar(malo)
        self.assertFalse(b.TOKEN.exists())
        for letra in "ab":  # se puede reemplazar, y nunca se muestra
            self.assertNotIn(letra * 43, b.guardar(f"iasd_{letra * 43}\n"))
        self.assertEqual(b.TOKEN.read_text(), "iasd_" + "b" * 43)

    def test_solo_las_skills_de_la_lista(self):
        b.bajar = lambda s: self.fail("no debe pedir nada")
        for mala in ("../../leads", "asesor-whatsapp", "videos-iasd/../x", ""):
            with self.assertRaises(SystemExit):
                b.traer(mala)

    def test_traer(self):
        zipo = io.BytesIO()
        with zipfile.ZipFile(zipo, "w") as z:
            z.writestr("humanizar-texto/SKILL.md", "hola")
            z.writestr("../fuera.txt", "no")
        b.bajar = lambda s: zipo.getvalue()
        self.assertEqual((b.traer("humanizar-texto") / "SKILL.md").read_text(), "hola")
        self.assertFalse((self.dir / "fuera.txt").exists())

    def test_sin_token(self):
        os.environ.pop("IPOOL23_TOKEN", None)
        with self.assertRaises(SystemExit):
            b.bajar("videos-iasd")


unittest.main()
