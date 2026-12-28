// node --test cortar.test.mjs
import assert from "node:assert/strict";
import { test } from "node:test";
import { cortar } from "./cortar.mjs";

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
