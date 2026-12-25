---
name: posicionamiento-web
description: SEO, GEO (citas en ChatGPT, Copilot, Perplexity, AI Overviews y AI Mode) y AEO (respuestas directas) de cualquier sitio web. Audita en un minuto, lee Search Console y Bing, diagnostica con datos, prioriza mejoras, las reparte a los agentes y comprueba el resultado en producción. Usar cuando se pida revisar o mejorar SEO, GEO, AEO, posicionamiento, tráfico orgánico, indexación, sitemap, palabras clave, datos estructurados, aparecer en buscadores o en respuestas de IA, y antes de crear páginas públicas nuevas o páginas en masa.
---

# Posicionamiento web (SEO + GEO + AEO)

Objetivo: más registros o ventas por tráfico natural, no más puntaje. Claude mide, decide y valida; los agentes implementan con
`orquestar-agentes`. Esta skill = `~/.claude/skills/posicionamiento-web`.

## Configuración del proyecto

Lo propio del sitio vive en **`docs/seo/config.md`**: dominio canónico, propiedades de Search Console y Bing, conversión que importa,
tipos de página, palabra clave por página, comandos de prueba y límites. Si no existe, créalo desde `plantillas/config.md` con lo que
se vea en el código y pregunta solo lo que falte. Si el repo tiene una skill propia de posicionamiento, manda en lo que contradiga.

## Ciclo

1. **Medir.** Auditor + fuentes de abajo. Lee la última `docs/seo/auditoria-*.md` para comparar.
2. **Diagnosticar.** Cada hallazgo con dato, URL de ejemplo y causa en el código. Sin dato es hipótesis: dilo.
3. **Priorizar.** (impresiones o conversiones en juego) × (confianza) ÷ (esfuerzo). Máximo 5 mejoras por ciclo.
4. **Repartir.** Una tarea por mejora, sin archivos compartidos entre las que van en paralelo.
5. **Probar.** Pruebas del proyecto, y el auditor contra el build local. Mira en el navegador al menos una página de cada tipo cambiado.
6. **Publicar y comprobar.** Tras el despliegue, el auditor contra producción y las páginas reales con datos reales.
7. **Avisar.** IndexNow (Bing y otros) si cambiaron URLs. Google no lo usa: para una página clave, inspección de URL en Search Console.
8. **Registrar.** `docs/seo/auditoria-AAAA-MM-DD.md`: datos, cambios y fecha de la próxima lectura (2-4 semanas).

## Medir

```bash
node ~/.claude/skills/posicionamiento-web/scripts/auditar.mjs --base=https://www.sitio.com [--muestra=60] [--json=ruta]
```

Solo lectura, sin dependencias y menos de un minuto. Revisa: estado HTTP, títulos y descripciones (largo y duplicados), canónica, `noindex`
dentro del sitemap, `nosnippet`, H1, `alt`, og:image, JSON-LD, palabras, 404 real y si `robots.txt` bloquea a los buscadores que citan. Si
dice `INCOMPLETO`, el resultado no es completo. Son alarmas para ir a mirar la página, no reglas de Google.

| Fuente | Qué leer |
|---|---|
| Search Console | Páginas → motivos de no indexación, con ejemplos. Rendimiento por consulta y por página: impresiones con 0 clics. Enlaces externos. Ajustes → IA generativa: que el sitio esté **incluido** |
| Bing Webmaster | AI Performance: citas en Copilot y páginas citadas |
| Base de datos del proyecto | Conversiones por primer origen. Manda sobre la analítica, que solo ve a quien acepta cookies |
| PageSpeed / CrUX | LCP ≤ 2,5 s, INP ≤ 200 ms, CLS ≤ 0,1, en el percentil 75 de usuarios reales |

**Competidores y seguimiento** (orquestador, `scripts/herramientas.mjs`; límites en `guias/herramientas-web.md`): `leer <url> <salida.md>` para
comparar qué responde la página que hoy gana la búsqueda, y `vigilar <url> [css]` para enterarte cuando cambie. Si hay MCP `openseo`,
úsalo para volumen, posiciones y enlaces; gasta saldo del usuario.

Con sesiones del usuario en el navegador: solo leer. No cambies ajustes, no pagues ni publiques sin que lo pida.

**Muestra chica:** con menos de ~200 visitas por página u origen, escribe el número y no concluyas.

## Diagnósticos frecuentes

| Señal | Causa habitual | Qué hacer |
|---|---|---|
| "Rastreada: actualmente sin indexar" en masa | Páginas casi iguales o casi vacías | Datos propios en cada una, o sacarlas del sitemap y poner `noindex` |
| "Descubierta: actualmente sin indexar" | Demasiadas URLs para la autoridad del sitio | Menos URLs y enlaces internos hacia las importantes |
| Muchas impresiones, 0 clics, posición 8-20 | La página no responde esa búsqueda o el título no lo dice | Responder en la primera frase y ajustar el título |
| Dos páginas alternan para la misma consulta | Compiten entre sí | Una palabra clave por página; fusionar o enlazar |
| Indexadas, sin impresiones | Nadie busca eso con esas palabras | Cambiar el tema o las palabras, no el schema |
| Pocos enlaces externos | Sitio sin autoridad | No se arregla con código: aliados, comunidades, datos propios que otros citen. Nunca comprar enlaces |

## Criterios

`referencias/criterios.md` tiene lo que respalda Google y lo que no sirve, las reglas por tipo de página y las de páginas en masa.
**Léelo antes de proponer mejoras:** varias skills y blogs recomiendan cosas que Google descarta.

## Informe al usuario

Primero el resultado en números (antes y después), después lo que más frena, lo que se cambió y lo que depende de él. Distingue lo
comprobado en producción de lo que se verá en semanas. El posicionamiento no se promete.

## Skills de apoyo

Si están instaladas (paquete [claude-seo](https://github.com/AgriciDaniel/claude-seo), MIT): `seo-technical`, `seo-schema`, `seo-hreflang`,
`seo-images`, `seo-programmatic`. Si contradicen `referencias/criterios.md`, manda este. Contenido: `crear-noticias`. Redes: `disenar-videos` y
`disenar-posts`.
