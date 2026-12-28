// Única salida a internet de los agentes en el servidor: solo estos dominios, solo HTTPS. Así una página maliciosa no los lleva
// a la base de datos, a otros servicios del servidor ni a los metadatos de la nube.
import http from 'node:http'
import net from 'node:net'

const PERMITIDOS = ['opencode.ai', 'models.dev', 'exa.ai']
http.createServer((_, r) => r.writeHead(403).end()).on('connect', (req, cliente, resto) => {
  const [host, puerto] = req.url.split(':')
  cliente.on('error', () => {})
  if (puerto !== '443' || !PERMITIDOS.some((d) => host === d || host.endsWith('.' + d))) { console.log('bloqueado', req.url); return cliente.end('HTTP/1.1 403 Forbidden\r\n\r\n') }
  const destino = net.connect(443, host, () => { cliente.write('HTTP/1.1 200 OK\r\n\r\n'); destino.write(resto); destino.pipe(cliente); cliente.pipe(destino) })
  destino.on('error', () => cliente.destroy()); cliente.on('close', () => destino.destroy())
}).listen(8888)
