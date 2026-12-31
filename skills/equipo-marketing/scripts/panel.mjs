// Lo que el proyecto configuró en el panel de su publicador (interruptor, hora, Telegram y claves). Manda sobre equipo.json.
import { readFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'

const base = (cfg) => `${cfg.publicador.url ?? 'http://127.0.0.1:3040'}/v1/equipo`
const cabeceras = (cfg) => {
  const env = readFileSync(join(cfg.publicador.config.replace(/^~/, homedir()), '.env'), 'utf8')
  return { Authorization: `Bearer ${/^PUBLICADOR_TOKEN=["']?([^"'\r\n]*)/m.exec(env)?.[1] ?? ''}`, 'Content-Type': 'application/json' }
}

/** Lee /v1/equipo<ruta>; null si el publicador no tiene esa función. Si no contesta, reintenta y falla. */
export async function pedirPanel(cfg, ruta, esperaMs = 15000) {
  for (let n = 1; ; n++) {
    try {
      const r = await fetch(`${base(cfg)}${ruta}`, { headers: cabeceras(cfg), signal: AbortSignal.timeout(10000) })
      if (r.status === 404) return null
      if (!r.ok) throw new Error(`el publicador respondió ${r.status}`)
      return await r.json()
    } catch (e) {
      if (n === 3) throw new Error(`No se pudo leer la configuración del panel: ${e.message}`)
      await new Promise((ok) => setTimeout(ok, esperaMs))
    }
  }
}

/** Con null vale equipo.json. Si el panel no contesta, falla: no se trabaja sin saber si está activo. */
export const leerPanel = (cfg, esperaMs) => pedirPanel(cfg, `?cuenta=${encodeURIComponent(cfg.publicador.cuenta)}`, esperaMs)

/** Toma un video a pedido con su historia; null si otro turno ya lo tomó. */
export async function tomarPedido(cfg, id) {
  const r = await fetch(`${base(cfg)}/pedido`, { method: 'POST', headers: cabeceras(cfg), body: JSON.stringify({ cuenta: cfg.publicador.cuenta, id }), signal: AbortSignal.timeout(10000) })
  if (r.status === 404) return null
  if (!r.ok) throw new Error(`No se pudo tomar el pedido: el publicador respondió ${r.status}`)
  return r.json()
}

/** Deja en el panel qué pasó esta noche. Si no se puede, el turno sigue. */
export const anotarNoche = (cfg, noche) => fetch(`${base(cfg)}/noche`, {
  method: 'POST', headers: cabeceras(cfg), body: JSON.stringify({ cuenta: cfg.publicador.cuenta, ...noche, detalle: noche.detalle.slice(0, 1000) }), signal: AbortSignal.timeout(10000),
}).catch(() => {})

/** ¿Es la hora del turno? cron pregunta cada 15 minutos; `margen` es cuánto se puede retrasar en la fila. */
export function toca(cfg, panel, ahora = new Date(), margen = 15) {
  if (panel && !panel.activo) return false
  const [h, m] = panel ? [panel.hora, 0] : cfg.hora.split(':').map(Number)
  const [hh, mm] = new Intl.DateTimeFormat('en-GB', { timeZone: cfg.zona, hour: '2-digit', minute: '2-digit' }).format(ahora).split(':').map(Number)
  return (hh * 60 + mm - h * 60 - m + 1440) % 1440 < margen
}
