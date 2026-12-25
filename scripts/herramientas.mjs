#!/usr/bin/env node
// Herramientas web externas con versión fija, sin cuenta ni clave. Guía: guias/herramientas-web.md
//   herramientas.mjs                                    qué se puede usar en este equipo
//   herramientas.mjs leer <url> <salida.md|.txt|.html> [selector css]      página a texto (Scrapling)
//   herramientas.mjs vigilar <url> [selector css] [--horas=24]             avisa si cambia (changedetection.io)
//   herramientas.mjs vigilar                            lista lo vigilado y qué cambió
//   herramientas.mjs maquetar <carpeta-nueva>           plantilla para rehacer una web en Next.js
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, rmSync } from "node:fs";

const SCRAPLING = "scrapling[shell]==0.5.4";
const VIGILANTE = "dgtlmoon/changedetection.io:0.71.5";
const PLANTILLA = ["https://github.com/JCodesMore/ai-website-cloner-template.git", "v0.6.2"];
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

function maquetar(carpeta) {
  exigir(carpeta && !existsSync(carpeta), "Uso: maquetar <carpeta-nueva> (no debe existir)");
  const r = correr("git", ["-c", "advice.detachedHead=false", "clone", "-q", "--depth", "1", "--branch", PLANTILLA[1], PLANTILLA[0], carpeta]);
  exigir(r.status === 0, r.stderr);
  correr("git", ["-C", carpeta, "remote", "remove", "origin"]);
  console.log(`Lista en ${carpeta}. Sigue: npm ci (tarda unos minutos, en segundo plano) y la skill ${carpeta}/.agents/skills/clone-website/SKILL.md`);
}

const [orden, ...args] = process.argv.slice(2);
if (!orden) {
  console.log(`leer      ${hay("uvx") ? "listo" : "falta uv"}`);
  console.log(`vigilar   ${hay("docker", ["info"]) ? "listo" : "abre o instala Docker"}`);
  console.log(`maquetar  ${Number(process.versions.node.split(".")[0]) >= 24 ? "listo" : "pide Node 24 o superior"}`);
  console.log(`open-seo  ${existsSync(`${process.env.HOME || process.env.USERPROFILE}/.claude.json`) && /openseo\.so\/mcp/.test(readFileSync(`${process.env.HOME || process.env.USERPROFILE}/.claude.json`, "utf8")) ? "conectado" : "sin conectar (opcional, de pago: guias/herramientas-web.md)"}`);
} else if (orden === "leer") leer(...args);
else if (orden === "vigilar") await vigilar(args);
else if (orden === "maquetar") maquetar(args[0]);
else fin(`No existe "${orden}": leer, vigilar o maquetar`);
