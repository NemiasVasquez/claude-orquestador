---
name: disenar-posts
description: Diseña posts, stories y anuncios para Facebook e Instagram a partir de un pin de Pinterest, con la línea gráfica del proyecto, armados en Figma (MCP) con componentes reutilizables, imágenes reales del sistema e IA sin personas, y exportados a PNG con caption y UTM. Usar cuando se pida crear o rediseñar un post, carrusel, story, publicidad, anuncio de Meta o promoción "como este pin", o continuar una serie de posts. Claude decide y arma en Figma; los agentes investigan referencias, toman capturas, generan imágenes y redactan captions.
---

# Diseñar posts (Pinterest → Figma)

Del pin al PNG publicable en 6 pasos, con la lógica de `orquestar-agentes`: los agentes hacen la investigación, las
capturas, las imágenes y los textos, y Claude elige, arma en Figma (requiere el MCP de Figma) y valida.
`$S` = `~/.claude/skills/orquestar-agentes`; esta skill = `~/.claude/skills/disenar-posts`.

## Configuración del proyecto (obligatoria)

Todo lo propio del proyecto vive en **`docs/marketing/linea-grafica.md`** del repo:
- marca: colores, fuentes y logo;
- reglas de contenido: qué se puede mostrar, avisos legales y promesas verdaderas;
- archivo y página de Figma, con los IDs de sus componentes;
- rutas de assets y de salida;
- convención de UTM.

Si no existe, créalo desde `plantillas/linea-grafica.md` y pide al usuario lo que falte. **No diseñes sin ese archivo**:
de él salen todas las decisiones y la validación.

## Reglas fijas

1. **Adaptar, no copiar.** Del pin se toma el patrón (retícula, escala del titular, dónde va el visual, el pie), nunca
   textos, fotos, logos ni marcas ajenas.
2. **Imágenes reales primero:** producto real, capturas del sistema y objetos de la marca. La IA solo cubre lo que no
   existe y respeta las prohibiciones de `linea-grafica.md` (por ejemplo, "sin personas").
3. **Capturas sin datos de terceros.** Nunca saques perfiles, nombres ni fotos de usuarios reales. Usa modo oscuro o
   claro según la marca y oculta los avisos de cookies.
4. **Componentes, no copias.** Lo que se repite (pie, slab o marco de producto, etiqueta) es un componente de Figma.
   La pieza usa instancias y cambia solo la imagen o el texto.
5. **Solo promesas verdaderas.** Si la pieza menciona una función o un precio, compruébalo antes en el código o en la web.
6. **Créditos y dinero.** `generate_image` de Figma consume créditos: avísalo. Crear o activar anuncios gasta
   dinero: nunca sin un OK explícito del usuario, con presupuesto y fechas.
7. **Visual, no solo texto ordenado.** Cada lámina de un carrusel (también noticias) lleva al menos una imagen real:
   el producto del que habla (cartas, objetos), capturas o fotos permitidas, dentro del marco o componente de la marca.
   Una lámina hecha solo de tarjetas de texto se rehace. Revisa la imagen antes de usarla: si choca con una
   prohibición del proyecto (por ejemplo, actores o personas en el arte), elige otra del mismo producto.
8. **Ritmo claro / oscuro.** En un carrusel, alterna láminas de fondo oscuro y claro (o, dentro de una lámina,
   tarjetas oscuras y claras) para que no se vea plano. Cada fondo con su variante de logo, ícono y pie.
9. **Ninguna pieza repite la estructura de las últimas 6.** Es obligatorio, aunque nadie pida variar: antes de diseñar,
   mira las últimas 9 publicadas y elige otra estructura de `referencias/variedad.md`. Color, fuente y logo se mantienen;
   composición, protagonista y gancho cambian. Nada de rellenar la plantilla del post anterior.
10. **Todo enlace lleva UTM**, también el del sticker de una historia y el del perfil. Se arma y se revisa con `$S/scripts/utm.py`; qué va en cada red, en
    `$S/guias/utm.md`. Sin esa revisión en orden no se entrega ni se publica.
11. **Orden en Figma.** Cada pieza o noticia va en su propia **sección** de la página, **sin fondo oscuro** (fondo blanco
    del lienzo) y con un título encima: fecha (`28 OCT 2026`) y nombre de la pieza o noticia.

## Biblioteca de iPool23

Con el token de quien trabaja, trae `imagenes-blog-iasd` (imágenes y portadas) y `humanizar-texto` (captions) y aplícalas con la marca del
proyecto: `python ~/.claude/skills/disenar-videos/scripts/biblioteca.py traer <skill>`. Token, usos y límites en
`~/.claude/skills/disenar-videos/referencias/biblioteca-externa.md`. Sin token, sigue este flujo y dilo en la entrega.

## Flujo

| Paso | Quién | Cómo |
|---|---|---|
| 1. Brief | Claude | Mira las últimas 9 piezas y elige formato, estructura y gancho con `referencias/variedad.md`. Si nada exige una imagen fija, propón un **reel** (`disenar-videos`). Después: objetivo, mensaje y CTA; en una serie, una fila por pieza |
| 2. Referencias | Agente con Playwright | Tarea `plantillas/tarea-referencias.md` vía `consultar.sh`: búsquedas de `referencias/proceso.md` § 1, 8-12 pines y hoja de contacto con `scripts/hoja-contacto.py` |
| 3. Elección y traducción | Claude | Mira la hoja de contacto, elige **un pin por pieza** y lo traduce con la tabla de `linea-grafica.md`. Con varias opciones de verdad, muéstralas al usuario antes de diseñar |
| 4. Imágenes | Agente o Claude | Capturas: agente con Playwright (`referencias/proceso.md` § 3). IA: `generate_image` de Figma o un agente con generación de imágenes. Fondo plano del color de la marca y recoloreo con `scripts/recolor-fondo.py` |
| 5. Armado en Figma | Claude (MCP Figma) | Carga las skills `figma-use` y `figma-generate-design`. Sube los assets con `upload_assets` y arma el marco con las recetas de `referencias/figma-recetas.md`. Revisa con `get_screenshot` |
| 6. Export y registro | Claude y agente | Exporta el PNG con `get_screenshot` a tamaño real y pásalo por `scripts/variedad.py` contra las últimas 9 portadas. El agente redacta los captions con los enlaces de `utm.py crear`. Registra la UTM y la pieza **con su estructura y su gancho** en el archivo de publicaciones del proyecto |

Para **video** (Reels, TikTok, Shorts o Stories), usa la skill hermana **`disenar-videos`**: misma línea gráfica, con animación y control de la zona que tapa cada red.

Para **anuncios de Meta**, sigue además `referencias/anuncios-meta.md`: formatos por ubicación, zona segura, texto en
la imagen, estructura de campaña y qué necesita aprobación del usuario.

## Validación (Claude, mirando el PNG)

- [ ] Se usan los colores, las fuentes y el logo de `linea-grafica.md`, sin fuentes del sistema.
- [ ] El titular se lee en un celular de 375 px y la pieza tiene como máximo ~30 palabras.
- [ ] Nada queda cortado ni tapado. Hay márgenes seguros: 72 px en el post; en vertical 9:16, la zona de
      `disenar-videos/referencias/zonas-seguras.md`.
- [ ] Se cumplen las prohibiciones del proyecto (personas, marcas de terceros, datos de usuarios) y los avisos legales
      van en el caption o en la pieza.
- [ ] Las promesas son verdaderas.
- [ ] `python $S/scripts/utm.py revisar <dominio> <captions>` dice `UTM en orden` y el perfil de cada red tiene su enlace con UTM.
- [ ] Una serie comparte marca y pie, pero no composición: `variedad.py` no dice `REPITE` y, tapando el texto, se distingue de
      las últimas 6.
- [ ] Cada lámina tiene al menos una imagen real (no solo texto) y el carrusel alterna fondos claros y oscuros.
- [ ] En Figma, la pieza está en su sección sin fondo oscuro, con el título de fecha y nombre encima.

## Referencias

- `referencias/variedad.md`: 16 estructuras, 7 ganchos y las reglas para no repetir. **Se lee siempre.**
- `referencias/proceso.md`: búsquedas de Pinterest por objetivo, cómo traducir un pin a la marca y capturas del sistema.
- `referencias/figma-recetas.md`: código para `use_figma` (titular condensado, componentes de pie y de slab o marco,
  instancias con imagen, export).
- `referencias/anuncios-meta.md`: piezas para Meta Ads y lo que se decide con el usuario.
- `plantillas/linea-grafica.md` y `plantillas/tarea-referencias.md`.
- `scripts/hoja-contacto.py`, `scripts/variedad.py` y `scripts/recolor-fondo.py` (correr con `python -I`).
