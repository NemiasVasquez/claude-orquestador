// node --test biblioteca.test.mjs · con una biblioteca de mentira: la real es privada.
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { guionesBiblioteca } from "./biblioteca.mjs";

test("carga las piezas con los colores y la letra de la marca", () => {
  const carpeta = mkdtempSync(join(tmpdir(), "bib-"));
  mkdirSync(join(carpeta, "motor"));
  assert.throws(() => guionesBiblioteca({ carpeta }, []), /no trae piezas\.js/);
  writeFileSync(join(carpeta, "motor/piezas.js"), "const F='Urbanist'");
  writeFileSync(join(carpeta, "motor/componentes.js"), "const AZ=['#0019c8','#0a49ff','#2f8bff','#7fe6ff'], LI='#E6F56A'");
  for (const f of ["componentes2.js", "componentes3.js"]) writeFileSync(join(carpeta, "motor", f), "");
  const h = guionesBiblioteca({ carpeta, letra: "Archivo", colores: { fuerte: "#f59e0b", tonos: ["#1", "#2", "#3", "#4"] } }, [{ lienzo: "L(NE)()" }, {}]);
  assert.match(h, /F='Archivo'/);
  assert.match(h, /AZ=\["#1","#2","#3","#4"\], LI="#f59e0b"/);
  assert.match(h, /\[\(\)=>\{L\(NE\)\(\)\},\(\)=>\{\}\]/);
});
