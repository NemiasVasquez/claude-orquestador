import assert from "node:assert/strict";
import { test } from "node:test";
import { fallas } from "./revisar.mjs";

const bien = { ancho: 1080, alto: 1920, fps: 30, codec: "h264", audio: "aac", lufs: -13.8, mb: 42 };
test("un reel correcto no tiene fallas", () => assert.deepEqual(fallas(bien), []));
test("avisa de cada medida fuera de lugar", () => {
  for (const x of [{ ancho: 720 }, { fps: 25 }, { audio: undefined }, { lufs: -20 }, { lufs: NaN }, { mb: 50 }]) assert.equal(fallas({ ...bien, ...x }).length, 1);
});
