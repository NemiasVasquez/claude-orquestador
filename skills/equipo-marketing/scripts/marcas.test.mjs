// node --test marcas.test.mjs
import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { pathToFileURL } from 'node:url'
import { leerConfig } from './config.mjs'
import { contraste, crearMarca } from './marca-panel.mjs'
import { deEstaNoche, preparar } from './marcas.mjs'
import { construir, crearTextos, publicacion } from './plantillas.mjs'

const M = {
  cuenta: 'cafe', nombre: 'Café <b>', hora: 3, canales: ['instagram', 'youtube'],
  marca: { descripcion: 'Cafetería en Lima', publico: 'Oficinas', web: 'https://www.cafe.pe/carta', principal: '#7c2d12', secundario: '#fde68a', letra: 'moderna', voz: 'Kore', moneda: 'dolares', hashtags: ['#Cafe'], reglas: ['Hablar de tú'], prohibidas: ['oferta'], logo: 'l.png', logoClaro: false },
  productos: [{ nombre: 'Latte', precio: 4.5, foto: 'a.jpg' }, { nombre: 'Mocha <i>', precio: 6, foto: 'b.jpg' }, { nombre: 'Agua', precio: null, foto: 'a.jpg' }]
}
const config = mkdtempSync(join(tmpdir(), 'marcas-'))
mkdirSync(join(config, 'entrada/marcas/cafe'), { recursive: true })
for (const f of ['l.png', 'a.jpg', 'b.jpg']) writeFileSync(join(config, 'entrada/marcas/cafe', f), f)

test('arma un proyecto completo que el turno acepta', async () => {
  const cfg = leerConfig(preparar(M, config, join(config, 'destino')))
  assert.equal(cfg.publicador.carpeta, 'turno-cafe')
  const noche = JSON.parse(readFileSync(join(cfg.repo, 'noche.json')))
  assert.equal(await (await fetch(noche.elementos[1].imagen)).text(), 'b.jpg')
  assert.equal('valor' in noche.elementos[2], false)
  const marca = await import(pathToFileURL(join(cfg.repo, cfg.marca.archivo)).href), textos = crearTextos(cfg)
  const elementos = Object.fromEntries(noche.elementos.map((e, i) => [`E${i + 1}`, { ...e, archivo: 'x.jpg' }]))
  const r = construir({
    escenas: [
      { plantilla: 'duelo', fondo: 'claro', titular: ['¿Cuál pides', 'hoy?'], elementos: ['E1', 'E2'], voz: '¿Con cuál empiezas la mañana en la oficina?' },
      { plantilla: 'comparador', fondo: 'principal', titular: ['Hay diferencia'], elementos: ['E1', 'E2'], voz: 'El primero cuesta {hablado:E1} y el segundo sube hasta {hablado:E2}.' },
      { plantilla: 'cierre', fondo: 'secundario', titular: ['¿Latte?'], voz: 'Cuéntame tu elección.' }
    ], caption: 'Dos cafés para arrancar el día: {precio:E1} contra {precio:E2}. ¿Latte o mocha?'
  }, elementos, { marca, textos, fecha: '30/12/2026' })
  assert.match(r.escenas[0].html, /Mocha &lt;i&gt;/)
  assert.match(r.escenas[1].html, /Precio al 30\/12\/2026[^]*US\$ 6\.00|US\$ 6\.00[^]*Precio al/)
  assert.match(r.escenas[2].html, /data:image\/png[^]*cafe\.pe/)
  assert.throws(() => textos.resolver('Una oferta', elementos))
  const p = publicacion('r20261230', r.caption, { cfg, coleccion: noche.coleccion, fecha: '30/12/2026' })
  assert.deepEqual(p.destinos.map((d) => d.canal), ['instagram', 'youtube'])
  assert.doesNotMatch(JSON.stringify(p), /undefined/)
})
test('el texto se lee sobre cualquier color y no se cuela CSS', () => {
  for (const [principal, secundario] of [['#ffff00', '#ffffff'], ['#808080', '#777777'], ['#000000', '#0000ff']]) {
    const { fondos } = crearMarca({ ...M.marca, principal, secundario, dominio: 'a.pe', logo: '' })
    for (const [fondo, texto, cifra] of Object.values(fondos)) { assert.ok(contraste(fondo, texto) >= 4) /* todo el texto del video es grande: bastaría 3 */; if (cifra) assert.ok(contraste(fondo, cifra) >= 3) }
  }
  assert.throws(() => crearMarca({ ...M.marca, principal: 'red;}', dominio: 'a.pe', logo: '' }))
})
test('con muchos productos rota sin repetir en la noche', () => {
  const p = Array.from({ length: 23 }, (_, i) => i), vistos = new Set()
  for (let d = 0; d < 3; d++) { const n = deEstaNoche(p, d); assert.equal(new Set(n).size, 10); n.forEach((x) => vistos.add(x)) }
  assert.equal(vistos.size, 23)
})
