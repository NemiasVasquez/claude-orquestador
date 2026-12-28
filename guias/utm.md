# UTM: que se sepa de dónde vino cada visita

Vale para **todo** contenido que invite a la web: posts, carruseles, historias, reels, videos, noticias, anuncios, mensajes y enlaces de perfil.
La convención del proyecto (`docs/marketing/utm.md` o la línea gráfica) manda sobre los valores; esta guía, sobre cuándo y dónde.

## Valores

| Dónde está el enlace | `utm_source` | `utm_medium` | `utm_campaign` | `utm_content` |
|---|---|---|---|---|
| Texto de un post, reel o video | la red | `social` | `<serie>_<aaaa_mm>` | id de la pieza |
| Perfil o biografía | la red | `bio` | opcional | `linkinbio` |
| Historia (sticker) | la red | `story` | la serie | id de la historia |
| WhatsApp o mensaje directo | `whatsapp` o la red | `dm` | la serie | id del envío |
| Anuncio | la red | `paid_social` | la campaña | id del anuncio |

- La red va con su nombre en minúsculas: `facebook`, `instagram`, `tiktok`, `youtube`, `linkedin`. Cada red lleva **su** enlace: no se copia el mismo en todas.
- Minúsculas, sin tildes ni espacios. `utm_content` es el id con que la pieza queda en el registro, para unir visitas y publicación.
- El enlace va a la página del tema, no siempre a la portada.

## Dónde se puede tocar el enlace

| Lugar | ¿Se toca? | Qué se pone |
|---|---|---|
| Facebook, LinkedIn, X, YouTube (video largo) | Sí | El enlace completo con UTM, y ningún otro enlace suelto a la web |
| YouTube Shorts (descripción y comentarios) | No | El enlace con UTM igual, por si lo copian; las visitas entran por el **perfil del canal** |
| Pie de Instagram y TikTok | No | El dominio corto y «enlace en la bio». Una UTM larga ahí solo estorba |
| Historias | Solo con el sticker, desde la app | Entrega el enlace del sticker ya armado junto a la imagen |

Por eso, antes de una serie, comprueba que **el enlace del perfil de cada red** lleve UTM (`medio=bio`). Si no, esas visitas no se distinguen. Cambiarlo es
modificar la cuenta del usuario: propónselo y hazlo con su OK.

**Nunca** pongas UTM en enlaces internos de la propia web (noticias, blog, botones): borra el origen real de la visita.

## Armar y revisar

```bash
python ~/.claude/skills/orquestar-agentes/scripts/utm.py crear https://www.sitio.com/pagina --red facebook --campana organico_2026_12 --contenido vid-12
python ~/.claude/skills/orquestar-agentes/scripts/utm.py revisar sitio.com <captions, copy.txt o post.json...>
```

`revisar` es obligatorio antes de entregar, programar o publicar. Si dice `FALTA`, se corrige y se vuelve a correr. `--sin-enlace` solo cuando la pieza no invita
a la web a propósito.

## Medir

Anota en el registro el enlace usado. Al revisar resultados, cruza `utm_content` con la pieza (GA4: *Adquisición de tráfico*, dimensión «Contenido del anuncio
manual de la sesión»). Las visitas por la bio dicen la red, no la pieza: no las repartas entre publicaciones.
