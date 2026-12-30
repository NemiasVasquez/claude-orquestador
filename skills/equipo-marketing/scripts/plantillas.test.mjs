// node --test plantillas.test.mjs · usa las plantillas del proyecto, así también comprueba que sirvan tal cual.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import * as marca from '../plantillas/marca.mjs'
import { TIPOS } from '../../disenar-videos/scripts/reel/efectos.mjs'
import { vestir } from './vivo.mjs'
import { construir, crearTextos, marcadores, exigirValioso, paraModelo, publicacion, tituloYoutube, VARIANTES } from './plantillas.mjs'

const cfg = JSON.parse(readFileSync(new URL('../plantillas/equipo.json', import.meta.url)))
const textos = crearTextos({ ...cfg, nombrarElementos: false }), opciones = { marca, textos, fecha: '27/12/2026' }
const el = { E1: { nombre: 'Pikachu', valor: 77.34, archivo: 'a.webp' }, E2: { nombre: 'Volbeat', valor: 0.93, archivo: 'b.webp' } }
const bueno = () => ({
  escenas: [
    { plantilla: 'duelo', fondo: 'claro', titular: ['¿Cuál vale', 'más?'], elementos: ['E1', 'E2'], voz: '¿Con cuál te quedas?' },
    { plantilla: 'numero', fondo: 'oscuro', titular: ['La A'], numero: '{precio:E1}', elementos: ['E1'], voz: 'La primera cuesta {hablado:E1} y la segunda no llega ni a {hablado:E2}.' },
    { plantilla: 'cierre', fondo: 'marca', titular: ['¿Acertaste?'], voz: 'Cuéntame si acertaste.' }
  ], caption: 'Misma colección y dos precios muy distintos: {precio:E1} contra {precio:E2}. ¿A o B?'
})

test('las cifras salen de los datos', () => {
  assert.equal(textos.resolver('{precio:E1} {hablado:E1} {suma:E1,E2} {cuantos:E1,E2} {veces:E1/E2} {hablado:E2}', el), 'S/ 77.34 77 soles S/ 78.27 2 83 93 céntimos')
  const r = construir(bueno(), el, opciones)
  assert.match(r.escenas[1].html, /S\/ 77\.34/)
  assert.match(r.caption, /S\/ 0\.93/)
  assert.equal(textos.resolver('Precios referenciales en soles.', el), 'Precios referenciales en soles.')
  assert.equal(textos.marcar('El 62 % eligió; vale {precio:E1}', el), 'El 62 % eligió; vale S/ 77.34')
})
test('rechaza cifras a mano, nombres, elementos inexistentes, enlaces y HTML', () => {
  for (const malo of ['Vale 80 soles', 'Unos soles', 'Cuesta céntimos', 'S/ poco', 'Es gratis', 'El pikachu gana', '{precio:E9}', '{otro:E1}', '{precio:E1', '{precio:constructor}', 'Entra a www.x.com', '<img src=x>'])
    assert.throws(() => textos.resolver(malo, el), Error, malo)
  assert.equal(crearTextos(cfg).resolver('El pikachu gana', el), 'El pikachu gana')
})
test('un proyecto sin precios también arma su reel', () => {
  const sin = { E1: { nombre: 'Uno', archivo: 'a.webp' }, E2: { nombre: 'Dos', archivo: 'b.webp' } }, p = bueno(), libres = crearTextos()
  p.escenas[1] = { ...p.escenas[1], numero: '{cuantos:E1,E2}', voz: 'Son {cuantos:E1,E2} opciones y solo puedes quedarte con una de ellas hoy.' }
  p.caption = 'Dos opciones de la misma colección y una sola respuesta posible. ¿A o B?'
  assert.equal(construir(p, sin, { ...opciones, textos: libres }).escenas.length, 3)
  assert.throws(() => libres.resolver('{precio:E1}', sin))
  assert.equal(marcadores(), '{cuantos:E1,E2} → 2')
})
test('rechaza estructuras que la plantilla no admite', () => {
  for (const romper of [(p) => p.escenas.pop(), (p) => { p.escenas[0].plantilla = 'numero' }, (p) => { p.escenas[0].elementos = ['E1'] }, (p) => { p.escenas[0].fondo = 'constructor' }, (p) => { p.escenas[0].voz = 'a '.repeat(60) }, (p) => { p.caption = 'corto' }, (p) => { p.escenas[1].numero = '{veces:E1/E2}' }, (p) => { p.escenas[1].titular = ['Vale {precio:E1}'] }, (p) => { p.escenas[1].voz = 'Vale.' }]) {
    const p = bueno(); romper(p); assert.throws(() => construir(p, el, opciones), Error, String(romper))
  }
})
test('la publicación apunta al video, con enlace medido en Facebook y YouTube', () => {
  const p = publicacion('r20261228', 'Hola', { cfg, coleccion: { url: 'https://midominio.com/a?b=1', hashtags: '#A' }, fecha: '27/12/2026' })
  assert.equal(p.medios[0].archivo, 'turno-mi-proyecto/r20261228/9x16.mp4')
  assert.match(p.destinos[0].texto, /a\?b=1&utm_source=facebook.*utm_content=r20261228/)
  assert.match(p.destinos[1].texto, /enlace en la bio[^]*#A #MiProyecto[^]*al 27\/12\/2026/)
  assert.doesNotMatch(p.destinos[1].texto, /utm_/)
  assert.match(p.destinos.find((d) => d.canal === 'youtube').texto, /^Hola\n\nHola\n\n.*utm_source=youtube/)
})
test('el título de YouTube es la primera frase y cabe en 100 caracteres', () => {
  assert.equal(tituloYoutube('Una vale S/ 0.93 y la otra S/ 77.34. ¿Cuál tienes?'), 'Una vale S/ 0.93 y la otra S/ 77.34')
  const largo = tituloYoutube('Tres dragones de la misma expansión: el de más ataque es el más barato y el que tiene cero es el más caro. ¿Cuál?')
  assert.ok(largo.length <= 100 && /\S…$/.test(largo), largo)
})
test('una letra nombra siempre al mismo elemento y la voz no narra la animación', () => {
  const p = bueno(); p.escenas[1].elementos = ['E2']
  assert.throws(() => construir(p, el, opciones), /dice "A"/)
  const q = bueno(); q.escenas[1].voz = 'La primera cuesta {hablado:E1} y la segunda, que no llega a tanto, se apaga.'
  assert.throws(() => construir(q, el, opciones), /animación/)
})
test('cada elemento conserva su letra', () => {
  const p = bueno(), tres = { ...el, E3: { nombre: 'x', valor: 5, archivo: 'c.webp' } }
  p.escenas[0] = { ...p.escenas[0], plantilla: 'trio', elementos: ['E1', 'E2', 'E3'] }
  p.escenas[1] = { ...p.escenas[1], titular: ['B y C'], numero: '{suma:E2,E3}', elementos: ['E2', 'E3'] }
  assert.deepEqual(construir(p, tres, opciones).escenas.map((e) => [...e.html.matchAll(/text-align:center">(\w)</g)].map((m) => m[1]).join('')), ['ABC', 'BC', ''])
})
test('cada composición coloca todos los elementos', () => {
  const muchos = Object.fromEntries(Array.from({ length: 10 }, (_, i) => [`E${i + 1}`, { nombre: 'x', valor: i + 1, archivo: 'a.webp' }]))
  for (const [plantilla, n] of [['sola', 1], ['duelo', 2], ['trio', 3], ['abanico', 4], ['abanico', 10]]) for (let variante = 0; variante < VARIANTES; variante++) {
    const p = bueno(); Object.assign(p.escenas[0], { plantilla, elementos: Object.keys(muchos).slice(0, n) })
    const tarjeta = (c, o) => {
      const g = Math.abs(o.giro) * Math.PI / 180, sobra = (640 * o.zoom * (Math.cos(g) - 1) + 881 * o.zoom * Math.sin(g)) / 2
      if (o.zoom > 0.3) assert.ok(o.x - sobra >= 0 && o.x + 640 * o.zoom + sobra <= 1080, `${plantilla} ${n}, variante ${variante}: carta cortada`)
      return marca.tarjeta(c, o)
    }
    const { html } = construir(p, muchos, { ...opciones, marca: { ...marca, tarjeta }, variante }).escenas[0]
    assert.equal(html.match(/<img/g).length, n)
    assert.doesNotMatch(html, /undefined|NaN/)
  }
})

const muchos = Object.fromEntries(Array.from({ length: 8 }, (_, i) => [`E${i + 1}`, { nombre: 'x', valor: i + 1, archivo: 'a.webp' }])), ids = Object.keys(muchos)
const animadas = {
  comparador: { elementos: ['E2', 'E3'] }, carrusel: { elementos: ids }, cuadricula: { elementos: ids.slice(0, 6), elige: 'E3' }, lupa: { elementos: ['E1'], zona: 'abajo' },
  lista: { elementos: ['E1'], opciones: ['La primera', 'La barata', 'La que queda'] }, chat: { elementos: ['E1'], mensajes: ['¿Me la cambias?', 'Depende, ¿por cuál?'] }
}
const con = (plantilla, extra) => { const p = bueno(); p.escenas.splice(1, 0, { plantilla, fondo: 'claro', titular: ['Mira esto'], voz: 'Mira.', ...animadas[plantilla], ...extra }); return p }
test('las escenas animadas se arman, suenan y dibujan todos sus elementos', () => {
  for (const plantilla of Object.keys(animadas)) {
    const e = construir(con(plantilla), muchos, opciones).escenas[1]
    assert.doesNotMatch(e.html, /undefined|NaN/, plantilla)
    assert.equal(e.html.match(/<img/g)?.length ?? 0, animadas[plantilla].elementos.length * (plantilla === 'lupa' ? 2 : 1), plantilla)
    assert.ok(e.efectos.length > 1 && e.efectos.every((x) => TIPOS[x.tipo] && x.t >= 0), plantilla)
  }
  for (let n = 4; n <= 8; n++) assert.doesNotMatch(construir(con('cuadricula', { elementos: ids.slice(0, n) }), muchos, opciones).escenas[1].html, /undefined|NaN/)
})
test('las escenas animadas rechazan lo que no pueden mostrar', () => {
  for (const [plantilla, extra] of [['comparador', { elementos: ['E1', 'E1'] }], ['comparador', { titular: ['{precio:E2}'] }], ['cuadricula', { elige: 'E8' }], ['cuadricula', { elige: 'E99' }], ['lupa', { zona: 'constructor' }], ['lista', { opciones: ['Una', 'Dos'] }], ['lista', { opciones: ['A', 'B', 'Vale 80 soles'] }], ['chat', { mensajes: ['<img src=x>', 'b'] }], ['chat', { mensajes: undefined }], ['carrusel', { titular: ['a', 'b', 'c'] }]])
    assert.throws(() => construir(con(plantilla, extra), muchos, opciones), Error, plantilla)
})
test('no repite en "numero" un precio que ya mostró el comparador', () => {
  assert.throws(() => construir(con('comparador', { elementos: ['E1', 'E2'] }), muchos, opciones), /ya muestra ese precio/)
})
test('dos precios dichos en la misma frase no cuentan como palabra repetida', () => {
  assert.deepEqual(construir(bueno(), el, opciones).escenas.map((e) => e.repite), [false, true, false])
})

test('las cifras de las redes no llegan a los modelos que pueden usarlas para mejorar', () => {
  const todos = ['/x/datos.json', '/x/metricas.json', '/x/dosier.md', '/x/aprendizajes.md']
  for (const m of ['big-pickle', 'mimo-v2.6-flash-free', 'gemini']) assert.deepEqual(paraModelo(m, todos), ['/x/datos.json', '/x/dosier.md'])
  for (const m of ['claude', 'deepseek-v4.1-flash-free', 'hy4-flash-free']) assert.deepEqual(paraModelo(m, todos), todos)
})

test('algún elemento del reel está entre los más valiosos', () => {
  const e = { E1: { valor: 1 }, E2: { valor: 9 }, E3: { valor: 8 }, E4: { valor: 7 } }
  assert.throws(() => exigirValioso({ escenas: [{ elementos: ['E1'] }, {}] }, e), /más valor/)
  exigirValioso({ escenas: [{ elementos: ['E1', 'E4'] }] }, e)
  exigirValioso({ escenas: [{ elementos: ['E1'] }] }, { E1: {} }) // sin precios no aplica
})

test('en vivo, cada escena lleva fondo animado y las cartas no se cortan', () => {
  const vivo = { ...marca, vivo: true }, r = construir(bueno(), el, { ...opciones, marca: vivo })
  const v = vestir(r.escenas, bueno().escenas.map((e) => e.plantilla), { carpeta: '/bib', principal: '#f59e0b', letra: 'X' })
  assert.ok(v.escenas.every((e) => e.lienzo.includes('grano(')) && v.escenas[0].html.includes('m-flota') && v.biblioteca.musica)
  for (const e of v.escenas) new Function(e.lienzo + e.frente)
})
