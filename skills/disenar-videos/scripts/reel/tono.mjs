/** Tono de una locución en Hz (mediana de los tramos con voz), a partir de muestras de 16 bits a 16 kHz. 0 si no hay voz. */
export function tono(m) {
  const N = 1024, MIN = 45, MAX = 230, hz = []; // de 70 a 355 Hz
  for (let i = 0; i + N + MAX < m.length; i += 800) {
    let e = 0;
    for (let j = 0; j < N; j++) e += m[i + j] ** 2;
    if (Math.sqrt(e / N) < 1000) continue;
    const c = [];
    for (let k = MIN - 1; k <= MAX; k++) {
      let s = 0, a = 0;
      for (let j = 0; j < N; j++) { s += m[i + j] * m[i + j + k]; a += m[i + j + k] ** 2; }
      c.push(s / Math.sqrt(e * a || 1));
    }
    const max = Math.max(...c);
    // El primer pico casi tan alto como el mayor: los siguientes son múltiplos del mismo periodo.
    const k = c.findIndex((v, n) => n > 0 && n < c.length - 1 && v >= 0.9 * max && v >= c[n - 1] && v >= c[n + 1]);
    if (max > 0.6 && k > 0) hz.push(16000 / (k + MIN - 1));
  }
  return hz.length < 5 ? 0 : Math.round(hz.sort((a, b) => a - b)[hz.length >> 1]);
}
