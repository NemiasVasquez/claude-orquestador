// Efectos de sonido generados por código: no hay archivos ni licencias. En una escena: efectos: [{ tipo: "pop", t: 0.4, vol: 1 }]
const HZ = 48000, TAU = Math.PI * 2;
const azar = (i) => { const x = Math.sin(i * 127.1 + 11.7) * 43758.5453; return (x - Math.floor(x)) * 2 - 1; };
const cae = (t, d) => Math.exp((-5 * t) / d);
const seno = (f, t) => Math.sin(TAU * f * t);

/** tipo: [duración, (t, i) => muestra]. Volúmenes pensados para quedar debajo de la voz. */
export const TIPOS = {
  golpe: [0.45, (t) => 0.9 * Math.sin(TAU * (48 * t + 4.2 * (1 - Math.exp(-28 * t)))) * cae(t, 0.4)],
  pop: [0.14, (t) => 0.5 * Math.sin(TAU * (520 * t + 1500 * t * t)) * cae(t, 0.12)],
  clic: [0.03, (t, i) => 0.35 * azar(i) * cae(t, 0.015)],
  tacha: [0.16, (t, i) => 0.22 * (azar(i) - azar(i - 1)) * Math.sin((Math.PI * t) / 0.16)],
  aire: [0.4, (() => { let y = 0; return (t, i) => { const k = Math.sin((Math.PI * t) / 0.4); if (!i) y = 0; y += (0.04 + 0.3 * k) * (azar(i) - y); return 0.5 * y * k; }; })()],
  mensaje: [0.3, (t) => 0.28 * (seno(880, t) * cae(t, 0.12) + (t > 0.09 ? seno(1318, t - 0.09) * cae(t - 0.09, 0.2) : 0))],
  brillo: [0.9, (t) => 0.16 * [1568, 2093, 2637, 3136].reduce((s, f, n) => s + (t > n * 0.07 ? seno(f, t - n * 0.07) * cae(t - n * 0.07, 0.6) : 0), 0)],
};

/** Pista WAV mono con todos los efectos en su sitio, o null si no hay ninguno. lista: [{ tipo, t, vol }] con t en segundos del video. */
export function pista(lista, total) {
  if (!lista.length) return null;
  const mezcla = new Float32Array(Math.ceil(total * HZ));
  for (const { tipo, t = 0, vol = 1 } of lista) {
    if (!Object.hasOwn(TIPOS, tipo)) throw new Error(`Efecto desconocido "${tipo}". Hay: ${Object.keys(TIPOS).join(", ")}`);
    const [dur, onda] = TIPOS[tipo], ini = Math.round(t * HZ);
    for (let i = 0; i < dur * HZ && ini + i < mezcla.length; i++) {
      const x = i / HZ, borde = Math.min(1, x / 0.002, (dur - x) / 0.005); // sin chasquidos al entrar y salir
      if (ini + i >= 0) mezcla[ini + i] += onda(x, i) * vol * borde;
    }
  }
  const wav = Buffer.alloc(44 + mezcla.length * 2);
  wav.write("RIFF", 0); wav.writeUInt32LE(36 + mezcla.length * 2, 4); wav.write("WAVEfmt ", 8); wav.writeUInt32LE(16, 16);
  wav.writeUInt16LE(1, 20); wav.writeUInt16LE(1, 22); wav.writeUInt32LE(HZ, 24); wav.writeUInt32LE(HZ * 2, 28); wav.writeUInt16LE(2, 32); wav.writeUInt16LE(16, 34);
  wav.write("data", 36); wav.writeUInt32LE(mezcla.length * 2, 40);
  mezcla.forEach((v, i) => wav.writeInt16LE(Math.round(Math.max(-1, Math.min(1, v)) * 32767), 44 + i * 2));
  return wav;
}
