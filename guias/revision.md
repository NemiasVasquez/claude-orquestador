# Revisión profesional de un cambio

Busca lo que rompería algo, no lo que escribirías distinto. Un hallazgo vale si puedes decir **qué entrada o situación** lo hace fallar.

## Qué mirar, en este orden

1. **Hace lo que pide la tarea:** cada criterio de aceptación, los casos vacíos, nulos, repetidos y extremos, y los errores de red o de disco.
2. **Seguridad:** entrada sin validar, permisos que faltan, consultas o comandos armados con texto ajeno, datos personales o claves en registros o respuestas.
3. **Datos:** pérdida o duplicado si falla a la mitad o se ejecuta dos veces; migraciones que borran; dinero con decimales flotantes.
4. **Lo que ya funcionaba:** quién más usa lo que cambió, contratos y textos que otros leen.
5. **Bajo carga:** consultas dentro de bucles, listas sin límite, esperas sin plazo, dos procesos a la vez.
6. **Pruebas:** la lógica nueva tiene una que fallaría si se rompe. No se borró ni se debilitó ninguna.
7. **De más:** código, opciones o dependencias que nadie pidió, o que ya existían en el repo.

## Formato de la respuesta

Una línea por hallazgo, los graves primero, y al final el veredicto. Nada de elogios ni resumen.

```
BLOQUEA archivo:línea — qué está mal — situación concreta en que falla — arreglo
MEJORA archivo:línea — qué — por qué importa
VEREDICTO: APROBADO
```

- `BLOQUEA`: error real, riesgo de seguridad, pérdida de datos o criterio sin cumplir. Con uno solo, el veredicto es `VEREDICTO: CAMBIOS`.
- `MEJORA`: no impide integrar. Máximo 5.
- Si no estás seguro, escribe `(sin confirmar)` y qué habría que comprobar.

## Qué hace Claude con esto

Comprueba cada `BLOQUEA` en el código antes de devolverlo al agente: los revisores se equivocan. Lo delicado (dinero, sesión, permisos,
datos personales, migraciones) lo lee Claude entero aunque el veredicto sea `APROBADO`.
