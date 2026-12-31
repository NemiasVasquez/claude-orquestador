// Revisión final de un reel: node revisar.mjs <video.mp4> [carpeta]. Mide ritmo, volumen, tamaño y formato (sale con 1 si algo falla) y deja lo que hay que MIRAR:
//   hoja-N.jpg     tres cuadros por segundo: solapes, pantallas vacías, textos que duran poco
//   nitidez-N.jpg  a la izquierda el cuadro a tamaño real; a la derecha, recomprimido como lo deja una red: bloques, escalones, rayas
import { spawn } from "node:child_process";
import { mkdirSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const MAX_MB = 50, LUFS = [-15.5, -12.5], CUADROS = 8;

/** Lista de fallas. m: { ancho, alto, fps, codec, audio, lufs, mb } */
export function fallas(m) {
  const f = [];
  if (m.ancho !== 1080 || m.alto !== 1920) f.push(`mide ${m.ancho}×${m.alto}, no 1080×1920`);
  if (Math.abs(m.fps - 30) > 0.1) f.push(`va a ${m.fps} cuadros por segundo, no a 30`);
  if (m.codec !== "h264" || m.audio !== "aac") f.push(`formato ${m.codec}/${m.audio ?? "sin audio"}, no h264/aac`);
  if (!(m.lufs >= LUFS[0] && m.lufs <= LUFS[1])) f.push(`volumen ${m.lufs} LUFS, lejos de −14`);
  if (m.mb >= MAX_MB) f.push(`pesa ${m.mb.toFixed(1)} MB: un bot de Telegram no pasa de ${MAX_MB}`);
  return f;
}

const correr = (cmd, args) => new Promise((ok, mal) => {
  const p = spawn(cmd, args); let out = "", err = "";
  p.stdout.on("data", (d) => { out += d; }); p.stderr.on("data", (d) => { err += d; });
  p.on("error", mal); p.on("close", (codigo) => ok({ codigo, out, err }));
});
const ff = async (...a) => { const r = await correr("ffmpeg", ["-v", "error", "-y", ...a]); if (r.codigo) throw new Error(`ffmpeg: ${r.err}`); };

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const [video, salida = join(dirname(video ?? "."), "revision")] = process.argv.slice(2);
  if (!video) { console.error("Uso: node revisar.mjs <video.mp4> [carpeta]"); process.exit(2); }
  mkdirSync(salida, { recursive: true });
  const info = JSON.parse((await correr("ffprobe", ["-v", "error", "-show_streams", "-show_format", "-of", "json", video])).out);
  const v = info.streams.find((s) => s.codec_type === "video"), dura = Number(info.format.duration), [a, b] = v.r_frame_rate.split("/").map(Number);
  const red = join(salida, "como-en-la-red.mp4");
  const [ritmo, vol] = await Promise.all([
    correr(process.execPath, [join(dirname(fileURLToPath(import.meta.url)), "ritmo.mjs"), video]),
    correr("ffmpeg", ["-hide_banner", "-nostats", "-i", video, "-af", "ebur128=framelog=quiet", "-vn", "-f", "null", "-"]),
    ff("-i", video, "-vf", "fps=3,scale=300:-1:flags=area,tile=12x4:padding=4", "-q:v", "3", join(salida, "hoja-%d.jpg")),
    ff("-i", video, "-an", "-c:v", "libx264", "-preset", "fast", "-b:v", "3500k", "-maxrate", "4500k", "-bufsize", "7000k", red),
  ]);
  await Promise.all(Array.from({ length: CUADROS }, (_, i) => {
    const t = String(((i + 0.5) * dura) / CUADROS);
    return ff("-ss", t, "-i", video, "-ss", t, "-i", red, "-filter_complex", "[0:v][1:v]hstack", "-frames:v", "1", "-q:v", "2", join(salida, `nitidez-${i + 1}.jpg`));
  }));
  const mal = fallas({ ancho: v.width, alto: v.height, fps: a / b, codec: v.codec_name, audio: info.streams.find((s) => s.codec_type === "audio")?.codec_name,
    lufs: Number(/I:\s+(-?[\d.]+) LUFS\s+Threshold/.exec(vol.err)?.[1] ?? NaN), mb: statSync(video).size / 1e6 });
  if (ritmo.codigo) mal.push((ritmo.out + ritmo.err).trim());
  console.log(mal.length ? `FALLA: ${mal.join("; ")}` : `Medidas en orden (${dura.toFixed(1)} s).`);
  console.log(`Falta mirarlo: ${salida} (hoja-*.jpg y nitidez-*.jpg). Las medidas no ven un solape, un vacío ni un borde pixelado.`);
  process.exit(mal.length ? 1 : 0);
}
