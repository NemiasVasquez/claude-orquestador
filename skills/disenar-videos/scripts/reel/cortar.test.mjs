// node --test cortar.test.mjs
import assert from "node:assert/strict";
import { test } from "node:test";
import { cortar, muletillas } from "./cortar.mjs";

/** Alterna voz (un tono) y silencio según los segundos dados. */
const toma = (...tramos) => Int16Array.from(tramos.flatMap((s, n) => Array.from({ length: Math.round(s * 16000) }, (_, i) => (n % 2 ? 0 : 9000 * Math.sin(i / 8)))));

test("corta por las pausas largas y no por las de adentro de una frase", () => {
  const r = cortar(toma(1, 0.3, 1, 1, 1.5, 0.9, 1), [20, 14, 10]);
  assert.equal(r.length, 3);
  assert.ok(Math.abs(r[0][1] - 2.42) < 0.05 && Math.abs(r[1][0] - 3.22) < 0.05 && Math.abs(r[2][0] - 5.62) < 0.05, JSON.stringify(r));
});
test("una sola escena no se corta", () => assert.equal(cortar(toma(1, 0.5, 1), [10]).length, 1));
test("si las pausas no cuadran con el texto, pide otra toma", () => {
  assert.equal(cortar(toma(2), [10, 10]), null);
  assert.equal(cortar(toma(0.3, 1, 4), [10, 10]), null);
  assert.equal(cortar(new Int16Array(16000), [10]), null);
});
test("una pausa larga dentro de una escena no roba el corte de la siguiente", () => {
  // Caso real: «La tuya vale 76 soles. La otra, 61.» hacía una pausa mayor que la que separa las dos últimas escenas.
  const r = cortar(toma(2.6, 0.9, 2.1, 0.6, 0.75, 0.8, 2.3, 0.4, 1.8), [52, 45, 42, 44]);
  assert.ok(Math.abs(r[1][1] - 7.07) < 0.05 && Math.abs(r[2][1] - 10.17) < 0.05, JSON.stringify(r));
});
test("detecta la muletilla con que la voz lee la marca de pausa", () => {
  // Caso real: ocho de nueve frases empezaban con un «je-je» de 0,2 s y un silencio.
  const m = toma(0.08, 0.04, 0.08, 0.2, 1.5, 0.6, 1.6, 0.6, 0.2, 0.2, 1.5);
  assert.equal(muletillas(m, [[0, 1.9], [2.5, 4.1], [4.7, 6.6]]), 2);
});
