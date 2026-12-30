# Caja del equipo de marketing en el servidor: aquí corren los agentes (sin secretos ni archivos del servidor) y el motor de video.
# La construye instalar.sh. Playwright va en /motor, con la misma versión de la imagen: los proyectos no necesitan tenerlo.
FROM mcr.microsoft.com/playwright:v1.63.0-noble
RUN apt-get update && apt-get install -y --no-install-recommends ffmpeg python3-pil python3-numpy python3-soundfile && rm -rf /var/lib/apt/lists/* && npm i -g opencode-ai@1.19.6 && npm i --prefix /motor playwright@1.63.0 @anthropic-ai/sdk@1.25.0 @fontsource/archivo-narrow@6.0.2 @fontsource/poppins@6.0.0 @fontsource/nunito@6.0.2
COPY salida.mjs /salida.mjs
COPY claude.mjs /motor/claude.mjs
# Los agentes salen a internet por salida.mjs.
ENV PYTHON=python3 OPENCODE_ENABLE_EXA=1
