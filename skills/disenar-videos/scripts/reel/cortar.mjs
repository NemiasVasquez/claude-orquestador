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
  // De las pausas largas, las que además dejan a cada escena lo que le toca por su texto: la de un punto puede durar más que la de un cambio de escena.
  const n = pesos.length - 1, total = pesos.reduce((s, p) => s + p, 0);
  const largas = [...pausas].sort((x, y) => y[1] - y[0] - (x[1] - x[0])).slice(0, n + 4).sort((x, y) => x[0] - y[0]);
  let trozos = null, menor = Infinity;
  const probar = (desde, elegidas) => {
    if (elegidas.length < n) { for (let i = desde; i < largas.length; i++) probar(i + 1, [...elegidas, largas[i]]); return; }
    const t = pesos.map((_, i) => [elegidas[i - 1]?.[1] ?? a, elegidas[i]?.[0] ?? z]), habla = t.reduce((s, [x, y]) => s + y - x, 0);
    const desvios = t.map(([x, y], i) => Math.abs(Math.log(((y - x) / habla) / (pesos[i] / total))));
    if (desvios.some((d) => d > 0.6)) return;
    const costo = desvios.reduce((s, d) => s + d * d, 0) - 0.3 * elegidas.reduce((s, [x, y]) => s + Math.log(y - x), 0);
    if (costo < menor) { menor = costo; trozos = t; }
  };
  probar(0, []);
  if (!trozos) return null;
  return trozos.map(([x, y]) => [Math.max(0, seg(x) - 0.08), seg(y) + 0.12]);
}

/** Escenas que empiezan con una muletilla suelta («je», «eh»): a veces la voz lee la marca de pausa. Es un sonido de menos de 0,3 s y un silencio, antes de la frase. */
export function muletillas(pcm, trozos) {
  return trozos.filter(([x, y]) => {
    const m = pcm.subarray(Math.round(x * HZ), Math.round(y * HZ)), nivel = []
    for (let i = 0; i + PASO <= m.length; i += PASO) { let s = 0; for (let j = i; j < i + PASO; j++) s += m[j] ** 2; nivel.push(Math.sqrt(s / PASO)); }
    const umbral = Math.max(...nivel) * 0.08, suena = nivel.map((v) => v > umbral), a = suena.indexOf(true);
    // El sonido puede tener dos golpes («je-je»): cuenta hasta el primer silencio de 0,13 s.
    let fin = a;
    while (fin < suena.length && suena.slice(fin, fin + 13).some(Boolean)) fin++;
    return a >= 0 && fin - a <= 30 && fin + 13 < suena.length;
  }).length;
}
