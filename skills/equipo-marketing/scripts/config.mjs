// Lee y comprueba el equipo.json de un proyecto. «repo» es relativo al propio archivo; las demás rutas, a la raíz de ese repo.
import { existsSync, readFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { dirname, join, resolve } from 'node:path'

const OBLIGATORIOS = ['proyecto', 'repo', 'hora', 'zona', 'secretos', 'datos', 'marca.nombre', 'marca.descripcion', 'marca.publico', 'marca.idioma', 'marca.archivo', 'marca.bio',
  'publicador.config', 'publicador.cuenta', 'publicador.carpeta', 'publicador.canales', 'publicador.hora', 'telegram.token', 'telegram.grupo', 'telegram.aprobacion']

export function leerConfig(archivo) {
  const ruta = resolve(archivo), cfg = JSON.parse(readFileSync(ruta, 'utf8'))
  const falta = OBLIGATORIOS.filter((k) => k.split('.').reduce((o, p) => o?.[p], cfg) === undefined)
  if (falta.length) throw new Error(`${archivo}: falta ${falta.join(', ')}`)
  if (!/^[a-z0-9-]+$/.test(cfg.proyecto)) throw new Error('proyecto: solo minúsculas, números y guiones')
  if (!/^[\w-]+$/.test(cfg.publicador.carpeta)) throw new Error('publicador.carpeta: un solo nombre de carpeta')
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(cfg.hora)) throw new Error('hora: HH:MM')
  if (!['webhook', 'escucha', 'panel'].includes(cfg.telegram.aprobacion)) throw new Error('telegram.aprobacion: webhook, escucha o panel')
  if (cfg.biblioteca !== undefined && !(Array.isArray(cfg.biblioteca) && cfg.biblioteca.length)) throw new Error('biblioteca: el comando que carga IPOOL23_TOKEN, en una lista; ["env"] si ya está en el entorno')
  const repo = resolve(dirname(ruta), cfg.repo)
  if (!existsSync(join(repo, cfg.marca.archivo))) throw new Error(`no existe marca.archivo: ${cfg.marca.archivo}`)
  return { ...cfg, ruta, carpeta: dirname(ruta), repo, trabajo: join(homedir(), 'equipo-marketing/proyectos', cfg.proyecto) }
}
