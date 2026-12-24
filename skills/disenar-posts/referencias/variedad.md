# Variedad: que dos publicaciones seguidas no se parezcan

La marca se reconoce por el color, la fuente y el logo. **La estructura cambia siempre.** Si al tapar el texto dos piezas se ven
iguales, son la misma pieza.

## Antes de diseñar

1. Haz una hoja de contacto con las **últimas 9 publicadas** (`scripts/hoja-contacto.py`) y mírala.
2. Anota de cada una: formato, estructura (tabla de abajo), fondo, protagonista y tipo de gancho.
3. Elige una combinación con estas reglas:
   - la estructura no está en las últimas **6**;
   - cambian al menos **3 de 5** respecto a la anterior: formato, estructura, fondo, protagonista y gancho;
   - como máximo **2 piezas seguidas** del mismo formato (reel aparte: ver "Mezcla").
4. Al exportar, compara la portada:
   `python -I scripts/variedad.py nueva.png --contra <últimas 9 portadas>`. Si dice `REPITE`, cambia la composición, no el color.
5. Anota la estructura elegida en el registro de publicaciones. Sin ese dato, la próxima sesión vuelve a repetir.

## Estructuras

| Id | Estructura | Sirve para |
|---|---|---|
| `titular` | Tipografía gigante que ocupa todo; una palabra tapada por el objeto | Opinión, frase corta |
| `objeto` | Un solo objeto enorme que se sale del marco, 5 palabras | Producto, novedad |
| `dato` | Un número gigante y una línea | Precio, porcentaje, récord |
| `versus` | Pantalla partida, dos lados con el mismo encuadre | Original o falso, antes y después |
| `mesa` | Vista desde arriba de objetos ordenados con etiquetas | Qué trae, checklist |
| `anatomia` | Objeto al centro y líneas que señalan sus partes | Cómo leer, cómo identificar |
| `ranking` | Podio o barras con tamaño real según el valor | Top, comparativa de precios |
| `escala` | Línea de un extremo al otro con ejemplos encima | Estados, niveles, rareza |
| `linea-tiempo` | Recorrido continuo entre láminas | Historia, proceso, evolución |
| `mapa` | Plano o diagrama con puntos | Dónde, rutas, opciones |
| `chat` | Conversación o notificación | Humor, objeción frecuente |
| `captura` | Pantalla real de la app con una sola zona ampliada | Función, demostración |
| `quiz` | Pregunta con opciones; la respuesta va en otra lámina o en comentarios | Participación |
| `revista` | Portada editorial con titulares secundarios | Resumen, novedades |
| `meme` | Dos paneles, expectativa y realidad | Humor |
| `papel` | Nota, recibo, boleto o ficha escaneada | Cuentas, evento, ficha técnica |

## Carruseles

- **Prohibida la secuencia fija** portada → lista → cifras → texto → cierre. Es la que sale de rellenar una plantilla y la que hace
  que todos se vean iguales.
- Cada lámina usa la estructura que pide **su** contenido, y al menos 2 estructuras distintas por carrusel.
- La lámina 2 debe funcionar sola: algunas redes la muestran a quien no deslizó en la primera.
- El cierre también cambia: pregunta, resumen guardable, resultado del quiz o siguiente paso. No siempre logo y botón.
- Entre 3 y 7 láminas. Si dos dicen lo mismo, sobra una.
- **Generador por plantilla** (HTML, JSON): si solo tiene un juego de láminas, agrega estructuras antes de producir otra tanda.

## Ganchos

Rota el tipo; no uses el mismo en 3 piezas seguidas. Siempre con un dato o un caso concreto del público.

| Tipo | Forma |
|---|---|
| Pregunta con respuesta | ¿Esta cuesta 5 o 500? |
| Error común | Guardas así tus <objetos> y se dañan |
| Dato inesperado | <Número> que contradice lo que se cree |
| Resultado primero | Así quedó; mira cómo |
| Reto | Encuentra la falsa en 3 segundos |
| Situación | Te falta uno para completar y nadie lo tiene |
| Comparación | Lo mismo, 10 veces más caro |

## Mezcla

Sin una regla del proyecto en `linea-grafica.md`: **reel como formato por defecto** (skill `disenar-videos`), y carrusel o imagen solo
cuando la pieza se guarda o se consulta (tabla, checklist, comparativa). Los reels siguen la misma regla de estructura.
