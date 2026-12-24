#!/usr/bin/env node
// Auditoría SEO/GEO/AEO de solo lectura. Uso: node auditar.mjs --base=https://sitio.com [--muestra=60] [--json=ruta]
// shortcut: de los sitemaps grandes solo revisa una muestra y corta a los 55 s; subir --muestra y LIMITE_MS para un rastreo completo.
import { writeFileSync } from 'node:fs'

const arg = (n, d) => process.argv.find((a) => a.startsWith(`--${n}=`))?.slice(n.length + 3) ?? d
const BASE = arg('base', '').replace(/\/+$/, '')
if (!/^https?:\/\//.test(BASE)) { console.error('Falta --base=https://sitio.com (con www si es el canónico)'); process.exit(2) }
const MUESTRA = Number(arg('muestra', 60))
const CONCURRENCIA = 6
const LIMITE_MS = 55_000
const inicio = Date.now()

async function pedir(url) {
  for (let intento = 0; ; intento++) {
    const t = Date.now()
    try {
      const r = await fetch(url, { redirect: 'manual', signal: AbortSignal.timeout(12_000), headers: { 'user-agent': 'AuditoriaSEO/1.0' } })
      return { status: r.status, ms: Date.now() - t, html: await r.text(), headers: r.headers }
    } catch (e) {
      if (intento) return { status: 0, ms: Date.now() - t, html: '', headers: new Headers(), error: String(e.cause?.code ?? e.name) }
    }
  }
}

async function enParalelo(items, fn) {
  const cola = items.map((x, i) => [x, i])
  const out = []
  await Promise.all(Array.from({ length: CONCURRENCIA }, async () => {
    while (cola.length && Date.now() - inicio < LIMITE_MS) {
      const [x, i] = cola.shift()
      out[i] = await fn(x)
    }
  }))
  return { resultados: out.filter(Boolean), pendientes: cola.length }
}

const decodificar = (s = '') => s.replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#x27;|&#39;/g, "'").trim()
const locs = (xml) => [...xml.matchAll(/<loc>\s*([^<]+?)\s*<\/loc>/g)].map((m) => decodificar(m[1]))
const meta = (html, n) => {
  const tag = html.match(new RegExp(`<meta[^>]+(?:name|property)="${n}"[^>]*>`, 'i'))?.[0]
  return tag && decodificar(tag.match(/content="([^"]*)"/i)?.[1])
}

function analizar(url, r) {
  const { html } = r
  const problemas = []
  const tipos = []
  for (const [, json] of html.matchAll(/<script[^>]+application\/ld\+json[^>]*>([\s\S]*?)<\/script>/g)) {
    try {
      const d = JSON.parse(json)
      for (const n of [d].flat()) for (const x of n['@graph'] ?? [n]) tipos.push([x['@type']].flat().join('+'))
    } catch { problemas.push('JSON-LD inválido') }
  }
  const titulo = decodificar(html.match(/<title[^>]*>([^<]*)<\/title>/i)?.[1])
  const descripcion = meta(html, 'description') ?? ''
  const canonica = html.match(/<link[^>]+rel="canonical"[^>]*>/i)?.[0].match(/href="([^"]*)"/)?.[1]
  const cuerpo = html.replace(/<(script|style|template|noscript|nav|header|footer|aside)\b[\s\S]*?<\/\1>/gi, ' ').replace(/<[^>]+>/g, ' ')
  const palabras = cuerpo.split(/\s+/).filter(Boolean).length
  const h1 = (html.match(/<h1\b/gi) ?? []).length
  const sinAlt = [...html.matchAll(/<img\b[^>]*>/gi)].filter((m) => !/\balt=/.test(m[0])).length
  const enlaces = new Set([...html.matchAll(/<a\b[^>]+href="(\/[^"#?]*)/g)].map((m) => m[1]))
  if (r.status !== 200) problemas.push(`HTTP ${r.status || r.error}`)
  else {
    if (/noindex/i.test(meta(html, 'robots') ?? '') || /noindex/i.test(r.headers.get('x-robots-tag') ?? '')) problemas.push('noindex en sitemap')
    if (!titulo) problemas.push('sin title')
    else if (titulo.length > 65) problemas.push('title > 65')
    if (!descripcion) problemas.push('sin description')
    else if (descripcion.length > 165 || descripcion.length < 70) problemas.push('description fuera de 70-165')
    if (!canonica) problemas.push('sin canonical')
    else if (canonica.replace(/\/$/, '') !== url.replace(/\/$/, '')) problemas.push('canonical distinta')
    if (h1 !== 1) problemas.push(`${h1} h1`)
    if (palabras < 120) problemas.push('menos de 120 palabras')
    if (sinAlt) problemas.push('img sin alt')
    if (!meta(html, 'og:image')) problemas.push('sin og:image')
    if (/nosnippet|max-snippet:\s*0/i.test(meta(html, 'robots') ?? '')) problemas.push('nosnippet: no puede salir en respuestas de IA')
    if (!tipos.length) problemas.push('sin JSON-LD')
    if (r.ms > 1500) problemas.push('respuesta > 1,5 s')
  }
  return { url, status: r.status, ms: r.ms, titulo, descripcion, palabras, h1, enlaces: enlaces.size, tipos: [...new Set(tipos)], problemas }
}

const [indice, ...fijos] = await Promise.all(['/sitemap.xml', '/robots.txt', '/llms.txt', '/pagina-que-no-existe-xyz'].map((p) => pedir(BASE + p)))
const avisos = []
if (indice.status !== 200) { console.error(`sitemap.xml: ${indice.status || indice.error}`); process.exit(1) }
if (fijos[0].status !== 200) avisos.push(`robots.txt: ${fijos[0].status}`)
if (fijos[1].status !== 200) avisos.push('sin llms.txt (opcional: Google no lo usa)')
if (fijos[2].status !== 404) avisos.push(`una URL inexistente responde ${fijos[2].status} en vez de 404`)

// Buscadores y asistentes que citan. GPTBot, Google-Extended y CCBot son de entrenamiento: bloquearlos es decisión del dueño.
const CITAN = ['Googlebot', 'Bingbot', 'OAI-SearchBot', 'Claude-SearchBot', 'PerplexityBot']
function bloqueado(robots, bot) {
  const grupos = []
  let abierto = false
  for (const linea of robots.split(/\r?\n/)) {
    const [, k, v] = linea.replace(/#.*/, '').match(/^\s*([\w-]+)\s*:\s*(.*?)\s*$/) ?? []
    if (/^user-agent$/i.test(k)) { if (!abierto) grupos.push({ bots: [], reglas: [] }); grupos.at(-1).bots.push(v.toLowerCase()); abierto = true }
    else if (/^(dis)?allow$/i.test(k) && grupos.length) { grupos.at(-1).reglas.push([k.toLowerCase(), v]); abierto = false }
  }
  const suyos = grupos.filter((g) => g.bots.includes(bot.toLowerCase()))
  const reglas = (suyos.length ? suyos : grupos.filter((g) => g.bots.includes('*'))).flatMap((g) => g.reglas)
  return reglas.some(([k, v]) => k === 'disallow' && v === '/') && !reglas.some(([k, v]) => k === 'allow' && v === '/')
}
if (fijos[0].status === 200) for (const b of CITAN) if (bloqueado(fijos[0].html, b)) avisos.push(`robots.txt bloquea a ${b}`)

const hijos = /<sitemapindex/i.test(indice.html) ? locs(indice.html) : [`${BASE}/sitemap.xml`]
const { resultados: mapas } = await enParalelo(hijos, async (u) => ({ u, urls: locs((await pedir(u)).html) }))
const urls = []
for (const { u, urls: l } of mapas) {
  console.log(`${u.replace(BASE, '')}: ${l.length} URLs`)
  if (!l.length) avisos.push(`${u}: vacío o con error`)
  const paso = Math.max(1, Math.ceil(l.length / MUESTRA))
  urls.push(...l.filter((_, i) => i % paso === 0))
}
const unicas = [...new Set(urls)]
const { resultados, pendientes } = await enParalelo(unicas, async (u) => analizar(u, await pedir(u)))

for (const campo of ['titulo', 'descripcion']) {
  const grupos = Map.groupBy(resultados.filter((r) => r.status === 200 && r[campo]), (r) => r[campo])
  for (const g of grupos.values()) if (g.length > 1) g.forEach((r) => r.problemas.push(`${campo} duplicado`))
}
const porProblema = Map.groupBy(resultados.flatMap((r) => r.problemas.map((p) => [p, r.url])), ([p]) => p)
console.log(`\nRevisadas ${resultados.length} de ${unicas.length} (${Math.round((Date.now() - inicio) / 1000)} s)`)
if (pendientes) console.log(`INCOMPLETO: ${pendientes} URLs sin revisar por el límite de tiempo`)
avisos.forEach((a) => console.log(`AVISO: ${a}`))
for (const [p, l] of [...porProblema].sort((a, b) => b[1].length - a[1].length)) {
  console.log(`\n${p}: ${l.length}`)
  l.slice(0, 6).forEach(([, u]) => console.log(`  ${u.replace(BASE, '') || '/'}`))
}
const json = arg('json')
if (json) writeFileSync(json, JSON.stringify(resultados, null, 1))
