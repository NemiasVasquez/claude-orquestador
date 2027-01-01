# Que las piezas cambien, no que desaparezcan

La idea viene de las buenas interfaces ([transitions.dev](https://transitions.dev)): cuando algo cambia, **la misma pieza se transforma** y el ojo
la sigue. En un reel eso une las escenas y evita el «entra, se queda quieto, sale». Las clases de abajo son propias, pensadas para 1080×1920;
muestra en `scripts/reel/ejemplo-movimientos.mjs`.

| Lo que cuenta la escena | Clase | Cómo |
|---|---|---|
| Una frase que se arma con la voz | `m-enfoca` | Un `<span>` por palabra; `--i` es su orden, o `--t` el segundo en que se dice |
| «Antes» pasa a «ahora» en el mismo sitio | `m-desenfoca` + `m-enfoca` | Los dos textos en la misma celda de un `display: grid`; el nuevo empieza 0,2 s después |
| Un precio o un total que importa | `m-rodillo` | Un elemento vacío por cifra, `--n` de 0 a 9 y 0,08 s entre cifras. Para contar, `m-cuenta` |
| Un ranking o una comparación que se reordena | `m-ordena` | Maqueta el orden **final**; `--y` es de dónde viene cada fila. La protagonista, con `z-index: 1`, pasa por delante |
| Una carta nueva tapa a la anterior | `m-atras` + `m-sube` | Las dos con el mismo `--t` |
| Un botón o etiqueta que se vuelve ficha | `m-crece` | `--ancho` y `--alto` de partida; el contenido entra después |
| Resaltar una palabra ya escrita | `m-destella` | Una vez por video |
| «Listo», guardado, verificado | `m-pop` en el círculo + `m-traza` en el visto | El trazo empieza 0,2 s después |

## De la interfaz al reel

- **Más lento y más grande:** en una app son 150-400 ms y 4-12 px. En un reel, 0,3-0,8 s y 40-120 px; la cifra, hasta 1,1 s.
- **Atado a la palabra:** el cambio ocurre cuando la voz lo nombra (`tiempos.py`), con un solo efecto de sonido.
- **Un cambio a la vez.** Mientras algo se transforma, lo demás queda quieto o con `m-deriva`.
- **Cada movimiento significa algo:** rueda una cifra, se ordena una lista. Si la escena se entiende igual sin él, sobra.
- **No repitas** el mismo movimiento protagonista en dos escenas seguidas, ni el de los últimos 3 videos.
- **Con la biblioteca de iPool23**, estas clases van en el `html` y sus componentes en `lienzo` y `frente`. Su revisión se aplica igual.

Más ideas: `node ~/.claude/skills/orquestar-agentes/scripts/herramientas.mjs transiciones`. Toma la idea y escríbela para el motor: sus recetas dependen de clics,
y el motor pinta cuadro por cuadro. Si sirve en otros videos, agrégala a `movimiento.css` con código propio; no copies las suyas, este repo es público.
