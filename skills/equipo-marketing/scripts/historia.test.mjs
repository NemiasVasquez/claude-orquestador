// node --test historia.test.mjs
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import * as marca from '../plantillas/marca.mjs'
import { construirHistoria, encargo, paraPublicar } from './historia.mjs'
import { crearTextos } from './plantillas.mjs'

const cfg = JSON.parse(readFileSync(new URL('../plantillas/equipo.json', import.meta.url)))
const pedido = { tema: 'El año de la marca', contexto: 'Empezamos el 10 de julio de 2026. Ya son 3,004 cartas y 4 juegos.', cierre: 'Gracias por acompañarnos.', fotos: [{ texto: 'La portada' }] }
const imgs = { E1: { nombre: 'Uno', archivo: 'a.webp' }, E2: { nombre: 'Dos', archivo: 'b.webp' }, F1: { foto: true, archivo: 'f.jpg' } }
const [f1, f2] = Object.keys(marca.fondos)
const bueno = () => ({
  escenas: [
    { plantilla: 'portada', fondo: f1, titular: ['Nuestro', 'año'], imagenes: ['E1', 'E2'], voz: 'Todo empezó con una idea y muchas ganas.' },
    { plantilla: 'hito', fecha: '10 de julio', fondo: f2, titular: ['Primer paso'], imagenes: ['F1'], voz: 'En julio dimos el primer paso.' },
    { plantilla: 'cifra', numero: '3004', unidad: 'cartas', fondo: f1, titular: ['Hoy ya son'], imagenes: ['E1'], voz: 'Después fuimos sumando una por una.' },
    { plantilla: 'logros', items: ['4 juegos', 'Precios al día', 'Escáner'], fondo: f2, titular: ['Lo logrado'], voz: 'Y sumamos funciones pensadas para ti.' },
    { plantilla: 'cierre', fondo: f1, titular: ['Gracias'], voz: 'Gracias por acompañarnos.' }
  ], caption: 'Este año empezamos desde cero y llegamos más lejos de lo que imaginábamos. ¿Desde cuándo nos acompañas?'
})
const armar = (p) => construirHistoria(p, imgs, { marca, textos: crearTextos(cfg), pedido, segundos: 15 })
const con = (i, cambios) => { const p = bueno(); p.escenas[i] = { ...p.escenas[i], ...cambios }; return p }

test('arma la historia con sus cifras', () => {
  const r = armar(bueno())
  assert.equal(r.escenas.length, 5)
  assert.match(r.escenas[2].html, /--a:3004/)
  assert.match(r.escenas[1].html, /10 de julio/)
})
test('rechaza cifras que nadie escribió, enlaces, orden y repeticiones', () => {
  for (const [p, motivo] of [
    [con(2, { numero: '5000' }), /no está en la historia/], [con(1, { voz: 'Somos 200 personas felices.' }), /no está en la historia/], [con(3, { voz: 'Entra a www.x.com' }), /enlace/],
    [con(0, { plantilla: 'frase' }), /portada/], [con(4, { plantilla: 'frase' }), /cierre/], [con(1, { imagenes: ['F9'] }), /no existe/], [con(2, { imagenes: ['F1'] }), /repite/],
    [(() => { const p = bueno(); [p.escenas[1], p.escenas[2]] = [p.escenas[2], p.escenas[1]]; return p })(), /después del último/],
    [con(1, { titular: ['Una línea demasiado larga'] }), /16 caracteres/], [con(1, { voz: '' }), /falta/]
  ]) assert.throws(() => armar(p), motivo, JSON.stringify(motivo.source))
})
test('el encargo no trae la historia y el aviso legal pierde los precios', () => {
  assert.doesNotMatch(encargo(pedido, cfg, { elementos: imgs, marca, segundos: 30 }), /3,004/)
  const r = paraPublicar({ ...cfg, marca: { ...cfg.marca, descargo: 'Precios referenciales al {fecha}. Plataforma independiente.' } }, 'https://x.com/a/b')
  assert.equal(r.cfg.marca.descargo, 'Plataforma independiente.')
  assert.equal(r.coleccion.url, 'https://x.com/')
})
