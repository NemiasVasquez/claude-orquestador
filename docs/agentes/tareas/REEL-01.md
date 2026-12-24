# REEL-01 — Motor de reels animados con control de zona segura

Agente sugerido: agy · gemini-4-neon-high

## Objetivo
Crear `skills/disenar-videos/scripts/reel/reel.mjs`: convierte un guion `.mjs` (escenas HTML + CSS) en un MP4 vertical
1080×1920 a 30 fps y **falla si algún texto o elemento clave queda bajo la interfaz de TikTok, Reels o Shorts**.
Es genérico: sin marca, textos ni rutas de ningún proyecto.

## Archivos permitidos
- `skills/disenar-videos/scripts/reel/reel.mjs` (nuevo)
- `skills/disenar-videos/scripts/reel/movimiento.css` (nuevo)
- `skills/disenar-videos/scripts/reel/ejemplo.mjs` (nuevo)
- `docs/agentes/reportes/REEL-01.md`

Lee como referencia (no modificar): `skills/disenar-videos/scripts/guia/guia.mjs` (cómo carga Playwright desde el
proyecto con `createRequire`, cómo llama a `voz.py` y nombra sus archivos), `scripts/guia/voz.py`, `scripts/reel/zonas.json`.

## Contrato
Uso: `node reel.mjs <guion.mjs> <carpeta-salida> [--fotos] [--zona=todas] [--musica=pista.mp3]`

Guion: `export default { id, fuentes?: [{familia, archivo, peso?}], css?: string, voz?: {voz, ritmo}, escenas: [{ id, dur?, html, voz?, fondo?, transicion? }] }`
- `html`: string. `archivo` y las imágenes `src="..."` se resuelven respecto a la carpeta del guion (usa `<base href>` o `file://`).
- `dur` en segundos. Si la escena tiene `voz`, dura `max(dur ?? 0, voz + 0.4)`; sin `voz` ni `dur`, error claro.
- `transicion`: `corte` (por defecto) | `sube` | `desliza` | `circulo` | `funde`, 0,3 s, dibujada en la propia página (la escena
  nueva entra sobre la anterior, que queda congelada en su último instante).

Reglas del motor:
1. **Determinista:** el tiempo es virtual. Todas las escenas viven en una página; en cada cuadro pausa y fija `currentTime` de cada
   animación de `document.getAnimations({subtree:true})` según el tiempo local de su escena. Nada de `setTimeout` ni reloj real.
   Las animaciones son CSS normales del guion o de `movimiento.css`.
2. Cuadros por `page.screenshot` (jpeg, calidad 92) enviados por stdin a ffmpeg (`image2pipe`, libx264, crf 18, yuv420p,
   `+faststart`). Espera a `document.fonts.ready` y a que las imágenes carguen; imagen o fuente rota = error.
3. **Zona segura** (`zonas.json`, zona `todas` por defecto): muestrea cada escena cada 0,2 s, solo cuando la entrada ya terminó (desde
   0,6 s de su inicio) y siempre en su último cuadro. Revisa el rectángulo de cada nodo de texto visible (con `Range.getClientRects()`)
   y de cada elemento `[data-clave]`. Se ignora lo que esté dentro de `[data-decorativo]`, y lo invisible (opacidad acumulada < 0.05,
   display none, visibility hidden, tamaño 0). `botones` = desde esa Y, el margen derecho pasa a ser el indicado. Por cada
   infracción imprime escena, segundo, texto (40 caracteres), lado y píxeles de exceso, sin repetir el mismo elemento y lado.
   Si hay infracciones, termina con código 1 **antes** de codificar. También falla un texto de menos de 32 px (`font-size` calculado por escala).
4. `--fotos`: no codifica; guarda `<salida>/<id>/control.jpg`, una hoja con 2 instantes por escena (40 % y último cuadro) y la
   máscara de la zona dibujada encima en rojo translúcido. Se guarda también si hay infracciones, para poder verlas.
   En el modo normal guarda además `control.jpg` y `portada.jpg` (último cuadro de la primera escena, sin máscara).
5. **Audio:** con voz, `../guia/voz.py` (igual que guia.mjs, `PYTHON` del entorno); cada locución empieza a 0,15 s de su escena. Con
   `--musica`, la música baja con la voz (`sidechaincompress`) y se desvanece al final. Sin voz ni música, pista muda
   `anullsrc`. Normaliza a -14 LUFS cuando hay audio. La duración del MP4 es la del video.
6. **Subtítulos:** si la escena tiene `voz`, dibuja de 3 a 5 palabras a la vez, resaltando la que se dice, en un contenedor
   `.subs` que se estila por CSS; por defecto dentro de la zona segura (bottom en y ≤ 1230, x 120-780). `voz.py` da el tiempo de cada palabra.
7. Al terminar imprime ruta, duración, y verifica con ffprobe 1080×1920, 30 fps, h264 y aac.

`movimiento.css`: clases reutilizables con `--t` (inicio, s) y `--d` (duración): `m-sube`, `m-pop`, `m-golpe` (escala 1.6→1 con blur),
`m-desliza`, `m-gira` (volteo 3D de carta), `m-cuenta` (número que cuenta, con `@property` y `counter()`), `m-traza` (línea SVG que se
dibuja), `m-barre` (revelado por clip-path), `m-zoom` (zoom lento), `m-brillo` (destello que cruza), `m-tiembla`, `m-sale`. Todas con
`animation-fill-mode: both`. Un comentario de una línea por clase.

`ejemplo.mjs`: 4 escenas sin voz ni imágenes externas (usa CSS/SVG), 8-10 s, 4 clases distintas, y pasa la zona segura.

## Criterios de aceptación
- El ejemplo genera un MP4 válido y `control.jpg`.
- Un guion con un texto en `top:100px` termina con código 1 y nombra ese texto.
- Correrlo dos veces con `--fotos` da el mismo `control.jpg` (mismo hash).
- Código corto (objetivo < 260 líneas en reel.mjs), sin dependencias nuevas, comentarios solo para el porqué, en español.

## Verificación (pega la salida real en el reporte)
El repo no tiene `node_modules`: corre desde `C:/Users/Nemias/Desktop/Proyecto_Nemias/CartasPokemon/app-cartas` como directorio de trabajo
(solo para que cargue Playwright; **no escribas nada ahí**), con la ruta absoluta de `reel.mjs` y salida en una carpeta `salida-prueba/` fuera
del repo o en el directorio temporal. No hagas commit de MP4 ni imágenes.
Un comando por llamada, sin `;`, `&&` ni `cd`. Nunca leas `private/` ni `.env*`.
