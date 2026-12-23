# Videos guía (tutoriales horizontales con voz)

Para enseñar a usar una plataforma: 1920×1080, voz en off, subtítulos y capítulos. No llevan gancho de 2 s, ni CTA, ni
Figma: la app real es la protagonista. `$G` = `scripts/guia` de esta skill.

## Cómo funciona

Se escribe un **guion** (`.mjs`) y `$G/guia.mjs` hace todo:
1. **Voz** (`voz.py`): voz neuronal (`es-PE-CamilaNeural` o `es-PE-AlexNeural`) con el instante de cada palabra.
2. **Grabación**: Playwright recorre la app real y guarda cada estado a 2×. La línea de tiempo es virtual: manda la voz.
3. **Montaje** (`montar.py`): cámara con zoom, cursor, clics, resaltados, fundidos, subtítulos y barra de avance.

Por eso una red lenta no se nota, el texto queda nítido al acercar y corregir una frase no obliga a editar a mano.

```bash
python -m venv <temporal>/v && <temporal>/v/Scripts/python -m pip install -r $G/requisitos.txt
# Desde el proyecto (usa su @playwright/test):
PYTHON=<temporal>/v/Scripts/python.exe node $G/guia.mjs docs/videos/<guion>.mjs <salida> --sin-video   # solo graba
$PYTHON $G/montar.py <salida>/<id> --foto 5,20,42   # hoja de control: control.jpg
$PYTHON $G/montar.py <salida>/<id> --musica pista.mp3   # <id>.mp4, <id>.srt y capitulos.txt
```

## Guion

`export default { id, titulo, marca, contexto, entrar(navegador), preparar?(request), mascara?(json, url), revisar?(texto),
reemplazos?, fotosCelular?, escenas }`

- **Lámina:** `{ html: ({ cuando, logo, foto }) => "...", voz, oscura?, capitulo? }`. La clase `e` anima la entrada y
  `style="${cuando("palabra")}"` la hace aparecer cuando se dice esa palabra. Estilos en `lamina.css`.
- **App:** `{ capitulo, ruta?, sinSesion?, pasos: [{ voz, haz: async (r) => {} }] }`.

| `r.` | Hace |
|---|---|
| `en("palabra")` | espera a que la voz la diga (en orden, tal como está escrita) |
| `clic(x)` · `escribir(x, texto)` · `poner(x, valor)` | clic · tipeo letra a letra · fechas y horas |
| `mirar(x o [x, y])` · `alejar()` | acerca la cámara a esos elementos · vuelve a la vista completa |
| `resaltar(x, seg)` | enmarca y atenúa el resto |
| `bajar(x)` · `mover(x)` · `foto()` | desplaza · lleva el cursor · captura el estado actual |

## Reglas

1. **Datos personales:** nunca grabar producción. Si el ambiente de prueba copia datos reales, `mascara` los cambia por
   inventados y `revisar` detiene la grabación si aparece uno. La narración sale a un servicio de Microsoft: sin nombres
   reales, claves ni direcciones internas.
2. **Voz:** frases de menos de 20 palabras, de "tú", un paso por frase. Nombrar el botón tal como se lee en pantalla.
   Decir **dónde** está. Evitar "filtro", "pestaña" y "navegador" si el público es principiante.
3. **Estructura:** portada → qué aprenderás → capítulos (uno por tarea) → recordatorio. De 2 a 4 minutos por video y un
   tema por video.
4. **Un foco a la vez:** o cámara o resaltado, en la palabra que lo nombra. Zoom máximo 1,9.
5. **Revisión de textos:** un agente (`consultar.sh`) lee solo la narración, como la oiría quien no conoce la app.
6. **Licencia de la voz:** `edge-tts` usa el lector de Microsoft Edge, sin contrato. Sirve para guías internas; para
   publicidad o venta, usar Azure Speech u otra voz con licencia.

7. **Música:** solo CC0 o con licencia comprobada en la página de la pista (`opengameart.org` indica la licencia de cada
   una). Elegir una pareja, sin golpes marcados ni voces. `montar.py` la deja 18 dB por debajo de la voz, la sube solo
   cuando nadie habla y la usa sola 1,2 s al inicio y 3 s al final. Probada: "Calm Ambient 3" de cynicmusic (CC0).
8. **Nada encimado:** `montar.py` corta un resaltado cuando empieza otro o cambia la pantalla, corta directo al cambiar de
   pantalla, pasa por un color liso entre escenas y desvanece el cursor en reposo.

## Validación

- [ ] `--foto` cada 6-8 s: nada tapado, cargando ni cortado, y el resaltado está en lo que se nombra.
- [ ] Ningún silencio de más de 3 s (diferencias entre `voces` en `linea.json`).
- [ ] La transcripción del MP4 (`faster-whisper`) coincide con el guion.
- [ ] `ffprobe`: 1920×1080, 30 fps, H.264 + AAC, capítulos; volumen cerca de -16 LUFS.
- [ ] Los datos de ejemplo se borraron del ambiente de prueba.
