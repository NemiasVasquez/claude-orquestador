// node --test tomas.test.mjs
import assert from 'node:assert/strict'
import { test } from 'node:test'
import * as deMarca from '../plantillas/marca.mjs'
import { armarTomas, biblioteca, enToma, entradas, menu, TOMAS } from './tomas.mjs'

const marca = { ...deMarca, nombre: 'Mi "Tienda"', vivo: true }
const imgs = Object.fromEntries(['E1', 'E2', 'E3', 'E4', 'E5'].map((k, i) => [k, { nombre: k, valor: i + 1, archivo: `${k}.webp` }])); imgs.F1 = { foto: true, archivo: 'F1.jpg' }
const texto = (t, que, largo) => { if (!t || t.length > largo) throw new Error(`${que}: ${largo} caracteres`); return t }
const CAMPO = { h: 'imagenes', n: 'elementos' }
const muestra = (n, modo) => {
  const t = TOMAS[n], corto = { numero: '3004', unidad: 'cartas', zona: 'centro' }
  const lados = Math.max(t.imgs[0], n === 'viaje' ? 2 : 0)
  return { plantilla: n, titular: ["¿Cuál d'ellas?"], [CAMPO[modo]]: Object.keys(imgs).slice(0, lados), voz: 'Hola', ...Object.fromEntries((t.pide ?? []).map((p) => [p.campo, corto[p.campo] ?? Array.from({ length: Math.max(1, p.min) }, (_, i) => `a'"${i}`)])), ...(n === 'ventanas' ? { rotulos: ['Uno', 'Dos'] } : {}) }
}
const armar = (es, modo = 'h', mas = {}) => armarTomas(es, imgs, { marca, modo, texto, precio: (c) => `S/ ${c.valor}`, dir: 'x.com', ...mas })
const fin = (modo) => muestra('comenta', modo)

test('cada toma se arma con código válido y sin repetir fondo con la siguiente', () => {
  for (const modo of ['h', 'n']) {
    const todas = Object.keys(TOMAS).filter((n) => TOMAS[n].en.includes(modo) && !TOMAS[n].cierra).sort((a, b) => (TOMAS[b].abre ?? 0) - (TOMAS[a].abre ?? 0))
    for (let dia = 0; dia < 4; dia++) {
      const r = armar([...todas.map((n) => muestra(n, modo)), fin(modo)], modo, { dia })
      r.forEach((e, i) => {
        for (const c of [e.lienzo, e.frente ?? '']) new Function(c)
        if (i) assert.ok(e.fondo !== r[i - 1].fondo || todas[i] === 'eco' || todas[i - 1] === 'eco', `${todas[i - 1]} y ${todas[i]} con el mismo fondo`)
      })
    }
  }
  new Function(armar([muestra('pagina', 'h'), muestra('fichas', 'h')])[1].lienzo)
})
test('rechaza repetir toma, abrir como un video reciente y los datos que faltan', () => {
  const a = muestra('abanico', 'h')
  for (const [es, mas, motivo] of [
    [[a, a, fin('h')], {}, /una sola vez/], [[a, fin('h')], { usadas: ['abanico'] }, /reciente/], [[muestra('eco', 'h'), fin('h')], {}, /primera escena/],
    [[a, muestra('eco', 'h')], {}, /última escena/], [[{ ...a, imagenes: ['E1', 'E1', 'E2'] }, fin('h')], {}, /sin repetir/], [[{ ...a, imagenes: ['E1', 'E2', 'X'] }, fin('h')], {}, /no existe/],
    [[muestra('versus', 'h'), fin('h')], {}, /desconocida/], [[{ ...a, titular: [] }, fin('h')], {}, /titular/]
  ]) assert.throws(() => armar(es, 'h', mas), motivo)
  assert.throws(() => armarTomas([a, { ...muestra('barras', 'n'), elementos: ['F1', 'E1'] }, fin('n')].map((e) => ({ elementos: e.imagenes, ...e })), imgs, { marca, modo: 'n', texto, precio: () => '' }), /precios distintos/)
})
test('el menú dice qué puede abrir, y el revisor ve lo que se lee', () => {
  assert.match(menu('n', ['versus']), /"versus" \(no puede abrir/); assert.doesNotMatch(menu('n'), /"viaje"/)
  assert.equal(enToma({ plantilla: 'chat', mensajes: ['Hola', 'Qué tal'] }), 'Hola · Qué tal'); assert.equal(enToma({ plantilla: 'portada' }), '')
  assert.deepEqual(Object.keys(biblioteca(marca, imgs, { carpeta: '/b' }).imagenes), Object.keys(imgs))
})
test('cada ventana entra cuando la voz la nombra, en orden', () => {
  const [a, b, c] = entradas(['Precios', 'Escáner', 'Otra'], 'Este mes no paramos: precios en soles y también un escaner nuevo')
  assert.equal(a, 0.3); assert.ok(Math.abs(b - 50 / 15.5) < 0.3, String(b)); assert.ok(c >= b + 0.35)
})
