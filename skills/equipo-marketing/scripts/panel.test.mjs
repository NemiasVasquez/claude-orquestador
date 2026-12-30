import assert from 'node:assert/strict'
import { mkdtempSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { anotarNoche, leerPanel, toca } from './panel.mjs'

const cfg = { hora: '01:00', zona: 'America/Lima' }
const a = (t) => new Date(`2026-12-30T${t}:00-05:00`)
assert.equal(toca(cfg, null, a('01:00')), true)
assert.equal(toca(cfg, null, a('01:14')), true)
assert.equal(toca(cfg, null, a('01:15')), false)
assert.equal(toca(cfg, null, a('00:59')), false)
assert.equal(toca(cfg, { activo: true, hora: 3 }, a('01:00')), false)
assert.equal(toca(cfg, { activo: true, hora: 3 }, a('03:00')), true)
assert.equal(toca(cfg, { activo: true, hora: 0 }, a('00:05')), true)
assert.equal(toca(cfg, { activo: false, hora: 3 }, a('03:00')), false)

const pedidos = []
let codigo = 200
const s = createServer((req, res) => {
  let cuerpo = ''
  req.on('data', (d) => { cuerpo += d }).on('end', () => { pedidos.push([req.method, req.url, req.headers.authorization, cuerpo]); res.writeHead(codigo).end('{"activo":true}') })
}).listen(0, '127.0.0.1')
await new Promise((ok) => s.on('listening', ok))
const config = mkdtempSync(join(tmpdir(), 'panel-'))
writeFileSync(join(config, '.env'), 'A=1\nPUBLICADOR_TOKEN="abc"\n')
const con = { ...cfg, publicador: { url: `http://127.0.0.1:${s.address().port}`, config, cuenta: 'mi marca' } }
assert.deepEqual(await leerPanel(con), { activo: true })
assert.deepEqual(pedidos[0].slice(0, 3), ['GET', '/v1/equipo?cuenta=mi%20marca', 'Bearer abc'])
await anotarNoche(con, { id: 'r20261230', estado: 'fallo', detalle: 'x'.repeat(2000) })
assert.equal(JSON.parse(pedidos[1][3]).detalle.length, 1000)
codigo = 404
assert.equal(await leerPanel(con), null)
codigo = 500
await assert.rejects(leerPanel(con, 1), /respondió 500/)
s.close()
console.log('panel: bien')
