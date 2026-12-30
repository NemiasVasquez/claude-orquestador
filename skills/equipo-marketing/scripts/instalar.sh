#!/usr/bin/env bash
# Prepara el turno de noche de un proyecto en su servidor. Se puede repetir; cada noche corre solo, justo antes del turno.
#   bash instalar.sh <equipo.json del proyecto>              deja todo listo y programado
#   bash instalar.sh <equipo.json del proyecto> --saludar    además escribe en el grupo de Telegram designado
# Va dentro de una función: el git pull puede cambiar este archivo mientras corre.
set -euo pipefail
principal() {
  local cfg aqui base=$HOME/equipo-marketing campos proyecto repo aprobacion config secretos marca marcas imagen con_secretos
  cfg=$(realpath "${1:?Uso: instalar.sh <equipo.json> [--saludar]}")
  aqui=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)
  git -C "$aqui" pull -q --ff-only || echo "Aviso: no se pudo actualizar el orquestador; sigo con la versión actual."
  # Lee la configuración ya comprobada.
  campos=$(cd "$aqui" && node --input-type=module -e '
    import { homedir } from "node:os"
    import { leerConfig } from "./config.mjs"
    const c = leerConfig(process.argv[1])
    console.log([c.proyecto, c.repo, c.telegram.aprobacion, c.publicador.config.replace(/^~/, homedir())].join("\n"))
    console.log(c.secretos.map((s) => "\x27" + s.replaceAll("\x27", "\x27\\\x27\x27") + "\x27").join(" "))' "$cfg")
  { read -r proyecto; read -r repo; read -r aprobacion; read -r config; read -r secretos; } <<<"$campos"
  mkdir -p "$base/proyectos/$proyecto"

  # Sin provenance: lleva la fecha y cambiaría el identificador de la imagen en cada construcción.
  docker build -q --provenance=false -t equipo-marketing "$aqui" >/dev/null
  docker network inspect equipo-agentes >/dev/null 2>&1 || docker network create --internal -o com.docker.network.bridge.gateway_mode_ipv4=isolated equipo-agentes >/dev/null
  # Solo se rehace si cambió la imagen: otro proyecto puede estar en pleno turno.
  imagen=$(docker image inspect -f '{{.Id}}' equipo-marketing)
  if [ "$(docker inspect -f '{{.State.Running}} {{.Image}}' equipo-salida 2>/dev/null)" != "true $imagen" ]; then
    docker rm -f equipo-salida >/dev/null 2>&1 || true
    docker run -d --name equipo-salida --restart unless-stopped --memory 256m --cap-drop ALL --security-opt no-new-privileges --user pwuser \
      --log-opt max-size=1m equipo-marketing node /salida.mjs >/dev/null
    docker network connect equipo-agentes equipo-salida
  fi

  # Sin un grupo válido no se programa nada: nadie podría aprobar.
  eval "con_secretos=($secretos)"
  (cd "$repo" && "${con_secretos[@]}" python3 "$aqui/equipo.py" "$cfg" grupo ${2:+"$2"})

  # Los proyectos comparten el candado: sus turnos hacen fila en vez de pelear por la memoria del servidor.
  marca="# equipo de marketing: $proyecto"
  marcas="# equipo de marketing: marcas del panel"
  { crontab -l 2>/dev/null | grep -v -e "$marca\$" -e "$marcas\$" || true
    # Las marcas creadas en el panel del publicador no necesitan instalarse: marcas.mjs las lee de ahí.
    echo "*/15 * * * * $(command -v node) $aqui/marcas.mjs $config >>$base/marcas.log 2>&1 $marcas"
    # toca.mjs dice si es la hora (la del panel del publicador o la de equipo.json) y si el proyecto está activo.
    echo "*/15 * * * * $(command -v node) $aqui/toca.mjs $cfg >/dev/null 2>&1 && flock -w 14400 $base/turno.lock sh -c 'bash $aqui/instalar.sh $cfg >$base/proyectos/$proyecto/preparacion.log 2>&1; $(command -v node) $aqui/turno.mjs $cfg >/dev/null 2>&1' $marca"
    if [ "$aprobacion" = escucha ]; then
      echo "* * * * * cd $repo && flock -n $base/proyectos/$proyecto/escucha.lock $secretos python3 $aqui/equipo.py $cfg escuchar >$base/proyectos/$proyecto/escucha.log 2>&1 $marca"
    fi; } | crontab -
  echo "Listo: $proyecto. Registro: $base/proyectos/$proyecto/turno.log"
}
principal "$@"; exit
