// Muestra de los cambios de estado de movimiento.css: node reel.mjs ejemplo-movimientos.mjs <salida> --fotos --sin-voz
const caja = "position:absolute;left:130px;width:640px;";
const palabras = (texto, t = 0) => texto.split(" ").map((p, i) => `<span class="m-enfoca" style="--t:${t}s;--i:${i}">${p}</span>`).join(" ");
const cifra = (n, t) => [...n].map((c, i) => (/\d/.test(c) ? `<span class="m-rodillo" style="--n:${c};--t:${t + i * 0.08}s"></span>` : c)).join("");
const fila = (texto, y, t, top) => `<div class="m-ordena fila${y > 0 ? " sube" : ""}" style="${caja}top:${top}px;--y:${y}px;--t:${t}s">${texto}</div>`;
export default {
  id: "movimientos",
  css: `body{font-family:Arial,sans-serif;color:#fff} h1{font-size:110px;line-height:1} .celda{display:grid} .celda>*{grid-area:1/1}
    .fila{box-sizing:border-box;height:140px;padding:0 40px;border-radius:28px;background:#5b21b6;font:700 56px/140px Arial} .sube{z-index:1;background:#7c3aed} .carta{box-sizing:border-box;height:360px;padding:50px;border-radius:36px;font:700 64px Arial}`,
  escenas: [
    { id: "texto", dur: 2.6, fondo: "#111827", html: `
      <div style="${caja}top:380px;width:200px;height:14px;background:#a78bfa"></div>
      <h1 class="celda" style="${caja}top:440px"><span class="m-desenfoca" style="--t:1.2s">Antes lo anotabas</span><span>${palabras("Ahora lo ves", 1.4)}</span></h1>` },
    { id: "cifra", dur: 2.4, fondo: "#5b21b6", transicion: "sube", html: `
      <div style="${caja}top:420px;font:900 190px Arial;white-space:nowrap">${cifra("1.559", 0.2)}</div>
      <p class="m-destella" style="${caja}top:680px;font-size:60px;color:#c4b5fd;--t:1.1s">es el total de hoy</p>` },
    { id: "orden", dur: 2.4, fondo: "#111827", transicion: "desliza", html: `
      ${fila("La que sube", 340, 0.9, 420)}${fila("Era la primera", -170, 0.9, 590)}${fila("Era la segunda", -170, 0.9, 760)}` },
    { id: "pila", dur: 2.4, fondo: "#f3f4f6", transicion: "circulo", html: `
      <div class="m-atras carta" style="${caja}top:420px;background:#7c3aed;--t:.7s">La de ayer</div>
      <div class="m-sube carta" style="${caja}top:500px;background:#111827;--t:.7s">La de hoy
        <div class="m-crece" style="margin-top:60px;width:540px;height:70px;border-radius:35px;background:#a78bfa;--ancho:70px;--alto:70px;--t:1.2s"></div></div>` },
  ],
};
