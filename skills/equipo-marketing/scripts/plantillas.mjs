// Convierte la propuesta del guionista (JSON) en escenas para el motor de reels de disenar-videos. El agente elige idea, elementos
// y frases; las cifras salen de los datos reales con {marcadores} y el diseño, de aquí y de la marca del proyecto: no puede inventar
// precios ni HTML. Un «elemento» es lo que el proyecto muestra: una carta, un producto, un plato…

/** Lo que el guionista puede escribir en lugar de una cifra. */
export const marcadores = (m) => (m ? `{precio:E1} → ${m.simbolo} 77.34 · {hablado:E1} → 77 ${m.varios} (para la voz) · {suma:E1,E2} → ${m.simbolo} 78.27 · {sumahablada:E1,E2} → 78 ${m.varios} · {veces:E1/E2} → 83 (cuántas veces vale E1 lo que E2) · ` : '') + '{cuantos:E1,E2} → 2'
const falla = (m) => { throw new Error(m) }
const APERTURAS = ['duelo', 'trio', 'abanico', 'sola']
const LARGO_VOZ = 175 // ~13 s con la voz de la marca

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c])
const sinTildes = (s) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')

/** Reglas de texto y dinero del proyecto. moneda: { simbolo, uno, varios, centimos }; sin ella no hay marcadores de precio. */
export function crearTextos({ moneda, nombrarElementos = true, prohibidas = [], comunes = [] } = {}) {
  const dicho = (n) => (n < 1 ? `${Math.round(n * 100)} ${moneda.centimos}` : Math.round(n) === 1 ? `1 ${moneda.uno}` : `${Math.round(n)} ${moneda.varios}`)
  const corrientes = new Set([...COMUNES, ...comunes.map(sinTildes)])
  const vetadas = [...prohibidas, ...(moneda ? [moneda.simbolo, moneda.centimos] : [])].map(sinTildes)

  /** Solo cambia los marcadores, sin las reglas de estilo (para notas internas). */
  function marcar(texto, elementos) {
    const uno = (id) => (Object.hasOwn(elementos, id.trim()) ? elementos[id.trim()] : falla(`no existe el elemento "${id}"`))
    const valor = (id) => { const e = uno(id); return moneda && e.valor > 0 ? e.valor : falla(`"${id}" no tiene precio: no uses ese marcador`) }
    return String(texto).replace(/\{(\w+):([^}]+)\}/g, (_, tipo, args) => {
      const total = () => args.split(',').reduce((s, id) => s + valor(id), 0)
      if (tipo === 'precio') return `${moneda?.simbolo} ${valor(args).toFixed(2)}`
      if (tipo === 'hablado') return dicho(valor(args))
      if (tipo === 'suma') return `${moneda?.simbolo} ${total().toFixed(2)}`
      if (tipo === 'sumahablada') return dicho(total())
      if (tipo === 'cuantos') return String(args.split(',').map(uno).length)
      if (tipo === 'veces') { const [a, b] = args.split('/'); return String(Math.floor(valor(a) / valor(b ?? ''))) }
      return falla(`marcador desconocido {${tipo}}`)
    }).replace(/[{}]/g, () => falla(`marcador mal escrito en "${texto}"`))
  }

  /** Cambia los {marcadores} por cifras reales. Rechaza cifras escritas a mano, enlaces, HTML y, si el proyecto lo pide, nombres. */
  function resolver(texto, elementos) {
    const suelto = String(texto).replace(/\{[^}]*\}/g, ' '), llano = sinTildes(suelto)
    if (/\d/.test(suelto)) falla(`cifra escrita a mano en "${texto}": usa los marcadores`)
    if (moneda && new RegExp(`(?<!\\ben )\\b${sinTildes(moneda.varios)}\\b`).test(llano)) falla(`precio escrito a mano en "${texto}": usa los marcadores`)
    const vetada = vetadas.find((v) => ` ${llano.replace(/[^a-z0-9/$€]+/g, ' ')} `.includes(` ${v} `))
    if (vetada) falla(`"${vetada}" no se usa (en "${texto}")`)
    if (/https?:|www\.|\.com|<|>/i.test(suelto)) falla(`enlace o etiqueta en "${texto}": se agregan solos`)
    if (!nombrarElementos) {
      const palabras = new Set(llano.split(/[^a-z]+/))
      for (const e of Object.values(elementos)) {
        const nombre = sinTildes(e.nombre).split(/[^a-z]+/).find((p) => p.length > 3 && palabras.has(p))
        if (nombre && !corrientes.has(nombre)) falla(`nombra un elemento ("${nombre}") en "${texto}": di "la primera", "la barata", "la A"…`)
      }
    }
    return marcar(texto, elementos)
  }
  return { marcar, resolver }
}
// Palabras corrientes que también aparecen en nombres propios.
const COMUNES = ['para', 'gran', 'rojo', 'roja', 'azul', 'negro', 'negra', 'blanco', 'blanca', 'dorado', 'dorada', 'entre', 'sobre', 'super', 'total', 'cambio', 'desde']

const letra = (tono, l, x, y) => `<div class="num" style="left:${x}px;top:${y}px;width:140px;height:140px;border-radius:50%;background:${tono.papel};color:${tono.tinta};font-size:112px;line-height:132px;text-align:center">${l}</div>`

export const VARIANTES = 3
// [x, y, zoom, giro] de cada carta: tres composiciones por cantidad, para que las portadas no se parezcan entre noches.
const SITIOS = {
  1: [[[210, 850, 1, 4]], [[230, 870, 1.3, -9]], [[-150, 860, 1.2, 10]]],
  2: [[[-80, 850, 1, -5], [530, 850, 1, 5]], [[40, 840, 0.6, -8], [440, 1040, 0.9, 6]], [[-60, 990, 0.95, -7], [480, 840, 0.68, 11]]],
  3: [[[20, 930, 0.62, -6], [350, 850, 0.62, 0], [680, 930, 0.62, 6]], [[-20, 840, 0.6, -4], [330, 1020, 0.6, 3], [680, 1200, 0.6, -4]], [[-60, 860, 0.55, -12], [690, 860, 0.55, 12], [220, 960, 0.98, 0]]]
}
const enFila = (n, v) => Array.from({ length: n }, (_, i) => {
  const lado = i - (n - 1) / 2, porFila = Math.ceil(n / 2)
  if (v === 1) return [60 + (i % porFila) * (960 / porFila), 840 + Math.floor(i / porFila) * 460, Math.min(0.5, 1.55 / porFila), i % 2 ? 3 : -3]
  if (v === 2) return [-40 + (i * 760) / (n - 1), 830 + (i * 420) / (n - 1), 0.55, -8]
  return [-20 + (i * 800) / (n - 1), 880 + Math.abs(lado) * 9, 0.42, lado * 4]
})

/** entra: clase de entrada; la primera escena no lleva, porque el cuadro 0 es la portada. */
function dibujar(marca, cs, entra, v, letras) {
  const sitios = SITIOS[cs.length]?.[v] ?? enFila(cs.length, v)
  const limite = (n, min, max) => Math.max(min, Math.min(max, Math.round(n)))
  return cs.map((c, i) => marca.tarjeta(c, { x: sitios[i][0], y: sitios[i][1], zoom: sitios[i][2], giro: sitios[i][3], clase: entra, t: entra ? 0.1 + i * 0.08 : 0 })).join('') +
    (cs.length === 2 || cs.length === 3 ? cs.map((c, i) => letras.get(c) ? letra(marca.tono, letras.get(c), limite(sitios[i][0] + 336 * sitios[i][2] - 70, 120, 640), limite(sitios[i][1] - 40, 800, 1100)) : '').join('') : '')
}

// Largo en letras medias: M y W ocupan vez y media.
const ancho = (s) => s.length + (s.match(/[mw]/gi)?.length ?? 0) * 0.5

function titular(marca, lineas, resaltada, tinta, primera) {
  const largo = Math.max(...lineas.map((l, i) => ancho(l) + (i === resaltada ? 1 : 0)))
  const cuerpo = Math.floor(Math.min(176, 768 / (marca.anchoLetra * largo), 400 / lineas.length))
  return `<h1 style="left:120px;top:300px;font-size:${cuerpo}px;color:${tinta}">${lineas.map((l, i) =>
    `<span class="${i === resaltada ? 'caja ' : ''}${primera ? (i === resaltada ? 'm-late' : '') : 'm-golpe'}" style="--t:${primera ? 1 : i * 0.12}s">${esc(l)}</span>`).join('<br>')}</h1>`
}

/** Devuelve { escenas, voz, caption } o lanza un error que el guionista puede entender y corregir. */
export function construir(p, elementos, { marca, textos, fecha, variante = 0 }) {
  const { resolver } = textos, hayPrecios = Object.values(elementos).some((e) => e.valor > 0)
  const es = p?.escenas
  if (!Array.isArray(es) || es.length < 3 || es.length > 5) falla('van de 3 a 5 escenas')
  if (!APERTURAS.includes(es[0].plantilla)) falla(`la primera escena usa una de: ${APERTURAS.join(', ')}`)
  if (es.at(-1).plantilla !== 'cierre') falla('la última escena usa la plantilla "cierre"')
  const cantidad = { sola: [1, 1], duelo: [2, 2], trio: [3, 3], abanico: [4, 10], numero: [1, 10], cierre: [0, 0] }
  const busca = (id) => (Object.hasOwn(elementos, id) ? elementos[id] : falla(`no existe el elemento "${id}"`))
  // Cada elemento conserva en todo el video la letra que recibe en la apertura (A, B, C).
  const letras = new Map(['duelo', 'trio'].includes(es[0].plantilla) ? (es[0].elementos ?? []).map((id, i) => [busca(id), 'ABC'[i]]) : [])
  const escenas = es.map((e, i) => {
    const rango = Object.hasOwn(cantidad, e.plantilla) ? cantidad[e.plantilla] : falla(`plantilla desconocida "${e.plantilla}"`)
    if (e.plantilla === 'cierre' && i !== es.length - 1) falla('"cierre" solo va al final')
    const cs = (e.elementos ?? []).map(busca)
    if (cs.length < rango[0] || cs.length > rango[1]) falla(`"${e.plantilla}" lleva de ${rango[0]} a ${rango[1]} elementos`)
    const [fondo, tinta, cifra] = Object.hasOwn(marca.fondos, e.fondo) ? marca.fondos[e.fondo] : falla(`fondo desconocido "${e.fondo}": usa ${Object.keys(marca.fondos).join(', ')}`)
    const lineas = (e.titular ?? []).map((l) => resolver(l, elementos).trim())
    if (!lineas.length || lineas.length > 3 || lineas.some((l) => !l || l.length > 16)) falla(`escena ${i + 1}: el titular lleva de 1 a 3 líneas de hasta 16 caracteres`)
    if (!e.voz || e.voz.length > 110) falla(`escena ${i + 1}: falta la voz o pasa de 110 caracteres`)
    let html
    if (e.plantilla === 'numero') {
      if (lineas.length !== 1 || /\d/.test(lineas[0])) falla('en "numero" el titular es una sola línea sin cifras: la cifra ya sale grande debajo')
      const n = resolver(e.numero ?? falla('"numero" necesita el campo numero'), elementos)
      const cuerpo = Math.floor(Math.min(280, 768 / (marca.anchoLetra * n.length)))
      html = `<div class="num m-sube" style="left:120px;top:300px;font-size:${Math.min(100, Math.floor(768 / (marca.anchoLetra * ancho(lineas[0]))))}px;color:${tinta}">${esc(lineas[0])}</div>
        <div class="num m-pop" style="left:120px;top:405px;font-size:${cuerpo}px;color:${cifra ?? tinta};--t:.4s">${esc(n)}</div>
        ${/precio|suma/.test(e.numero) ? `<div class="mono m-sube" style="left:120px;top:${Math.min(645, 420 + cuerpo)}px;color:${tinta};--t:.8s">Aprox. al ${fecha}</div>` : ''}${dibujar(marca, cs, 'm-sube', variante, letras)}`
    } else if (e.plantilla === 'cierre') html = titular(marca, lineas, lineas.length - 1, tinta, false) + marca.cierre(e.fondo)
    else html = titular(marca, lineas, Math.min(Number.isInteger(e.resaltada) ? e.resaltada : lineas.length - 1, lineas.length - 1), tinta, i === 0) + dibujar(marca, cs, i ? 'm-pop' : '', variante, letras)
    return { id: `e${i + 1}`, dur: 2.2, fondo, transicion: i ? ['desliza', 'circulo', 'sube', 'funde'][(i - 1) % 4] : 'corte', voz: resolver(e.voz, elementos), tono: 'playful and curious, clear diction.', html }
  })
  if (hayPrecios && !es.some((e) => e.plantilla === 'numero' && /\{(precio|suma):/.test(e.numero))) falla('falta al menos una escena "numero" con {precio:…} o {suma:…}: el público quiere ver el precio')
  const voz = escenas.map((e) => e.voz).join(' ')
  if (voz.length < 90) falla(`la voz suma ${voz.length} caracteres: es muy corta, mínimo 90`)
  if (voz.length > LARGO_VOZ) falla(`la voz suma ${voz.length} caracteres; máximo ${LARGO_VOZ}`)
  const caption = resolver(p.caption ?? '', elementos).trim()
  if (caption.length < 60 || caption.length > 500 || !caption.includes('?')) falla('el caption lleva de 60 a 500 caracteres y una pregunta')
  return { escenas, voz, caption }
}

/** Publicación para el publicador; la fecha la pone `equipo.py aprobar`. Solo Facebook admite un enlace que se pueda tocar. */
export function publicacion(id, caption, { cfg, coleccion, fecha }) {
  const pie = [[coleccion.hashtags, cfg.marca.hashtags].filter(Boolean).join(' '), (cfg.marca.descargo ?? '').replaceAll('{fecha}', fecha)].filter(Boolean).join('\n\n')
  const url = new URL(coleccion.url)
  for (const [k, v] of Object.entries({ source: 'facebook', medium: 'social', campaign: 'organico_equipo', content: id })) url.searchParams.set(`utm_${k}`, v)
  const textos = { facebook: `${caption}\n\nMíralo aquí: ${url}\n\n${pie}` }
  return {
    cuenta: cfg.publicador.cuenta, medios: [{ archivo: `${cfg.publicador.carpeta}/${id}/9x16.mp4`, tipo: 'video' }],
    destinos: cfg.publicador.canales.map((canal) => ({ canal, texto: textos[canal] ?? `${caption}\n\n${cfg.marca.bio}\n\n${pie}` }))
  }
}
