---
name: equipo-marketing
description: "Equipo de agentes de marketing orgánico que trabaja cada noche en el servidor de un proyecto. Revisa métricas y datos reales, busca tendencias, escribe y revisa el guion, crea un reel con voz y lo manda al grupo de Telegram designado, donde una persona lo aprueba o lo descarta; al aprobarlo se programa en Facebook, Instagram y TikTok. Usar cuando se pida un equipo de agentes de marketing, contenido automático diario, un turno nocturno, aprobar publicaciones por Telegram, o instalarlo, moverlo o repararlo en otro proyecto o servidor."
---

# Equipo de marketing

El funcionamiento vive aquí y se actualiza solo; cada proyecto aporta su configuración, su marca y sus datos. Solo orgánico: no
gasta en anuncios. **Nada se publica sin `/aprobar_…` desde el grupo designado.** Claude nunca aprueba por el usuario.

## Qué pone cada proyecto

Copia `plantillas/` a una carpeta de su repo (por ejemplo `marketing/equipo/`) y llena:

| Archivo | Contiene |
|---|---|
| `equipo.json` | Hora y zona, comando de secretos, moneda, marca, publicador y **nombres** de las variables de Telegram. Nunca claves |
| `marca.mjs` | Colores, fuentes, tarjeta de cada elemento y cierre |
| `datos.*` | Programa de solo lectura que imprime los elementos reales con imagen y precio (cualquier lenguaje) |
| `aprendizajes.md` | Reglas de lo que funciona; actualízalas con las métricas |

Escenas que elige el guionista: `sola`, `duelo`, `trio`, `abanico`, `numero`, `cierre` y las animadas `comparador`, `carrusel`, `cuadricula`,
`lista` (opciones que se tachan), `chat` y `lupa`. Cada una trae sus sonidos; las cifras salen siempre de los datos. Si tu tarjeta no mide
640 × 881 px, dilo en `medidas` de `marca.mjs`.

**Cada video aprende de los anteriores:** el turno une los resultados de Facebook e Instagram con el tema y las escenas de cada pieza, y el
guionista debe decir qué aprendió. Para leer vistas y retención, el token de Meta necesita `instagram_manage_insights` y `read_insights`;
sin ellos solo hay vistas de Facebook, likes y comentarios. TikTok no se lee todavía: su app necesita el permiso `video.list`.

`repo` es relativo a `equipo.json`; `datos`, `secretos`, `montar`, `portadas` y `marca.archivo`, a la raíz del repo. `montar` son las
carpetas que el motor puede leer: no incluyas las que tengan claves. En `secretos` va el comando que carga las variables (un guion propio,
`["infisical", "run", "--"]`…); si ya están en el entorno, `["env"]`.

## Requisitos del servidor

Linux con Docker 28 o superior, Node 22, Python 3.9, `git`, `cron` y `flock`, unos 5 GB de disco y 4 GB de memoria libres. Además, un
publicador que atienda `/v1/publicaciones` con su `.env` (`PUBLICADOR_TOKEN`). Las métricas usan la página conectada en su panel; si no
hay, `META_PAGE_TOKEN_<CUENTA>`, `META_PAGE_ID_<CUENTA>` e `IG_USER_ID_<CUENTA>` del `.env`. Tres secretos: los dos de Telegram y el de la voz.

**Modelos:** el equipo escribe con los modelos gratuitos de OpenCode, que comparten un cupo por servidor. Si se agota, el guionista y el
revisor siguen con Gemini (`GEMINI_API_KEY`, opcional) y esa noche no hay dosier de tendencias. Los ensayos gastan el mismo cupo.
Las cifras de las redes (`metricas.json` y `aprendizajes.md`) solo van a modelos que no guardan ni entrenan con lo que reciben: «Big
Pickle», MiMo y Gemini gratuito escriben sin ellas, y esa noche no hay «Qué aprendió». Al cambiar de modelo, revisa su política y `MEJORAN`.

**Voz:** con `"voz": "google"` en `equipo.json` el turno usa la misma voz que los videos hechos a mano (la de `marca.archivo`). Necesita
`GOOGLE_VOZ_CUENTA_B64`: la clave JSON, en base64, de una cuenta de servicio cuyo rol solo tenga `aiplatform.endpoints.predict` y
`serviceusage.services.use`. Sin esa opción usa `GEMINI_API_KEY`, que es gratis pero suena distinto y tiene cupo diario.

**Biblioteca de iPool23:** con el token del proyecto, los videos se arman con `tomas.mjs`: 18
composiciones completas y distintas hechas con sus componentes (versus, carrusel, buscador, chat, ventanas, mapa, túnel, barras…). El token sale del panel o
del comando que nombre `biblioteca` en `equipo.json`, que deja `IPOOL23_TOKEN` en el entorno (`["env"]` si ya está). Lo usa el programa del
servidor, nunca los agentes, y cada proyecto tiene su copia. Si falta o falla, esa noche sigue el motor propio y queda en el registro. Quién da
el token y qué abre: `../disenar-videos/referencias/biblioteca-externa.md`.

## Lo que se configura en el panel del publicador

Si el publicador atiende `/v1/equipo`, cada proyecto maneja ahí su interruptor, su horario, su bot y grupo de Telegram, sus claves de
Claude y Gemini y su token de la biblioteca; lo del panel manda sobre `equipo.json` y sobre los secretos del servidor. cron pregunta cada 15 minutos (`toca.mjs`): si el
panel no contesta, no se trabaja. Con clave de Claude escriben y buscan con `claude.mjs`, y los modelos gratuitos quedan de respaldo. Con clave
de Gemini, la voz también sale de ella. Una marca nueva se crea entera en el panel (textos, colores, letra, voz, logo y productos), sin repo ni
`equipo.json`: `marcas.mjs` arma sus archivos y corre su turno con sus propias claves, y se aprueba en el panel o en su Telegram. Solo claves de API: nunca una suscripción Pro o Max. Los costos son del dueño de cada clave.

### Desde la terminal

Todo eso también lo hace un agente con el comando `agencia` (Node 20): `npm install -g <dirección del publicador>/cli/agencia.tgz`.
`agencia ayuda --json` lista los comandos, sus opciones y el permiso que piden. Empieza por `agencia estado`: dice qué falta.

- **Entrar:** ejecuta `agencia entrar` y dile a la persona el código que sale. Se abre el navegador y ella elige proyecto y permiso, y aprueba. No
  apruebes tú esa pantalla. Para trabajar basta el permiso `configurar`.
- **Servidor o tarea automática:** la persona crea la llave en el panel, en «Conexión con agentes», y va en `AGENCIA_LLAVE` desde el gestor de secretos
  del proyecto; nunca como argumento, en el repo ni en el chat.
- `--si` confirma lo que publica, aprueba o borra. Úsalo solo cuando la persona pidió **esa** acción: tener permiso `publicar` no es una aprobación.
- Conectar redes, responder mensajes y manejar usuarios o llaves lo hace una persona en el panel.

## Grupo de Telegram que aprueba

1. El usuario crea el bot con @BotFather y lo agrega al grupo. Guarda el token y el id del grupo en su gestor de secretos.
2. `telegram.token` y `telegram.grupo` llevan los nombres de esas variables. Cada proyecto usa su propio grupo.
3. `telegram.aprobacion`:
   - `escucha`: el bot es solo para esto; el servidor atiende las órdenes, sin abrir ningún puerto.
   - `webhook`: una app ya recibe los mensajes del bot. Esa app comprueba que vengan del grupo designado y ejecuta
     `equipo.py <equipo.json> aprobar|descartar <id>`, sin shell y con el id validado (`r` y 8 dígitos).

Cualquier miembro del grupo puede aprobar: agrega solo a quienes deban decidir.

### Que ningún video se parezca al anterior

- El espía trae 3 **formatos** que usan otras cuentas del nicho (gancho, qué se ve y cierre); el guionista adapta uno y dice cuál en `formato`.
- Cada toma se usa **una vez por video** y dos escenas seguidas no comparten fondo.
- No se puede abrir como los últimos 4 videos, ni usar más de una toma del último.
- Cada toma lleva cámara y fondo vivos: el motor rechaza el video si algo queda quieto más de 1,5 s, y el turno lo intenta de nuevo.
- Para sumar una toma, agrégala a `TOMAS` con otra composición, no con otro color: si se reconoce la maqueta de otra, no sirve. Mira la hoja de `--fotos`
  y corre `tomas.test.mjs`. `plantillas.mjs` queda solo para cuando no hay biblioteca.

### Videos a pedido

En el panel, «Crear un video» recibe el tema, la historia con sus cifras, hasta 8 imágenes con su descripción, el mensaje final, la duración y
la fecha. En menos de 15 minutos el turno toma el pedido, aunque el equipo nocturno esté apagado, y `historia.mjs` arma las escenas: portada, hitos
en una línea de tiempo, cifras que cuentan, galerías, logros, frases y cierre. Rechaza toda cifra que no esté en la historia. Solo la leen modelos que
no entrenan con lo que reciben. Llega como propuesta (`r9…`) y, al aprobarla, sale en la fecha elegida. No cuenta para el límite de 3 pendientes.

## Instalar

```bash
git clone https://github.com/NemiasVasquez/claude-orquestador.git ~/equipo-marketing/orquestador
E=~/equipo-marketing/orquestador/skills/equipo-marketing/scripts
bash $E/instalar.sh <repo>/marketing/equipo/equipo.json            # comprueba el grupo y programa el turno
node $E/turno.mjs <repo>/marketing/equipo/equipo.json --sin-entregar   # ensayo: crea el reel y no lo manda (--ahora: lo manda aunque no sea su hora)
```

Con `--saludar`, el instalador escribe en el grupo que quedó designado; pídele permiso al usuario antes. Si el chat no es un grupo o el bot
no coincide con el modo de aprobación, se detiene y no programa nada.

Cada noche, antes del turno, trae la última versión del orquestador. Varios proyectos en un servidor hacen fila. Para quitar uno, borra de
`crontab -e` las líneas que terminan en `# equipo de marketing: <proyecto>`.

## Revisar

- Registro y reel de cada noche: `~/equipo-marketing/proyectos/<proyecto>/` (`turno.log`, `preparacion.log`, `rAAAAMMDD/`).
- Con 3 propuestas sin responder no crea otra. Si algo falla, avisa en el grupo.
- «Free usage limit reached» en el registro: se agotó el cupo gratis de ese modelo y pasa al siguiente. No intentes rodearlo.

## Seguridad

Los agentes leen páginas ajenas, así que corren en un contenedor sin secretos ni archivos, con salida solo a los dominios de
`scripts/salida.mjs`. No pueden escribir cifras: salen de los datos con marcadores, y un segundo agente revisa el guion.
