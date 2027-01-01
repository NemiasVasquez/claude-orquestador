#!/usr/bin/env node
// Herramientas externas con versión fija que se despliegan cuando la tarea las pide. Guía: guias/herramientas.md
//   herramientas.mjs                                    qué se puede usar en este equipo
//   herramientas.mjs leer <url> <salida.md|.txt|.html> [selector css]      página a texto (Scrapling)
//   herramientas.mjs vigilar <url> [selector css] [--horas=24]             avisa si cambia (changedetection.io)
//   herramientas.mjs vigilar                            lista lo vigilado y qué cambió
//   herramientas.mjs ocr <imagen|pdf> <salida.txt> [idioma=es]             texto de un escaneo (PaddleOCR)
//   herramientas.mjs transiciones [nombre | pulir]     recetas de movimiento para interfaces (transitions.dev); sin nombre, el catálogo
//   herramientas.mjs desplegar <nombre> <carpeta-nueva>  descarga una del catálogo y dice cómo arrancarla
import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const SCRAPLING = "scrapling[shell]==0.5.4";
const VIGILANTE = "dgtlmoon/changedetection.io:0.71.5";
const OCR = ["paddleocr==3.8.0", "paddlepaddle==3.3.1"];
const CATALOGO = {
  maquetar: { repo: "JCodesMore/ai-website-cloner-template", v: "v0.6.2", para: "rehacer una web en Next.js", pide: "Node 24",
    pasos: ["npm ci   (tarda unos minutos: en segundo plano)", "sigue .agents/skills/clone-website/SKILL.md con la URL"] },
  presentacion: { repo: "hugohe3/ppt-master", v: "v8.1.0", para: "PowerPoint con diseño, animación y narración", pide: "uv",
    pasos: ["uv venv --python 3.12 .venv", "uv pip install --python .venv -r requirements.txt", "sigue skills/ppt-master/SKILL.md con el Python de .venv"] },
  "open-seo": { repo: "every-app/open-seo", v: "v0.1.38", para: "volumen de búsqueda, posiciones, enlaces y presencia en IA", pide: "Docker con 4 GB libres y clave de pago (DataForSEO o treg)",
    pasos: ["copia deploy/standalone/.env.example a deploy/standalone/.env y pon STORAGE_SECRET_KEY (openssl rand -hex 32)", "el usuario escribe su clave en ese .env", "docker compose -f deploy/standalone/compose.yaml up -d", "http://localhost:3001 (el usuario crea su cuenta); MCP en /mcp"] },
  crm: { repo: "trycompai/crm", v: "v1.16.0", para: "CRM con agente", pide: "Docker, Bun y un cliente OAuth de Google o Microsoft",
    pasos: ["copia .env.example a .env y pon BETTER_AUTH_SECRET (openssl rand -base64 32), ALLOWED_SIGN_IN y el OAuth del usuario", "si el puerto 5432 está ocupado, cámbialo en docker-compose.yml y en DATABASE_URL", "bun install", "docker compose up -d", "bun run db:deploy", "bun run dev   (http://localhost:3000)"] },
};
// Su licencia deja usar las recetas, no republicar la colección: se leen de su repo en un commit ya revisado y no se copian aquí.
const TRANSICIONES = "https://raw.githubusercontent.com/Jakubantalik/transitions.dev/cc33d357f8b58122b30d722fd08468a16ca30716/skills";
const CAJA = "orq-vigilante", PANEL = "http://127.0.0.1:5000";

const fin = (m) => { console.error(m); process.exit(1); };
const correr = (c, a) => spawnSync(c, a, { encoding: "utf8", env: { ...process.env, PYTHONUTF8: "1" } });
const hay = (c, a = ["--version"]) => correr(c, a).status === 0;
const exigir = (ok, m) => ok || fin(m);
const web = (u) => { try { const x = new URL(u); if (/^https?:$/.test(x.protocol)) return x.href; } catch {} fin(`URL no válida: ${u}`); };
const docker = (...a) => { const r = correr("docker", a); if (r.status !== 0) fin(`docker ${a[0]}: ${r.stderr || r.error?.message}`); return r.stdout.trim(); };

function leer(url, salida, css) {
  exigir(url && /\.(md|txt|html)$/.test(salida ?? ""), "Uso: leer <url> <salida.md|.txt|.html> [selector css]");
  exigir(hay("uvx"), "Falta uv: https://docs.astral.sh/uv/getting-started/installation/");
  rmSync(salida, { force: true });
  // Sin cabeceras de sigilo: se lee lo que el sitio sirve, no se esquivan bloqueos.
  const r = correr("uvx", ["--from", SCRAPLING, "scrapling", "extract", "get", web(url), salida, "--no-stealthy-headers", "--ai-targeted", ...(css ? ["-s", css] : [])]);
  const estado = r.stderr?.match(/Fetched \((\d+)\)/)?.[1] ?? r.stdout?.match(/Fetched \((\d+)\)/)?.[1];
  if (r.status !== 0 || !existsSync(salida) || !/^2/.test(estado ?? "")) { rmSync(salida, { force: true }); fin(estado ? `No se pudo leer: HTTP ${estado}` : `No se pudo leer: ${(r.stderr || r.error?.message || "sin respuesta").trim().split("\n").at(-1)}`); }
  const palabras = readFileSync(salida, "utf8").split(/\s+/).filter(Boolean).length;
  console.log(`${salida}: ${palabras} palabras`);
  if (!css && palabras < 50) console.log("AVISO: casi vacía. Seguramente se arma con JavaScript: ábrela con el navegador (Playwright o chrome-devtools).");
}

async function vigilante() {
  exigir(hay("docker", ["info"]), "Docker no está abierto o no está instalado.");
  const estado = correr("docker", ["inspect", "-f", "{{.State.Running}}", CAJA]);
  const nuevo = !hay("docker", ["volume", "inspect", CAJA]);
  if (estado.status !== 0) docker("run", "-d", "-p", "127.0.0.1:5000:5000", "-v", `${CAJA}:/datastore`, "--name", CAJA, VIGILANTE);
  else if (estado.stdout.trim() !== "true") docker("start", CAJA);
  let vivo = false;
  for (let i = 0; i < 30 && !vivo; i++) { vivo = await fetch(PANEL).then((r) => r.ok, () => false); if (!vivo) await new Promise((s) => setTimeout(s, 1000)); }
  exigir(vivo, `El vigilante no respondió en 30 s: docker logs ${CAJA}`);
  const clave = docker("exec", CAJA, "python3", "-c", "import json;print(json.load(open('/datastore/changedetection.json'))['settings']['application']['api_access_token'])");
  const api = async (metodo, ruta, cuerpo) => {
    const r = await fetch(`${PANEL}/api/v1/watch${ruta}`, { method: metodo, headers: { "x-api-key": clave, "content-type": "application/json" }, body: cuerpo && JSON.stringify(cuerpo) });
    const t = await r.text(); if (!r.ok) fin(`Vigilante, HTTP ${r.status}: ${t.slice(0, 300)}`);
    try { return JSON.parse(t); } catch { return t; }
  };
  // Trae dos páginas de ejemplo: se quitan solo cuando los datos se acaban de crear.
  if (nuevo) for (const id of Object.keys(await api("GET", ""))) await api("DELETE", `/${id}`);
  return api;
}

async function vigilar(args) {
  const horas = Number(args.find((a) => a.startsWith("--horas="))?.slice(8) ?? 24);
  exigir(Number.isInteger(horas) && horas > 0, "--horas debe ser un entero mayor que 0");
  const [url, css] = args.filter((a) => !a.startsWith("--"));
  const destino = url && web(url), api = await vigilante(), lista = Object.entries(await api("GET", ""));
  if (destino) {
    if (lista.some(([, w]) => w.url === destino)) return console.log(`Ya se vigila: ${destino}`);
    await api("POST", "", { url: destino, time_between_check: { hours: horas }, time_between_check_use_default: false, ...(css && { include_filters: [css] }) });
    return console.log(`Vigilando ${destino} cada ${horas} h, mientras Docker esté abierto. Panel: ${PANEL}`);
  }
  if (!lista.length) console.log("Nada vigilado todavía.");
  for (const [id, w] of lista) {
    const que = w.last_error ? `ERROR ${w.last_error}` : w.last_changed ? `cambió ${new Date(w.last_changed * 1000).toLocaleString()} ${PANEL}/diff/${id}` : w.last_checked ? "sin cambios" : "sin revisar aún";
    console.log(`${w.url} · ${que}`);
  }
}

function ocr(origen, salida, idioma = "es") {
  exigir(origen && existsSync(origen) && salida?.endsWith(".txt"), "Uso: ocr <imagen|pdf> <salida.txt> [idioma=es]");
  exigir(hay("uvx"), "Falta uv: https://docs.astral.sh/uv/getting-started/installation/");
  const tmp = mkdtempSync(join(tmpdir(), "orq-ocr-"));
  try {
    // enable_mkldnn: con paddlepaddle 3.3.1 en Windows, la aceleración de Intel revienta (NotImplementedError).
    const r = correr("uvx", ["--python", "3.12", "--from", OCR[0], "--with", OCR[1], "paddleocr", "ocr", "-i", origen, "--lang", idioma, "--save_path", tmp,
      "--enable_mkldnn", "False", "--use_doc_orientation_classify", "False", "--use_doc_unwarping", "False", "--use_textline_orientation", "False"]);
    const hojas = readdirSync(tmp).filter((f) => f.endsWith(".json")).sort((a, b) => a.localeCompare(b, "es", { numeric: true }));
    if (r.status !== 0 || !hojas.length) throw new Error(`No se pudo leer ${origen}: ${(r.stderr || r.error?.message || "").trim().split("\n").at(-1)}`);
    const texto = hojas.map((h) => JSON.parse(readFileSync(join(tmp, h), "utf8")).rec_texts.join("\n"));
    writeFileSync(salida, texto.join("\n\n"));
    console.log(`${salida}: ${hojas.length} página(s), ${texto.join("\n").split(/\s+/).filter(Boolean).length} palabras. Compara cifras y nombres con el original.`);
  } catch (e) { console.error(e.message); process.exitCode = 1;
  } finally { rmSync(tmp, { recursive: true, force: true }); }
}

async function transiciones(nombre) {
  const traer = async (ruta) => {
    const r = await fetch(`${TRANSICIONES}/${ruta}`, { signal: AbortSignal.timeout(20_000) });
    if (!r.ok) throw new Error(`HTTP ${r.status} en ${ruta}`);
    return r.text();
  };
  if (nombre === "pulir") return console.log(await traer("transitions-polish/SKILL.md"));
  const indice = await traer("transitions-dev/SKILL.md");
  if (!nombre) return console.log(["Quick reference", "Decision rules", "Motion tokens"].map((t) => indice.match(new RegExp(`^## ${t}\\n[\\s\\S]*?(?=^## )`, "m"))?.[0] ?? "").join("\n"));
  const fichas = [...new Set(indice.match(/\d\d-[a-z-]+\.md/g))], clave = nombre.toLowerCase();
  const ficha = fichas.find((f) => f.slice(3, -3) === clave) ?? fichas.find((f) => f.includes(clave));
  if (!ficha) throw new Error(`no hay receta "${nombre}". Hay: ${fichas.map((f) => f.slice(3, -3)).join(", ")}`);
  console.log(await traer(`transitions-dev/${ficha}`));
}

function desplegar(nombre, carpeta) {
  const h = Object.hasOwn(CATALOGO, nombre ?? "") && CATALOGO[nombre];
  exigir(h && carpeta && !existsSync(carpeta), `Uso: desplegar <${Object.keys(CATALOGO).join(" | ")}> <carpeta-nueva>`);
  const r = correr("git", ["-c", "advice.detachedHead=false", "clone", "-q", "--depth", "1", "--branch", h.v, `https://github.com/${h.repo}.git`, carpeta]);
  exigir(r.status === 0, r.stderr);
  correr("git", ["-C", carpeta, "remote", "remove", "origin"]);
  console.log(`${h.repo} ${h.v} en ${carpeta}. Pide: ${h.pide}. Desde esa carpeta:\n${h.pasos.map((p, i) => `  ${i + 1}. ${p}`).join("\n")}`);
}

const [orden, ...args] = process.argv.slice(2);
if (!orden) {
  console.log(`leer      ${hay("uvx") ? "listo" : "falta uv"}`);
  console.log(`vigilar   ${hay("docker", ["info"]) ? "listo" : "abre o instala Docker"}`);
  console.log(`ocr       ${hay("uvx") ? "listo (la primera vez descarga el motor)" : "falta uv"}`);
  console.log("transiciones listo");
  for (const [n, h] of Object.entries(CATALOGO)) console.log(`desplegar ${n} — ${h.para}. Pide: ${h.pide}`);
} else if (orden === "leer") leer(...args);
else if (orden === "vigilar") await vigilar(args);
else if (orden === "ocr") ocr(...args);
else if (orden === "transiciones") await transiciones(...args).catch((e) => { console.error(`transitions.dev: ${e.message}`); process.exitCode = 1; }); // process.exit tras un fetch revienta en Windows
else if (orden === "desplegar") desplegar(...args);
else fin(`No existe "${orden}": leer, vigilar, ocr, transiciones o desplegar`);
