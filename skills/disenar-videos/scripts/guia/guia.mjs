// Video guía con voz: node guia.mjs <guion.mjs> <carpeta de salida> [--sin-video]
// Se corre desde el proyecto (usa su Playwright). PYTHON = intérprete con requisitos.txt instalado.
// La app se graba como estados reales a 2x en una línea de tiempo virtual: la voz manda, y cursor, cámara y
// resaltados se dibujan después (montar.py), siempre nítidos y a 30 fps.
import { createHash } from "node:crypto";
import { spawnSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const { chromium } = createRequire(join(process.cwd(), "x.js"))("@playwright/test");
const aqui = dirname(fileURLToPath(import.meta.url));
const [rutaGuion, rutaSalida] = process.argv.slice(2);
const g = (await import(pathToFileURL(resolve(rutaGuion)))).default;
const salida = resolve(rutaSalida, g.id);
const fotos = join(salida, "fotos");
mkdirSync(fotos, { recursive: true });

const PY = process.env.PYTHON ?? "python";
const python = (...args) => {
  const r = spawnSync(PY, args, { stdio: "inherit", env: { ...process.env, PYTHONIOENCODING: "utf8" } });
  if (r.status !== 0) throw new Error(`Falló ${args[0]}`);
};

const VOZ = { voz: "es-PE-CamilaNeural", ritmo: "-4%", ...g.voz };
const VISTA = { width: 1440, height: 810 };
const TODO = [0, 0, VISTA.width, VISTA.height];
const PAUSA = 0.45;
const redondo = (n) => Math.round(n * 1000) / 1000;
const plano = (s) => s.toLowerCase().normalize("NFD").replace(/[^a-z0-9]/g, "");

// 1. Voz
const textos = g.escenas.flatMap((e) => (e.pasos ?? [e]).map((p) => p.voz));
writeFileSync(join(salida, "voces.json"), JSON.stringify({ ...VOZ, textos }));
python(join(aqui, "voz.py"), join(salida, "voces.json"), join(salida, "voz"));
const locucion = (texto) => {
  const base = join(salida, "voz", createHash("sha1").update(`${VOZ.voz}|${VOZ.ritmo}|${texto}`).digest("hex").slice(0, 16));
  const palabras = JSON.parse(readFileSync(`${base}.json`, "utf8"));
  return { mp3: `${base}.mp3`, palabras, dur: palabras.at(-1)[2] };
};

let t = 0;
let serie = 0;
const voces = [];
const escenas = [];

/** Empieza una locución y devuelve `al(palabra)`: el instante en que se dice, buscando hacia adelante. */
function hablar(texto) {
  const v = locucion(texto);
  const ini = t;
  voces.push({ texto, mp3: v.mp3, ini: redondo(ini), dur: v.dur, palabras: v.palabras });
  let desde = 0;
  const al = (palabra) => {
    const i = v.palabras.findIndex(([p], n) => n >= desde && plano(p) === plano(palabra));
    if (i < 0) throw new Error(`"${palabra}" no se dice (en orden) en: ${texto}`);
    desde = i + 1;
    return ini + v.palabras[i][1];
  };
  return { al, fin: ini + v.dur + PAUSA };
}

const navegador = await chromium.launch({ args: ["--lang=es-PE"], env: { ...process.env, LANGUAGE: "es" } });

// 2. Láminas animadas: solo se captura mientras algo se mueve
async function lamina(e) {
  const { al, fin } = hablar(e.voz);
  const ini = t;
  const tiempos = [];
  const cuando = (palabra) => { const s = palabra ? Math.max(0, al(palabra) - ini - 0.15) : 0; tiempos.push(s); return `--t:${s.toFixed(2)}s`; };
  const m = g.marca;
  const css = readFileSync(join(aqui, "lamina.css"), "utf8")
    .replace("FUENTE", `data:font/woff2;base64,${readFileSync(m.fuente).toString("base64")}`);
  const p = await navegador.newPage({ viewport: { width: 1920, height: 1080 } });
  await p.setContent(`<style>:root{--primario:${m.primario};--acento:${m.acento};--lienzo:${m.lienzo};--texto:${m.texto}}${css}</style>
    <body class="${e.oscura ? "oscura" : ""}"><div class="arco e"></div><div class="arco dos e" style="--t:.15s"></div><main>${e.html({ cuando, logo: m.logo, foto: (n) => `data:image/jpeg;base64,${readFileSync(join(fotos, `${n}.jpg`)).toString("base64")}` })}</main>`);
  await p.evaluate(() => Promise.all([document.fonts.load("700 40px Marca"), ...[...document.images].map((i) => i.decode())]));
  const eventos = [];
  const dur = fin - ini;
  for (let n = 0; n / 30 < dur; n++) {
    const s = n / 30;
    if (n > 0 && !tiempos.concat(0, 0.15).some((a) => s >= a && s <= a + 1.2)) continue;
    await p.evaluate((ms) => document.getAnimations().forEach((a) => { a.pause(); a.currentTime = ms; }), s * 1000);
    const img = join(fotos, `${serie++}.jpg`);
    await p.screenshot({ path: img, type: "jpeg", quality: 95 });
    eventos.push({ e: "img", t: redondo(ini + s), dur: 0, img });
  }
  await p.close();
  t = fin;
  escenas.push({ tipo: "lamina", oscura: !!e.oscura, capitulo: e.capitulo, ini: redondo(ini), fin: redondo(fin), eventos });
}

// 3. App real
async function prepararPagina(p) {
  p.setDefaultTimeout(15000);
  if (g.mascara) {
    await p.route("**/api/**", async (ruta) => {
      if (ruta.request().method() !== "GET") return ruta.continue();
      const r = await ruta.fetch();
      if (!(r.headers()["content-type"] ?? "").includes("json")) return ruta.fulfill({ response: r });
      return ruta.fulfill({ response: r, json: g.mascara(await r.json(), new URL(ruta.request().url())) });
    });
  }
}

/** Todo lo que se ve pasa por aquí: si aparece un dato real, la grabación se detiene. */
async function limpiarYRevisar(p) {
  const visto = await p.evaluate((cambios) => {
    const nodos = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    while (nodos.nextNode()) for (const [de, a] of cambios) {
      if (nodos.currentNode.data.includes(de)) nodos.currentNode.data = nodos.currentNode.data.replaceAll(de, a);
    }
    return `${document.body.innerText}\n${[...document.querySelectorAll("input,textarea")].map((i) => i.value).join("\n")}`;
  }, g.reemplazos ?? []);
  const fuga = g.revisar?.(visto);
  if (fuga) throw new Error(`Dato real en pantalla (${fuga}) en ${p.url()}`);
}

async function quieta(p) {
  await p.waitForTimeout(420);
  await p.waitForFunction(() => !document.querySelector('[aria-busy="true"], .animate-spin, .animate-pulse, [data-slot="skeleton"]'), null, { timeout: 12000 });
  await p.waitForTimeout(200);
}

function camarografo(p, eventos) {
  let camara = TODO;
  let camaraLibre = t;
  let cursor = [VISTA.width * 0.62, VISTA.height * 0.6];
  let al;
  let avisoDesde = null;
  const r = {
    p,
    set al(f) { al = f; },
    /** Espera a que se diga la palabra. */
    en(palabra) { t = Math.max(t, al(palabra) - 0.1); },
    esperar(s) { t += s; },
    async foto(dur = 0.2) {
      await limpiarYRevisar(p);
      avisoDesde = (await p.locator("[data-sonner-toast]").count()) ? (avisoDesde ?? t) : null;
      const img = join(fotos, `${serie++}.jpg`);
      await p.screenshot({ path: img, type: "jpeg", quality: 95 });
      eventos.push({ e: "img", t: redondo(t), dur, img });
    },
    /** Un aviso ya leído no debe quedarse en pantalla durante los pasos siguientes. */
    async sinAvisos() {
      if (avisoDesde === null || t - avisoDesde < 2.8) return;
      await p.waitForFunction(() => !document.querySelector("[data-sonner-toast]"), null, { timeout: 9000 }).catch(() => {});
      await r.foto(0.3);
    },
    async caja(objetivo) {
      const cajas = await Promise.all([objetivo].flat().map(async (o) => {
        const c = await o.first().boundingBox();
        if (!c) throw new Error(`No visible: ${o}`);
        return c;
      }));
      const x = Math.min(...cajas.map((c) => c.x)), y = Math.min(...cajas.map((c) => c.y));
      return [x, y, Math.max(...cajas.map((c) => c.x + c.width)) - x, Math.max(...cajas.map((c) => c.y + c.height)) - y];
    },
    camara(a, dur = 0.9) {
      const ini = Math.max(t, camaraLibre);
      eventos.push({ e: "camara", t: redondo(ini), dur, de: camara, a });
      camara = a;
      camaraLibre = ini + dur;
    },
    /** Acerca la cámara a uno o varios elementos. No detiene el reloj. */
    async mirar(objetivo, { margen = 70, maximo = 1.9 } = {}) {
      const [x, y, w, h] = await r.caja(objetivo);
      const ancho = Math.min(VISTA.width, Math.max(w + 2 * margen, ((h + 2 * margen) * 16) / 9, VISTA.width / maximo));
      const alto = (ancho * 9) / 16;
      const dentro = (v, max) => Math.max(0, Math.min(max, v));
      r.camara([dentro(x + w / 2 - ancho / 2, VISTA.width - ancho), dentro(y + h / 2 - alto / 2, VISTA.height - alto), ancho, alto]);
    },
    alejar() { if (camara !== TODO) r.camara(TODO); },
    /** Enmarca un elemento y atenúa el resto. */
    async resaltar(objetivo, dur = 2.2) {
      const c = await r.caja(objetivo);
      eventos.push({ e: "marco", t: redondo(t), dur, caja: c });
    },
    async mover(objetivo) {
      let [x, y, w, h] = await r.caja(objetivo);
      if (y < 4 || y + h > VISTA.height - 4) { // fuera de la pantalla: primero se desplaza
        r.alejar();
        await r.bajar([objetivo].flat()[0]);
        [x, y, w, h] = await r.caja(objetivo);
      }
      const a = [x + Math.min(w / 2, 220), y + h / 2];
      const [cx, cy, cw, ch] = camara;
      if (a[0] < cx + 20 || a[0] > cx + cw - 20 || a[1] < cy + 20 || a[1] > cy + ch - 20) r.alejar();
      const dur = Math.min(0.9, 0.35 + Math.hypot(a[0] - cursor[0], a[1] - cursor[1]) / 1600);
      eventos.push({ e: "cursor", t: redondo(t), dur: redondo(dur), de: cursor, a });
      await p.mouse.move(...a);
      // Un aviso puede tapar el botón, y no se va mientras el cursor está encima: se aparta y se espera (sin gastar video).
      const libre = () => [objetivo].flat()[0].first().evaluate((el, [x, y]) => {
        const q = document.elementFromPoint(x, y);
        return !!q && (el.contains(q) || q.contains(el));
      }, a);
      if (!(await libre())) {
        await p.mouse.move(2, VISTA.height - 2);
        await p.waitForFunction(() => !document.querySelector("[data-sonner-toast], [role=status][data-visible]"), null, { timeout: 12000 });
        await p.mouse.move(...a);
        if (!(await libre())) throw new Error(`Algo tapa a ${objetivo}`);
        await p.waitForTimeout(300);
        await r.foto(0.25);
      }
      cursor = a;
      t += dur;
    },
    async clic(objetivo) {
      await r.mover(objetivo);
      eventos.push({ e: "clic", t: redondo(t) });
      await p.mouse.click(...cursor);
      t += 0.12;
      await quieta(p);
      await r.foto(0.22);
      t += 0.3;
    },
    async escribir(objetivo, texto) {
      await r.clic(objetivo);
      const paso = texto.length > 14 ? 2 : 1;
      for (let i = 0; i < texto.length; i += paso) {
        await p.keyboard.type(texto.slice(i, i + paso));
        t += 0.07 * paso;
        await r.foto(0);
      }
      await quieta(p);
      await r.foto(0.15);
      t += 0.2;
    },
    /** Para fechas y horas: el valor aparece de una vez. */
    async poner(objetivo, valor) {
      await r.mover(objetivo);
      eventos.push({ e: "clic", t: redondo(t) });
      await objetivo.fill(valor);
      await p.waitForTimeout(150);
      await r.foto(0.15);
      t += 0.3;
    },
    /** Desplaza el contenido hasta dejar el elemento a la vista. */
    async bajar(objetivo, bloque = "center") {
      const total = await objetivo.first().evaluate((el, b) => {
        let s = el.parentElement;
        while (s && !(s.scrollHeight > s.clientHeight + 4 && /auto|scroll/.test(getComputedStyle(s).overflowY))) s = s.parentElement;
        s ??= document.scrollingElement;
        const antes = s.scrollTop;
        el.scrollIntoView({ block: b, behavior: "instant" });
        const fin = s.scrollTop;
        s.scrollTo({ top: antes, behavior: "instant" });
        window.__s = [s, antes, fin];
        return Math.abs(fin - antes);
      }, bloque);
      if (total < 2) return;
      for (let i = 1; i <= 14; i++) {
        const k = 1 - Math.pow(1 - i / 14, 3);
        await p.evaluate((k) => { const [s, a, b] = window.__s; s.scrollTo({ top: a + (b - a) * k, behavior: "instant" }); }, k);
        t += 0.05;
        await r.foto(0.05);
      }
      t += 0.15;
    },
  };
  return r;
}

let contexto;
async function app(e) {
  const ctx = e.sinSesion ? await navegador.newContext({ ...g.contexto, viewport: VISTA, deviceScaleFactor: 2, locale: "es-PE", timezoneId: "America/Lima" }) : contexto;
  const p = e.sinSesion ? await ctx.newPage() : (contexto.pages()[0] ?? (await contexto.newPage()));
  if (!e.sinSesion && !p.lista) { await prepararPagina(p); p.lista = true; }
  if (e.ruta) { await p.goto(e.ruta); await quieta(p); await p.waitForTimeout(1600); } // los gráficos crecen al entrar
  const ini = t;
  const eventos = [];
  const r = camarografo(p, eventos);
  await r.foto(0);
  for (const paso of e.pasos) {
    const { al, fin } = hablar(paso.voz);
    r.al = al;
    await r.sinAvisos();
    await paso.haz?.(r);
    t = Math.max(t, fin);
  }
  escenas.push({ tipo: "app", capitulo: e.capitulo, ini: redondo(ini), fin: redondo(t), eventos });
  if (e.sinSesion) await ctx.close();
}

try {
  const estado = await g.entrar(navegador);
  contexto = await navegador.newContext({ ...g.contexto, storageState: estado, viewport: VISTA, deviceScaleFactor: 2, locale: "es-PE", timezoneId: "America/Lima" });
  await g.preparar?.(contexto.request);
  for (const [nombre, ruta] of Object.entries(g.fotosCelular ?? {})) {
    const c = await navegador.newContext({ ...g.contexto, storageState: estado, viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: "es-PE", timezoneId: "America/Lima" });
    const p = await c.newPage();
    await prepararPagina(p);
    await p.goto(ruta);
    await quieta(p);
    await limpiarYRevisar(p);
    await p.screenshot({ path: join(fotos, `${nombre}.jpg`), type: "jpeg", quality: 95 });
    await c.close();
  }
  for (const e of g.escenas) {
    await (e.html ? lamina(e) : app(e));
    console.log(`${e.capitulo ?? "·"} — ${t.toFixed(0)} s`);
  }
} catch (error) {
  await contexto?.pages()[0]?.screenshot({ path: join(salida, "error.png") }).catch(() => {});
  throw error;
} finally {
  await navegador.close();
}

writeFileSync(join(salida, "linea.json"), JSON.stringify({ id: g.id, titulo: g.titulo, dur: redondo(t), marca: g.marca, vista: VISTA, voces, escenas }));
if (!process.argv.includes("--sin-video")) python(join(aqui, "montar.py"), salida);
