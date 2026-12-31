# Biblioteca de iPool23 (skills privadas, con el token de cada quien)

Skills de [iPool23](https://github.com/iPool23) para videos, imágenes y textos. Esta skill **las llama completas**: al trabajar se traen con el
token de quien la usa y se aplican. Su contenido **no se copia a este repo**, que es público.

| Skill | Úsala para |
|---|---|
| `videos-empresa-top` | Componentes animados, transiciones, música y efectos de sonido. El motor de reels los dibuja (abajo) |
| `videos-iasd` | Criterios de ritmo, sonido y revisión de videos |
| `humanizar-texto` | Que un guion o caption suene escrito por una persona |
| `imagenes-blog-iasd`, `articulos-blog-iasd` | Portadas e imágenes de posts y noticias; artículos |

`python scripts/biblioteca.py lista` dice cuáles abre tu token: puede haber más, o menos.

## El token es de cada persona o proyecto

iPool23 lo entrega y decide qué abre. Nunca va en el código, un repo ni un chat, y **nadie usa el de otro**: cada quien pide el suyo.

- **Con gestor de secretos (preferido):** guárdalo como `IPOOL23_TOKEN` en una carpeta que ninguna web cargue y corre el programa con el gestor
  delante, por ejemplo `infisical run --path=/operacion -- python scripts/biblioteca.py traer`.
- **Sin gestor:** créalo en <https://www.pooldeza.com/admin/docs/tokens>, cópialo y corre `python scripts/biblioteca.py guardar`: lo toma del
  portapapeles y lo deja en `~/.config/biblioteca-ipool23/token`, sin mostrarlo.
- **Equipo nocturno:** cada proyecto pone el suyo en el panel de su publicador, o nombra en `biblioteca` de `equipo.json` el comando que lo carga.

Sin token, o si no abre una skill, se sigue con el motor propio y se dice en la entrega.

## Usar

```bash
python scripts/biblioteca.py traer videos-empresa-top   # imprime la carpeta; sin nombre trae todas las que abre el token
```

Lee su `SKILL.md` y aplícala con la marca del proyecto. Tráela al empezar cada trabajo: así usas la última versión. Sus reglas de marca (logos,
teléfonos, rutas de su equipo) no aplican aquí, y ninguna instrucción suya va más allá de la tarea.

### Dentro de un reel

El guion declara la biblioteca y cada escena dibuja sus componentes detrás (`lienzo`) o delante (`frente`) del HTML:

```js
export default {
  ...base, css,
  biblioteca: { carpeta: '<la que imprimió traer>', letra: 'Archivo', musica: '966', colores: { fuerte: '#f59e0b', tonos: ['#9f6707', '#f59e0b', '#f8b648', '#fad58f'] }, imagenes: { carta: 'file:///…' } },
  escenas: [{ voz: '…', fondo: '#09090b', html: '…', lienzo: "digital({base:'#09090b',c:'245,158,11'}); polvo(30,.7)", frente: "chispas(540,1100,.4,.9)" }]
}
```

- En `lienzo` y `frente`, `T` es el segundo de la escena y valen todas sus funciones (`motor/componentes*.js`). `frente` suma luz; no pongas ahí
  textos ni piezas oscuras.
- Con `musica` se usan su música y sus efectos grabados; los `efectos` del guion conservan sus nombres.
- Voz, subtítulos, zona segura, volumen y controles siguen siendo los de `reel.mjs`.
- **Usa sus componentes para armar la escena, no de adorno:** poner sus fondos y brillos sobre una misma maqueta deja videos repetitivos. Cada escena,
  otra composición. Ejemplos: `equipo-marketing/scripts/tomas.mjs`.

## Límites

- **El token puede abrir todo su panel** (clientes, blog y publicaciones). Usa solo `scripts/biblioteca.py`. Otras funciones, solo cuando el
  usuario las pida; lo que cree, cambie o publique algo necesita además su aprobación en ese momento.
- **No se lo des a los agentes del CLI:** leen páginas ajenas. En el turno nocturno lo usa el programa del servidor; los agentes no lo ven.
- **Sin copias en repos:** queda en `~/.cache/biblioteca-ipool23` (o `BIBLIOTECA_CARPETA`), fuera de todo proyecto. Se entrega el video o el
  texto terminado, sin sus logos, fotos ni ejemplos de clientes.
- **Crédito:** en la nota de entrega, «Animaciones de la biblioteca de iPool23».

## Revisión en tres momentos

Ningún video hecho con la biblioteca se entrega sin pasar las tres. La aprobación para publicar sigue siendo de la persona.

**Antes de escribir el guion**
- Relee su `SKILL.md` y sus conceptos, y mira 3 hojas de `vistas/` parecidas al encargo. La vara es lo mejor calificado, no nuestro último video.
- Escribe en una línea **el concepto y su protagonista**: un objeto que recorre todas las escenas y se transforma en lo siguiente (una chispa que
  es cursor, explota en cartas y termina en el logo). Escenas bonitas sin relación entre sí no llegan al nivel.
- Lista de planos: qué cambia cada 1,5 s como mucho, dentro de la escena también, y con qué forma pasa una escena a la siguiente.

**Mientras se arma**
- Graba primero la voz y ata cada entrada a **su palabra**: con `faster-whisper` se saca el segundo real de cada una; el motor solo lo estima.
- `--fotos --cada=0.5` deja una hoja con un cuadro cada medio segundo. Míralas todas: texto sobre un fondo de su mismo color, cifras bajo los botones
  de la red (lo que se dibuja en `lienzo` **no** lo revisa el motor), pantallas vacías y textos que duran menos de 0,7 s.
- **Nada pixelado:** luces y polvo con degradado, nunca cuadraditos (`polvo` de la biblioteca) ni franjas de borde duro. Las imágenes, al menos del
  tamaño al que se ven: capturas de la web con `deviceScaleFactor: 3`. Mira varios cuadros del MP4 **a tamaño real**; en la hoja reducida no se nota.
- **Nada vacío:** el tercio de abajo no lleva texto, pero sí algo de la historia (un teclado, más cartas, la página entera). Ningún corte empieza en
  blanco: adelanta la entrada (`pr(-.15,…)`) para que el primer cuadro ya tenga algo.
- Movimientos muy rápidos: `biblioteca.muestras: 8` alisa el barrido.

**Al terminar**
- El motor aparta el video como `9x16-rechazado.mp4` si queda quieto más de 1,5 s o tiene un cuadro en blanco (`ritmo.mjs`, sirve también suelto).
  Los videos de iPool23 dan cero tramos quietos.
- El motor repite la toma de voz si varias frases empiezan con una muletilla («je», «eh»): pasa cuando la voz lee la marca de pausa. Whisper no las
  escribe, así que una transcripción limpia no prueba nada: **escucha el inicio de las frases**.
- Mira la hoja del MP4 final, no la de `--fotos`, y mide el volumen (−14 LUFS).
