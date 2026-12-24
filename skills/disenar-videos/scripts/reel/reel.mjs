// Reel animado: node reel.mjs <guion.mjs> <salida> [--fotos] [--zona=todas] [--musica=pista.mp3]
// Se corre desde el proyecto (usa su Playwright) y necesita ffmpeg. Con voz, PYTHON = intérprete con ../guia/requisitos.txt.
// El tiempo es virtual: cada cuadro fija el instante de todas las animaciones CSS, así que el resultado no depende del equipo.
// Antes de codificar mide cada texto contra zonas.json: si la interfaz de la red lo taparía, no hay video.
import { createHash } from "node:crypto";
import { spawn, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const W = 1080, H = 1920, FPS = 30, CRUCE = 0.3, PAGINAS = 4;
const aqui = dirname(fileURLToPath(import.meta.url));
const libres = process.argv.slice(2).filter((a) => !a.startsWith("--"));
const opcion = (n) => process.argv.find((a) => a === `--${n}` || a.startsWith(`--${n}=`))?.slice(n.length + 3);
if (libres.length < 2) { console.error("Uso: node reel.mjs <guion.mjs> <salida> [--fotos] [--zona=todas] [--musica=pista.mp3]"); process.exit(2); }

const rutaGuion = resolve(libres[0]);
const g = (await import(pathToFileURL(rutaGuion))).default;
const zonas = JSON.parse(readFileSync(join(aqui, "zonas.json"), "utf8"));
const zona = zonas[opcion("zona") ?? "todas"];
if (!zona) throw new Error(`Zona desconocida. Hay: ${Object.keys(zonas).join(", ")}`);
const musica = opcion("musica") && resolve(opcion("musica"));
if (musica && !existsSync(musica)) throw new Error(`No existe ${musica}`);
const salida = resolve(libres[1], g.id);
mkdirSync(salida, { recursive: true });

const correr = (cmd, args) => {
  const r = spawnSync(cmd, args, { encoding: "utf8", env: { ...process.env, PYTHONIOENCODING: "utf8" } });
  if (r.status !== 0) throw new Error(`Falló ${cmd}: ${(r.stderr || r.error?.message || "").slice(-800)}`);
  return r.stdout;
};

// 1. Voz y tiempos
const VOZ = { voz: "es-PE-CamilaNeural", ritmo: "+0%", ...g.voz };
const textos = g.escenas.map((e) => e.voz).filter(Boolean);
if (textos.length) {
  writeFileSync(join(salida, "voces.json"), JSON.stringify({ ...VOZ, textos }));
  correr(process.env.PYTHON ?? "python", [join(aqui, "../guia/voz.py"), join(salida, "voces.json"), join(salida, "voz")]);
}
let t = 0;
const escenas = g.escenas.map((e) => {
  let voz;
  if (e.voz) {
    const base = join(salida, "voz", createHash("sha1").update(`${VOZ.voz}|${VOZ.ritmo}|${e.voz}`).digest("hex").slice(0, 16));
    voz = { mp3: `${base}.mp3`, palabras: JSON.parse(readFileSync(`${base}.json`, "utf8")) };
  }
  const dur = Math.max(e.dur ?? 0, voz ? 0.15 + voz.palabras.at(-1)[2] + 0.25 : 0);
  if (!dur) throw new Error(`La escena "${e.id}" necesita dur o voz`);
  const s = { id: e.id, html: e.html, fondo: e.fondo ?? "#000", transicion: e.transicion ?? "corte", voz, ini: t, dur: Math.round(dur * FPS) / FPS };
  t = Math.round((t + s.dur) * FPS) / FPS;
  return s;
});
const total = t;

// 2. Clips de la app: <img data-clip="ruta.webm" data-desde="1.5" data-vel="1"> se dibuja cuadro a cuadro
const carpetaGuion = dirname(rutaGuion);
const clips = {};
for (const [, ruta] of g.escenas.map((e) => e.html).join("").matchAll(/data-clip="([^"]+)"/g)) {
  if (clips[ruta]) continue;
  const dir = join(salida, "clips", createHash("sha1").update(ruta).digest("hex").slice(0, 10));
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
  correr("ffmpeg", ["-v", "error", "-y", "-i", resolve(carpetaGuion, ruta), "-vf", `fps=${FPS},scale='min(1080,iw)':-2`, "-q:v", "2", join(dir, "%05d.jpg")]);
  clips[ruta] = { dir: pathToFileURL(dir).href, n: readdirSync(dir).length };
}

// 3. Página
const fuentes = (g.fuentes ?? []).map((f) => `@font-face{font-family:"${f.familia}";font-weight:${f.peso ?? 400};src:url("${pathToFileURL(resolve(carpetaGuion, f.archivo)).href}")}`).join("\n");
const html = `<!doctype html><meta charset="utf-8"><base href="${pathToFileURL(carpetaGuion).href}/"><style>
*{box-sizing:border-box;margin:0}body{width:${W}px;height:${H}px;overflow:hidden;background:#000}
.escena{position:absolute;inset:0;overflow:hidden;visibility:hidden}
.subs{position:absolute;z-index:900;left:120px;width:660px;bottom:${H - 1230}px;text-align:center;font:800 54px/1.15 sans-serif;color:#fff;text-shadow:0 0 12px #000,0 3px 0 #000}
.subs b{color:#ffd23f;font-weight:inherit}
.mascara{position:absolute;z-index:999;background:rgba(255,0,60,.35);display:none}
${fuentes}
${readFileSync(join(aqui, "movimiento.css"), "utf8")}
${g.css ?? ""}</style>
${escenas.map((e, i) => `<section class="escena" id="${e.id}" style="z-index:${i};background:${e.fondo}">${e.html}</section>`).join("\n")}
<div class="subs"></div>
${[[0, 0, W, zona.arriba], [0, H - zona.abajo, W, zona.abajo], [0, 0, zona.izquierda, H], [W - zona.derecha, 0, zona.derecha, H],
  ...(zona.botones ? [[W - zona.botones.derecha, zona.botones.desdeY, zona.botones.derecha, H]] : [])]
  .map(([x, y, w, h]) => `<i class="mascara" style="left:${x}px;top:${y}px;width:${w}px;height:${h}px"></i>`).join("")}`;
writeFileSync(join(salida, "reel.html"), html);

function enPagina({ escenas, zona, clips, CRUCE, W, H, FPS }) {
  const secciones = [...document.querySelectorAll(".escena")];
  const subs = document.querySelector(".subs");
  const animaciones = document.getAnimations().map((a) => (a.pause(), { a, i: secciones.indexOf(a.effect.target.closest(".escena")) }));
  const actual = (t) => { const i = escenas.findIndex((e) => t < e.ini + e.dur - 1e-6); return i < 0 ? escenas.length - 1 : i; };
  const grupos = escenas.map((e) => {
    const out = [];
    for (const p of e.voz?.palabras ?? []) {
      const g = out.at(-1);
      if (!g || g.length === 4 || p[1] - g.at(-1)[2] > 0.35) out.push([p]); else g.push(p);
    }
    return out;
  });

  /** Pone la página en el instante t. Devuelve una firma: si no cambia, el cuadro es idéntico al anterior. */
  window.poner = async (t) => {
    const i = actual(t), local = t - escenas[i].ini;
    const cruza = i > 0 && escenas[i].transicion !== "corte" && local < CRUCE;
    const k = cruza ? 1 - (1 - local / CRUCE) ** 3 : 1;
    const instante = (j) => (j === i ? local : escenas[j].dur);
    const firma = [i, k];
    secciones.forEach((s, j) => { s.style.visibility = j === i || (cruza && j === i - 1) ? "visible" : "hidden"; });
    const s = secciones[i].style, modo = escenas[i].transicion;
    s.opacity = cruza && modo === "funde" ? k : 1;
    s.transform = cruza && modo === "sube" ? `translateY(${(1 - k) * H}px)` : cruza && modo === "desliza" ? `translateX(${(1 - k) * W}px)` : "none";
    s.clipPath = cruza && modo === "circulo" ? `circle(${k * 75}% at 50% 40%)` : "none";
    for (const { a, i: j } of animaciones) {
      if (j !== i && !(cruza && j === i - 1)) continue;
      a.currentTime = instante(j) * 1000;
      firma.push(a.effect.getComputedTiming().progress);
    }
    const cargas = [];
    for (const img of document.querySelectorAll("img[data-clip]")) {
      const j = secciones.indexOf(img.closest(".escena")), c = clips[img.dataset.clip];
      if (j !== i && !(cruza && j === i - 1)) continue;
      const n = Math.min(c.n, Math.max(1, 1 + Math.round((Number(img.dataset.desde ?? 0) + instante(j) * Number(img.dataset.vel ?? 1)) * FPS)));
      const src = `${c.dir}/${String(n).padStart(5, "0")}.jpg`;
      firma.push(n);
      if (img.src !== src) { img.src = src; cargas.push(img.decode()); }
    }
    const voz = local - 0.15;
    const grupo = grupos[i].findLast((g) => voz >= g[0][1]) ?? [];
    const dicha = grupo.findLastIndex((p) => voz >= p[1]);
    subs.replaceChildren(...grupo.flatMap(([p], n) => { const e = document.createElement(n === dicha ? "b" : "span"); e.textContent = p; return [e, " "]; }));
    firma.push(grupo[0]?.[1], dicha);
    await Promise.all(cargas);
    return JSON.stringify(firma);
  };

  /** Textos y [data-clave] que tapa la interfaz, se enciman o no se leen, en el instante ya puesto. */
  window.revisar = (t) => {
    const i = actual(t), fallos = [], cajas = [];
    // Algo que todavía está entrando se mide cuando se detiene; los movimientos lentos sí cuentan.
    const enMovimiento = new Set(animaciones.filter(({ a, i: j }) => {
      const c = a.effect.getComputedTiming();
      return j === i && c.activeDuration <= 1200 && a.currentTime < c.endTime;
    }).map(({ a }) => a.effect.target));
    const visible = (el) => {
      for (let e = el, o = 1; e && e !== document.body; e = e.parentElement) {
        const c = getComputedStyle(e);
        if ((o *= Number(c.opacity)) < 0.05 || c.display === "none" || c.visibility === "hidden" || enMovimiento.has(e) || e.hasAttribute("data-decorativo")) return false;
      }
      return true;
    };
    const medir = (el, r, nombre) => {
      if (r.width < 1 || r.height < 1) return;
      const der = W - (zona.botones && r.bottom > zona.botones.desdeY ? zona.botones.derecha : zona.derecha);
      const exceso = { arriba: zona.arriba - r.top, abajo: r.bottom - (H - zona.abajo), izquierda: zona.izquierda - r.left, derecha: r.right - der };
      for (const [lado, px] of Object.entries(exceso)) if (px > 1) fallos.push({ escena: escenas[i].id, t, nombre, que: `tapado ${lado}`, px: Math.round(px) });
    };
    for (const raiz of [secciones[i], subs]) {
      const nodos = document.createTreeWalker(raiz, NodeFilter.SHOW_TEXT);
      while (nodos.nextNode()) {
        const n = nodos.currentNode, el = n.parentElement, nombre = n.textContent.trim().replace(/\s+/g, " ").slice(0, 40);
        if (!nombre || ["STYLE", "SCRIPT"].includes(el.tagName) || !visible(el)) continue;
        const rango = document.createRange();
        rango.selectNodeContents(n);
        const escala = el.offsetWidth ? el.getBoundingClientRect().width / el.offsetWidth : 1;
        const cuerpo = parseFloat(getComputedStyle(el).fontSize) * escala;
        if (cuerpo < 32) fallos.push({ escena: escenas[i].id, t, nombre, que: "letra chica", px: Math.round(cuerpo) });
        for (const r of rango.getClientRects()) {
          // La caja de línea es más alta que la letra: se recorta para no marcar interlineados apretados.
          const aire = r.height * 0.18, c = { left: r.left, right: r.right, top: r.top + aire, bottom: r.bottom - aire, width: r.width, height: r.height - 2 * aire };
          medir(el, c, nombre);
          for (const k of [0.1, 0.5, 0.9]) {
            const encima = document.elementsFromPoint(c.left + c.width * k, (c.top + c.bottom) / 2);
            const tapa = encima.slice(0, Math.max(0, encima.findIndex((e) => e === el || e.contains(el)))).find((e) => {
              const s = getComputedStyle(e);
              return !el.contains(e) && !e.classList.contains("m-brillo") && Number(s.opacity) > 0.3
                && (["IMG", "VIDEO", "CANVAS"].includes(e.tagName) || s.backgroundImage !== "none" || !/^rgba\(.*, 0\)$/.test(s.backgroundColor));
            });
            if (tapa) { fallos.push({ escena: escenas[i].id, t, nombre, que: `cubierto por ${tapa.tagName.toLowerCase()}${tapa.className ? "." + tapa.className : ""}`, px: Math.round(c.height) }); break; }
          }
          for (const o of cajas) {
            const ancho = Math.min(c.right, o.c.right) - Math.max(c.left, o.c.left), alto = Math.min(c.bottom, o.c.bottom) - Math.max(c.top, o.c.top);
            if (o.n !== n && ancho > 4 && alto > 4) fallos.push({ escena: escenas[i].id, t, nombre, que: `encimado con "${o.nombre}"`, px: Math.round(alto) });
          }
          cajas.push({ n, nombre, c });
        }
      }
    }
    // Un número que cuenta se dibuja con ::after: no tiene nodo de texto que medir.
    for (const el of secciones[i].querySelectorAll("[data-clave], .m-cuenta")) if (visible(el)) medir(el, el.getBoundingClientRect(), el.dataset.clave || el.className);
    return fallos;
  };
}

const pedir = createRequire(join(process.cwd(), "x.js"));
const paquete = ["playwright", "@playwright/test"].find((x) => { try { return pedir.resolve(x); } catch { return false; } });
if (!paquete) throw new Error("Corre esto desde un proyecto con playwright instalado");
const { chromium } = pedir(paquete);
const navegador = await chromium.launch({ args: ["--allow-file-access-from-files"] });
const rotos = new Set();
async function abrir() {
  const p = await navegador.newPage({ viewport: { width: W, height: H } });
  p.on("requestfailed", (r) => rotos.add(r.url()));
  await p.goto(pathToFileURL(join(salida, "reel.html")).href);
  await p.evaluate(() => Promise.all([...document.fonts].map((f) => f.load().catch(() => {}))));
  await p.evaluate(enPagina, { escenas, zona, clips, CRUCE, W, H, FPS });
  if (rotos.size) throw new Error(`No cargó: ${[...rotos].join(", ")}`);
  return p;
}

try {
  // 4. Control: zona segura, textos encimados y tamaño de letra
  const p = await abrir();
  const fallos = new Map();
  for (const e of escenas) {
    const fin = e.ini + e.dur - 1 / FPS, instantes = [];
    for (let x = e.ini + 0.6; x < fin; x += 0.2) instantes.push(x);
    for (const x of [...instantes, fin]) {
      await p.evaluate((x) => window.poner(x), x);
      for (const f of await p.evaluate((x) => window.revisar(x), x)) {
        const clave = `${f.escena}|${f.nombre}|${f.que}`;
        if (!fallos.has(clave) || fallos.get(clave).px < f.px) fallos.set(clave, f);
      }
    }
  }
  const hoja = join(salida, "hoja");
  rmSync(hoja, { recursive: true, force: true });
  mkdirSync(hoja);
  await p.addStyleTag({ content: ".mascara{display:block!important}" });
  let n = 0;
  for (const e of escenas) for (const x of [e.ini + e.dur * 0.4, e.ini + e.dur - 1 / FPS]) {
    await p.evaluate((x) => window.poner(x), x);
    await p.screenshot({ path: join(hoja, `${String(++n).padStart(2, "0")}.png`) });
  }
  const cols = Math.min(6, n);
  correr("ffmpeg", ["-v", "error", "-y", "-i", join(hoja, "%02d.png"), "-vf", `scale=320:-1,tile=${cols}x${Math.ceil(n / cols)}:padding=8:color=white`, "-frames:v", "1", "-q:v", "3", join(salida, "control.jpg")]);
  rmSync(hoja, { recursive: true });
  await p.close();
  console.log(`Control: ${join(salida, "control.jpg")}`);
  if (fallos.size) {
    for (const f of fallos.values()) console.error(`  ${f.escena} ${f.t.toFixed(1)}s  ${f.que} (${f.px} px)  "${f.nombre}"`);
    console.error(`${fallos.size} problema(s). Corrige el guion: no se generó el video.`);
    process.exitCode = 1;
  } else if (opcion("fotos") === undefined) await codificar();
} finally {
  await navegador.close();
}

// 5. Video y audio
async function codificar() {
  const paginas = await Promise.all(Array.from({ length: PAGINAS }, abrir));
  const mudo = join(salida, "mudo.mp4"), final = join(salida, "9x16.mp4");
  const ff = spawn("ffmpeg", ["-v", "error", "-y", "-f", "image2pipe", "-framerate", String(FPS), "-c:v", "mjpeg", "-i", "-", "-c:v", "libx264", "-crf", "18", "-pix_fmt", "yuv420p", "-r", String(FPS), mudo], { stdio: ["pipe", "inherit", "inherit"] });
  const cerrado = new Promise((ok, mal) => ff.on("close", (c) => (c ? mal(new Error(`ffmpeg ${c}`)) : ok())));
  const cuadros = Math.round(total * FPS), portada = Math.round(escenas[0].dur * FPS) - 1;
  const previos = paginas.map(() => ({}));
  for (let f = 0; f < cuadros; f += PAGINAS) {
    const tanda = await Promise.all(paginas.map(async (p, j) => {
      if (f + j >= cuadros) return null;
      const firma = await p.evaluate((x) => window.poner(x), (f + j) / FPS);
      if (firma !== previos[j].firma) previos[j] = { firma, foto: await p.screenshot({ type: "jpeg", quality: 92 }) };
      return previos[j].foto;
    }));
    for (const [j, foto] of tanda.entries()) {
      if (!foto) continue;
      if (f + j === portada) writeFileSync(join(salida, "portada.jpg"), foto);
      if (!ff.stdin.write(foto)) await new Promise((ok) => ff.stdin.once("drain", ok));
    }
  }
  ff.stdin.end();
  await cerrado;

  const voces = escenas.filter((e) => e.voz);
  const entradas = ["-i", mudo, ...voces.flatMap((e) => ["-i", e.voz.mp3]), ...(musica ? ["-stream_loop", "-1", "-i", musica] : [])];
  const formato = "aresample=48000,aformat=channel_layouts=stereo";
  const cierre = `loudnorm=I=-14:TP=-1.5,aresample=48000,apad,atrim=0:${total}[a]`;
  const vocesMezcla = voces.map((e, i) => `[${i + 1}:a]${formato},adelay=${Math.round((e.ini + 0.15) * 1000)}:all=1[v${i}]`).join(";")
    + `;${voces.map((_, i) => `[v${i}]`).join("")}amix=inputs=${voces.length}:normalize=0,apad,atrim=0:${total}[voz]`;
  const pista = `[${voces.length + 1}:a]${formato},atrim=0:${total},afade=t=in:d=0.2,afade=t=out:st=${Math.max(0, total - 1)}:d=1`;
  const filtro = voces.length && musica
    ? `${vocesMezcla};[voz]asplit[v][llave];${pista},volume=0.4[mu];[mu][llave]sidechaincompress=threshold=0.04:ratio=6:attack=15:release=350[baja];[v][baja]amix=inputs=2:normalize=0,${cierre}`
    : voces.length ? `${vocesMezcla};[voz]${cierre}` : musica ? `${pista},${cierre}` : `anullsrc=r=48000:cl=stereo,atrim=0:${total}[a]`;
  correr("ffmpeg", ["-v", "error", "-y", ...entradas, "-filter_complex", filtro, "-map", "0:v", "-map", "[a]", "-c:v", "copy", "-c:a", "aac", "-b:a", "160k", "-t", String(total), "-movflags", "+faststart", final]);
  rmSync(mudo);

  const datos = JSON.parse(correr("ffprobe", ["-v", "error", "-show_entries", "stream=codec_name,width,height,r_frame_rate:format=duration", "-of", "json", final]));
  const [v, a] = datos.streams;
  if (v.codec_name !== "h264" || v.width !== W || v.height !== H || v.r_frame_rate !== `${FPS}/1` || a?.codec_name !== "aac") throw new Error(`Salida inválida: ${JSON.stringify(datos)}`);
  console.log(`${final} · ${Number(datos.format.duration).toFixed(1)} s · ${W}×${H} · ${FPS} fps`);
}
