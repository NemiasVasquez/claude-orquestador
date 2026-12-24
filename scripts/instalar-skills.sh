#!/usr/bin/env bash
# Copia cada skill de skills/<nombre>/ a ~/.claude/skills/<nombre>/ para que Claude Code la descubra.
# Solo reemplaza carpetas que instaló él mismo (marca .origen-orquestador) y que nadie editó desde entonces. Si la copia
# instalada tiene cambios propios, la deja y avisa: esos cambios van primero al repo. Se puede correr varias veces.
#
#   bash ~/.claude/skills/orquestar-agentes/scripts/instalar-skills.sh [--forzar]
set -u
DIR_SKILL=$(cd "$(dirname "$0")/.." && pwd)
DESTINO=$HOME/.claude/skills
MARCA=.origen-orquestador
FORZAR=${1:-}
# Huella del contenido, sin la marca ni cachés de Python.
huella() { (cd "$1" && find . -type f ! -name "$MARCA" ! -path '*/__pycache__/*' -print0 | LC_ALL=C sort -z | xargs -0 cat | cksum); }
mkdir -p "$DESTINO"
n=0
for src in "$DIR_SKILL"/skills/*/; do
  [ -f "$src/SKILL.md" ] || continue
  nombre=$(basename "$src")
  dst=$DESTINO/$nombre
  if [ -e "$dst" ] && [ ! -f "$dst/$MARCA" ]; then
    echo "OMITIDA $nombre: ya existe $dst y no la instaló el orquestador (renómbrala o bórrala)."
    continue
  fi
  if [ -e "$dst" ] && [ "$FORZAR" != --forzar ]; then
    antes=$(sed -n 2p "$dst/$MARCA")
    # Las instalaciones antiguas no guardaban huella: ahí solo se reemplaza lo que ya es igual al repo.
    if [ "$(huella "$dst")" != "${antes:-$(huella "$src")}" ]; then
      echo "OMITIDA $nombre: $dst difiere de lo que instaló el orquestador. Compáralo (diff -r); pasa lo propio a skills/$nombre y usa --forzar."
      continue
    fi
  fi
  # Al día: no se toca (actualizar.sh corre esto en cada sesión).
  if [ -e "$dst" ] && [ "$(huella "$dst")" = "$(huella "$src")" ] && [ -n "$(sed -n 2p "$dst/$MARCA")" ]; then continue; fi
  rm -rf "$dst"
  cp -r "$src" "$dst"
  rm -rf "$dst/scripts/__pycache__"
  printf '%s\n%s\n' "$DIR_SKILL/skills/$nombre" "$(huella "$dst")" > "$dst/$MARCA"
  echo "Instalada: $nombre"
  n=$((n + 1))
done
if [ $n -gt 0 ]; then echo "$n skill(s) instaladas en $DESTINO."; else echo "Skills del equipo al día."; fi
