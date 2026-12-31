// Tomas: cada una es una composición completa y distinta, dibujada con los componentes de la biblioteca de iPool23. Se usan cuando el token
// del proyecto la abrió; sin ella, el reel sale con plantillas.mjs. Aquí solo se llaman sus componentes por su nombre: su código no está en este repo.
const J = JSON.stringify
const falla = (m) => { throw new Error(m) }
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c])
const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
const luz = (hex) => rgb(hex).reduce((s, v, i) => s + v * [0.299, 0.587, 0.114][i], 0)
const mezcla = (a, b, k) => `#${rgb(a).map((v, i) => Math.round(v * (1 - k) + rgb(b)[i] * k).toString(16).padStart(2, '0')).join('')}`
const n2 = (n) => Number(n.toFixed(2))

/** El subtítulo va fijo arriba: la toma usa todo lo demás. */
export const SUBS_Y = 292
export const CSS_TOMAS = '.subs{left:190px;width:700px}.pill{left:500px!important;translate:-50% 0}.logo{left:270px!important}'
const CENTRO = 500 // centro de lo que no tapan los botones de la red

/** Titular en HTML: el motor revisa que no quede bajo la interfaz. Quieto en la primera escena, porque el cuadro 0 es la portada. */
const titulo = (lineas, k, { px = 150, y = 440, alto = 230 } = {}) => {
  const cuerpo = Math.floor(Math.min(px, 640 / (0.7 * Math.max(...lineas.map((l) => l.length))), alto / lineas.length))
  return `<div style="position:absolute;left:${CENTRO - 340}px;width:680px;top:${y}px;text-align:center;white-space:nowrap;font-family:'${k.letra}';font-weight:900;font-size:${cuerpo}px;line-height:1.02;letter-spacing:-.02em;color:${k.tinta}">${lineas.map((l, i) => `<div class="${k.primera ? '' : 'm-golpe'}" style="--t:${i * 0.12}s">${esc(l)}</div>`).join('')}</div>`
}
/** Achica un componente que ocupa todo el ancho para que quepa a la izquierda de los botones. */
const cabe = (codigo, y, s = 0.84) => `g.save(); g.translate(${CENTRO},${y}); g.scale(${s},${s}); g.translate(-540,-${y}); ${codigo}; g.restore();`
const brillo = (x, y, r, color, a) => `{const q=g.createRadialGradient(${x},${y},0,${x},${y},${r}); q.addColorStop(0,'rgba(${rgb(color)},${a})'); q.addColorStop(1,'rgba(${rgb(color)},0)'); g.fillStyle=q; g.fillRect(0,0,W,H)}`
const PIEZA = "const pieza=(k,x,y,w,ro,e=1)=>con(x,y,e,()=>{ const i=IMG[k], h=Math.min(w*i.height/i.width,w*1.55); som(56,30,.42); rr(-w/2,-h/2,w,h,w*.07,'#fff'); sins(); foto(k,-w/2,-h/2,w,h,w*.07,{zy:0}) },ro);"
/** Fondo con vida detrás de cada toma: ningún tramo puede quedar quieto. Tres distintos, que se turnan. c: color; f: fuerza. Todo con degradado: los bordes duros y los cuadraditos se ven pixelados. */
const mancha = (c, x, y, r, a) => `{const x=${x},y=${y},r=${r},q=g.createRadialGradient(x,y,0,x,y,r); q.addColorStop(0,'rgba(${c},'+${a}+')'); q.addColorStop(1,'rgba(${c},0)'); g.fillStyle=q; g.fillRect(x-r,y-r,2*r,2*r)}`
const motas = (c, f, n) => `for(let i=0;i<${n};i++) ${mancha(c, '((azar(i)*1300+T*90*(.4+azar(i*7)))%1300)-110', 'azar(i*5)*H+Math.sin(T*1.2+i)*30', '8+azar(i*3)*16', `(${f}*(.4+.6*azar(i*9))).toFixed(2)`)}`
// Rayos de luz con bordes suaves: un degradado cónico, y no triángulos.
const RAYOS = "const rayos=(x,y,r,a,c,n=14)=>{ if(a<=0||r<4) return; const k=window.RAYOS??=document.createElement('canvas').getContext('2d'), S=1024, m=S/2; if(k.canvas.width!==S) k.canvas.width=k.canvas.height=S; k.globalCompositeOperation='copy'; const q=k.createConicGradient(T*.32,m,m); for(let i=0;i<n;i++){ const p=(i+.5)/n+Math.sin(i*2.1+T*.5)*.006, h=.3/n*(1+.3*Math.sin(i*1.3+T*1.4)); [[-1,0],[-.6,.2],[-.3,.7],[0,1],[.3,.7],[.6,.2],[1,0]].forEach(([d,o])=>q.addColorStop(p+d*h,'rgba('+c+','+o+')')) } k.fillStyle=q; k.fillRect(0,0,S,S); k.globalCompositeOperation='destination-in'; const w=k.createRadialGradient(m,m,0,m,m,m); w.addColorStop(0,'#000'); w.addColorStop(.45,'rgba(0,0,0,.45)'); w.addColorStop(1,'rgba(0,0,0,0)'); k.fillStyle=w; k.fillRect(0,0,S,S); g.save(); g.globalAlpha*=a; g.drawImage(k.canvas,x-r,y-r,2*r,2*r); g.restore() };"
const FONDOS = [
  (c, f) => `${RAYOS} rayos(${CENTRO},1080,1400,${n2(f * 1.2)},'${c}');`,
  (c, f) => `pasillo(${CENTRO},1080,${n2(f * 2)},{c:'${c}',v:.9}); ${motas(c, f, 30)}`,
  (c, f) => `for(let i=0;i<4;i++) ${mancha(c, '540+Math.cos(T*1.1+i*1.7)*460', '1080+Math.sin(T*.9+i*2.3)*560', 620, f)} ${motas(c, f, 40)}`
]
/** Fila de productos que pasa por el pie: el tercio de abajo no lleva texto, pero no queda vacío, y une una escena con la siguiente. */
const FILA = ['versus', 'abanico', 'carrusel', 'lupa', 'lista', 'precio', 'barras', 'comenta', 'fichas'] // las demás tomas ya llegan abajo
const fila = (ids, i) => `for(let j=0;j<5;j++) pieza(${J(ids)}[(j+${i})%${ids.length}],((j*330+3300-T*70)%1650)-240,1800+Math.sin(T*1.3+j*2)*16,250,Math.sin(T*.9+j*1.7)*.07);`
const letra = (l, x, y, k, t) => `con(${x},${y},rebo(${t},.4),()=>{ circ(0,0,62,'${k.acento}'); esc('${l}',0,30,84,'${k.sobre}',900,'center') });`

const llano = (s) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
/** Segundo en que entra cada cosa: cuando la voz la nombra o, si no la nombra, a intervalos. La primera entra enseguida. ~15,5 letras por segundo. */
export function entradas(nombres, voz) {
  const dura = voz.length / 15.5, paso = Math.max(0.35, (dura - 0.9) / nombres.length)
  return nombres.reduce((ts, s, i) => {
    const en = s ? llano(voz).indexOf(llano(s)) : -1, t = i ? Math.max(en > 0 ? en / 15.5 : 0.3 + i * paso, ts[i - 1] + 0.35) : 0.3
    return [...ts, n2(t)]
  }, [])
}

const textos = (campo, min, max, largo) => ({ campo, min, max, largo })
const ZONAS = { arriba: [0.42, 0.24], centro: [0.5, 0.45], abajo: [0.35, 0.86] }

// en: n = turno de la noche, h = historia a pedido. abre/cierra: dónde puede ir. imgs: [mín, máx]. dibuja(d, k) → { lienzo, html?, efectos }.
// d trae los datos ya revisados; k, los colores de la escena { fondo, tinta, acento, sobre, claro, oscuro, tonos, primera, dir, cierre }.
export const TOMAS = {
  versus: {
    en: 'n', abre: 1, imgs: [2, 2], tonos: ['oscuro', 'fuerte'], uso: '2 elementos que chocan de frente, rotulados A y B; para elegir',
    dibuja: ({ ids }, k) => ({
      lienzo: `${brillo(CENTRO, 1080, 760, k.acento, 0.35)} ${ids.map((id, i) => { const s = i ? 1 : -1; return `{const u=sal(pr(${k.primera ? -0.3 : 0},.5)), g1=Math.exp(-Math.max(0,T-.45)*6)*(T>.45?1:0); pieza('${id}',${CENTRO}+${s}*(mix(720,185,u)+g1*46),${1060 + s * 50}+Math.sin(T*1.7+${i})*10,360,${s * 0.09}+Math.sin(T*1.2+${i})*.02)}` }).join('')} ${letra('A', 200, 780, k, 0.5)} ${letra('B', 790, 850, k, 0.65)}`,
      frente: `chispas(${CENTRO},1070,.05,.45,{c:'${k.fuerte}',luz:'${k.tonos[3]}'})`, efectos: [{ tipo: 'golpe', t: 0.45 }]
    })
  },
  abanico: {
    en: 'nh', abre: 1, imgs: [3, 6], tonos: ['claro', 'oscuro', 'fuerte'], uso: '3 a 6 imágenes abiertas como una mano de cartas',
    dibuja: ({ ids }, k) => ({ lienzo: `${brillo(CENTRO, 1100, 800, k.acento, 0.3)} ${ids.map((id, i) => { const d = i - (ids.length - 1) / 2; return `pieza('${id}',${CENTRO}+${n2(d * (560 / ids.length))}*rebo(${k.primera ? -1 : n2(0.1 + i * 0.07)},.6),${1080 + Math.abs(d) * 34}+Math.sin(T*1.6+${i})*9,${ids.length > 4 ? 300 : 350},${n2(d * 0.13)}*rebo(${k.primera ? -1 : 0.1},.6)+Math.sin(T*1.3+${i})*.015);` }).join('')}`, efectos: ids.map((_, i) => ({ tipo: 'clic', t: n2(0.1 + i * 0.07) })) })
  },
  carrusel: {
    en: 'nh', abre: 1, imgs: [4, 8], tonos: ['fuerte', 'oscuro', 'claro'], uso: '4 a 8 imágenes que giran en ronda',
    dibuja: ({ ids }, k) => ({ lienzo: `${brillo(CENTRO, 1120, 820, k.fondo === k.fuerte ? '#ffffff' : k.acento, 0.45)} carrusel3d(${J(ids)},${CENTRO},1110,300,${k.primera ? -1 : 0.1},{w:350,h:532,v:1.15,incl:.32})`, efectos: [{ tipo: 'aire', t: 0.2 }] })
  },
  buscador: {
    en: 'nh', abre: 1, imgs: [0, 1], tonos: ['claro', 'oscuro'], pide: [textos('escribe', 1, 1, 28), textos('opciones', 2, 3, 28)], uso: '"escribe": una duda que se teclea en un buscador, y "opciones": lo que sugiere. 0 o 1 imagen debajo',
    dibuja: ({ ids, escribe, opciones }, k) => ({
      lienzo: `${ids.map((id) => `pieza('${id}',${CENTRO},1330,430,-.05+Math.sin(T)*.02);`).join('')} ${cabe(`buscador(${J(escribe[0])},800,{a:${k.primera ? -0.4 : 0.05},v:22,c:'${k.fuerte}',sug:[${opciones.map((o, i) => `[${J(o)},${n2(0.4 + escribe[0].length / 22 + i * 0.35)}]`).join(',')}]})`, 800)}`,
      efectos: [{ tipo: 'clic', t: 0.3 }, ...opciones.map((_, i) => ({ tipo: 'pop', t: n2(0.4 + escribe[0].length / 22 + i * 0.35) }))]
    })
  },
  chat: {
    en: 'nh', abre: 1, imgs: [0, 0], tonos: ['papel'], pide: [textos('mensajes', 2, 4, 26)], uso: '"mensajes": conversación de 2 a 4 mensajes en un celular; el segundo responde al primero',
    dibuja: ({ mensajes }, k) => ({
      lienzo: `celular(${CENTRO},1300+(1-sal(T/.6))*${k.primera ? 0 : 900},1.04,(w,h)=>{ g.fillStyle='#efeae2'; g.fillRect(0,0,w,h); g.fillStyle='${k.oscuro}'; g.fillRect(0,0,w,170); circ(74,112,34,'${k.fuerte}'); esc('Chat',126,126,42,'#fff',800); ${mensajes.map((s, i) => `mensaje(${J(s)},${i % 2 ? 300 : 262},${270 + i * 165},${n2((k.primera ? 0.02 : 0.4) + i * 0.6)},{mio:${i % 2},z:38,hora:''});`).join('')} })`,
      efectos: mensajes.map((_, i) => ({ tipo: 'mensaje', t: n2((k.primera ? 0.02 : 0.4) + i * 0.6) }))
    })
  },
  pagina: {
    en: 'h', abre: 1, imgs: [0, 0], tonos: ['claro', 'fuerte'], pide: [textos('lineas', 2, 4, 22)], uso: '"lineas": 2 a 4 textos que alguien teclea en una página vacía; para un comienzo',
    dibuja: ({ lineas }, k) => {
      const ini = lineas.map((_, i) => n2(0.35 + lineas.slice(0, i).join('').length / 24 + i * 0.12)), fin = lineas.map((l, i) => n2(ini[i] + l.length / 24 + 0.1))
      return {
        lienzo: `ventana(${CENTRO},1070,740,800,()=>{ g.fillStyle='${k.oscuro}'; g.fillRect(0,0,900,900); ${lineas.map((l, i) => `teclear(${J(l)},56,${150 + i * 118},58,{a:${ini[i]},b:${i < lineas.length - 1 ? fin[i] : 999},c:'${i ? k.claro : k.fuerte}',v:24,barra:'${k.fuerte}'}); ${i < lineas.length - 1 ? `if(T>${fin[i]}) esc(${J(l)},56,${150 + i * 118},58,'${i ? k.claro : k.fuerte}',600);` : ''}`).join('')} },{dir:${J(k.dir)}})`,
        efectos: ini.map((t) => ({ tipo: 'clic', t }))
      }
    }
  },
  foto: {
    en: 'h', abre: 1, imgs: [1, 3], tonos: ['claro', 'oscuro', 'fuerte'], pide: [textos('pie', 0, 1, 18)], uso: '1 a 3 fotos pegadas con cinta; "pie": fecha o lugar escrito en la foto',
    dibuja: ({ ids, pie }, k) => ({ lienzo: ids.map((id, i) => `polaroid('${id}',${ids.length === 1 ? CENTRO : [330, 690, 510][i]},${ids.length === 1 ? 1080 : [960, 1060, 1330][i]},${ids.length === 1 ? 640 : 460},{a:${k.primera ? -1 : n2(0.1 + i * 0.4)},ro:${[-0.05, 0.07, -0.02][i]},pie:${J(i === ids.length - 1 ? pie[0] ?? '' : '')}});`).join(''), efectos: ids.map((_, i) => ({ tipo: 'pop', t: n2(0.2 + i * 0.4) })) })
  },
  lupa: {
    en: 'n', abre: 1, imgs: [1, 1], tonos: ['oscuro', 'claro'], pide: [textos('zona', 1, 1, 8)], uso: '1 elemento y "zona": arriba, centro o abajo; una lupa la recorre. No describas detalles que no estén en los datos',
    dibuja: ({ ids: [id], zona }, k) => {
      const [zx, zy] = Object.hasOwn(ZONAS, zona[0]) ? ZONAS[zona[0]] : falla(`"lupa" necesita "zona": ${Object.keys(ZONAS).join(', ')}`)
      return { lienzo: `${brillo(CENTRO, 1080, 760, k.acento, 0.35)} pieza('${id}',${CENTRO},1090,500,-.03); {const x=${CENTRO - 60 + zx * 120}+Math.sin(T*1.5)*110, y=${710 + zy * 760}+Math.cos(T*1.1)*40; lupa(()=>{ g.translate(x,y); g.scale(1.9,1.9); g.translate(-x,-y); pieza('${id}',${CENTRO},1090,500,-.03) },x,y,200,.35)}`, efectos: [{ tipo: 'aire', t: 0.35 }, { tipo: 'brillo', t: 0.8, vol: 0.7 }] }
    }
  },
  lista: {
    en: 'nh', imgs: [0, 0], tonos: ['claro', 'fuerte'], pide: [textos('opciones', 3, 5, 22)], uso: '"opciones": 3 a 5 tareas o consejos que se van marcando como hechos',
    dibuja: ({ opciones }, k) => ({ lienzo: cabe(`pendientes([${opciones.map((o, i) => `[${J(o)},${n2(0.8 + i * 0.42)}]`).join(',')}],820,{a:.1,z:92,paso:.1,c:'${k.tinta}',cf:'${k.acento}'})`, 850, 0.86), efectos: opciones.map((_, i) => ({ tipo: 'tacha', t: n2(0.8 + i * 0.42) })) })
  },
  ventanas: {
    en: 'h', imgs: [2, 5], tonos: ['oscuro', 'fuerte'], pide: [textos('rotulos', 0, 5, 14)], uso: '2 a 5 capturas que caen como ventanas; "rotulos": el nombre de cada una, en el mismo orden',
    dibuja: ({ ids, rotulos }, k) => {
      if (rotulos.length && rotulos.length !== ids.length) falla('"ventanas" lleva un rótulo por imagen, o ninguno')
      const t = entradas(ids.map((_, i) => rotulos[i] ?? ''), k.voz)
      return { alto: 110, lienzo: `${brillo(CENTRO, 1100, 800, k.acento, 0.28)} ${ids.map((id, i) => `if(T>${t[i]}) ventana(${[330, 720, 370, 660, 480][i]},${[1010, 1090, 1260, 1340, 1160][i]},560,640,(w,h)=>foto('${id}',0,0,w,h,0,{zy:0}),{ro:${[-0.07, 0.06, 0.05, -0.05, -0.02][i]},k:rebo(${t[i]},.36),dir:${J(k.dir)}});`).join('')} ${rotulos.length ? `g.save(); g.translate(${CENTRO - 540},0); chip([${rotulos.map((r, i) => `[${J(r)},${t[i]}]`).join(',')}],610,{c:'${k.acento}',t:'${k.sobre}',z:78}); g.restore()` : ''}`, efectos: t.map((x) => ({ tipo: 'pop', t: x })) }
    }
  },
  tunel: {
    en: 'nh', imgs: [3, 8], tonos: ['oscuro', 'fuerte'], pide: [textos('numero', 1, 1, 9), textos('unidad', 1, 1, 14)], uso: '"numero" entero enorme que sube contando y su "unidad"; 3 a 8 imágenes vienen de frente',
    dibuja: ({ ids, numero, unidad }, k) => {
      const n = Number(numero[0].replace(/[.,\s]/g, ''))
      if (!Number.isInteger(n) || n < 2) falla('en "tunel", "numero" es un entero mayor que 1')
      return { alto: 90, px: 90, lienzo: `g.save(); g.beginPath(); g.rect(0,560,W,H); g.clip(); tunel(${J(ids)},-1.4,{v:.42,n:14}); g.restore(); g.fillStyle='rgba(${rgb(k.fondo)},.42)'; g.fillRect(0,0,W,H); g.save(); g.translate(${CENTRO - 540},0); contador(0,${n},830,${Math.floor(Math.min(270, 640 / (n.toLocaleString('es-PE').length * 0.58)))},{a:.1,d:1.2,c:'${k.acento}'}); tit(${J(unidad[0])},950,96,{a:.7,c:'${k.tinta}'}); g.restore()`, efectos: [{ tipo: 'golpe', t: 1.1 }] }
    }
  },
  precio: {
    en: 'n', imgs: [1, 1], tonos: ['fuerte', 'claro', 'oscuro'], pide: [textos('numero', 1, 1, 14)], uso: '1 elemento que gira y su "numero" (una cifra con marcador) como etiqueta de precio',
    dibuja: ({ ids: [id], numero }, k) => ({ alto: 120, lienzo: `${brillo(CENTRO, 1130, 780, k.fondo === k.fuerte ? '#ffffff' : k.acento, 0.45)} {const u=sal(pr(.05,.7)), a=(1-u)*1.5+Math.sin(T*1.1)*.16; g.save(); g.translate(${CENTRO},1140); g.transform(Math.max(.05,Math.abs(Math.cos(a))),Math.sin(a)*.1,0,1,0,0); pieza('${id}',0,0,480,-.03); g.restore()} g.save(); g.translate(${CENTRO - 540},0); chip([[${J(numero[0])},.75]],690,{c:'${k.acento}',t:'${k.sobre}',z:128}); g.restore()`, efectos: [{ tipo: 'golpe', t: 0.75 }], frente: `chispas(${CENTRO},680,.35,.75,{c:'${k.fuerte}',luz:'${k.tonos[3]}'})` })
  },
  barras: {
    en: 'n', imgs: [2, 3], tonos: ['claro', 'oscuro'], uso: '2 o 3 elementos de precios distintos: sus precios crecen como barras; revela la respuesta',
    dibuja: ({ ids, valores, precios }, k) => {
      if (valores.some((v) => !(v > 0)) || new Set(valores).size !== valores.length) falla('"barras" necesita elementos con precios distintos')
      const max = Math.max(...valores), n = ids.length, paso = 250, x0 = CENTRO - ((n - 1) * paso) / 2
      return { alto: 120, lienzo: `g.save(); g.translate(${CENTRO - 540},0); barrasPlumon([${ids.map((_, i) => `[${J(precios[i])},${n2(Math.max(0.04, valores[i] / max))},'${valores[i] === max ? k.acento : k.tonos[0]}']`).join(',')}],1060,{a:.05,alto:310,ancho:150,sep:100}); g.restore(); ${ids.map((id, i) => `pieza('${id}',${x0 + i * paso},1250,215,0,rebo(${n2(0.05 + i * 0.12)},.4));`).join('')}`, efectos: [{ tipo: 'aire', t: 0.2 }, { tipo: 'golpe', t: 1.25 }] }
    }
  },
  viaje: {
    en: 'h', imgs: [0, 4], tonos: ['oscuro', 'claro'], pide: [textos('paradas', 2, 4, 14)], uso: '"paradas": 2 a 4 lugares o momentos unidos por una ruta en un mapa; con imágenes, una por parada',
    dibuja: ({ ids, paradas }, k) => {
      if (ids.length && ids.length !== paradas.length) falla('"viaje" lleva una imagen por parada, o ninguna')
      return { lienzo: `viaje([${paradas.map((s, i) => `[${i * 1100},${i % 2 ? -900 : 0},${J(ids[i] ?? String(i + 1))},${J(s)}]`).join(',')}],{a:1,d:1,c:'${k.acento}',f:'${k.fondo}',tierra:'${mezcla(k.fondo, k.fuerte, 0.4)}'})`, efectos: [{ tipo: 'pop', t: 0.7 }, ...paradas.slice(1).map((_, i) => ({ tipo: 'pop', t: 1.7 + i }))] }
    }
  },
  trazos: {
    en: 'h', imgs: [0, 1], tonos: ['claro', 'fuerte'], pide: [textos('nombre', 1, 1, 14)], sinTitular: true, uso: '"nombre" que se dibuja con líneas, como un logo; 0 o 1 imagen debajo. No lleva titular',
    dibuja: ({ ids, nombre }, k) => ({ lienzo: `g.fillStyle='rgba(${rgb(k.tinta)},.1)'; for(let y=430;y<H;y+=60) for(let x=30;x<W;x+=60) g.fillRect(x,y,4,4); g.save(); g.translate(${CENTRO - 540},0); vectores(${J(nombre[0])},600,cabe(${J(nombre[0])},150,900,640),{a:.05,lleno:1.05,c:'${k.tinta}',lin:'${k.acento}'}); g.restore(); ${ids.map((id) => `polaroid('${id}',${CENTRO},1090,600,{a:.9,ro:-.05});`).join('')}`, efectos: [{ tipo: 'golpe', t: 1.05 }] })
  },
  eco: {
    en: 'nh', imgs: [0, 0], tonos: ['ola'], pide: [textos('palabra', 1, 1, 9)], sinTitular: true, uso: '"palabra": una sola, enorme y con eco, para el momento más emotivo. No lleva titular',
    dibuja: ({ palabra }, k) => ({ lienzo: `ondaColor(mix(-.1,1.15,io(T/.9)),${J([k.tonos[0], k.fuerte, k.tonos[2], k.tonos[3], k.fuerte])}); g.save(); g.beginPath(); g.rect(-90,400,W+180,H); g.clip(); g.translate(${CENTRO - 540},0); ecoTexto(${J(palabra[0])},830,cabe(${J(palabra[0])},210,900,640),{a:.45,c:'${k.sobreFuerte}',n:4}); g.restore()`, efectos: [{ tipo: 'golpe', t: 0.55 }] })
  },
  fichas: {
    en: 'h', cierra: 1, imgs: [0, 0], tonos: ['fuerte', 'claro'], pide: [textos('palabra', 1, 1, 6)], sinTitular: true, uso: '"palabra": un año o una palabra corta en fichas de aeropuerto, con confeti. No lleva titular',
    dibuja: ({ palabra }, k) => ({ lienzo: `${brillo(CENTRO, 900, 800, '#ffffff', 0.4)} fichas(${J(palabra[0])},${CENTRO},580,{a:.05,t:${Math.floor(Math.min(158, 660 / palabra[0].length - 16))},f:'${k.acento}',c:'${k.sobre}'}); confeti(.6,{n:80})`, html: k.cierre, efectos: [{ tipo: 'clic', t: 0.1 }, { tipo: 'clic', t: 0.3 }, { tipo: 'brillo', t: 0.65 }] })
  },
  comenta: {
    en: 'nh', cierra: 1, imgs: [0, 0], tonos: ['fuerte', 'oscuro', 'claro'], pide: [textos('palabra', 1, 1, 12)], uso: '"palabra": lo que se le pide comentar; se teclea en la barra de comentarios',
    dibuja: ({ palabra }, k) => ({ alto: 170, lienzo: cabe(`comenta(${J(palabra[0])},715,{a:.25,c:'${k.fondo === k.fuerte ? k.oscuro : k.fuerte}'})`, 715, 0.82), html: k.cierre, efectos: [{ tipo: 'pop', t: 0.25 }, { tipo: 'mensaje', t: n2(0.6 + palabra[0].length / 13) }] })
  }
}

/** Colores de la escena: `sobre` es el texto que se lee encima de `acento`. */
function colores(marca, tono) {
  const oscuro = marca.tono.tinta, claro = marca.tono.papel, fuerte = principal(marca), lee = (c) => (luz(c) > 140 ? oscuro : claro)
  const tonos = [mezcla(fuerte, '#000000', 0.35), fuerte, mezcla(fuerte, '#ffffff', 0.25), mezcla(fuerte, '#ffffff', 0.55)]
  const [fondo, tinta, acento] = { claro: [claro, oscuro, fuerte], oscuro: [oscuro, claro, fuerte], fuerte: [fuerte, lee(fuerte), lee(fuerte)], papel: ['#ece5dc', '#09090b', fuerte], ola: [claro, oscuro, fuerte] }[tono]
  return { letra: familia(marca), fondo, tinta, acento, sobre: lee(acento), sobreFuerte: lee(fuerte), oscuro, claro, fuerte, tonos }
}
const familia = (marca) => marca.base.fuentes?.[0]?.familia ?? 'sans-serif'
const principal = (marca) => marca.principal ?? Object.values(marca.fondos)[1][0]
/** El nombre que la marca le da a ese fondo, para su cierre. */
const nombreFondo = (marca, color) => Object.keys(marca.fondos).find((f) => marca.fondos[f][0] === color) ?? Object.keys(marca.fondos)[0]

const campoDe = (modo) => (modo === 'n' ? 'elementos' : 'imagenes')
const dela = (modo) => Object.entries(TOMAS).filter(([, t]) => t.en.includes(modo))

/** Menú para el guionista. usadas: aperturas de los últimos videos, que no puede repetir. */
export const menu = (modo, usadas = []) => dela(modo).map(([n, t]) => {
  const donde = t.cierra ? 'solo al final' : t.abre ? (usadas.includes(n) ? 'no puede abrir: ya abrió un video reciente' : 'puede abrir') : 'no abre'
  return `- "${n}" (${donde}): ${t.uso}.${t.pide?.length ? ` Largo máximo: ${t.pide.map((p) => `${p.campo} ${p.largo}`).join(', ')} caracteres.` : ''}`
}).join('\n')

const aLista = (v) => (v == null || v === '' ? [] : Array.isArray(v) ? v : [String(v)])

/** es: escenas del guionista. imgs: { E1, F1… } con archivo y, en las fotos, foto: true. texto(t, qué, largo) revisa y resuelve cada texto. */
export function armarTomas(es, imgs, { marca, modo, texto, precio, dir, usadas = [], dia = 0 }) {
  const vistas = new Set(), campo = campoDe(modo)
  const productos = [...new Set(es.flatMap((e) => (Array.isArray(e[campo]) ? e[campo] : [])))].filter((id) => Object.hasOwn(imgs, id) && !imgs[id].foto)
  let antes = ''
  return es.map((e, i) => {
    const n = `escena ${i + 1}`, t = Object.hasOwn(TOMAS, e.plantilla) && TOMAS[e.plantilla].en.includes(modo) ? TOMAS[e.plantilla] : falla(`toma desconocida "${e.plantilla}": usa ${dela(modo).map(([k]) => k).join(', ')}`)
    if (vistas.has(e.plantilla)) falla(`"${e.plantilla}" ya salió: cada toma se usa una sola vez por video`)
    vistas.add(e.plantilla)
    if (!i && !t.abre) falla(`la primera escena usa una de: ${dela(modo).filter(([k, x]) => x.abre && !usadas.includes(k)).map(([k]) => k).join(', ')}`)
    if (!i && usadas.includes(e.plantilla)) falla(`"${e.plantilla}" ya abrió un video reciente: abre con otra toma`)
    if (Boolean(t.cierra) !== (i === es.length - 1)) falla(`la última escena, y solo ella, usa una de: ${dela(modo).filter(([, x]) => x.cierra).map(([k]) => k).join(', ')}`)
    const ids = e[campo] ?? []
    if (!Array.isArray(ids) || ids.length < t.imgs[0] || ids.length > t.imgs[1] || new Set(ids).size !== ids.length) falla(`"${e.plantilla}" lleva "${campo}": de ${t.imgs[0]} a ${t.imgs[1]}, sin repetir`)
    const cs = ids.map((id) => (Object.hasOwn(imgs, id) ? imgs[id] : falla(`no existe "${id}"`)))
    const d = { ids: ids.map((id, k) => (cs[k].foto ? id : `s_${id}`)), valores: cs.map((c) => c.valor), precios: e.plantilla === 'barras' ? cs.map(precio) : [] }
    for (const p of t.pide ?? []) {
      const v = aLista(e[p.campo])
      if (v.length < p.min || v.length > p.max) falla(`"${e.plantilla}" lleva "${p.campo}": de ${p.min} a ${p.max}`)
      d[p.campo] = v.map((s) => texto(s, `${n}, ${p.campo}`, p.largo))
    }
    const lineas = t.sinTitular ? [] : aLista(e.titular).map((l) => texto(l, `${n}, titular`, 18))
    if (!t.sinTitular && (!lineas.length || lineas.length > 2)) falla(`${n}: el titular lleva 1 o 2 líneas`)
    const libres = t.tonos.filter((x) => x !== antes), tono = libres[dia % libres.length] ?? t.tonos[0]
    antes = tono === 'ola' ? 'fuerte' : tono // la ola termina del color de la marca
    const k = { ...colores(marca, tono), primera: i === 0, dir, voz: String(e.voz ?? '') }
    if (t.cierra) k.cierre = marca.cierre(nombreFondo(marca, k.fondo))
    const a = t.dibuja(d, k), otros = productos.filter((id) => !ids.includes(id)), abajo = FILA.includes(e.plantilla) ? (otros.length > 1 ? otros : productos) : []
    const slabs = [...new Set([...ids.filter((_, j) => !cs[j].foto), ...abajo])]
    const montar = slabs.length ? `for(const q of ${J(slabs)}) if(!IMG['s_'+q]){ const i=IMG[q], c=document.createElement('canvas'), o=c.getContext('2d'), w=608, h=Math.min(860,Math.round(w*i.height/i.width)); c.width=640; c.height=h+126; o.fillStyle='${k.claro}'; o.fillRect(0,0,640,h+126); o.fillStyle='${k.fuerte}'; o.fillRect(16,16,608,78); o.fillStyle='${k.sobreFuerte}'; o.textAlign='center'; o.font='900 46px "${familia(marca)}"'; o.fillText(${J(String(marca.nombre ?? dir).toUpperCase())},320,71,570); const s=Math.min(608/i.width,h/i.height); o.drawImage(i,320-i.width*s/2,110+(h-i.height*s)/2,i.width*s,i.height*s); IMG['s_'+q]=c }` : ''
    return {
      fondo: k.fondo, transicion: i ? ['corte', 'circulo', 'corte', 'sube', 'corte', 'desliza'][(i + dia) % 6] : 'corte',
      lienzo: `${montar} ${PIEZA} L('${k.fondo}')(); camViva([${a.efectos.filter((x) => x.tipo === 'golpe').map((x) => x.t)}],.05); ${FONDOS[(i + dia) % FONDOS.length](String(rgb(k.fondo === k.fuerte ? '#ffffff' : k.fuerte)), k.fondo === k.oscuro ? 0.42 : 0.5)} ${abajo.length ? fila(abajo.map((id) => `s_${id}`), i) : ''} ${a.lienzo}`, ...(a.frente ? { frente: a.frente } : {}),
      html: (lineas.length ? titulo(lineas, k, { alto: a.alto, px: a.px }) : '') + (a.html ?? ''), efectos: [{ tipo: i ? 'aire' : 'golpe', t: 0, vol: 0.7 }, ...a.efectos]
    }
  })
}

/** Lo que se lee en pantalla además del titular, para el revisor. */
export const enToma = (e) => [...(TOMAS[e.plantilla]?.pide ?? []).flatMap((p) => aLista(e[p.campo])), e.plantilla === 'barras' && 'los precios de cada uno como barras'].filter(Boolean).join(' · ')

const MUSICA = ['966', '1010', '1156', '1183']
export const biblioteca = (marca, imgs, { carpeta, dia = 0 }) => ({ carpeta, letra: familia(marca), musica: MUSICA[dia % MUSICA.length], colores: { fuerte: principal(marca), tonos: colores(marca, 'claro').tonos }, imagenes: Object.fromEntries(Object.entries(imgs).map(([k, v]) => [k, v.archivo])) })
