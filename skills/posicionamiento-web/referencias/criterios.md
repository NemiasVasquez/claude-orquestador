# Criterios de SEO, GEO y AEO

Revisado el 2026-12-24. Si pasaron más de 6 meses, vuelve a leer las fuentes antes de aplicarlo.

## Lo que respalda la fuente oficial

Google: optimizar para la búsqueda con IA generativa
[sigue siendo SEO](https://developers.google.com/search/docs/fundamentals/ai-optimization-guide).

| Sí hacer | Fuente |
|---|---|
| Contenido propio que no está en otro lado: datos, precios, experiencia, pruebas | Guía de IA de Google |
| Página indexada, apta para mostrar fragmento, y sitio incluido en las funciones de IA de Search Console | Guía de IA de Google |
| Encabezados claros, texto en el HTML del servidor, imágenes útiles, datos al día | Guía de IA de Google |
| Reducir duplicados | Guía de IA de Google |
| Permitir `OAI-SearchBot`: de él depende salir en la búsqueda de ChatGPT (`GPTBot` es entrenamiento) | [OpenAI](https://developers.openai.com/api/docs/bots) |

| No perder tiempo en | Por qué |
|---|---|
| `llms.txt` para Google | Lo ignora. Mantenerlo es opcional, sin esperar efecto |
| Schema "para IA", partir el texto en trozos, reescribir para IA, comprar menciones | Google lo descarta |
| Un número mínimo de palabras o un largo "óptimo" de párrafo | No existe longitud ideal; circulan cifras sin fuente primaria |
| `FAQPage` para ganar resultado enriquecido | Google [dejó de mostrarlos](https://searchengineland.com/google-to-no-longer-support-faq-rich-results-476957) en 2026. Las preguntas visibles siguen siendo útiles |
| Una página por cada variación de una búsqueda | [Abuso de contenido a escala](https://developers.google.com/search/docs/essentials/spam-policies) |
| Mensajes ocultos para asistentes de IA | Es manipulación: nunca |

## Todas las páginas

- Una intención por página y una palabra clave por página, en un solo archivo del repo, para que dos páginas no compitan.
- Título único de ~60 caracteres con la palabra clave y el beneficio; descripción de 120-155; un H1.
- Canónica propia, enlaces internos reales (`<a href>`) y ninguna página importante a más de 3 clics de la portada.
- JSON-LD solo de lo que se ve en la página. Nunca valoraciones, reseñas, premios ni cifras inventadas.

## AEO: que la respuesta se pueda citar

- La primera frase bajo el encabezado responde sola, con el dato, sin "como vimos arriba".
- Encabezado = la pregunta como la escribe el público.
- Cada dato con su fuente y su fecha. Tabla para comparar, lista numerada para pasos.
- Fecha de actualización real: no se cambia si no cambió el contenido.

## Por tipo de página

| Tipo | Qué la hace merecer el índice |
|---|---|
| Ficha de producto o catálogo | Un resumen con datos de ese artículo: precio, comparación con los suyos, variantes. Sin datos → `noindex` |
| Categoría o listado | Resumen con cifras del conjunto y lo más destacado, no solo la grilla |
| Guía | Experiencia propia, paso a paso y enlace a la herramienta que resuelve el problema |
| Herramienta | Funciona sin registro, explica cómo calcula y tiene texto en el HTML |
| Contenido de usuarios | Solo lo que tenga sustancia. Mensajes automáticos o de una línea → `noindex` y fuera del sitemap |
| Página de intención ("cambiar X en ciudad Y") | Existe solo si el servicio existe ahí y dice algo distinto |

## Páginas en masa

Antes de publicar más de 50 páginas de una plantilla:

1. Genera 5 y léelas seguidas. Si cambiando el nombre son la misma, no se publican.
2. Publica un lote chico, espera 2-4 semanas y mira cuántas indexó Google.
3. Si indexa menos de la mitad, mejora la plantilla antes de sumar más.
4. Al sitemap va solo lo que merece estar en el índice, con `lastmod` real.
5. Versiones casi iguales (idioma, variante): una canónica o una sola en el sitemap.

## Señales de que un consejo no es confiable

Da un porcentaje sin enlazar el estudio, promete posiciones, propone comprar enlaces o reseñas, o recomienda algo de "No perder tiempo en".
