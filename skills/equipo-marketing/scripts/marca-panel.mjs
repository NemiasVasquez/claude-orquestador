// Línea gráfica de las marcas creadas en el panel del publicador: mismas piezas que ../plantillas/marca.mjs, con sus colores, letra y logo.
const FUENTES = '/motor/node_modules/@fontsource' // las trae la imagen del equipo
// letra: [familia, paquete, peso, ancho medio de una letra mayúscula respecto a su alto]
const LETRAS = { condensada: ['Archivo Narrow', 'archivo-narrow', 700, 0.56], moderna: ['Poppins', 'poppins', 800, 0.69], redonda: ['Nunito', 'nunito', 800, 0.69] }
const CLARO = '#fafafa', TINTA = '#09090b'
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c])

const luz = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)).reduce((s, v, i) => s + v * [0.2126, 0.7152, 0.0722][i], 0)
export const contraste = (a, b) => { const [x, y] = [luz(a), luz(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05) }
/** El texto, claro u oscuro, que mejor se lee sobre un color. */
export const sobre = (color) => (contraste(color, CLARO) >= contraste(color, TINTA) ? CLARO : TINTA)

/** d: { principal, secundario, letra, voz, dominio, logo (data:), logoClaro }. Devuelve lo mismo que exporta un marca.mjs. */
export function crearMarca(d) {
  for (const c of [d.principal, d.secundario]) if (!/^#[0-9a-f]{6}$/i.test(c)) throw new Error(`color no válido: ${c}`)
  const [familia, paquete, peso, anchoLetra] = Object.hasOwn(LETRAS, d.letra) ? LETRAS[d.letra] : LETRAS.moderna
  const cifra = (fondo) => (contraste(fondo, d.principal) >= 3 ? [d.principal] : []) // si no se leería, la cifra va del color del texto
  const cuerpo = Math.floor(Math.min(42, 560 / (0.62 * d.dominio.length)))
  return {
    base: { subsY: 700, voz: { voz: d.voz, estilo: 'Cercano y claro.', tempo: 1 }, fuentes: [{ familia, peso, archivo: `${FUENTES}/${paquete}/files/${paquete}-latin-${peso}-normal.woff2` }] },
    fondos: { claro: [CLARO, TINTA, ...cifra(CLARO)], principal: [d.principal, sobre(d.principal)], secundario: [d.secundario, sobre(d.secundario), ...cifra(d.secundario)] },
    tono: { papel: CLARO, tinta: TINTA },
    anchoLetra,
    medidas: [640, 881],
    nota: 'Precio al',
    css: `
  body{font-family:"${familia}",sans-serif;font-weight:${peso};color:${CLARO}}
  h1,.num{text-transform:uppercase;line-height:.95;white-space:nowrap}
  h1,.num,.mono,.abs{position:absolute}
  h1 span{display:inline-block}
  .caja{display:inline-block;background:${d.principal};color:${sobre(d.principal)};padding:.04em .12em .06em;border-radius:.12em}
  .mono{font-size:34px;line-height:1.3}
  .pill{position:absolute;white-space:nowrap;border-radius:99px;padding:18px 40px}
  .tarjeta{box-sizing:border-box;width:640px;height:881px;padding:16px;border-radius:30px;background:#fff;color:${TINTA};box-shadow:0 14px 44px rgba(0,0,0,.28)}
  .tarjeta img{display:block;width:608px;height:700px;object-fit:contain;border-radius:18px}
  .tarjeta b{display:flex;align-items:center;justify-content:center;height:149px;overflow:hidden;font-size:46px;line-height:1.15;text-align:center}
  .logo{position:absolute;left:120px;top:835px;width:460px;height:250px;box-sizing:border-box;padding:26px;border-radius:30px;background:${d.logoClaro ? TINTA : '#fff'}}
  .logo img{display:block;width:100%;height:100%;object-fit:contain}
  .subs{font-size:48px}`,
    tarjeta: (e, { x, y, zoom, giro = 0, clase = '', t = 0 }) =>
      `<div class="abs ${clase}" data-decorativo style="left:${x}px;top:${y}px;--t:${t}s"><div style="zoom:${zoom};transform:rotate(${giro}deg)"><div class="tarjeta"><img src="${esc(e.archivo)}"><b>${esc(e.nombre)}</b></div></div></div>`,
    cierre: (fondo) => {
      const pastilla = fondo === 'claro' ? TINTA : CLARO
      return `<div class="logo m-pop" style="--t:.5s"><img src="${esc(d.logo)}"></div><div class="pill m-pop" style="left:120px;top:1130px;font-size:${cuerpo}px;--t:.8s;background:${pastilla};color:${sobre(pastilla)}">${esc(d.dominio)}</div>`
    }
  }
}
