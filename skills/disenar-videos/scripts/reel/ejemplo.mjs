// Prueba del motor y muestra de un guion: node reel.mjs ejemplo.mjs <salida>
const caja = "position:absolute;left:120px;width:660px;";
export default {
  id: "ejemplo",
  css: `body{font-family:Arial,sans-serif;color:#fff} h1{font-size:120px;line-height:.95} p{font-size:52px}`,
  escenas: [
    { id: "gancho", dur: 2, fondo: "#5b21b6", html: `
      <h1 class="m-golpe" style="${caja}top:420px">¿Cuánto cuesta esperar?</h1>` },
    { id: "dato", dur: 2.6, fondo: "#111827", transicion: "sube", html: `
      <div style="${caja}top:420px;font:900 240px Arial;white-space:nowrap"><span class="m-cuenta" style="--a:47"></span> %</div>
      <p class="m-sube" style="${caja}top:780px;--t:.8s">del plazo se va en esperas</p>` },
    { id: "grafico", dur: 2.6, fondo: "#f3f4f6", transicion: "circulo", html: `
      <svg style="${caja}top:380px" width="660" height="500" fill="none" stroke="#5b21b6" stroke-width="18">
        <path class="m-traza" pathLength="1" style="--d:1.4s" d="M10 480 L200 360 L380 400 L650 30"/></svg>
      <p class="m-sube" style="${caja}top:960px;color:#111827;--t:1s">Medirlo lo cambia</p>` },
    { id: "cierre", dur: 2, fondo: "#5b21b6", transicion: "desliza", html: `
      <h1 class="m-pop" style="${caja}top:520px">Mide tu próxima tarea</h1>` },
  ],
};
