// Reel animado: node reel.mjs <guion.mjs> <salida> [--fotos [--cada=0.5]] [--zona=todas] [--musica=pista.mp3] [--contra=carpeta]
// --contra: carpeta con los videos o piezas anteriores; si la portada repite la composición de una de las 9 últimas, no hay video.
// `biblioteca` en el guion suma los componentes, la música y los efectos de iPool23 (biblioteca.mjs); cada escena los dibuja en `lienzo` y `frente`.
// Todo reel lleva voz (--sin-voz solo si la persona lo pide). Por defecto edge-tts (PYTHON = intérprete con ../guia/requisitos.txt);
// con voz.proveedor "google", Gemini TTS con la sesión de gcloud o, en un servidor, con GOOGLE_VOZ_CUENTA_B64; con "gemini", GEMINI_API_KEY (suena más grave). Se corre desde el proyecto (usa su Playwright) y necesita ffmpeg.
// El tiempo es virtual: cada cuadro fija el instante de todas las animaciones CSS, así que el resultado no depende del equipo.
// Antes de codificar mide cada texto contra zonas.json: si la interfaz de la red lo taparía, no hay video.
import { createHash } from "node:crypto";
import { spawn, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, statSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { basename, dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { ritmo } from "./ritmo.mjs";
import { cortar, muletillas } from "./cortar.mjs";
import { tokenDeCuenta } from "./cuenta-google.mjs";
import { tono } from "./tono.mjs";
import { pista as pistaEfectos } from "./efectos.mjs";
import { guionesBiblioteca, ordenSonido } from "./biblioteca.mjs";

const W = 1080, FPS = 30, CRUCE = 0.3, PAGINAS = 4;
const aqui = dirname(fileURLToPath(import.meta.url));
const libres = process.argv.slice(2).filter((a) => !a.startsWith("--"));
const opcion = (n) => process.argv.find((a) => a === `--${n}` || a.startsWith(`--${n}=`))?.slice(n.length + 3);
if (libres.length < 2) { console.error("Uso: node reel.mjs <guion.mjs> <salida> [--fotos [--cada=0.5]] [--zona=todas] [--musica=pista.mp3] [--contra=carpeta]"); process.exit(2); }

const rutaGuion = resolve(libres[0]);
const g = (await import(pathToFileURL(rutaGuion))).default;
// alto: 1350 hace un post 4:5 con las mismas escenas y controles (sin interfaz encima, solo margen).
const H = g.alto ?? 1920;
if (!Number.isInteger(H) || H % 2) throw new Error("`alto` debe ser un entero par, por ejemplo 1350");
const zonas = JSON.parse(readFileSync(join(aqui, "zonas.json"), "utf8"));
const zona = H === 1920 ? zonas[opcion("zona") ?? "todas"] : { arriba: 60, abajo: 60, izquierda: 60, derecha: 60 };
if (!zona) throw new Error(`Zona desconocida. Hay: ${Object.keys(zonas).join(", ")}`);
let musica = opcion("musica") && resolve(opcion("musica"));
if (musica && !existsSync(musica)) throw new Error(`No existe ${musica}`);
const contra = opcion("contra") && resolve(opcion("contra"));
if (contra && !existsSync(contra)) throw new Error(`No existe ${contra}`);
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
if (!textos.length && opcion("sin-voz") === undefined) throw new Error("El guion no tiene voz: escribe `voz` en las escenas (o pasa --sin-voz si la persona pidió un video mudo)");
for (const e of g.escenas) {
  const r = !e.repite && repetida(e.voz ?? "");
  if (r) throw new Error(`Escena "${e.id}": la frase repite «${r}» y suena enredada. Dilo con otras palabras (o pon \`repite: true\` si es a propósito): "${e.voz}"`);
}
const duracion = (f) => Number(correr("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", f]));
const UNA_TOMA = ["google", "gemini"].includes(VOZ.proveedor);
const hablan = g.escenas.filter((e) => e.voz);
// En una sola toma el archivo depende de toda la locución; con edge-tts, solo de su frase.
const hash = (e) => createHash("sha1").update([VOZ.voz, VOZ.ritmo, ...(UNA_TOMA ? [VOZ.modelo, VOZ.estilo, VOZ.tempo, textos.join("\n"), hablan.indexOf(e)] : [e.voz])].join("|")).digest("hex").slice(0, 16);
if (UNA_TOMA) {
  if (textos.length) await locucion(hablan, hablan.map((e) => join(salida, "voz", hash(e))));
} else if (textos.length) {
  writeFileSync(join(salida, "voces.json"), JSON.stringify({ ...VOZ, textos }));
  correr(process.env.PYTHON ?? "python", [join(aqui, "../guia/voz.py"), join(salida, "voces.json"), join(salida, "voz")]);
}
let t = 0;
const escenas = g.escenas.map((e) => {
  let voz;
  if (e.voz) {
    const base = join(salida, "voz", hash(e));
    voz = { mp3: `${base}.mp3`, palabras: JSON.parse(readFileSync(`${base}.json`, "utf8")), boca: volumen(`${base}.mp3`) };
  }
  const dur = Math.max(e.dur ?? 0, voz ? 0.15 + voz.palabras.at(-1)[2] + 0.25 : 0);
  if (!dur) throw new Error(`La escena "${e.id}" necesita dur o voz`);
  const s = { id: e.id, html: e.html, fondo: e.fondo ?? "#000", transicion: e.transicion ?? "corte", voz, efectos: e.efectos ?? [], lienzo: e.lienzo, frente: e.frente, ini: t, dur: Math.round(dur * FPS) / FPS };
  t = Math.round((t + s.dur) * FPS) / FPS;
  return s;
});
const total = t;
const efectos = escenas.flatMap((e) => e.efectos.map((x) => ({ ...x, t: e.ini + (x.t ?? 0) })));
// g.biblioteca: componentes, música y efectos de la biblioteca privada (biblioteca.mjs). Sin ella, los efectos se generan aquí.
const B = g.biblioteca && { ...g.biblioteca, carpeta: resolve(g.biblioteca.carpeta) };
const pedidoSonido = B?.musica && join(salida, "sonido.json");
if (pedidoSonido) {
  writeFileSync(pedidoSonido, JSON.stringify({ carpeta: B.carpeta, salida, dur: total, musica: B.musica, desde: B.desde ?? 0, efectos }));
  correr(process.env.PYTHON ?? "python", ordenSonido(pedidoSonido));
  musica ||= join(salida, "musica.wav");
}
const sonidos = pedidoSonido ? null : pistaEfectos(efectos, total);

/** Primera palabra que se dice dos veces en la misma escena («de estas… una de estas»), sin contar el plural. */
function repetida(frase) {
  const vistas = new Set();
  for (const p of frase.toLowerCase().normalize("NFD").replace(/[^a-z0-9\s]/g, "").split(/\s+/)) {
    if (p.length < 4 || ["para", "pero", "como", "cada"].includes(p)) continue;
    const raiz = p.replace(/s$/, "");
    if (vistas.has(raiz)) return p;
    vistas.add(raiz);
  }
  return "";
}

/** Toda la locución en una sola petición: pedir cada frase por separado cambia la voz de una escena a otra. Se corta por las pausas. */
async function locucion(es, bases) {
  if (bases.every((b) => existsSync(`${b}.json`))) return;
  mkdirSync(join(salida, "voz"), { recursive: true });
  const pedirAudio = VOZ.proveedor === "gemini" ? audioGemini() : await audioGoogle();
  const partes = es.map((e) => e.voz.split(/\s+/)), peso = (p) => p.length + 1 + (/[.?!:]$/.test(p) ? 5 : /[,;]$/.test(p) ? 3 : 0);
  const pesos = partes.map((ps) => ps.reduce((s, p) => s + peso(p), 0));
  const esperado = textos.join(" ").length / 13 + es.length, crudo = join(salida, "voz", "toma.mp3");
  let cortes;
  for (let intento = 1; ; intento++) {
    const j = await pedirAudio().catch((err) => ({ error: err })); // red caída o respuesta que no es JSON: se reintenta
    let motivo = j.error?.message;
    if (j.audioContent) {
      const audio = Buffer.from(j.audioContent, "base64");
      if (j.pcm) spawnSync("ffmpeg", ["-v", "error", "-y", "-f", "s16le", "-ar", "24000", "-ac", "1", "-i", "-", "-b:a", "192k", crudo], { input: audio });
      else writeFileSync(crudo, audio);
      // A veces repite la frase o lee la indicación: se nota porque dura mucho más.
      if (duracion(crudo) > esperado * 1.6 + 1) motivo = `dura ${duracion(crudo).toFixed(1)} s y se esperaban ${esperado.toFixed(1)} s`;
      else {
        const m = muestras(crudo), hz = VOZ.tono ? tono(m) : 0;
        // El mismo servicio da tomas más graves o agudas, y suenan a otra persona.
        if (VOZ.tono && (hz < VOZ.tono[0] || hz > VOZ.tono[1])) motivo = `la toma suena a ${hz} Hz y la marca va de ${VOZ.tono.join(" a ")} Hz`;
        else if ((cortes = cortar(m, pesos))) {
          // Una frase corta puede empezar así («¡Hoy!, …»); varias, no.
          const n = muletillas(m, cortes);
          if (n < 2 || n < cortes.length * 0.3) break;
          motivo = `${n} frases empiezan con una muletilla («je», «eh»)`;
        }
        else motivo = "no se distinguen las pausas entre escenas";
      }
    }
    if (intento === 8) throw new Error(`Voz: ${motivo}`);
    await new Promise((ok) => setTimeout(ok, 4000));
  }
  const borde = (db) => `silenceremove=start_periods=1:start_threshold=${db}dB`;
  bases.forEach((base, i) => {
    const [ini, fin] = cortes[i];
    correr("ffmpeg", ["-v", "error", "-y", "-i", crudo, "-af", `atrim=${ini}:${fin},asetpts=PTS-STARTPTS,${borde(-45)},areverse,${borde(-55)},areverse,atempo=${VOZ.tempo ?? 1}`, "-b:a", "192k", `${base}.mp3`]);
    // shortcut: esta API no da el instante de cada palabra; se reparte por largo y pausas. Si el subtítulo se desfasa, frases más cortas.
    const segundos = duracion(`${base}.mp3`) / pesos[i];
    let t = 0;
    writeFileSync(`${base}.json`, JSON.stringify(partes[i].map((p) => { const a = t; t += peso(p) * segundos; return [p, a, t]; })));
  });
  rmSync(crudo);
}

function muestras(archivo) {
  const b = spawnSync("ffmpeg", ["-v", "error", "-i", archivo, "-f", "s16le", "-ac", "1", "-ar", "16000", "-"], { maxBuffer: 1 << 28 }).stdout;
  return new Int16Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length - (b.length % 2)));
}

function indicacion() {
  return `${VOZ.estilo ?? ""} Same speaker, same voice and same tone from beginning to end.${textos.length > 1 ? " [long pause] is never read aloud: it is one full second of silence." : ""}`.trim();
}

async function audioGoogle() {
  if (!VOZ.proyecto || !VOZ.modelo) throw new Error("voz con proveedor google necesita `modelo` y `proyecto`");
  const cuenta = process.env.GOOGLE_VOZ_CUENTA_B64;
  const token = cuenta ? await tokenDeCuenta(cuenta) : spawnSync("gcloud auth print-access-token", { shell: true, encoding: "utf8" }).stdout?.trim();
  if (!token) throw new Error("Sin sesión de Google: corre `gcloud auth login`");
  return () => fetch("https://texttospeech.googleapis.com/v1/text:synthesize", {
    method: "POST", signal: AbortSignal.timeout(120000),
    headers: { Authorization: `Bearer ${token}`, "x-goog-user-project": VOZ.proyecto, "Content-Type": "application/json; charset=utf-8" },
    body: JSON.stringify({ input: { prompt: indicacion(), text: textos.join("\n[long pause]\n") }, voice: { languageCode: VOZ.idioma ?? "es-US", name: VOZ.voz, modelName: VOZ.modelo }, audioConfig: { audioEncoding: "MP3" } }),
  }).then((r) => r.json());
}

/** `modelo` puede ser una lista: cada modelo tiene su cupo diario y, si uno se agota, sigue el siguiente. */
function audioGemini() {
  const modelos = [VOZ.modelo].flat(), clave = process.env.GEMINI_API_KEY;
  if (!clave || !modelos[0]) throw new Error("voz con proveedor gemini necesita `modelo` y la variable GEMINI_API_KEY");
  return async () => {
    let j;
    for (const m of modelos) {
      j = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${m}:generateContent`, {
        method: "POST", signal: AbortSignal.timeout(120000), headers: { "x-goog-api-key": clave, "Content-Type": "application/json" },
        body: JSON.stringify({ contents: [{ parts: [{ text: `${indicacion()}\n\n${textos.join("\n[long pause]\n")}` }] }], generationConfig: { responseModalities: ["AUDIO"], speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: VOZ.voz } } } } }),
      }).then((r) => r.json());
      const audio = j.candidates?.[0]?.content?.parts?.find((p) => p.inlineData)?.inlineData.data;
      if (audio) return { audioContent: audio, pcm: true };
    }
    return { error: j.error ?? new Error("Gemini no devolvió audio") };
  };
}

/** Volumen de la voz por cuadro (0 a 1): abre la boca del personaje. */
function volumen(mp3) {
  const pcm = spawnSync("ffmpeg", ["-v", "error", "-i", mp3, "-f", "s16le", "-ac", "1", "-ar", "16000", "-"], { maxBuffer: 1 << 28 }).stdout;
  const paso = Math.floor(16000 / FPS), v = [];
  for (let i = 0; i + paso <= pcm.length / 2; i += paso) {
    let s = 0;
    for (let j = i; j < i + paso; j++) s += (pcm.readInt16LE(j * 2) / 32768) ** 2;
    v.push(Math.sqrt(s / paso));
  }
  const max = Math.max(...v, 1e-6);
  return v.map((x) => Number(Math.min(1, (x / max) * 1.4).toFixed(2)));
}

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
const lienzo = (frente) => `<canvas class="lienzo" data-fondo data-decorativo data-frente="${frente}" width="${W}" height="${H}"></canvas>`;
const html = `<!doctype html><meta charset="utf-8"><base href="${pathToFileURL(carpetaGuion).href}/"><style>
*{box-sizing:border-box;margin:0}body{width:${W}px;height:${H}px;overflow:hidden;background:#000}
.escena{position:absolute;inset:0;overflow:hidden;visibility:hidden}
.subs{position:absolute;z-index:900;left:120px;width:660px;${g.subsY ? `top:${g.subsY}px` : `bottom:${Math.max(60, H - 1230)}px`};text-align:center;font:800 50px/1.2 sans-serif;color:#fff}
.subs p{display:inline-block;white-space:nowrap;font:inherit;background:#09090b;border-radius:16px;padding:8px 24px}
.subs p:empty{display:none}
.subs b{color:#ffd23f;font-weight:inherit}
.lienzo{position:absolute;inset:0;pointer-events:none}.lienzo[data-frente="1"]{mix-blend-mode:screen}
.mascara{position:absolute;z-index:999;background:rgba(255,0,60,.35);display:none}
${fuentes}
${readFileSync(join(aqui, "movimiento.css"), "utf8")}
${g.css ?? ""}</style>
${escenas.map((e, i) => `<section class="escena" id="${e.id}" style="z-index:${i};background:${e.fondo}">${e.lienzo ? lienzo(0) : ""}${e.html}${e.frente ? lienzo(1) : ""}</section>`).join("\n")}
<div class="subs"></div>
${[[0, 0, W, zona.arriba], [0, H - zona.abajo, W, zona.abajo], [0, 0, zona.izquierda, H], [W - zona.derecha, 0, zona.derecha, H],
  ...(zona.botones ? [[W - zona.botones.derecha, zona.botones.desdeY, zona.botones.derecha, H]] : [])]
  .map(([x, y, w, h]) => `<i class="mascara" style="left:${x}px;top:${y}px;width:${w}px;height:${h}px"></i>`).join("")}`;
// Personaje de la marca: { archivo, funcion }, una función sin imports que recibe { boca, parpadeo, ... } y devuelve SVG.
const personaje = g.personaje && `<script>window.personaje=(()=>{${readFileSync(resolve(carpetaGuion, g.personaje.archivo), "utf8").replace(/^export /gm, "")};return ${g.personaje.funcion}})()</script>`;
writeFileSync(join(salida, "reel.html"), html + (personaje ?? "") + (B ? guionesBiblioteca(B, escenas) : ""));

function enPagina({ escenas, zona, clips, CRUCE, W, H, FPS }) {
  const secciones = [...document.querySelectorAll(".escena")];
  const subs = document.querySelector(".subs");
  const animaciones = document.getAnimations().map((a) => (a.pause(), { a, i: secciones.indexOf(a.effect.target.closest(".escena")) }));
  const actual = (t) => { const i = escenas.findIndex((e) => t < e.ini + e.dur - 1e-6); return i < 0 ? escenas.length - 1 : i; };
  const tira = subs.appendChild(document.createElement("p"));
  const cabe = (g, max) => { tira.textContent = g.map(([p]) => p).join(" "); return tira.offsetWidth <= max; };
  // Una sola línea por vez, hasta 4 palabras, sin cruzar el final de una frase y repartidas para no dejar una palabra suelta.
  const partir = (frase, max) => frase.reduce((out, p) => { const g = out.at(-1); if (g && g.length < 4 && cabe([...g, p], max)) g.push(p); else out.push([p]); return out; }, []);
  const grupos = escenas.map((e) => {
    const frases = [];
    for (const p of e.voz?.palabras ?? []) {
      const f = frases.at(-1);
      if (!f || /[.?!:]$/.test(f.at(-1)[0]) || p[1] - f.at(-1)[2] > 0.35) frases.push([p]); else f.push(p);
    }
    return frases.flatMap((f) => {
      let mejor = partir(f, subs.offsetWidth);
      for (let max = subs.offsetWidth - 20; max > 100; max -= 20) { const g = partir(f, max); if (g.length > mejor.length) break; mejor = g; }
      return mejor;
    });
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
    // <div data-personaje='{"animo":"feliz","brazoDer":[140,20,12]}'>: un trío es [base, amplitud, velocidad] y se mueve solo.
    for (const el of document.querySelectorAll("[data-personaje]")) {
      const j = secciones.indexOf(el.closest(".escena")), x = instante(j);
      if (j !== i && !(cruza && j === i - 1)) continue;
      const boca = escenas[j].voz?.boca[Math.round((x - 0.15) * FPS)] ?? 0;
      const o = Object.fromEntries(Object.entries(JSON.parse(el.dataset.personaje || "{}")).map(([k, v]) => [k, Array.isArray(v) ? v[0] + v[1] * Math.sin(x * v[2]) : v]));
      el.innerHTML = window.personaje({ boca, parpadeo: (x + 1) % 2.7 < 0.12 ? 1 : 0, ...o });
      const alto = 1 + 0.02 * Math.sin(x * 6) + 0.05 * boca;
      el.firstElementChild.style.cssText = `display:block;transform-origin:50% 100%;transform:translateY(${6 * Math.sin(x * 4)}px) scale(${2 - alto},${alto})`;
      firma.push(x);
    }
    for (const c of document.querySelectorAll("canvas.lienzo")) {
      const j = secciones.indexOf(c.closest(".escena"));
      if (j !== i && !(cruza && j === i - 1)) continue;
      window.pintar(c, j, Number(c.dataset.frente), instante(j));
      firma.push(t);
    }
    const voz = local - 0.15;
    const grupo = grupos[i].findLast((g) => voz >= g[0][1]) ?? [];
    const dicha = grupo.findLastIndex((p) => voz >= p[1]);
    tira.replaceChildren(...grupo.flatMap(([p], n) => { const e = document.createElement(n === dicha ? "b" : "span"); e.textContent = p; return [e, " "]; }));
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
        if (Math.round(cuerpo) < 32) fallos.push({ escena: escenas[i].id, t, nombre, que: "letra chica", px: Math.round(cuerpo) });
        for (const r of rango.getClientRects()) {
          // La caja de línea es más alta que la letra: se recorta para no marcar interlineados apretados.
          const aire = r.height * 0.18, c = { left: r.left, right: r.right, top: r.top + aire, bottom: r.bottom - aire, width: r.width, height: r.height - 2 * aire };
          medir(el, c, nombre);
          for (const k of [0.1, 0.5, 0.9]) {
            const encima = document.elementsFromPoint(c.left + c.width * k, (c.top + c.bottom) / 2);
            const tapa = encima.slice(0, Math.max(0, encima.findIndex((e) => e === el || e.contains(el)))).find((e) => {
              const s = getComputedStyle(e);
              return !el.contains(e) && !e.classList.contains("m-brillo") && Number(s.opacity) > 0.3
                && (["IMG", "VIDEO", "CANVAS"].includes(e.tagName) || (e instanceof SVGGeometryElement && s.fill !== "none") || s.backgroundImage !== "none" || !/^rgba\(.*, 0\)$/.test(s.backgroundColor));
            });
            if (tapa) { fallos.push({ escena: escenas[i].id, t, nombre, que: `cubierto por ${tapa.tagName.toLowerCase()}${tapa.getAttribute("class") ? "." + tapa.getAttribute("class") : ""}`, px: Math.round(c.height) }); break; }
          }
          for (const o of cajas) {
            const ancho = Math.min(c.right, o.c.right) - Math.max(c.left, o.c.left), alto = Math.min(c.bottom, o.c.bottom) - Math.max(c.top, o.c.top);
            if (o.n !== n && ancho > 4 && alto > 4) fallos.push({ escena: escenas[i].id, t, nombre, que: `encimado con "${o.nombre}"`, px: Math.round(alto) });
          }
          cajas.push({ n, nombre, c });
        }
      }
    }
    // El subtítulo va sobre fondo limpio: ni encima de una imagen ni del personaje. Una foto de fondo entera se marca con data-fondo.
    const s = tira.getBoundingClientRect();
    if (s.width) for (const el of secciones[i].querySelectorAll("img, video, canvas, svg")) {
      let o = 1;
      const { left, right, top, bottom } = el.getBoundingClientRect(), r = { left, right, top, bottom };
      for (let e = el; e !== document.body; e = e.parentElement) {
        const c = getComputedStyle(e);
        o *= Number(c.opacity);
        // Solo cuenta lo que se ve: una lupa recorta la imagen que lleva dentro.
        if (e !== el && c.overflow === "hidden") {
          const m = e.getBoundingClientRect();
          Object.assign(r, { left: Math.max(r.left, m.left), right: Math.min(r.right, m.right), top: Math.max(r.top, m.top), bottom: Math.min(r.bottom, m.bottom) });
        }
      }
      const alto = Math.min(s.bottom, r.bottom) - Math.max(s.top, r.top);
      if (o > 0.3 && !el.closest("[data-fondo]") && alto > 1 && Math.min(s.right, r.right) - Math.max(s.left, r.left) > 1) {
        fallos.push({ escena: escenas[i].id, t, nombre: tira.textContent.trim(), que: `subtítulo encima de ${el.tagName.toLowerCase()} (mueve la imagen, cambia subsY o, si es una foto de fondo entera, márcala con data-fondo)`, px: Math.round(alto) });
        break;
      }
    }
    // Un número que cuenta se dibuja con ::after: no tiene nodo de texto que medir.
    for (const el of secciones[i].querySelectorAll("[data-clave], .m-cuenta, .m-rodillo")) if (visible(el)) medir(el, el.getBoundingClientRect(), el.dataset.clave || el.className);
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
  const errores = [];
  p.on("requestfailed", (r) => rotos.add(r.url()));
  p.on("pageerror", (e) => errores.push(e.message));
  await p.goto(pathToFileURL(join(salida, "reel.html")).href);
  await p.evaluate(() => Promise.all([...document.fonts].map((f) => f.load().catch(() => {}))));
  if (B) await p.evaluate(() => window.cargarBiblioteca?.());
  if (errores.length) throw new Error(`La página falló: ${errores[0]}`);
  await p.evaluate(enPagina, { escenas, zona, clips, CRUCE, W, H, FPS });
  if (rotos.size) throw new Error(`No cargó: ${[...rotos].join(", ")}`);
  return p;
}

try {
  // 4. Control: zona segura, textos encimados y tamaño de letra
  const p = await abrir();
  await p.evaluate(() => { window.MUESTRAS = 1; }); // el control no necesita el barrido de movimiento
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
  // Primer cuadro: ahí se decide si se quedan, y es la portada que toma Instagram. El texto más grande ya tiene que estar.
  await p.evaluate(() => window.poner(0));
  const vacio = await p.evaluate(() => {
    const textos = [...document.querySelector(".escena").querySelectorAll("*")].filter((e) => !e.closest("[data-decorativo]") && [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()));
    const mayor = textos.sort((a, b) => parseFloat(getComputedStyle(b).fontSize) - parseFloat(getComputedStyle(a).fontSize))[0];
    let o = 1;
    for (let e = mayor; e && e !== document.body; e = e.parentElement) { const c = getComputedStyle(e); o *= Number(c.opacity); if (/blur\((?!0px)/.test(c.filter) || c.clipPath !== "none") o = 0; }
    return !mayor || o < 0.9 ? mayor?.textContent.trim() ?? "(sin texto)" : "";
  });
  // Una historia o un post puede ser solo imagen; un reel, no.
  if (vacio && !(vacio === "(sin texto)" && opcion("sin-voz") !== undefined)) fallos.set("cuadro 0", { escena: escenas[0].id, t: 0, nombre: vacio, que: "el primer cuadro sale sin el titular: quítale la animación de entrada (usa m-late)", px: 0 });
  // Portada: el último cuadro de la primera escena, que es lo que se ve en el perfil.
  await p.evaluate(() => { delete window.MUESTRAS; });
  await p.evaluate((x) => window.poner(x), escenas[0].dur - 1 / FPS);
  await p.screenshot({ path: join(salida, "portada.jpg"), type: "jpeg", quality: 92 });
  await p.evaluate(() => { window.MUESTRAS = 1; });
  const repetida = contra && compararPortada();
  const hoja = join(salida, "hoja");
  rmSync(hoja, { recursive: true, force: true });
  mkdirSync(hoja);
  await p.addStyleTag({ content: ".mascara{display:block!important}" });
  let n = 0;
  // --cada=0.5: un cuadro cada medio segundo, en hojas de 24, para juzgar el movimiento y no solo la composición.
  const cada = Number(opcion("cada")), ver = cada >= 0.1 ? Array.from({ length: Math.ceil(total / cada) }, (_, i) => i * cada) : escenas.flatMap((e) => [e.ini + e.dur * 0.4, e.ini + e.dur - 1 / FPS]);
  for (const x of ver) {
    await p.evaluate((x) => window.poner(x), x);
    await p.screenshot({ path: join(hoja, `${String(++n).padStart(3, "0")}.png`) });
  }
  const cols = Math.min(cada >= 0.1 ? 12 : 6, n), filas = cada >= 0.1 ? 2 : Math.ceil(n / cols), varias = n > cols * filas;
  for (const f of readdirSync(salida)) if (/^control(-\d+)?\.jpg$/.test(f)) rmSync(join(salida, f));
  correr("ffmpeg", ["-v", "error", "-y", "-i", join(hoja, "%03d.png"), "-vf", `scale=320:-1,tile=${cols}x${filas}:padding=8:color=white`, ...(varias ? [] : ["-frames:v", "1"]), "-q:v", "3", join(salida, varias ? "control-%d.jpg" : "control.jpg")]);
  rmSync(hoja, { recursive: true });
  await p.close();
  console.log(`Control: ${join(salida, varias ? "control-1.jpg y siguientes" : "control.jpg")}`);
  if (fallos.size) {
    for (const f of fallos.values()) console.error(`  ${f.escena} ${f.t.toFixed(1)}s  ${f.que} (${f.px} px)  "${f.nombre}"`);
    console.error(`${fallos.size} problema(s). Corrige el guion: no se generó el video.`);
    process.exitCode = 1;
  } else if (repetida) {
    console.error(`${repetida}\nLa portada repite una pieza anterior. Cambia la estructura (referencias/guiones.md): no se generó el video.`);
    process.exitCode = 1;
  } else if (opcion("fotos") === undefined) await codificar();
} finally {
  await navegador.close();
}

function compararPortada() {
  const anteriores = readdirSync(contra, { recursive: true }).map((f) => join(contra, f))
    .filter((f) => /^(portada|carrusel-9x16-1|.*4x5-1).*\.(jpe?g|png|webp)$/i.test(basename(f)) && basename(dirname(f)) !== g.id)
    .map((f) => [f, statSync(f).mtimeMs]).sort((a, b) => b[1] - a[1]).slice(0, 9).map(([f]) => f);
  if (!anteriores.length) { console.log("Sin portadas anteriores con que comparar."); return ""; }
  const r = spawnSync(process.env.PYTHON ?? "python", ["-I", join(aqui, "../../../disenar-posts/scripts/variedad.py"), join(salida, "portada.jpg"), "--contra", ...anteriores], { encoding: "utf8", env: { ...process.env, PYTHONUTF8: "1" } });
  if (r.status !== 0 && !r.stdout?.includes("REPITE")) throw new Error(`Falló variedad.py: ${(r.stderr || r.error?.message || "").slice(-400)}`);
  console.log(r.stdout.trim());
  return r.status ? r.stdout.trim() : "";
}

// 5. Video y audio
async function codificar() {
  // Un grano que no se nota: sin él, la compresión convierte los degradados en escalones y bloques. Y color de video (bt709, rango tv), no de foto.
  const GRANO = "scale=out_color_matrix=bt709:out_range=tv,format=yuv420p,noise=c0s=3:c0f=t";
  const tasa = Math.max(4, Math.min(11, Math.floor(360 / total))); // que pese menos de 50 MB, el tope de un bot de Telegram
  const paginas = await Promise.all(Array.from({ length: PAGINAS }, abrir));
  const mudo = join(salida, "mudo.mp4"), final = join(salida, "9x16.mp4");
  const ff = spawn("ffmpeg", ["-v", "error", "-y", "-f", "image2pipe", "-framerate", String(FPS), "-c:v", "mjpeg", "-i", "-", "-vf", GRANO, "-c:v", "libx264", "-crf", "16", "-maxrate", `${tasa}M`, "-bufsize", `${tasa * 2}M`, "-x264-params", "aq-mode=3:deblock=-1,-1", "-color_range", "tv", "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709", "-r", String(FPS), mudo], { stdio: ["pipe", "inherit", "inherit"] });
  const cerrado = new Promise((ok, mal) => ff.on("close", (c) => (c ? mal(new Error(`ffmpeg ${c}`)) : ok())));
  const cuadros = Math.round(total * FPS);
  const previos = paginas.map(() => ({}));
  for (let f = 0; f < cuadros; f += PAGINAS) {
    const tanda = await Promise.all(paginas.map(async (p, j) => {
      if (f + j >= cuadros) return null;
      const firma = await p.evaluate((x) => window.poner(x), (f + j) / FPS);
      if (firma !== previos[j].firma) previos[j] = { firma, foto: await p.screenshot({ type: "jpeg", quality: 98 }) };
      return previos[j].foto;
    }));
    for (const foto of tanda) {
      if (!foto) continue;
      if (!ff.stdin.write(foto)) await new Promise((ok) => ff.stdin.once("drain", ok));
    }
  }
  ff.stdin.end();
  await cerrado;

  const conSonido = join(salida, "efectos.wav");
  if (sonidos) writeFileSync(conSonido, sonidos);
  // Los efectos entran como una voz más, a menor volumen; la música se agacha con ambos.
  const voces = [...escenas.filter((e) => e.voz).map((e) => ({ archivo: e.voz.mp3, ms: Math.round((e.ini + 0.15) * 1000), vol: 1 })), ...(sonidos || pedidoSonido ? [{ archivo: conSonido, ms: 0, vol: pedidoSonido ? 0.9 : 0.45 }] : [])];
  const entradas = ["-i", mudo, ...voces.flatMap((e) => ["-i", e.archivo]), ...(musica ? ["-stream_loop", "-1", "-i", musica] : [])];
  const formato = "aresample=48000,aformat=channel_layouts=stereo";
  const cierre = `loudnorm=I=-14:TP=-1.5,aresample=48000,apad,atrim=0:${total}[a]`;
  const vocesMezcla = voces.map((e, i) => `[${i + 1}:a]${formato},volume=${e.vol},adelay=${e.ms}:all=1[v${i}]`).join(";")
    + `;${voces.map((_, i) => `[v${i}]`).join("")}amix=inputs=${voces.length}:normalize=0,apad,atrim=0:${total}[voz]`;
  const pista = `[${voces.length + 1}:a]${formato},atrim=0:${total},afade=t=in:d=0.2,afade=t=out:st=${Math.max(0, total - 1)}:d=1`;
  const filtro = voces.length && musica
    ? `${vocesMezcla};[voz]asplit[v][llave];${pista},volume=0.4[mu];[mu][llave]sidechaincompress=threshold=0.04:ratio=6:attack=15:release=350[baja];[v][baja]amix=inputs=2:normalize=0,${cierre}`
    : voces.length ? `${vocesMezcla};[voz]${cierre}` : musica ? `${pista},${cierre}` : `anullsrc=r=48000:cl=stereo,atrim=0:${total}[a]`;
  correr("ffmpeg", ["-v", "error", "-y", ...entradas, "-filter_complex", filtro, "-map", "0:v", "-map", "[a]", "-c:v", "copy", "-c:a", "aac", "-b:a", "160k", "-t", String(total), "-movflags", "+faststart", final]);
  rmSync(mudo);
  for (const f of [conSonido, join(salida, "musica.wav"), join(salida, "sonido.json")]) rmSync(f, { force: true });

  const datos = JSON.parse(correr("ffprobe", ["-v", "error", "-show_entries", "stream=codec_name,width,height,r_frame_rate:format=duration", "-of", "json", final]));
  const [v, a] = datos.streams;
  if (v.codec_name !== "h264" || v.width !== W || v.height !== H || v.r_frame_rate !== `${FPS}/1` || a?.codec_name !== "aac") throw new Error(`Salida inválida: ${JSON.stringify(datos)}`);
  if (total > 15) console.log(`AVISO: dura ${total.toFixed(1)} s. En una cuenta chica casi nadie pasa de 5 s: adelanta el desenlace o recorta.`);
  // Control final: con la biblioteca se exige el ritmo de sus videos; sin ella solo se avisa.
  const mal = ritmo(final);
  if (mal.length) {
    console.log(`RITMO: ${mal.join("; ")}. Algo debe cambiar cada 1,5 s (referencias/biblioteca-externa.md, «Revisión en tres momentos»).`);
    if (B) { renameSync(final, join(salida, "9x16-rechazado.mp4")); throw new Error(`No pasa el control de ritmo: ${mal.join("; ")}`); }
  }
  console.log(`${final} · ${Number(datos.format.duration).toFixed(1)} s · ${W}×${H} · ${FPS} fps`);
}
