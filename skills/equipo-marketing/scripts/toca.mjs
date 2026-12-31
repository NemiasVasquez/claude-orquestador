// node toca.mjs <equipo.json>: termina bien solo si a este proyecto le toca trabajar ahora o tiene un video pedido. Lo llama cron cada 15 minutos.
import { leerConfig } from './config.mjs'
import { leerPanel, toca } from './panel.mjs'

try {
  const cfg = leerConfig(process.argv[2])
  const panel = await leerPanel(cfg)
  process.exitCode = panel?.pedido || toca(cfg, panel) ? 0 : 1
} catch (e) { console.error(e.message); process.exitCode = 2 }
