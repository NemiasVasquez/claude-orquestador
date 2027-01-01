// Prueba del motor: lo correcto pasa y lo que se vería mal se rechaza. Desde un proyecto con playwright: node probar.mjs
import { createHash } from "node:crypto";
import { spawn, spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const aqui = dirname(fileURLToPath(import.meta.url)), dir = mkdtempSync(join(tmpdir(), "reel-"));
const p = (extra, texto = "Hola mundo") => `<p style="position:absolute;left:130px;top:400px;font-size:80px;color:#fff;${extra}">${texto}</p>`;
const casos = [
  ["correcto", p(""), 0, ""],
  ["arriba", p("top:100px"), 1, "tapado arriba"],
  ["botones", p("left:600px;top:900px"), 1, "tapado derecha"],
  ["abajo", p("top:1300px"), 1, "tapado abajo"],
  ["cubierto", p("") + `<div style="position:absolute;left:100px;top:380px;width:300px;height:200px;background:#f00"></div>`, 1, "cubierto por div"],
  ["encimado", p("") + p("top:420px", "Otro texto"), 1, "encimado con"],
  ["chico", p("font-size:20px"), 1, "letra chica"],
  ["imagen rota", p("") + `<img src="no-existe.png">`, 1, "No cargó"],
  ["personaje encima", p("") + `<div data-personaje style="position:absolute;left:100px;top:380px"></div>`, 1, "cubierto por rect"],
  ["cuadro vacio", p("").replace("<p ", '<p class="m-golpe" '), 1, "primer cuadro sale sin"],
  ["solo imagen", `<div data-decorativo style="width:500px;height:500px;background:#0f0"></div>`, 0, ""],
  ["post", p("top:1200px;left:70px"), 0, "", { alto: 1350 }],
  ["alto malo", p(""), 1, "entero par", { alto: "1350" }],
  ["decorativo", p("") + `<div data-decorativo>${p("top:50px", "fondo")}</div>`, 0, ""],
];
let mal = 0;
writeFileSync(join(dir, "figura.mjs"), `export function figura() { return '<svg width="400" height="300"><rect width="400" height="300" fill="#0f0"/></svg>'; }`);
const guion = (nombre, html, mas, voz) => {
  const ruta = join(dir, `${nombre}.mjs`);
  writeFileSync(ruta, `export default ${JSON.stringify({ ...mas, id: nombre, personaje: { archivo: "figura.mjs", funcion: "figura" }, escenas: [{ id: "x", dur: 1, fondo: "#222", html, voz }] })}`);
  return ruta;
};
const reel = (ruta, ...mas) => new Promise((ok) => {
  const h = spawn("node", [join(aqui, "reel.mjs"), ruta, dir, ...mas]);
  let error = "";
  h.stderr.on("data", (d) => { error += d; });
  h.on("close", (codigo) => ok({ codigo, error }));
});
// Voz ya guardada (un tono) para probar los subtítulos sin pedirla a nadie.
const conVoz = (nombre, html, mas) => {
  const frase = "Uno dos tres cuatro cinco seis", v = { voz: "x", ritmo: "+0%", proveedor: "google", modelo: "m", estilo: "", tempo: 1 };
  const base = join(dir, nombre, "voz", createHash("sha1").update([v.voz, v.ritmo, v.modelo, v.estilo, v.tempo, frase, 0].join("|")).digest("hex").slice(0, 16));
  mkdirSync(dirname(base), { recursive: true });
  spawnSync("ffmpeg", ["-v", "error", "-y", "-f", "lavfi", "-i", "sine=duration=2", `${base}.mp3`]);
  writeFileSync(`${base}.json`, JSON.stringify(frase.split(" ").map((w, i) => [w, i / 3, (i + 1) / 3])));
  return reel(guion(nombre, html, { ...mas, voz: v }, frase), "--fotos");
};
const espera = async (nombre, corrida, codigo, mensaje) => {
  const r = await corrida, ok = r.codigo === codigo && r.error.includes(mensaje);
  console.log(`${ok ? "ok    " : "FALLA "} ${nombre}`);
  if (!ok) { mal++; console.log(r.codigo, r.error); }
};
try {
  // De 3 en 3: cada caso abre un navegador.
  const cola = casos.map(([nombre, html, codigo, mensaje, mas]) => () => espera(nombre, reel(guion(nombre.replace(" ", "-"), html, mas), "--fotos", "--sin-voz"), codigo, mensaje));
  cola.push(() => espera("video", reel(join(aqui, "ejemplo.mjs"), "--sin-voz"), 0, ""), () => espera("movimientos", reel(join(aqui, "ejemplo-movimientos.mjs"), "--fotos", "--sin-voz"), 0, ""), () => espera("frase enredada", reel(guion("enredada", p(""), { voz: { proveedor: "google" } }, "¿Cuántas de estas pagan una de estas?"), "--fotos"), 1, "repite «estas»"),
    () => espera("subtitulo encima", conVoz("encima", p("") + `<svg width="600" height="1300" style="position:absolute;left:120px;top:0"></svg>`), 1, "subtítulo encima de svg"),
    () => espera("lupa recortada", conVoz("lupa", p("") + `<div style="position:absolute;left:300px;top:850px;width:400px;height:300px;overflow:hidden"><svg width="600" height="1300" style="position:absolute;top:-600px"></svg></div>`, { subsY: 650 }), 0, ""),
    () => espera("subtitulo limpio", conVoz("limpio", p("") + `<svg width="600" height="400" style="position:absolute;left:120px;top:800px"></svg>`, { subsY: 650 }), 0, ""),
    () => { writeFileSync(join(dir, "ruido.mjs"), `export default { id: "ruido", escenas: [{ id: "x", dur: 1, html: ${JSON.stringify(p(""))}, efectos: [{ tipo: "bocina" }] }] }`); return espera("efecto desconocido", reel(join(dir, "ruido.mjs"), "--fotos", "--sin-voz"), 1, "Efecto desconocido"); },
    () => { writeFileSync(join(dir, "sonoro.mjs"), `export default { id: "sonoro", escenas: [{ id: "x", dur: 1, html: ${JSON.stringify(p(""))}, efectos: [{ tipo: "pop", t: 0.3 }] }] }`); return espera("con efectos", reel(join(dir, "sonoro.mjs"), "--sin-voz"), 0, ""); },
    () => espera("sin voz", reel(guion("muda", p("")), "--fotos"), 1, "no tiene voz"));
  await Promise.all([1, 2, 3].map(async () => { while (cola.length) await cola.shift()(); }));
  await espera("portada repetida", reel(guion("otra", p("")), "--fotos", "--sin-voz", `--contra=${join(dir, "correcto")}`), 1, "REPITE");
  const nivel = spawnSync("ffmpeg", ["-i", join(dir, "sonoro/9x16.mp4"), "-af", "volumedetect", "-f", "null", "-"], { encoding: "utf8" }).stderr.match(/max_volume: (-?[\d.]+|-inf)/)?.[1];
  if (!(Number(nivel) > -30)) { mal++; console.log(`FALLA  los efectos no suenan (${nivel} dB)`); }
  if (!statSync(join(dir, "ejemplo/9x16.mp4")).size) throw new Error("video vacío");
} finally {
  rmSync(dir, { recursive: true, force: true });
}
process.exit(mal ? 1 : 0);
