// Videos a pedido: convierte la historia que una persona escribió en el panel en escenas para el motor de reels. El agente elige qué contar
// y cómo decirlo; el diseño sale de aquí y de la marca. Toda cifra tiene que estar en lo que escribió la persona.
import { capa, esc, titular } from './plantillas.mjs'
import { armarTomas, enToma, menu } from './tomas.mjs'

const falla = (m) => { throw new Error(m) }
const LETRAS_POR_SEGUNDO = 12 // lo que rinde la voz de la marca, con sus pausas
const PLANTILLAS = { portada: [1, 5], hito: [0, 3], cifra: [0, 3], galeria: [2, 5], logros: [0, 1], frase: [0, 3], cierre: [0, 0] }
/** Hueco del video: el titular termina antes de Y0 y los botones de la red empiezan a la derecha de 780. */
const Y0 = 850

const cifras = (t) => (String(t).match(/\d+(?:[.,]\d+)*/g) ?? []).map((n) => n.replace(/[.,](?=\d{3}(?!\d))/g, ''))

export function encargo(ped, cfg, { elementos, marca, segundos, usadas = [] }) {
  const max = segundos * LETRAS_POR_SEGUNDO
  if (marca.vivo) return encargoTomas(cfg, { elementos, segundos, max, usadas })
  return `Eres guionista de videos de ${cfg.marca.nombre}: ${cfg.marca.descripcion}. Lee historia.json: es lo que escribió su dueño y la única fuente de hechos. Escribe UN video vertical de unos ${segundos} segundos en ${cfg.marca.idioma}, para ${cfg.marca.publico}. Es una historia real contada con cariño, no un anuncio.

Responde solo con un JSON, sin explicación:
{"escenas":[{"plantilla":"portada","fondo":"…","titular":["línea 1","línea 2"],"resaltada":1,"imagenes":["E1","F2"],"voz":"…"},{"plantilla":"hito","fecha":"Julio 2026","fondo":"…","titular":["…"],"imagenes":["F1"],"voz":"…"},{"plantilla":"cifra","numero":"3000","unidad":"cartas","fondo":"…","titular":["…"],"imagenes":["E2","E3"],"voz":"…"},{"plantilla":"logros","items":["…","…","…"],"fondo":"…","titular":["…"],"voz":"…"},{"plantilla":"frase","fondo":"…","titular":["Gracias"],"voz":"…"},{"plantilla":"cierre","fondo":"…","titular":["…"],"voz":"…"}],"caption":"…"}

Plantillas:
- "portada": siempre la primera, con 1 a 5 imágenes. Su titular se entiende sin sonido y da ganas de quedarse.
- "hito": un momento con su "fecha" (hasta 18 caracteres) y 0 a 3 imágenes. Van en orden.
- "cifra": un "numero" entero que sube contando, su "unidad" (hasta 16 caracteres) y 0 a 3 imágenes. El titular no repite el número.
- "galeria": 2 a 5 imágenes juntas.
- "logros": "items", 3 o 4 textos de hasta 22 caracteres que se van marcando; 0 o 1 imagen.
- "frase": solo palabras grandes, para un momento emotivo; 0 a 3 imágenes.
- "cierre": siempre la última, sin imágenes. Es el mensaje final de la historia; su titular es una despedida que se entiende sola.

Imágenes: las que empiezan con F son fotos y capturas de la historia, con su descripción en historia.json; úsalas en el momento que cuentan. Las que empiezan con E (${Object.keys(elementos).filter((k) => k[0] === 'E').join(', ') || 'ninguna'}) son del catálogo y solo acompañan: no digas cuáles son. No repitas la misma imagen en escenas seguidas.

Reglas:
- De ${segundos < 25 ? '4 a 5' : segundos < 40 ? '6 a 8' : '8 a 11'} escenas, en orden de fechas: primero todos los "hito", del más antiguo al más nuevo; después cómo está hoy ("cifra"); al final, el agradecimiento. Cuenta el año entero, no solo un mes. Usa al menos 4 plantillas distintas${segundos < 25 ? '' : ', dos "hito" y una "cifra"'}.
- Fondos: ${Object.keys(marca.fondos).join(', ')}; cambia de uno a otro.
- Titular: 1 a 3 líneas de hasta 16 caracteres cada una.
- Voz: hasta 120 caracteres por escena y entre ${Math.round(max * 0.72)} y ${max} en total. Frases cortas y completas, como habla la gente, en primera persona del plural. Dentro de una escena no repitas palabras. No leas el titular tal cual ni describas lo que hace la animación.
- Escribe solo cifras y fechas que estén en historia.json, sin redondearlas ni sumarlas. Si allá dice «más de», dilo también.
- No inventes hechos, personas, premios ni emociones ajenas. No prometas nada que historia.json no prometa.
${(cfg.marca.reglas ?? []).map((r) => `- ${r}\n`).join('')}- El mensaje final de historia.json tiene que quedar dicho en las dos últimas escenas.
- Caption: de 100 a 600 caracteres, cercano, con una pregunta al final que se responda fácil; sin enlaces ni hashtags (se agregan solos).`
}

/** Con la biblioteca: cada escena es una toma distinta de tomas.mjs. */
const encargoTomas = (cfg, { elementos, segundos, max, usadas }) => `Eres guionista y director de videos de ${cfg.marca.nombre}: ${cfg.marca.descripcion}. Lee historia.json: es lo que escribió su dueño y la única fuente de hechos. Escribe UN video vertical de unos ${segundos} segundos en ${cfg.marca.idioma}, para ${cfg.marca.publico}. Es una historia real contada con cariño, no un anuncio.

Primero decide qué tiene que sentir quien mira y qué hilo une todo. Después elige para cada momento la toma que mejor lo muestra: el inicio en una página vacía, la gente en un chat, los lugares en un mapa, lo logrado en ventanas, la emoción en una sola palabra. Cada toma se usa UNA sola vez.

Responde solo con un JSON, sin explicación:
{"concepto":"una frase: el hilo del video","escenas":[{"plantilla":"nombre de la toma","titular":["línea 1","línea 2"],"imagenes":["F1"],"voz":"…"}],"caption":"…"}
A cada escena agrégale los campos que pide su toma.

Tomas:
${menu('h', usadas)}

Imágenes: las que empiezan con F son fotos y capturas de la historia, con su descripción en historia.json; úsalas en el momento que cuentan. Las que empiezan con E (${Object.keys(elementos).filter((k) => k[0] === 'E').join(', ') || 'ninguna'}) son del catálogo y solo acompañan: no digas cuáles son.

Reglas:
- De ${segundos < 25 ? '4 a 5' : segundos < 40 ? '6 a 8' : '8 a 11'} escenas, en orden de fechas: del comienzo a hoy y, al final, el agradecimiento. Cuenta el año entero, no solo un mes.
- Titular: 1 o 2 líneas de hasta 18 caracteres; se entiende sin sonido. No repite lo que ya dicen los otros textos de la toma.
- Voz: hasta 120 caracteres por escena y entre ${Math.round(max * 0.72)} y ${max} en total. Frases cortas y completas, como habla la gente, en primera persona del plural. Dentro de una escena no repitas palabras. No leas el titular tal cual ni describas lo que hace la animación.
- Escribe solo cifras y fechas que estén en historia.json, sin redondearlas ni sumarlas. Si allá dice «más de», dilo también.
- No inventes hechos, personas, premios ni emociones ajenas. En "chat" escribe mensajes corrientes, sin nombres. No prometas nada que historia.json no prometa.
${(cfg.marca.reglas ?? []).map((r) => `- ${r}\n`).join('')}- El mensaje final de historia.json tiene que quedar dicho en las dos últimas escenas.
- Caption: de 100 a 600 caracteres, cercano, con una pregunta al final que se responda fácil; sin enlaces ni hashtags (se agregan solos).`

export const revision = (cfg, texto, caption) => `Eres revisor. Este es el guion de un video de ${cfg.marca.nombre}, hecho a partir de historia.json, que escribió su dueño.

${texto}

Caption: ${caption}

Recházalo solo si: afirma algo que historia.json no dice o lo exagera; cambia una cifra o una fecha; una frase no se entiende a la primera o suena forzada en ${cfg.marca.idioma}; tiene faltas; falta el mensaje final; o dos escenas dicen lo mismo. Responde solo con JSON: {"aprobado":true|false,"motivos":["…"]}`

/** Foto o captura con marco redondeado; se recorta por abajo si es más alta que ancha. */
const foto = (marca, f, { x, y, zoom, giro = 0, clase = '', t = 0 }) =>
  `<div class="${clase}" data-decorativo style="position:absolute;left:${x}px;top:${y}px;--t:${t}s"><div style="zoom:${zoom};transform:rotate(${giro}deg)"><div class="slab tarjeta" style="width:640px;height:auto;max-height:974px;padding:14px;border-radius:44px;background:${marca.tono.tinta};box-shadow:0 24px 60px rgba(0,0,0,.45),0 0 0 3px rgba(255,255,255,.22)"><img src="${esc(f.archivo)}" style="display:block;width:612px;height:auto;max-height:946px;object-fit:cover;object-position:top;border-radius:32px"></div></div></div>`

// [x, zoom, giro, baja] de cada imagen, de atrás hacia adelante.
const SITIOS = {
  1: [[250, 0.9, 3, 0]],
  2: [[90, 0.68, -6, 30], [540, 0.68, 5, 0]],
  3: [[30, 0.56, -8, 70], [690, 0.56, 8, 70], [330, 0.68, 0, 0]],
  4: [[0, 0.48, -9, 90], [770, 0.48, 9, 90], [200, 0.56, -4, 30], [520, 0.56, 4, 0]],
  5: [[-20, 0.46, -10, 130], [800, 0.46, 10, 130], [150, 0.52, -5, 60], [600, 0.52, 5, 60], [350, 0.6, 0, 0]]
}
/** quieto: ya se ve en el primer cuadro del video. Cada imagen entra por su cuenta y sigue flotando. */
function imagenes(marca, cs, { quieto, alto = Y0, t = 0.15, escala = 1 }) {
  return cs.map((c, i) => {
    const [x, z, giro, baja] = SITIOS[cs.length][i], zoom = z * escala
    const [w, h] = c.foto ? [640, 900] : marca.medidas ?? [640, 881]
    const donde = { x: Math.round(x + (z - zoom) * w / 2), y: alto + baja, zoom, giro, clase: quieto ? '' : 'm-voltea', t: t + i * 0.14 }
    return capa(c.foto ? foto(marca, c, donde) : marca.tarjeta(c, donde), 'm-flota', `--t:${(-0.6 * i - 0.2).toFixed(1)}s;--g:${cs.length > 2 ? 6 : 10}deg`, `${Math.round(donde.x + (w * zoom) / 2)}px ${Math.round(donde.y + (h * zoom) / 2)}px`)
  }).join('')
}

/** Línea de tiempo: avanza un tramo en cada hito. */
const tiempo = (fecha, n, total, tinta, fondo, cifra) => `<div data-decorativo style="position:absolute;left:120px;top:404px;width:660px;height:8px;border-radius:9px;background:${tinta};opacity:.25"></div>
  <div class="m-barre" data-decorativo style="position:absolute;left:120px;top:404px;width:${Math.round((660 * n) / total)}px;height:8px;border-radius:9px;background:${cifra ?? tinta};--t:.15s;--d:.7s"></div>
  <div class="m-pop" data-decorativo style="position:absolute;left:${Math.round(120 + (660 * n) / total) - 15}px;top:393px;width:30px;height:30px;border-radius:50%;background:${cifra ?? tinta};--t:.7s"></div>
  <div class="m-pop" style="position:absolute;left:120px;top:300px;padding:0 28px;height:74px;line-height:74px;border-radius:99px;font-size:42px;white-space:nowrap;background:${tinta};color:${fondo};--t:.05s">${esc(fecha)}</div>`

/** p: propuesta del guionista. imgs: { E1, F1… } con archivo y, en las fotos, foto: true. Devuelve lo mismo que construir(). */
export function construirHistoria(p, imgs, { marca, textos, pedido, segundos, dir, usadas, dia }) {
  const es = p.escenas ?? [], [min, max] = segundos < 25 ? [4, 6] : segundos < 40 ? [5, 9] : [7, 12]
  if (es.length < min || es.length > max) falla(`el video lleva de ${min} a ${max} escenas`)
  const conocidas = new Set(cifras([pedido.tema, pedido.contexto, pedido.cierre, ...pedido.fotos.map((f) => f.texto)].join('\n')))
  const limpio = (t, que, largo) => {
    const s = textos.texto(t).trim()
    if (!s || s.length > largo) falla(`${que}: falta o pasa de ${largo} caracteres ("${s.slice(0, 60)}")`)
    const rara = cifras(s).find((n) => !conocidas.has(n))
    if (rara) falla(`${que}: "${rara}" no está en la historia; usa solo sus cifras`)
    return s
  }
  if (marca.vivo) {
    const tomas = armarTomas(es, imgs, { marca, modo: 'h', texto: limpio, dir, usadas, dia })
    return terminar(es.map((e, i) => ({ id: `e${i + 1}`, dur: 2.4, voz: limpio(e.voz, `escena ${i + 1}, voz`, 130), ...tomas[i] })))
  }
  if (es[0].plantilla !== 'portada') falla('la primera escena es "portada"')
  if (es.at(-1).plantilla !== 'cierre') falla('la última escena es "cierre"')
  const hitos = es.filter((e) => e.plantilla === 'hito').length
  if (es.findLastIndex((e) => e.plantilla === 'hito') > es.findIndex((e) => e.plantilla === 'cifra') && es.some((e) => e.plantilla === 'cifra')) falla('las escenas "cifra" (cómo está hoy) van después del último "hito"')
  let hito = 0, antes = []
  const escenas = es.map((e, i) => {
    const n = `escena ${i + 1}`, rango = Object.hasOwn(PLANTILLAS, e.plantilla) ? PLANTILLAS[e.plantilla] : falla(`plantilla desconocida "${e.plantilla}"`)
    if (['portada', 'cierre'].includes(e.plantilla) && i !== 0 && i !== es.length - 1) falla(`"${e.plantilla}" solo va ${e.plantilla === 'portada' ? 'al principio' : 'al final'}`)
    const ids = e.plantilla === 'cierre' ? [] : e.imagenes ?? []
    if (ids.length < rango[0] || ids.length > rango[1]) falla(`"${e.plantilla}" lleva de ${rango[0]} a ${rango[1]} imágenes`)
    const cs = ids.map((id) => (Object.hasOwn(imgs, id) ? imgs[id] : falla(`no existe la imagen "${id}"`)))
    if (new Set(ids).size !== ids.length || (ids.length && ids.every((id) => antes.includes(id)))) falla(`${n}: repite las imágenes; usa otras`)
    antes = ids
    const [fondo, tinta, cifra] = Object.hasOwn(marca.fondos, e.fondo) ? marca.fondos[e.fondo] : falla(`fondo desconocido "${e.fondo}": usa ${Object.keys(marca.fondos).join(', ')}`)
    if (!Array.isArray(e.titular) || !e.titular.length || e.titular.length > 3) falla(`${n}: el titular lleva de 1 a 3 líneas`)
    const lineas = e.titular.map((l) => limpio(l, `${n}, titular`, 16)), voz = limpio(e.voz, `${n}, voz`, 130), primera = i === 0
    const resaltada = Math.min(Number.isInteger(e.resaltada) ? e.resaltada : lineas.length - 1, lineas.length - 1)
    const titulo = (caja) => titular(marca, lineas, resaltada, tinta, primera, caja)
    let html, efectos = cs.slice(primera ? cs.length : 0).map((_, k) => ({ tipo: 'pop', t: 0.2 + k * 0.14, vol: 0.7 }))
    if (e.plantilla === 'hito') {
      html = tiempo(limpio(e.fecha ?? '', `${n}, fecha`, 18), ++hito, hitos, tinta, fondo, cifra) + titulo({ y: 446, alto: 235 }) + imagenes(marca, cs, {})
      efectos.push({ tipo: 'brillo', t: 0.7, vol: 0.6 })
    } else if (e.plantilla === 'cifra') {
      const num = limpio(String(e.numero ?? ''), `${n}, numero`, 9), entero = Number(num.replace(/[.,\s]/g, ''))
      if (!Number.isInteger(entero) || entero < 2) falla(`${n}: "numero" es un entero mayor que 1`)
      if (lineas.length !== 1 || /\d/.test(lineas[0])) falla(`${n}: en "cifra" el titular es una sola línea, sin el número`)
      const cuerpo = Math.floor(Math.min(230, 700 / (marca.anchoLetra * String(entero).length)))
      html = titulo({ y: 300, alto: 84 }) + `<div class="num m-pop" style="left:120px;top:${394 + (230 - cuerpo) / 2}px;font-size:${cuerpo}px;color:${cifra ?? tinta};--t:.15s"><span class="m-cuenta" style="--a:${entero};--d:1.1s;--t:.2s"></span></div>
        <div class="num m-sube" style="left:120px;top:618px;font-size:${Math.floor(Math.min(74, 640 / (marca.anchoLetra * 1.1 * e.unidad?.length)))}px;color:${tinta};--t:.45s">${esc(limpio(e.unidad ?? '', `${n}, unidad`, 16))}</div>` + imagenes(marca, cs, {})
      efectos.push({ tipo: 'golpe', t: 1.3, vol: 0.7 })
    } else if (e.plantilla === 'logros') {
      const items = Array.isArray(e.items) && e.items.length >= 3 && e.items.length <= 4 ? e.items.map((s) => limpio(s, `${n}, items`, 22)) : falla(`${n}: "logros" lleva "items", 3 o 4 textos`)
      const letra = Math.floor(Math.min(50, 510 / (marca.anchoLetra * 1.25 * Math.max(...items.map((s) => s.length)))))
      html = titulo() + imagenes(marca, cs, { alto: 1370, escala: 0.7 }) + items.map((s, k) => {
        const t = 0.25 + k * 0.38
        return capa(`<div style="position:absolute;left:120px;top:${830 + k * 100}px;width:650px;height:86px;border-radius:22px;background:${tinta};color:${fondo};display:flex;align-items:center;gap:22px;padding:0 24px;box-sizing:border-box;box-shadow:0 10px 28px rgba(0,0,0,.25)"><svg class="m-pop" viewBox="0 0 24 24" width="46" height="46" style="flex:none;--t:${t + 0.2}s"><circle cx="12" cy="12" r="11" fill="${cifra ?? fondo}"/><path d="M7 12.5l3.4 3.4L17 9" fill="none" stroke="${cifra ? fondo : tinta}" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg><span class="num" style="position:static;font-size:${letra}px;line-height:86px">${esc(s)}</span></div>`, 'm-desliza', `--x:-320px;--t:${t}s`)
      }).join('')
      efectos = items.map((_, k) => ({ tipo: 'clic', t: 0.45 + k * 0.38 }))
    } else if (e.plantilla === 'cierre') {
      html = titulo() + marca.cierre(e.fondo)
      efectos = [{ tipo: 'brillo', t: 0.3 }, { tipo: 'pop', t: 0.8 }]
    } else html = titulo() + imagenes(marca, cs, { quieto: primera })
    return { id: `e${i + 1}`, dur: 2.4, fondo, transicion: i ? ['desliza', 'circulo', 'sube', 'funde'][(i - 1) % 4] : 'corte', voz, html, efectos: [{ tipo: i ? 'aire' : 'golpe', t: 0, vol: 0.7 }, ...efectos] }
  })
  return terminar(escenas)

  function terminar(escenas) {
    const voz = escenas.map((e) => e.voz).join(' '), tope = segundos * LETRAS_POR_SEGUNDO
    if (voz.length < tope * 0.65 || voz.length > tope * 1.08) falla(`la voz suma ${voz.length} caracteres; tiene que quedar entre ${Math.round(tope * 0.72)} y ${tope}`)
    const caption = limpio(p.caption ?? '', 'caption', 700)
    if (caption.length < 80 || !caption.includes('?')) falla('el caption lleva al menos 80 caracteres y una pregunta')
    return { escenas, voz, caption }
  }
}

/** Lo que se lee en cada escena además del titular, para el revisor. */
export const enHistoria = (e) => enToma(e) || [e.fecha, e.numero && `${e.numero} ${e.unidad ?? ''}`, ...(e.items ?? []), (e.imagenes ?? []).length && `imágenes ${e.imagenes.join(', ')}`].filter(Boolean).join(' · ')

/** La historia no muestra precios: el aviso legal queda sin esa frase, y el enlace va a la portada de la web. */
export const paraPublicar = (cfg, web) => ({ cfg: { ...cfg, marca: { ...cfg.marca, descargo: (cfg.marca.descargo ?? '').replace(/[^.]*\bprecios?\b[^.]*\.\s*/gi, '') } }, coleccion: { url: new URL('/', web).href } })
