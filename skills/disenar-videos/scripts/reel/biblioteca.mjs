// Carga los componentes de la biblioteca privada de iPool23 (videos-empresa-top) dentro de nuestro motor. Aquí no hay código suyo: se lee
// de la carpeta que trajo ../biblioteca.py con el token de quien la usa. Guía: ../../referencias/biblioteca-externa.md
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const PIEZAS = ["piezas.js", "componentes.js", "componentes2.js", "componentes3.js"];
const cadena = (s) => JSON.stringify(s).replaceAll("<", "\\u003c");

/** b: { carpeta, letra, colores: { fuerte, tonos: [4] }, imagenes: { clave: url }, muestras: 4 (instantes por cuadro; 8 si hay movimientos muy rápidos) }. escenas: las que traen `lienzo` (detrás) o `frente` (delante). */
export function guionesBiblioteca(b, escenas) {
  const codigo = PIEZAS.map((f) => {
    const ruta = join(b.carpeta, "motor", f);
    if (!existsSync(ruta)) throw new Error(`La biblioteca no trae ${f}: tráela de nuevo con biblioteca.py`);
    return readFileSync(ruta, "utf8");
  });
  // Sus colores y su letra son de otra marca: se cambian al cargar.
  codigo[0] = codigo[0].replaceAll("Urbanist", b.letra ?? "sans-serif");
  codigo[1] = codigo[1].replaceAll("Urbanist", b.letra ?? "sans-serif")
    .replace(/\bLI='#[0-9a-f]{6}'/i, (s) => (b.colores?.fuerte ? `LI=${JSON.stringify(b.colores.fuerte)}` : s))
    .replace(/\bAZ=\[[^\]]*\]/, (s) => (b.colores?.tonos ? `AZ=${JSON.stringify(b.colores.tonos)}` : s));
  const capas = escenas.map((e) => `[()=>{${e.lienzo ?? ""}},()=>{${e.frente ?? ""}}]`).join(",\n");
  return [...codigo, `{
  const ESCENAS=[${capas}], aux=Object.assign(document.createElement("canvas"),{width:W,height:H}), a2=aux.getContext("2d");
  const suma=Object.assign(document.createElement("canvas"),{width:W,height:H}).getContext("2d",{colorType:"float16"}); // en 8 bits, promediar escalona los degradados
  window.cargarBiblioteca=async()=>{ for(const [k,u] of Object.entries(${cadena(b.imagenes ?? {})})){ const i=new Image(); i.src=u; await i.decode(); IMG[k]=i } };
  // Varios instantes por cuadro: el movimiento sale barrido, como en una cámara.
  window.pintar=(canvas,escena,frente,t)=>{ const x=suma, N=window.MUESTRAS ?? ${b.muestras ?? 4}; x.globalCompositeOperation="source-over"; x.globalAlpha=1; x.clearRect(0,0,W,H);
    for(let s=0;s<N;s++){ T=t+s/N*.6/30; g=a2; g.setTransform(1,0,0,1,0,0); g.imageSmoothingQuality="high"; g.globalAlpha=1; g.clearRect(0,0,W,H); g.save(); ESCENAS[escena][frente](); g.restore();
      x.globalCompositeOperation=frente?"lighter":"source-over"; x.globalAlpha=frente?1/N:1/(s+1); x.drawImage(aux,0,0) }
    const c=canvas.getContext("2d"); c.globalCompositeOperation="copy"; c.drawImage(suma.canvas,0,0) };
}`].map((c) => `<script>${c.replaceAll("</script", "<\\/script")}</script>`).join("\n");
}

/** Orden que deja musica.wav y efectos.wav en `salida` con los sonidos de la biblioteca. */
export const ordenSonido = (pedido) => [fileURLToPath(new URL("sonido.py", import.meta.url)), pedido];
