// Pinta un tramo de una escena de la biblioteca a calidad completa, con el barrido de movimiento, sin rendir el video entero:
//   node tramo.mjs <salida>/<id>/reel.html <n.º de escena, desde 0> <desde> <hasta> <paso> <hoja.jpg>     (desde un proyecto con playwright)
// Sirve para ver lo que `--fotos` no enseña: las rayas de un desplazamiento largo. Solo pinta el lienzo, sin subtítulos ni HTML.
import { writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";

const [html, escena, desde, hasta, paso, hoja] = process.argv.slice(2);
if (!hoja || !(Number(paso) > 0) || !(Number(hasta) > Number(desde))) { console.error("Uso: node tramo.mjs <reel.html> <escena> <desde> <hasta> <paso> <hoja.jpg>"); process.exit(2); }
const pedir = createRequire(join(process.cwd(), "x.js"));
const paquete = ["playwright", "@playwright/test"].find((x) => { try { return pedir.resolve(x); } catch { return false; } });
if (!paquete) throw new Error("Corre esto desde un proyecto con playwright instalado");
const b = await pedir(paquete).chromium.launch({ args: ["--allow-file-access-from-files"] });
try {
  const p = await b.newPage({ viewport: { width: 1080, height: 1920 } });
  await p.goto(pathToFileURL(resolve(html)).href);
  await p.evaluate(() => window.cargarBiblioteca());
  const url = await p.evaluate(([e, d, a, s]) => {
    const n = Math.ceil((a - d) / s), k = 6, lienzo = (w, h) => Object.assign(document.createElement("canvas"), { width: w, height: h });
    const c = lienzo(1080, 1920), h = lienzo(k * 432, Math.ceil(n / k) * 768), H = h.getContext("2d");
    for (let i = 0; i < n; i++) { window.pintar(c, e, 0, d + i * s); H.drawImage(c, (i % k) * 432, Math.floor(i / k) * 768, 428, 761); }
    return h.toDataURL("image/jpeg", 0.92);
  }, [escena, desde, hasta, paso].map(Number));
  writeFileSync(hoja, Buffer.from(url.split(",")[1], "base64"));
} finally { await b.close(); }
