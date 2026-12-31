// Turno de las marcas creadas en el panel del publicador. Lo llama cron cada 15 minutos (instalar.sh):
//   node marcas.mjs <carpeta de configuración del publicador>
// A cada una que le toca le arma su equipo.json, su marca y sus productos en ~/equipo-marketing/marcas/<cuenta>, y corre turno.mjs.
import { spawnSync } from 'node:child_process'
import { copyFileSync, existsSync, mkdirSync, readFileSync, realpathSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { pedirPanel, toca } from './panel.mjs'

const AQUI = dirname(fileURLToPath(import.meta.url)), ZONA = 'America/Lima', POR_NOCHE = 10
const MONEDAS = { soles: { simbolo: 'S/', uno: 'sol', varios: 'soles', centimos: 'céntimos' }, dolares: { simbolo: 'US$', uno: 'dólar', varios: 'dólares', centimos: 'centavos' } }

/** Hasta 10 productos por noche; con más, cada noche toca el grupo siguiente. */
export function deEstaNoche(productos, dia) {
  const desde = productos.length > POR_NOCHE ? (dia * POR_NOCHE) % productos.length : 0
  return [...productos.slice(desde), ...productos.slice(0, desde)].slice(0, POR_NOCHE)
}

/** Escribe los archivos de la marca y devuelve la ruta de su equipo.json. */
export function preparar(m, config, destino = join(homedir(), 'equipo-marketing/marcas', m.cuenta), dia = Math.floor(Date.now() / 86400000)) {
  const { marca } = m, dominio = new URL(marca.web).hostname.replace(/^www\./, '')
  const imagen = (nombre) => `data:image/${nombre.endsWith('.png') ? 'png' : 'jpeg'};base64,${readFileSync(join(config, 'entrada/marcas', m.cuenta, nombre)).toString('base64')}`
  const conPrecio = m.productos.some((p) => p.precio)
  mkdirSync(destino, { recursive: true })
  const escribir = (nombre, datos) => writeFileSync(join(destino, nombre), typeof datos === 'string' ? datos : JSON.stringify(datos, null, 1))
  escribir('equipo.json', {
    proyecto: `panel-${m.cuenta}`, repo: '.', hora: `${String(m.hora).padStart(2, '0')}:00`, zona: ZONA,
    secretos: ['env'], // sin secretos del servidor: usa solo las claves que la marca puso en el panel
    datos: ['cat', 'noche.json'], montar: ['.'], prohibidas: marca.prohibidas, ...(conPrecio ? { moneda: MONEDAS[marca.moneda] } : {}),
    marca: {
      nombre: m.nombre, descripcion: marca.descripcion, publico: marca.publico, idioma: 'español de Perú', archivo: 'marca.mjs',
      bio: `Más en ${dominio} (enlace en la bio).`, hashtags: marca.hashtags.join(' '), descargo: conPrecio ? 'Precios al {fecha}.' : '',
      reglas: ['Sin premios, sorteos ni promesas de ganancia.', ...marca.reglas]
    },
    publicador: { config, cuenta: m.cuenta, carpeta: `turno-${m.cuenta}`, canales: m.canales, hora: '18:00' },
    telegram: { token: 'TELEGRAM_BOT_TOKEN', grupo: 'TELEGRAM_CHAT_ID', aprobacion: 'panel' }
  })
  escribir('noche.json', {
    coleccion: { nombre: m.nombre, tema: marca.descripcion, url: marca.web },
    elementos: deEstaNoche(m.productos, dia).map((p) => ({ nombre: p.nombre, ...(p.precio ? { valor: p.precio } : {}), imagen: imagen(p.foto) }))
  })
  escribir('marca.json', { principal: marca.principal, secundario: marca.secundario, letra: marca.letra, voz: marca.voz, dominio, logo: imagen(marca.logo), logoClaro: marca.logoClaro })
  escribir('marca.mjs', `import { readFileSync } from 'node:fs'\nimport { crearMarca } from ${JSON.stringify(pathToFileURL(join(AQUI, 'marca-panel.mjs')).href)}\nexport const { base, fondos, tono, anchoLetra, medidas, nota, css, tarjeta, cierre } = crearMarca(JSON.parse(readFileSync(new URL('marca.json', import.meta.url), 'utf8')))\n`)
  if (!existsSync(join(destino, 'aprendizajes.md'))) copyFileSync(join(AQUI, '../plantillas/aprendizajes.md'), join(destino, 'aprendizajes.md'))
  return join(destino, 'equipo.json')
}

if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const config = resolve(process.argv[2] ?? join(homedir(), 'publicador-config'))
  const marcas = await pedirPanel({ publicador: { config } }, '/marcas') ?? []
  // Se decide antes de empezar: si varias eligieron la misma hora, hacen fila.
  for (const m of marcas.filter((x) => x.pedido || toca({ zona: ZONA }, { activo: true, hora: x.hora }))) {
    try {
      const cfg = preparar(m, config)
      console.log(`${new Date().toISOString()} ${m.cuenta}: empieza`)
      const r = spawnSync('flock', ['-w', '14400', join(homedir(), 'equipo-marketing/turno.lock'), process.execPath, join(AQUI, 'turno.mjs'), cfg], { stdio: 'ignore' })
      console.log(`${new Date().toISOString()} ${m.cuenta}: ${r.status === 0 ? 'terminó' : `falló (${r.status ?? r.error?.message})`}`)
    } catch (e) { console.log(`${new Date().toISOString()} ${m.cuenta}: ${e.message}`) }
  }
}
