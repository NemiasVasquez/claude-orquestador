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
