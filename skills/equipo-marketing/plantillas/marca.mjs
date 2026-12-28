// Línea gráfica del proyecto para los reels del equipo. Cambia colores, fuentes y tarjeta; conserva los nombres exportados.
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c])

/** Base del motor de disenar-videos: voz, fuentes ({ familia, archivo, peso }) y, si hay, personaje. */
export const base = { subsY: 700, voz: { voz: 'Puck', estilo: 'Cercano y claro.', tempo: 1 }, fuentes: [] }
/** nombre: [fondo, texto, color de la cifra grande (opcional)] */
export const fondos = { claro: ['#fafafa', '#09090b'], marca: ['#2563eb', '#ffffff'], oscuro: ['#09090b', '#fafafa', '#60a5fa'] }
/** Círculo con la letra A, B o C. */
export const tono = { papel: '#fafafa', tinta: '#09090b' }
/** Ancho medio de una letra del titular respecto a su alto: 0.42 en fuentes condensadas, 0.62 en normales. */
export const anchoLetra = 0.62
/** Ancho y alto en px de la tarjeta con zoom 1. */
export const medidas = [640, 881]

export const css = `
  body{font-family:sans-serif;font-weight:800;color:#fafafa}
  h1,.num{font-weight:900;text-transform:uppercase;line-height:.92;white-space:nowrap}
  h1,.num,.mono,.abs{position:absolute}
  h1 span{display:inline-block}
  .caja{display:inline-block;background:#09090b;color:#60a5fa;padding:.04em .12em .06em}
  .mono{font:700 34px/1.3 monospace}
  .pill{position:absolute;white-space:nowrap;border-radius:99px;padding:18px 40px;font-size:42px}
  .tarjeta{width:640px;padding:16px;border-radius:30px;background:#18181b}
  .tarjeta img{display:block;width:608px;height:849px;object-fit:cover;border-radius:18px}
  .subs{font-size:48px}`

/** Dibuja un elemento de los datos (carta, producto, plato…). zoom 1 = 640 px de ancho. */
export const tarjeta = (e, { x, y, zoom, giro = 0, clase = '', t = 0 }) =>
  `<div class="abs ${clase}" data-decorativo style="left:${x}px;top:${y}px;--t:${t}s"><div style="zoom:${zoom};transform:rotate(${giro}deg)"><div class="tarjeta"><img src="${esc(e.archivo)}"></div></div></div>`
/** Lo que acompaña al titular de la última escena: dominio, logo o personaje. */
export const cierre = (fondo) =>
  `<div class="pill m-pop" style="left:120px;top:1130px;--t:.8s;background:${fondo === 'claro' ? '#09090b' : '#fafafa'};color:${fondo === 'claro' ? '#fafafa' : '#09090b'}">midominio.com</div>`
