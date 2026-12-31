#!/usr/bin/env bash
# Comprueba el orquestador entero. Es lo mismo que corre GitHub en cada PR.
#   verificar.sh              sintaxis, estructura de las skills y enlaces
#   verificar.sh --completo   además, el motor de reels (desde un proyecto con playwright, y con ffmpeg)
DIR=$(cd "$(dirname "$0")/.." && pwd); AQUI=$PWD; falla=0
cd "$DIR" || exit 2
paso() { local n=$1; shift; if salida=$("$@" 2>&1); then echo "ok     $n"; else echo "FALLA  $n"; sed 's/^/       /' <<<"$salida" | tail -20; falla=1; fi; }
bash_ok() { local f; for f in instalar.sh scripts/*.sh agentes/*.sh skills/*/scripts/*.sh; do bash -n "$f" || return 1; done; }
node_ok() { local f; while IFS= read -r f; do node --check "$f" || return 1; done < <(git ls-files --cached --others --exclude-standard '*.js' '*.mjs'); }
python_ok() { local f; while IFS= read -r f; do "$PY" -I -c 'import ast,sys; ast.parse(open(sys.argv[1], encoding="utf-8").read())' "$f" || return 1; done < <(git ls-files --cached --others --exclude-standard '*.py'); }
adaptadores_ok() {
  local f; for f in agentes/*.sh; do
    ( source "$f"
      for v in INSTALAR LOGIN FUERTE; do [ -n "${!v}" ] || { echo "$f: falta $v"; exit 1; }; done
      for fn in agente_lanzar agente_reintentar agente_modelos; do declare -F "$fn" >/dev/null || { echo "$f: falta $fn"; exit 1; }; done ) || return 1
  done; }
vigilante_ok() {  # un aviso real corta al agente; un texto que solo lo cita, no
  local t; t=$(mktemp); eval "$(sed -n '/^bloqueo_conocido()/,/^}/p' scripts/comun.sh)"
  echo '{"type":"tool_use","part":{"output":"si da quota reached, reintenta"}}' > "$t"
  [ -z "$(bloqueo_conocido "$t")" ] || { echo "corta por una cita"; rm -f "$t"; return 1; }
  echo '{"type":"error","error":{"message":"Quota exceeded"}}' >> "$t"
  [ -n "$(bloqueo_conocido "$t")" ] || { echo "no ve el aviso real"; rm -f "$t"; return 1; }
  rm -f "$t"
}
paso "Sintaxis bash" bash_ok
paso "Vigilante de cuota" vigilante_ok
paso "Sintaxis Node" node_ok
PY=$(command -v python3 || command -v python); if [ -n "$PY" ] && "$PY" -c '' 2>/dev/null; then paso "Sintaxis Python" python_ok; else echo "omitido Sintaxis Python (no hay python)"; fi
paso "Adaptadores de agentes" adaptadores_ok
paso "Skills: frontmatter, enlaces y rutas" node scripts/verificar-skills.js
paso "Motor de reels: cortes de voz" node --test skills/disenar-videos/scripts/reel/cortar.test.mjs
paso "Motor de reels: tramos quietos y destellos" node --test skills/disenar-videos/scripts/reel/ritmo.test.mjs
paso "Motor de reels: revisión final" node --test skills/disenar-videos/scripts/reel/revisar.test.mjs
paso "Motor de reels: tono de la voz" node --test skills/disenar-videos/scripts/reel/tono.test.mjs
paso "Motor de reels: cuenta de Google" node skills/disenar-videos/scripts/reel/cuenta-google.test.mjs
paso "Equipo de marketing: plantillas" node --test skills/equipo-marketing/scripts/plantillas.test.mjs
paso "Equipo de marketing: tomas e historias" node --test skills/equipo-marketing/scripts/tomas.test.mjs skills/equipo-marketing/scripts/historia.test.mjs
if [ -n "$PY" ]; then
  paso "Enlaces con UTM" "$PY" scripts/utm_test.py
  paso "Equipo de marketing: aprobación" "$PY" skills/equipo-marketing/scripts/equipo_test.py
  paso "Biblioteca externa" "$PY" skills/disenar-videos/scripts/biblioteca_test.py
fi
if [ "${1:-}" = --completo ]; then cd "$AQUI" && paso "Motor de reels" node "$DIR/skills/disenar-videos/scripts/reel/probar.mjs"; fi
[ $falla = 0 ] && echo "Todo en orden."
exit $falla
