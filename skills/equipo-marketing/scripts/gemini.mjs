// node gemini.mjs <archivo con el encargo>: respaldo del guionista y del revisor cuando OpenCode agota su cupo gratuito. Usa GEMINI_API_KEY.
import { readFileSync } from 'node:fs'

const contents = [{ parts: [{ text: readFileSync(process.argv[2], 'utf8') }] }]
let motivo
for (const m of ['gemini-3-flash-preview', 'gemini-flash-lite-latest']) {
  const j = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${m}:generateContent`, {
    method: 'POST', signal: AbortSignal.timeout(100000), headers: { 'x-goog-api-key': process.env.GEMINI_API_KEY ?? '', 'Content-Type': 'application/json' }, body: JSON.stringify({ contents }),
  }).then((r) => r.json()).catch((e) => ({ error: e }))
  const t = j.candidates?.[0]?.content?.parts?.filter((p) => !p.thought).map((p) => p.text ?? '').join('').trim()
  if (t) { console.log(t); process.exit(0) }
  motivo = `${m}: ${j.error?.message ?? 'respuesta vacía'}`
}
console.error(motivo.replaceAll('\n', ' ')); process.exit(1)
