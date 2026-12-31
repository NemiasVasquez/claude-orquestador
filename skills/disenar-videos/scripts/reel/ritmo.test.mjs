// node --test ritmo.test.mjs
import assert from "node:assert/strict";
import { test } from "node:test";
import { destellos, quietos } from "./ritmo.mjs";

const cuadro = (v, parte = 1) => Uint8Array.from({ length: 1000 }, (_, i) => (i < 1000 * parte ? v : 0));
const repite = (n, f) => Array.from({ length: n }, (_, i) => f(i));

test("avisa de un tramo quieto y dice de cuándo a cuándo", () => {
  const r = quietos([...repite(20, (i) => cuadro(i * 10)), ...repite(25, () => cuadro(7)), ...repite(20, (i) => cuadro(i * 10))], 10);
  assert.equal(r.length, 1);
  assert.ok(Math.abs(r[0][0] - 2) < 0.2 && Math.abs(r[0][1] - 4.5) < 0.2, JSON.stringify(r));
});
test("algo pequeño que flota no cuenta como movimiento", () => assert.equal(quietos(repite(30, (i) => cuadro((i * 40) % 250, 0.01)), 10).length, 1));
test("una pausa de un segundo se permite", () => assert.deepEqual(quietos([...repite(10, (i) => cuadro(i * 20)), ...repite(10, () => cuadro(9)), ...repite(10, (i) => cuadro(i * 20))], 10), []));
test("un cuadro en blanco es un destello; un corte de escena, no", () => {
  assert.deepEqual(destellos([...repite(10, () => cuadro(20)), cuadro(200), ...repite(10, () => cuadro(20))], 10), [1]);
  assert.deepEqual(destellos([...repite(10, () => cuadro(20)), ...repite(10, () => cuadro(200))], 10), []);
});
