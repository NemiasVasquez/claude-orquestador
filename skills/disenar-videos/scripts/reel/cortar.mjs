// Reparte una locución grabada de corrido entre sus escenas, por las pausas largas.
const HZ = 16000, PASO = 160; // 10 ms

/** pesos: largo relativo de cada escena. Devuelve [[inicio, fin], …] en segundos, o null si las pausas no dejan claro dónde cortar. */
export function cortar(pcm, pesos) {
  const nivel = [];
  for (let i = 0; i + PASO <= pcm.length; i += PASO) { let s = 0; for (let j = i; j < i + PASO; j++) s += pcm[j] ** 2; nivel.push(Math.sqrt(s / PASO)); }
  const umbral = Math.max(...nivel) * 0.02, suena = nivel.map((v) => v > umbral);
  const a = suena.indexOf(true), z = suena.lastIndexOf(true) + 1;
  if (a < 0) return null;
  const seg = (n) => (n * PASO) / HZ, pausas = [];
  for (let i = a; i < z; i++) if (!suena[i]) { const ini = i; while (!suena[i]) i++; if (i - ini >= 20) pausas.push([ini, i]); }
  // Las pausas más largas son los cambios de escena; se comprueba que cada trozo dure lo que le toca por su texto.
  const elegidas = [...pausas].sort((x, y) => y[1] - y[0] - (x[1] - x[0])).slice(0, pesos.length - 1).sort((x, y) => x[0] - y[0]);
  if (elegidas.length < pesos.length - 1) return null;
  const trozos = pesos.map((_, i) => [elegidas[i - 1]?.[1] ?? a, elegidas[i]?.[0] ?? z]);
  const habla = trozos.reduce((s, [x, y]) => s + y - x, 0), total = pesos.reduce((s, p) => s + p, 0);
  if (trozos.some(([x, y], i) => Math.abs(Math.log(((y - x) / habla) / (pesos[i] / total))) > 0.6)) return null;
  return trozos.map(([x, y]) => [Math.max(0, seg(x) - 0.08), seg(y) + 0.12]);
}
