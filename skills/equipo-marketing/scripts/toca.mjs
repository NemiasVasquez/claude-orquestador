// node toca.mjs <equipo.json>: termina bien solo si a este proyecto le toca trabajar ahora. Lo llama cron cada 15 minutos.
import { leerConfig } from './config.mjs'
import { leerPanel, toca } from './panel.mjs'

try {
  const cfg = leerConfig(process.argv[2])
  process.exitCode = toca(cfg, await leerPanel(cfg)) ? 0 : 1
} catch (e) { console.error(e.message); process.exitCode = 2 }
