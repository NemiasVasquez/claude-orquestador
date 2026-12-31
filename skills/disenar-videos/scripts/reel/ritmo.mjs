// Control final del movimiento: node ritmo.mjs video.mp4 [...]. Avisa de los tramos quietos y de los destellos (cuadros en blanco o capas perdidas).
// Mide qué parte de la pantalla cambió: que solo flote algo pequeño también es estar quieto.
import { spawnSync } from "node:child_process";
import { pathToFileURL } from "node:url";

const AN = 90, AL = 160, MAX_QUIETO = 1.5, CAMBIO = 0.03;

export function cuadros(video, hz) {
  const r = spawnSync("ffmpeg", ["-v", "error", "-i", video, "-vf", `fps=${hz},scale=${AN}:${AL},format=gray`, "-f", "rawvideo", "-"], { maxBuffer: 1 << 30 });
  if (r.status !== 0) throw new Error(`ffmpeg: ${r.stderr}`);
  return Array.from({ length: Math.floor(r.stdout.length / (AN * AL)) }, (_, i) => r.stdout.subarray(i * AN * AL, (i + 1) * AN * AL));
}

/** Tramos [inicio, fin] de más de 1,5 s en los que cada medio segundo cambia menos del 3 % de la pantalla. */
export function quietos(cs, hz) {
  const paso = Math.round(hz / 2), tramos = [];
  let ini = -1;
  for (let i = 0; i <= cs.length - paso; i++) {
    let n = 0;
    if (i < cs.length - paso) for (let j = 0; j < cs[i].length; j++) if (Math.abs(cs[i + paso][j] - cs[i][j]) > 12) n++;
    const cambia = i === cs.length - paso || n >= cs[i].length * CAMBIO;
    if (!cambia && ini < 0) ini = i;
    else if (cambia && ini >= 0) {
      if ((i - 1 - ini + paso) / hz > MAX_QUIETO) tramos.push([ini / hz, (i - 1 + paso) / hz]);
      ini = -1;
    }
  }
  return tramos;
}

/** Segundos en que el brillo salta y vuelve en uno o dos cuadros: un corte no vuelve y un fogonazo hecho a propósito dura más. */
export function destellos(cs, hz) {
  const q = cs.map((c) => c.reduce((s, v) => s + v, 0) / c.length);
  return q.flatMap((v, i) => (i && i < q.length - 2 && Math.abs(v - q[i - 1]) > 25 && Math.min(Math.abs(q[i + 1] - q[i - 1]), Math.abs(q[i + 2] - q[i - 1])) < 5 ? [i / hz] : []));
}

export const ritmo = (video) => [
  ...quietos(cuadros(video, 10), 10).map(([a, b]) => `quieto de ${a.toFixed(1)} a ${b.toFixed(1)} s`),
  ...destellos(cuadros(video, 30), 30).map((t) => `destello en ${t.toFixed(2)} s`),
];

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  for (const v of process.argv.slice(2)) {
    const mal = ritmo(v);
    console.log(`${v}: ${mal.join("; ") || "ritmo en orden"}`);
    if (mal.length) process.exitCode = 1;
  }
}
