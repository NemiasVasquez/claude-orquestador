// Viste las escenas de plantillas.mjs con los componentes de la biblioteca de iPool23: fondo con luz y partículas, cartas en 3D con reflejo,
// golpes de luz, música y efectos. Aquí solo se llaman sus componentes; el código se trae con el token de cada proyecto (biblioteca.mjs).
const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)).join(',')
const luz = (hex) => rgb(hex).split(',').reduce((s, v, i) => s + v * [0.299, 0.587, 0.114][i], 0)
const mezcla = (a, b, k) => `#${[1, 3, 5].map((i) => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - k) + parseInt(b.slice(i, i + 2), 16) * k).toString(16).padStart(2, '0')).join('')}`
const foco = (x, y, r, c, a) => `{const q=g.createRadialGradient(${x},${y},0,${x},${y},${r}); q.addColorStop(0,'rgba(${c},${a})'); q.addColorStop(1,'rgba(${c},0)'); g.fillStyle=q; g.fillRect(0,0,W,H)}`

/** Fondo según su color: oscuro con resplandor, claro con luz suave, o el color de la marca con brillo. */
function fondo(base, principal) {
  const p = rgb(principal), mueve = ['X+Math.sin(T*.9)*150', '1150+Math.cos(T*.7)*110']
  if (luz(base) < 70) return `digital({base:'${mezcla(base, principal, 0.03)}',c:'${p}',c2:'${p}',al:.3,x:.5,y:.6,pt:0}); ${foco(...mueve, 760, p, 0.42)} pasillo(X,1150,.35,{c:'${p}',n:7,v:.4}); polvo(34,.75,{c:'${p}',v:46}); vela(.55); grano(.05)`
  const claro = luz(base) > 225
  return `L('${base}')(); ${foco(...mueve, claro ? 900 : 820, claro ? p : '255,255,255', claro ? 0.38 : 0.4)} pasillo(X,1150,${claro ? 0.5 : 0.4},{c:'${claro ? p : '255,255,255'}',n:7,v:.4}); polvo(30,${claro ? 0.8 : 0.7},{c:'${claro ? p : '255,255,255'}',v:46}); vela(${claro ? 0.1 : 0.16}${claro ? `,'${p}'` : ''}); grano(.04)`
}

/** Reflejo holográfico sobre la tarjeta de la marca (.slab o .tarjeta). */
export const CSS_VIVO = `
  .slab,.tarjeta{position:relative;overflow:hidden}
  .slab::after,.tarjeta::after{content:"";position:absolute;inset:0;pointer-events:none;mix-blend-mode:color-dodge;opacity:.42;background:linear-gradient(115deg,transparent 30%,#ff4fa3 40%,#ffe45c 45%,#4dffc3 50%,#4da6ff 55%,#b76bff 60%,transparent 70%) 0 0/300% 300%;animation:m-holo 2.6s ease-in-out infinite both}`

const MUSICA = ['966', '1010', '1156', '1183']

/** escenas y propuesta van en el mismo orden. Devuelve las escenas vestidas y la configuración `biblioteca` del guion. */
export function vestir(escenas, plantillas, { carpeta, principal, letra, dia = 0 }) {
  const p = rgb(principal), claro = mezcla(principal, '#ffffff', 0.55)
  return {
    escenas: escenas.map((e, i) => {
      const golpes = e.efectos.filter((x) => ['golpe', 'brillo'].includes(x.tipo) && x.t > 0.2).map((x) => x.t)
      const chispa = golpes.map((t) => `chispas(540,${plantillas[i] === 'numero' ? 520 : 1180},${Math.max(0, t - 0.4).toFixed(2)},${t.toFixed(2)},{c:'${principal}',luz:'${claro}'});`).join('')
      const anillo = [i ? 0.05 : 0.02, ...golpes].map((t) => `{const u=T-${t.toFixed(2)}; if(u>0&&u<.7){ g.globalAlpha=.55*(1-u/.7); g.lineWidth=26*(1-u/.7)+2; g.strokeStyle='rgb(${luz(e.fondo) < 70 ? p : '255,255,255'})'; g.beginPath(); g.arc(540,1150,120+sal(u/.7)*900,0,7); g.stroke(); g.globalAlpha=1 }}`).join('')
      return { ...e, lienzo: `${fondo(e.fondo, principal)}; ${anillo}${plantillas[i] === 'cierre' ? 'confeti(.5,{n:46});' : ''}`, frente: chispa }
    }),
    biblioteca: { carpeta, letra, musica: MUSICA[dia % MUSICA.length], colores: { fuerte: principal, tonos: [mezcla(principal, '#000000', 0.35), principal, mezcla(principal, '#ffffff', 0.25), claro] } }
  }
}
