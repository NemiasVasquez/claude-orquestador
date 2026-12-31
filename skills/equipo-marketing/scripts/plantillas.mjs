// Convierte la propuesta del guionista (JSON) en escenas para el motor de reels de disenar-videos. El agente elige idea, elementos
// y frases; las cifras salen de los datos reales con {marcadores} y el diseño, de aquí y de la marca del proyecto: no puede inventar
// precios ni HTML. Un «elemento» es lo que el proyecto muestra: una carta, un producto, un plato…

/** Lo que el guionista puede escribir en lugar de una cifra. */
export const marcadores = (m) => (m ? `{precio:E1} → ${m.simbolo} 77.34 · {hablado:E1} → 77 ${m.varios} (para la voz) · {suma:E1,E2} → ${m.simbolo} 78.27 · {sumahablada:E1,E2} → 78 ${m.varios} · {veces:E1/E2} → 83 (cuántas veces vale E1 lo que E2) · ` : '') + '{cuantos:E1,E2} → 2'
import { armarTomas, enToma } from './tomas.mjs'

const falla = (m) => { throw new Error(m) }
const APERTURAS = ['duelo', 'trio', 'abanico', 'sola', 'carrusel', 'cuadricula', 'lupa', 'chat']
const LARGO_VOZ = 175 // ~13 s con la voz de la marca

export const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c])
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

  /** Lo que vale para todo texto: sin palabras vetadas, enlaces ni HTML. */
  function revisar(t) {
    const llano = sinTildes(String(t)), vetada = vetadas.find((v) => ` ${llano.replace(/[^a-z0-9/$€]+/g, ' ')} `.includes(` ${v} `))
    if (vetada) falla(`"${vetada}" no se usa (en "${t}")`)
    if (/https?:|www\.|\.com|<|>/i.test(t)) falla(`enlace o etiqueta en "${t}": se agregan solos`)
    return String(t)
  }

  /** Cambia los {marcadores} por cifras reales. Rechaza cifras escritas a mano, enlaces, HTML y, si el proyecto lo pide, nombres. */
  function resolver(texto, elementos) {
    const suelto = String(texto).replace(/\{[^}]*\}/g, ' '), llano = sinTildes(suelto)
    if (/\d/.test(suelto)) falla(`cifra escrita a mano en "${texto}": usa los marcadores`)
    if (moneda && new RegExp(`(?<!\\ben )\\b${sinTildes(moneda.varios)}\\b`).test(llano)) falla(`precio escrito a mano en "${texto}": usa los marcadores`)
    revisar(suelto)
    if (!nombrarElementos) {
      const palabras = new Set(llano.split(/[^a-z]+/))
      for (const e of Object.values(elementos)) {
        const nombre = sinTildes(e.nombre).split(/[^a-z]+/).find((p) => p.length > 3 && palabras.has(p))
        if (nombre && !corrientes.has(nombre)) falla(`nombra un elemento ("${nombre}") en "${texto}": di "la primera", "la barata", "la A"…`)
      }
    }
    return marcar(texto, elementos)
  }
  return { marcar, resolver, texto: revisar }
}
// Palabras corrientes que también aparecen en nombres propios.
const COMUNES = ['para', 'gran', 'rojo', 'roja', 'azul', 'negro', 'negra', 'blanco', 'blanca', 'dorado', 'dorada', 'entre', 'sobre', 'super', 'total', 'cambio', 'desde']

const letra = (tono, l, x, y) => `<div class="num" style="left:${x}px;top:${y}px;width:140px;height:140px;border-radius:50%;background:${tono.papel};color:${tono.tinta};font-size:112px;line-height:132px;text-align:center">${l}</div>`

export const VARIANTES = 3
// [x, y, zoom, giro] de cada carta: tres composiciones por cantidad, para que las portadas no se parezcan entre noches.
const SITIOS = {
  // Ninguna se corta: la tarjeta mide 640 de ancho con zoom 1 y la pantalla, 1080.
  1: [[[220, 850, 1, 4]], [[200, 850, 1.06, -7]], [[250, 860, 0.96, 9]]],
  2: [[[60, 860, 0.72, -5], [560, 860, 0.72, 5]], [[50, 850, 0.6, -8], [470, 960, 0.86, 6]], [[60, 960, 0.86, -7], [610, 850, 0.6, 9]]],
  3: [[[30, 950, 0.56, -6], [361, 860, 0.56, 0], [692, 950, 0.56, 6]], [[40, 850, 0.54, -4], [365, 1000, 0.54, 3], [690, 1150, 0.54, -4]], [[40, 860, 0.5, -10], [720, 860, 0.5, 10], [255, 950, 0.9, 0]]]
}
const enFila = (n, v) => Array.from({ length: n }, (_, i) => {
  const lado = i - (n - 1) / 2, porFila = Math.ceil(n / 2)
  if (v === 1) return [60 + (i % porFila) * (960 / porFila), 840 + Math.floor(i / porFila) * 460, Math.min(0.5, 1.55 / porFila), i % 2 ? 3 : -3]
  if (v === 2) return [45 + (i * 635) / (n - 1), 830 + (i * 420) / (n - 1), 0.55, -8]
  return [30 + (i * 785) / (n - 1), 880 + Math.abs(lado) * 9, 0.36, (lado * 12) / (n - 1)]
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

export function titular(marca, lineas, resaltada, tinta, primera, { y = 300, alto = 400 } = {}) {
  const largo = Math.max(...lineas.map((l, i) => ancho(l) + (i === resaltada ? 1 : 0)))
  const cuerpo = Math.floor(Math.min(176, 730 / (marca.anchoLetra * largo), alto / lineas.length))
  return `<h1 style="left:120px;top:${y}px;font-size:${cuerpo}px;color:${tinta}">${lineas.map((l, i) =>
    `<span class="${i === resaltada ? 'caja ' : ''}${primera ? (i === resaltada ? 'm-late' : '') : 'm-golpe'}" style="--t:${primera ? 1 : i * 0.12}s">${esc(l)}</span>`).join('<br>')}</h1>`
}

/** Capa a pantalla completa para animar un grupo; `centro` es el punto desde el que crece. */
export const capa = (html, clase, estilo = '', centro = '50% 55%') => `<div class="${clase}" style="position:absolute;inset:0;transform-origin:${centro};${estilo}">${html}</div>`
const cuadro = (marca) => marca.medidas ?? [640, 881] // tamaño de la tarjeta con zoom 1

// Escenas animadas. Cada una recibe la escena ya validada y devuelve { html, efectos }; los tiempos van en segundos desde que empieza.
const ANIMADAS = {
  /** Dos elementos con su precio: el barato se apaga. */
  comparador({ marca, cs, letras, tinta, fondo, fecha, precio }) {
    if (cs.some((c) => !(c.valor > 0)) || cs[0].valor === cs[1].valor) falla('"comparador" necesita dos elementos con precios distintos')
    const zoom = 400 / cuadro(marca)[0], textos = cs.map(precio), cuerpo = Math.floor(Math.min(84, 260 / (marca.anchoLetra * Math.max(...textos.map((s) => s.length)))))
    const html = cs.map((c, i) => {
      const x = 90 + i * 420, px = 140 + i * 340, gana = c.valor > cs[1 - i].valor
      const pieza = marca.tarjeta(c, { x, y: 960, zoom, clase: 'm-sube', t: i * 0.12 }) + (letras.get(c) ? `<div style="position:absolute;zoom:.7">${letra(marca.tono, letras.get(c), (px - 10) / 0.7, 1010 / 0.7)}</div>` : '') +
        `<div class="num m-pop" style="left:${px}px;top:835px;width:300px;height:110px;line-height:110px;text-align:center;border-radius:24px;background:${tinta};color:${fondo};font-size:${cuerpo}px;--t:${0.5 + i * 0.35}s">${esc(textos[i])}</div>`
      return capa(pieza, gana ? 'm-late' : 'm-apaga', '--t:1.4s', `${x + 200}px 1150px`)
    }).join('') + `<div class="mono m-sube" style="left:120px;top:640px;color:${tinta};--t:.8s">${marca.nota ?? 'Aprox. al'} ${fecha}</div>`
    return { html, efectos: [{ tipo: 'pop', t: 0.5 }, { tipo: 'pop', t: 0.85 }, { tipo: 'golpe', t: 1.4 }] }
  },
  /** Pasan de largo y se detiene en el último. */
  carrusel({ marca, cs }) {
    const [w, h] = cuadro(marca), zoom = 420 / w, x = 240, paso = 460
    const fila = cs.map((c, i) => marca.tarjeta(c, { x: x - (cs.length - 1 - i) * paso, y: 850, zoom, giro: i % 2 ? 2 : -2, t: 1.4 })).join('')
    return {
      html: capa(capa(fila, 'm-corre', `--x:${(cs.length - 1) * paso}px;--t:.15s;--d:1.5s`), 'm-late', '--t:1.65s', `${x + 210}px ${850 + (h * zoom) / 2}px`),
      efectos: [...cs.slice(1).map((_, i) => ({ tipo: 'clic', t: 0.45 + (i * 0.9) / (cs.length - 1) })), { tipo: 'pop', t: 1.65 }]
    }
  },
  /** Todos a la vez; si hay `elige`, los demás se apagan. */
  cuadricula({ marca, cs, primera, elegido }) {
    const col = { 4: 2, 5: 3, 6: 3, 7: 4, 8: 4 }[cs.length], w = { 2: 300, 3: 280, 4: 225 }[col], hueco = 20
    const zoom = w / cuadro(marca)[0], alto = cuadro(marca)[1] * zoom + hueco, x0 = col === 2 ? 140 : (1080 - col * (w + hueco) + hueco) / 2
    if (elegido && !cs.includes(elegido)) falla('"elige" debe ser uno de los elementos de la cuadrícula')
    const html = cs.map((c, i) => {
      const x = x0 + (i % col) * (w + hueco), y = 845 + Math.floor(i / col) * alto
      const t = 0.1 + i * 0.09, pieza = marca.tarjeta(c, { x, y, zoom, clase: primera ? '' : 'm-pop', t })
      return elegido ? capa(pieza, c === elegido ? 'm-late' : 'm-apaga', '--t:1.4s', `${x + w / 2}px ${y + alto / 2}px`) : pieza
    }).join('')
    return { html, efectos: [...(primera ? [] : cs.map((_, i) => ({ tipo: 'clic', t: 0.1 + i * 0.09 }))), ...(elegido ? [{ tipo: 'pop', t: 1.4 }] : [])] }
  },
  /** Opciones que se tachan una a una; queda la última. */
  lista({ marca, cs, tinta, fondo, cifra, items }) {
    const cuerpo = Math.floor(Math.min(58, 580 / (marca.anchoLetra * Math.max(...items.map(ancho)))))
    const html = items.map((s, i) => {
      const queda = i === items.length - 1, tacha = 0.7 + i * 0.4
      return capa(`<div class="num ${queda ? 'm-late' : 'm-apaga'}" style="left:120px;top:${838 + i * 102}px;height:88px;line-height:88px;padding:0 28px;border-radius:20px;font-size:${cuerpo}px;background:${queda ? cifra ?? tinta : tinta};color:${fondo};--t:${queda ? 0.7 + i * 0.4 : tacha + 0.3}s"><span class="${queda ? '' : 'm-tacha'}" style="--t:${tacha}s">${esc(s)}</span></div>`, 'm-desliza', `--x:-300px;--t:${i * 0.1}s`)
    }).join('') + cs.map((c) => marca.tarjeta(c, { x: 300, y: 1290, zoom: 0.6, giro: -4, clase: 'm-sube', t: 0.3 })).join('')
    return { html, efectos: items.map((_, i) => (i === items.length - 1 ? { tipo: 'brillo', t: 0.7 + i * 0.4 } : { tipo: 'tacha', t: 0.7 + i * 0.4 })) }
  },
  /** Conversación: el primero escribe por la izquierda y le responden por la derecha. */
  chat({ marca, cs, tinta, fondo, cifra, primera, items }) {
    const globos = items.map((s, i) => `<div class="${primera && !i ? 'm-late' : 'm-pop'}" style="align-self:${i % 2 ? 'flex-end' : 'flex-start'};max-width:560px;padding:14px 30px;border-radius:34px;border-bottom-${i % 2 ? 'right' : 'left'}-radius:6px;font-size:40px;line-height:48px;background:${i % 2 ? cifra ?? marca.tono.papel : tinta};color:${i % 2 && !cifra ? marca.tono.tinta : fondo};${i % 2 && !cifra ? `box-shadow:0 0 0 4px ${marca.tono.tinta};` : ''}--t:${0.15 + i * 0.65}s">${esc(s)}</div>`).join('')
    return {
      html: `<div style="position:absolute;left:120px;top:838px;width:660px;display:flex;flex-direction:column;gap:12px">${globos}</div>` + cs.map((c) => marca.tarjeta(c, { x: 300, y: 1290, zoom: 0.6, giro: 4, clase: primera ? '' : 'm-sube', t: 0.3 })).join(''),
      efectos: items.map((_, i) => ({ tipo: 'mensaje', t: 0.15 + i * 0.65 }))
    }
  },
  /** Una lupa recorre una zona del elemento (ZONAS). */
  lupa({ marca, cs, tinta, primera, zona }) {
    const punto = Object.hasOwn(ZONAS, zona) ? ZONAS[zona] : falla(`"lupa" necesita "zona": ${Object.keys(ZONAS).join(', ')}`)
    const [w, h] = cuadro(marca), D = 440, Z = 1.35
    const dentro = capa(marca.tarjeta(cs[0], { x: D / 2 - punto[0] * w * Z, y: D / 2 - punto[1] * h * Z, zoom: Z, t: 1 }), 'm-corre', '--x:-150px;--t:.5s;--d:2s')
    return {
      html: capa(marca.tarjeta(cs[0], { x: 110, y: 850, zoom: 420 / w, giro: -4, clase: primera ? '' : 'm-sube' }), 'm-deriva') +
        `<div class="m-pop" data-decorativo style="position:absolute;left:400px;top:${850 + 160 * punto[1]}px;width:${D}px;height:${D}px;border-radius:50%;overflow:hidden;border:14px solid ${tinta};box-shadow:0 24px 60px rgba(0,0,0,.45);--t:.4s">${dentro}</div>`,
      efectos: [{ tipo: 'aire', t: 0.35 }, { tipo: 'brillo', t: 0.9, vol: 0.7 }]
    }
  }
}
const ZONAS = { arriba: [0.4, 0.18], centro: [0.5, 0.42], abajo: [0.24, 0.93], 'abajo-derecha': [0.74, 0.91] }
// Textos cortos de lista y chat: [campo, mínimo, máximo, letras].
const TEXTOS = { lista: ['opciones', 3, 4, 22], chat: ['mensajes', 2, 3, 32] }

/** Dos precios dichos seguidos repiten «soles» sin sonar mal. */
const dosPrecios = (e) => (e.voz.match(/\{(suma)?hablad[oa]:/g) ?? []).length > 1

/** Devuelve { escenas, voz, caption } o lanza un error que el guionista puede entender y corregir. */
export function construir(p, elementos, { marca, textos, fecha, variante = 0, dir, usadas, dia }) {
  const { resolver } = textos, hayPrecios = Object.values(elementos).some((e) => e.valor > 0)
  const es = p?.escenas
  if (!Array.isArray(es) || es.length < 3 || es.length > 5) falla('van de 3 a 5 escenas')
  if (marca.vivo) {
    const texto = (t, que, largo) => { const r = resolver(t, elementos).trim(); return r && r.length <= largo ? r : falla(`${que}: falta o pasa de ${largo} caracteres ("${r.slice(0, 60)}")`) }
    if (hayPrecios && !es.some((e) => e.plantilla === 'barras' || (e.plantilla === 'precio' && /\{(precio|suma):/.test(e.numero)))) falla('falta "barras" o "precio" con {precio:…} o {suma:…}: el público quiere ver el precio')
    const tomas = armarTomas(es, elementos, { marca, modo: 'n', texto, precio: (c) => resolver('{precio:X}', { X: c }), dir, usadas, dia })
    return terminar(es.map((e, i) => ({ id: `e${i + 1}`, dur: 2.2, voz: texto(e.voz, `escena ${i + 1}, voz`, 110), ...tomas[i], repite: dosPrecios(e) })))
  }
  if (!APERTURAS.includes(es[0].plantilla)) falla(`la primera escena usa una de: ${APERTURAS.join(', ')}`)
  if (es.at(-1).plantilla !== 'cierre') falla('la última escena usa la plantilla "cierre"')
  const cantidad = { sola: [1, 1], duelo: [2, 2], trio: [3, 3], abanico: [4, 10], numero: [1, 10], cierre: [0, 0], comparador: [2, 2], carrusel: [4, 8], cuadricula: [4, 8], lista: [1, 1], chat: [1, 1], lupa: [1, 1] }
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
    const rotulo = letras.size && [...`${lineas.join(' ')} ${e.voz ?? ''}`.matchAll(/(?:^|[\s¿¡])(?:la|el) ([ABC])(?![\p{L}\p{N}])/giu)].map((x) => x[1].toUpperCase()).find((l) => cs.length && !cs.some((c) => letras.get(c) === l))
    if (rotulo) falla(`escena ${i + 1}: dice "${rotulo}" pero muestra otro elemento; las letras son solo de los elementos de la apertura`)
    if (/\bse (apaga|tacha|ilumina)/i.test(e.voz ?? '')) falla(`escena ${i + 1}: la voz describe la animación; di algo del elemento`)
    if (!e.voz || e.voz.length > 110) falla(`escena ${i + 1}: falta la voz o pasa de 110 caracteres`)
    if (ANIMADAS[e.plantilla] && lineas.length > 2) falla(`en "${e.plantilla}" el titular lleva 1 o 2 líneas`)
    if (e.plantilla === 'comparador' && lineas.some((l) => /\d/.test(l))) falla('en "comparador" el titular va sin cifras: los dos precios ya salen sobre los elementos')
    const [campo, min, max, letrasMax] = TEXTOS[e.plantilla] ?? [], items = campo && (e[campo] ?? []).map((s) => resolver(s, elementos).trim())
    if (campo && (items.length < min || items.length > max || items.some((s) => !s || s.length > letrasMax))) falla(`"${e.plantilla}" lleva "${campo}": de ${min} a ${max} textos de hasta ${letrasMax} caracteres`)
    let html, efectos = []
    if (e.plantilla === 'numero') {
      if (lineas.length !== 1 || /\d/.test(lineas[0])) falla('en "numero" el titular es una sola línea sin cifras: la cifra ya sale grande debajo')
      const n = resolver(e.numero ?? falla('"numero" necesita el campo numero'), elementos)
      const cuerpo = Math.floor(Math.min(280, 768 / (marca.anchoLetra * n.length)))
      html = `<div class="num m-sube" style="left:120px;top:300px;font-size:${Math.min(100, Math.floor(768 / (marca.anchoLetra * ancho(lineas[0]))))}px;color:${tinta}">${esc(lineas[0])}</div>
        <div class="num m-pop" style="left:120px;top:405px;font-size:${cuerpo}px;color:${cifra ?? tinta};--t:.4s">${esc(n)}</div>
        ${/precio|suma/.test(e.numero) ? `<div class="mono m-sube" style="left:120px;top:${Math.min(645, 420 + cuerpo)}px;color:${tinta};--t:.8s">${marca.nota ?? 'Aprox. al'} ${fecha}</div>` : ''}${capa(dibujar(marca, cs, 'm-sube', variante, letras), 'm-deriva')}`
      efectos = [{ tipo: 'golpe', t: 0.4 }]
    } else if (e.plantilla === 'cierre') {
      html = titular(marca, lineas, lineas.length - 1, tinta, false) + marca.cierre(e.fondo)
      efectos = [{ tipo: 'pop', t: 0.8 }]
    } else if (ANIMADAS[e.plantilla]) {
      const a = ANIMADAS[e.plantilla]({ marca, cs, letras, tinta, fondo, cifra, fecha, items, primera: i === 0, zona: e.zona, elegido: e.elige && busca(e.elige), precio: (c) => resolver('{precio:X}', { X: c }) })
      html = titular(marca, lineas, lineas.length - 1, tinta, i === 0) + a.html
      efectos = a.efectos
    } else html = titular(marca, lineas, Math.min(Number.isInteger(e.resaltada) ? e.resaltada : lineas.length - 1, lineas.length - 1), tinta, i === 0) + capa(dibujar(marca, cs, i ? 'm-pop' : '', variante, letras), 'm-deriva')
    return { id: `e${i + 1}`, dur: 2.2, fondo, transicion: i ? ['desliza', 'circulo', 'sube', 'funde'][(i - 1) % 4] : 'corte', voz: resolver(e.voz, elementos), html, efectos: [{ tipo: i ? 'aire' : 'golpe', t: 0, vol: 0.7 }, ...efectos],
      repite: dosPrecios(e) }
  })
  if (hayPrecios && !es.some((e) => e.plantilla === 'comparador' || (e.plantilla === 'numero' && /\{(precio|suma):/.test(e.numero)))) falla('falta al menos un "comparador" o una escena "numero" con {precio:…} o {suma:…}: el público quiere ver el precio')
  const comparados = es.filter((e) => e.plantilla === 'comparador').flatMap((e) => e.elementos)
  const repetido = es.find((e) => e.plantilla === 'numero' && comparados.includes(e.numero.match(/^\{precio:([^},]+)\}$/)?.[1]))
  if (repetido) falla('"comparador" ya muestra ese precio: cambia la escena "numero" por otra que aporte algo nuevo')
  return terminar(escenas)

  function terminar(escenas) {
    const voz = escenas.map((e) => e.voz).join(' ')
    if (voz.length < 90) falla(`la voz suma ${voz.length} caracteres: es muy corta, mínimo 90`)
    if (voz.length > LARGO_VOZ) falla(`la voz suma ${voz.length} caracteres; máximo ${LARGO_VOZ}`)
    const caption = resolver(p.caption ?? '', elementos).trim()
    if (caption.length < 60 || caption.length > 500 || !caption.includes('?')) falla('el caption lleva de 60 a 500 caracteres y una pregunta')
    return { escenas, voz, caption }
  }
}

/** Lo que se lee en pantalla además del titular, para el revisor. */
export const enPantalla = (e) => enToma(e) || [e.numero, ...(e.opciones ?? []).map((o, i, a) => (i < a.length - 1 ? `${o} (tachada)` : o)), ...(e.mensajes ?? []), e.zona && `lupa en la zona ${e.zona}`, e.elige && `queda resaltado ${e.elige}`, e.plantilla === 'comparador' && 'los dos precios; se apaga el más barato', e.plantilla === 'carrusel' && 'pasan todos y se detiene en el último'].filter(Boolean).join(' · ')

/** Título de YouTube: la primera frase, cortada en una palabra si pasa de 100 caracteres. */
export function tituloYoutube(caption) {
  const frase = caption.match(/^.+?[.?!](?=\s|$)/s)?.[0] ?? caption
  return frase.length <= 100 ? frase.replace(/\.$/, '') : `${frase.slice(0, 99).replace(/[\s,;:.]+\S*$/, '')}…`
}

/** Publicación para el publicador; la fecha la pone `equipo.py aprobar`. Facebook y YouTube llevan el enlace; en las demás, la bio. */
export function publicacion(id, caption, { cfg, coleccion, fecha }) {
  const pie = [[coleccion.hashtags, cfg.marca.hashtags].filter(Boolean).join(' '), (cfg.marca.descargo ?? '').replaceAll('{fecha}', fecha)].filter(Boolean).join('\n\n')
  const enlace = (source) => {
    const url = new URL(coleccion.url)
    for (const [k, v] of Object.entries({ source, medium: 'social', campaign: 'organico_equipo', content: id })) url.searchParams.set(`utm_${k}`, v)
    return `${caption}\n\nMíralo aquí: ${url}\n\n${pie}`
  }
  const textos = { facebook: enlace('facebook'), youtube: `${tituloYoutube(caption)}\n\n${enlace('youtube')}` } // en YouTube la primera línea es el título
  return {
    cuenta: cfg.publicador.cuenta, medios: [{ archivo: `${cfg.publicador.carpeta}/${id}/9x16.mp4`, tipo: 'video' }],
    destinos: cfg.publicador.canales.map((canal) => ({ canal, texto: textos[canal] ?? `${caption}\n\n${cfg.marca.bio}\n\n${pie}` }))
  }
}

// Pueden usar lo que reciben para mejorar, o no lo aclaran (opencode.ai/docs/zen y condiciones de Gemini gratuito, 2026-12-30).
const MEJORAN = ['big-pickle', 'mimo-v2.6-flash-free', 'gemini']
export const veCifras = (modelo) => !MEJORAN.includes(modelo)
/** Las cifras de las redes solo van a modelos que no las guardan. aprendizajes.md también las cita. */
export const paraModelo = (modelo, archivos) => archivos.filter((f) => veCifras(modelo) || !/(metricas\.json|aprendizajes\.md)$/.test(f))

/** Lo valioso detiene a quien mira: algún elemento del reel está entre los 3 de más precio de la noche. */
export function exigirValioso(p, elementos) {
  const caros = Object.values(elementos).map((e) => e.valor ?? 0).sort((a, b) => b - a)
  if (caros[2] > 0 && !p.escenas.some((e) => (e.elementos ?? []).some((x) => elementos[x].valor >= caros[2]))) falla('muestra al menos uno de los 3 elementos de más valor: es lo que detiene a quien mira')
}
