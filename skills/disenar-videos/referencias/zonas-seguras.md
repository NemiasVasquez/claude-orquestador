# Zona segura en video vertical (1080×1920)

Las redes dibujan encima del video: usuario, texto, botones, sonido y barra inferior. Lo que caiga ahí no se lee. Las medidas
están en `scripts/reel/zonas.json` y `reel.mjs` las comprueba.

| Zona | Arriba | Abajo | Izquierda | Derecha | Fuente |
|---|---|---|---|---|---|
| `tiktok` | 240 | 660 | 120 | 120; desde y=840, 300 | Plantilla oficial In-Feed (720×1280, escalada ×1,5) |
| `tiktok-ancla` | 252 | 1014 | 120 | 240 | Plantilla oficial con ancla y 4 líneas de texto (540×960, ×2) |
| `shorts` | 288 | 672 | 48 | 192 | PDF oficial de YouTube, "Universal Video Ad Safe Zones" |
| `reels` | 269 | 672 | 65 | 65 | 14 %, 35 % y 6 %: de fuentes secundarias, sin confirmar en una página de Meta |
| **`todas`** | **288** | **672** | **120** | **192; desde y=840, 300** | Lo más estricto de `tiktok`, `reels` y `shorts` |

- **Usa siempre `todas`:** el mismo MP4 sirve para las tres redes. Queda un bloque útil de **768×960 px**, de (120, 288) a (888, 1248), y
  desde y=840 solo hasta x=780.
- Son medidas de **anuncios**, más estrictas que lo orgánico. Se usan igual: así la pieza sirve si un día se promociona.
- `tiktok-ancla` solo si el video lleva enlace o producto anclado.
- Cambian: si la última revisión tiene más de 6 meses, vuelve a bajar las plantillas. **Última revisión: 2026-12-24.**
  - TikTok: https://ads.tiktok.com/help/article/video-ads-specifications ("Safe Zone")
  - YouTube: https://services.google.com/fh/files/misc/universalsafezones-youtube.pdf

## Qué va en cada sitio

| Dentro de la zona | Fuera (hasta los bordes) |
|---|---|
| Titular, cifras, precios, subtítulos, URL, logo y la parte del producto que se explica | Fondo, textura, brillos, confeti, el resto de un objeto que se sale del marco, repetición decorativa |

- **No dejes vacío lo de afuera:** el fondo y los objetos siguen hasta el borde. Un video con todo apretado al centro y franjas lisas
  abajo se ve sin terminar.
- **Portada:** el perfil de Instagram la recorta al centro. Deja el titular entre y=288 y y=1248 y también se verá ahí.
- **Subtítulos:** dentro de la zona, una sola línea en una sola tira, máximo 4 palabras a la vez, siempre a la misma altura y sobre fondo
  limpio: ni encima de otro texto, ni de una imagen, ni del personaje (el motor lo rechaza). Reserva la franja con `subsY` (por ejemplo 700,
  entre el titular y el objeto) o deja la de abajo. Los automáticos de la red van
  apagados si el video ya los trae.
- **Stories:** además, no pongas nada donde irá el sticker de enlace.
