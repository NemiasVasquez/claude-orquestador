import assert from "node:assert/strict";
import { test } from "node:test";
import { tono } from "./tono.mjs";

/** Voz sintética: un tono con sus armónicos, como la de una persona. */
const voz = (hz) => Int16Array.from({ length: 32000 }, (_, i) => [1, 2, 3].reduce((s, n) => s + (9000 / n) * Math.sin((2 * Math.PI * hz * n * i) / 16000), 0));

test("mide el tono sin confundirlo con sus múltiplos", () => {
  for (const hz of [110, 180, 215, 260]) assert.ok(Math.abs(tono(voz(hz)) - hz) <= 5, `${hz}: ${tono(voz(hz))}`);
});
test("sin voz da 0", () => assert.equal(tono(new Int16Array(32000)), 0));
