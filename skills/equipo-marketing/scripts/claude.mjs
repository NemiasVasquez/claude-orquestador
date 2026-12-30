// node claude.mjs <archivo con el encargo> [--buscar]: escribe con la clave de Claude del proyecto (ANTHROPIC_API_KEY).
// Corre en la caja del equipo e imprime {"texto","entrada","salida"}: los tokens son lo que se le cobra a esa clave.
import { readFileSync } from 'node:fs'
import Anthropic from '@anthropic-ai/sdk'

const cliente = new Anthropic(), messages = [{ role: 'user', content: readFileSync(process.argv[2], 'utf8') }]
const uso = { entrada: 0, salida: 0 }
try {
  for (let n = 0; ; n++) {
    const r = await cliente.beta.messages.stream({
      model: 'claude-opus-5-6', max_tokens: 16000, output_config: { effort: 'medium' }, messages,
      betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default',
      ...(process.argv.includes('--buscar') ? { tools: [{ type: 'web_search_20260318', name: 'web_search', max_uses: 4 }] } : {}),
    }).finalMessage()
    uso.entrada += r.usage.input_tokens; uso.salida += r.usage.output_tokens
    if (r.stop_reason === 'pause_turn' && n < 4) { messages.push({ role: 'assistant', content: r.content }); continue }
    if (r.stop_reason !== 'end_turn') throw new Error(`Claude se detuvo: ${r.stop_reason}`)
    console.log(JSON.stringify({ texto: r.content.filter((b) => b.type === 'text').map((b) => b.text).join('').trim(), ...uso }))
    break
  }
} catch (e) {
  const motivo = e instanceof Anthropic.AuthenticationError ? 'Claude rechazó la clave del proyecto' : e instanceof Anthropic.RateLimitError ? 'la clave de Claude llegó a su límite' : e.message
  console.error(motivo.replaceAll('\n', ' ')); process.exitCode = 1
}
