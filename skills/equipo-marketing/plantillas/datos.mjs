// Datos reales de esta noche: cámbialo por una consulta de solo lectura a tu base o API. Corre sin secretos en el servidor.
// Imprime un JSON. «valor» es el precio (omítelo si no aplica) e «imagen» una URL pública (webp, png o jpg).
const elementos = [
  { nombre: 'Primer producto', valor: 77.34, imagen: 'https://midominio.com/a.webp' },
  { nombre: 'Segundo producto', valor: 12.5, imagen: 'https://midominio.com/b.webp' }
]
console.log(JSON.stringify({
  coleccion: { nombre: 'Novedades', tema: 'de qué trata, para buscar tendencias', url: 'https://midominio.com/novedades', hashtags: '#Novedades' },
  elementos,
  resumen: ['Líneas que quieras ver en Telegram: visitas, registros, ventas.']
  // Cualquier otro campo llega al guionista como dato.
}))
