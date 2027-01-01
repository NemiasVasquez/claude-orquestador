---
name: disenar-videos
description: "Crea videos de dos tipos. (1) Guías y tutoriales de una plataforma, horizontales, con voz en off, zoom, cursor, resaltados, subtítulos y capítulos, grabados de la app real. (2) Reels verticales (Instagram, TikTok, Shorts, Stories), orgánicos o anuncios, animados con la línea gráfica del proyecto y con control automático de lo que tapa la interfaz de cada red. Usar cuando se pida un video, tutorial, guía en video, video explicativo, capacitación, demo de la app, reel, TikTok, anuncio en video, video promocional, \"animar un post\" o \"un video como el de bienvenida\". Claude escribe el guion y valida fotogramas; los agentes investigan referencias y revisan textos."
---

# Diseñar videos (guion → animación → control → MP4)

La misma lógica que `disenar-posts`, con tiempo: cada escena es una pieza de la línea gráfica que además se mueve.
Claude decide el guion, arma, anima y valida mirando fotogramas. Los agentes buscan referencias y redactan los textos
(`orquestar-agentes`). `$S` = `~/.claude/skills/orquestar-agentes`; esta skill = `~/.claude/skills/disenar-videos`.

## Elige el tipo de video

| Pedido | Camino |
|---|---|
| Guía, tutorial, capacitación, "explica cómo se usa", demo con voz | **[referencias/guias.md](referencias/guias.md)**. No necesita Figma ni línea gráfica de marketing: usa el logo, los colores y la fuente de la app. El resto de esta página no aplica |
| **Reel orgánico**, TikTok, Short, "un post en video" | Lo que sigue, con el **motor de reels** (`scripts/reel/`). Es el formato por defecto para redes |
| Anuncio con componentes de Figma ya animados | Lo que sigue, con Figma Motion (`referencias/montaje.md`) |

## Motor de reels

```bash
# Desde el proyecto (usa su Playwright). Primero la hoja de control, luego el video.
node <esta skill>/scripts/reel/reel.mjs <guion.mjs> <salida> --fotos      # control.jpg: 2 instantes por escena con la zona tapada en rojo
node <esta skill>/scripts/reel/reel.mjs <guion.mjs> <salida> [--musica=pista.mp3]   # 9x16.mp4 + portada.jpg
```

El guion exporta `{ id, fuentes, css, voz?, escenas: [{ id, dur | voz, html, fondo, transicion }] }`: cada escena es HTML y CSS, con las
animaciones de `scripts/reel/movimiento.css` (`m-golpe`, `m-pop`, `m-gira`, `m-cuenta`, `m-traza`, `m-barre`…; `--t` = cuándo, `--d` =
cuánto). Transiciones: `corte`, `sube`, `desliza`, `circulo`, `funde`. Muestras: `scripts/reel/ejemplo.mjs` y `scripts/reel/ejemplo-movimientos.mjs`.
Para que una pieza **cambie** en vez de desaparecer (texto, cifra, orden de una lista, tamaño): [referencias/transiciones.md](referencias/transiciones.md).

- **No genera el video** si un texto o un `[data-clave]` queda bajo la interfaz de la red, dos textos se enciman o la letra mide menos de
  32 px. Marca con `data-clave="nombre"` las imágenes que deben verse enteras y con `data-decorativo` lo que puede taparse.
- Clip de la app: `<img data-clip="clip.webm" data-desde="2" data-vel="1.2">`.
- **Efectos de sonido:** `efectos: [{ tipo: "pop", t: 0.4, vol: 1 }]` en la escena, con `t` desde que empieza. Tipos: `golpe`, `pop`, `clic`,
  `tacha`, `aire`, `mensaje` y `brillo`. Los genera el motor, sin archivos ni licencias, y quedan debajo de la voz. Uno por cada cosa que se mueve, no más.
- **Ritmo:** algo cambia en pantalla al menos cada 1,5 s; `m-deriva` evita que una escena quede congelada.
- **Voz obligatoria:** el guion sin `voz` no genera video. Cada escena se escribe con lo que se dice; el tiempo lo pone la locución y salen
  subtítulos en una tira de una línea (altura: `subsY`; estilo: `.subs`). `voz: { proveedor: "google", voz, modelo, estilo, tempo, proyecto }` usa Gemini TTS con la
  sesión de `gcloud` (voz con licencia para publicar); en un servidor sin `gcloud`, con `GOOGLE_VOZ_CUENTA_B64` (cuenta de servicio en base64). `proveedor: "gemini"` usa `GEMINI_API_KEY`, pero suena más grave; sin proveedor usa `edge-tts`, que solo sirve para pruebas y uso interno.
- **Una sola voz por video, y la misma en todos los de la marca.** El motor graba toda la locución en una toma y la corta por las pausas: pedir
  cada escena por separado cambia la voz. Aun así, el servicio da tomas más graves o agudas: con `voz.tono: [mín, máx]` en Hz (mídelo con `tono.mjs` en videos
  ya aprobados) el motor repite las que se alejan. No cambies de servicio ni de modelo entre videos: «Puck» suena distinto en cada uno, también
  entre `google` y `gemini`.
- **Historias y posts:** una sola escena con `--fotos --sin-voz` deja la imagen en `portada.jpg`; con `alto: 1350`, un post 4:5. En las
  historias deja libre el sitio del sticker (encuesta, pregunta, enlace), que se pone en la app.
- **Personaje de la marca** (opcional): `personaje: { archivo, funcion }` y `<div data-personaje='{"animo":"feliz","brazoDer":[140,20,12]}'>`.
  Mueve la boca con el volumen real de la voz, parpadea y respira.
- `--contra=<carpeta de piezas publicadas>`: si la portada repite la composición de una de las 9 últimas, tampoco hay video.

**Antes de diseñar un reel, trae la [biblioteca de iPool23](referencias/biblioteca-externa.md)** con `scripts/biblioteca.py` y el token de quien
trabaja: sus componentes, música y efectos se dibujan dentro del guion (`biblioteca`, `lienzo` y `frente`). Sin token, sigue con este motor y
dilo en la entrega. **Con ella, cada video pasa su «Revisión en tres momentos»: antes, durante y al terminar, en el orden y con los comandos de su tabla.** Nunca uses el token de otra persona ni copies la biblioteca a un repo.

## Configuración del proyecto (obligatoria)

**Antes de diseñar cualquier escena, lee `docs/marketing/linea-grafica.md` del repo, entera.** Sus secciones
**Marca**, **Reglas de contenido** y **Figma** valen igual que en un post. La sección **Movimiento (video)** fija:
- el ritmo;
- las animaciones permitidas;
- las transiciones;
- la zona segura;
- la música;
- la estructura de escenas;
- el video de referencia aprobado.

Si falta la sección **Movimiento (video)**, agrégala desde `plantillas/movimiento.md` y confirma los valores con el
usuario. **Sin línea gráfica no se diseña.** Un video que no se parece a los posts de la marca, ni al video de
referencia aprobado, no sirve.

## Reglas fijas

1. **La línea gráfica manda.** Usa los colores, las fuentes, el logo y los componentes de Figma del proyecto (pie,
   producto o slab, píldora). Nada de fuentes del sistema ni de plantillas ajenas.
2. **Imágenes reales:** producto real, capturas y clips de la app. Los clips no pueden mostrar perfiles, nombres ni
   fotos de usuarios: revisa el clip fotograma a fotograma antes de usarlo. La IA solo cubre lo que no existe y respeta
   las prohibiciones del proyecto (por ejemplo, "sin personas").
3. **Movimiento con propósito:** un mensaje por escena (2-6 palabras), con el gancho en los primeros 2 s y una sola acción al
   final.
4. **Nada importante bajo la interfaz.** Texto, cifras y producto dentro de la zona `todas` de `referencias/zonas-seguras.md`; el fondo
   llega a los bordes.
5. **Ningún video repite la estructura de los últimos 6** (`referencias/guiones.md`). El video de referencia aprobado fija la marca y el
   ritmo, no la secuencia de escenas.
6. **Siempre con voz**, con el personaje animado de la marca o sin él. La misma voz en todos los videos: la fija la línea gráfica. Mudo solo
   si la persona lo pide.
7. **Música debajo de la voz:** solo se incrusta la propia o sin derechos de terceros. Si no hay, se agrega al publicar desde la librería
   comercial de la red, a volumen bajo, y queda indicada en `copy.txt`.
8. **Solo promesas verdaderas** y aviso legal en el caption, como en los posts.
   **Todo enlace lleva UTM**, uno distinto por red, armado con `$S/scripts/utm.py`. En Shorts, Reels y TikTok el del texto no se puede tocar: las visitas
   entran por el del perfil, que también la lleva (`$S/guias/utm.md`).
9. **Créditos, cuentas y dinero:**
   - `export_video` y `generate_image` consumen recursos de Figma;
   - publicar exige que la cuenta exista, y nunca se crean cuentas desde el navegador automatizado;
   - pautar exige el OK explícito del usuario, con presupuesto y fechas.

## Flujo

| Paso | Quién | Cómo |
|---|---|---|
| 0. Métricas | Claude | Retención de lo publicado y primer punto de fuga (`referencias/guiones.md`, «Medir y corregir»). El guion nuevo corrige ese punto |
| 1. Brief y guion | Claude | Mira las portadas de los últimos 6 videos, elige otra estructura en `referencias/guiones.md` y escribe la tabla del guion: segundo, qué se ve, se lee, se oye y se mueve |
| 2. Referencias | Agente o Claude con Playwright | Búsquedas de `referencias/montaje.md` § 1. Hoja de contacto con `~/.claude/skills/disenar-posts/scripts/hoja-contacto.py`. Elige un patrón de movimiento por escena |
| 3a. Reel | Claude o agente | Guion `.mjs` para el motor de reels y `--fotos`. Corrige hasta que no haya problemas; salta al paso 6 |
| 3b. Escenas en Figma | Claude (MCP Figma) | Carga `figma-use`, `figma-generate-design` y `figma-use-motion`. Un marco 1080×1920 por escena con los componentes del proyecto y dentro de la zona segura. Revisa las escenas estáticas con `screenshot` |
| 4. Animación | Claude (MCP Figma) | Keyframes y `TextStagger` según la sección Movimiento de la línea gráfica y `referencias/montaje.md` § 4 |
| 5. Export y montaje | Claude | `export_video` por escena, a 30 fps y calidad `high`. Descarga enseguida. Recorta el clip real y monta con ffmpeg (`xfade`, `tpad` y pista muda) |
| 6. Validación | Claude | Hoja de fotogramas con ffmpeg (`select` + `tile`) leída con Read. Corrige y reexporta solo las escenas falladas |
| 7. Entrega | Claude y agente | `9x16.mp4` + `copy.txt` (guion, texto por red, música sugerida, UTM y aviso legal). Registro en el archivo de publicaciones |

## Validación (Claude, mirando fotogramas)

- [ ] Cada escena, pausada, pasa la validación de un post: marca, legibilidad en 375 px y nada cortado.
- [ ] Se reconoce la marca del video de referencia aprobado (color, fuente, ritmo), pero la estructura no es la de los últimos 6.
- [ ] Nada importante bajo la interfaz: `reel.mjs` sin problemas o, si viene de Figma, los fotogramas revisados contra
      `referencias/zonas-seguras.md`. Lo de afuera tampoco queda vacío.
- [ ] La voz dice lo mismo que se ve, pronuncia bien la marca y las cifras, y el subtítulo va a su ritmo.
- [ ] El gancho se lee antes de los 2 s y el CTA con la URL queda sostenido al final.
- [ ] El clip real no muestra datos de terceros.
- [ ] Nada pixelado, en rayas ni medio vacío, mirando a tamaño real las hojas que deja `node scripts/reel/revisar.mjs <video.mp4>`.
- [ ] El MP4 es 1080×1920, 30 fps, H.264 + AAC, `faststart` (lo mide el mismo comando, con el volumen y el peso).
- [ ] El `copy.txt` incluye la música sugerida y el aviso legal, y `python $S/scripts/utm.py revisar <dominio> <copy.txt o post.json>` dice `UTM en orden`.

## Referencias

- `referencias/guiones.md`: 11 estructuras de reel y las reglas del gancho y el cierre. **Se lee siempre.**
- `referencias/transiciones.md`: qué movimiento usar según lo que cambia, con ideas de transitions.dev.
- `referencias/zonas-seguras.md`: medidas por red con su fuente. **Se lee siempre.**
- `scripts/reel/`: motor de reels, animaciones, zonas y ejemplo.
- `referencias/guias.md` y `scripts/guia/`: videos guía con voz grabados de la app real.
- `referencias/montaje.md`: herramientas, búsqueda de referencias, animación por tipo de elemento, comandos de ffmpeg y
  entrega.
- `plantillas/movimiento.md`: sección "Movimiento (video)" para la línea gráfica del proyecto.
- La skill hermana `disenar-posts`, para la línea gráfica, los componentes y las recetas de Figma.
