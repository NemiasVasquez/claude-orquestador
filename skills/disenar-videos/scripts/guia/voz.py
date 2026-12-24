"""Voz en off con el tiempo de cada palabra. Uso: python voz.py voces.json carpeta
voces.json: {"voz": "es-PE-CamilaNeural", "ritmo": "-4%", "textos": ["..."]}
El texto se envía al servicio de voz de Microsoft Edge: nunca poner datos personales en la narración."""
import asyncio, hashlib, json, pathlib, sys
import edge_tts

pedido = json.load(open(sys.argv[1], encoding="utf8"))
carpeta = pathlib.Path(sys.argv[2]); carpeta.mkdir(parents=True, exist_ok=True)
turno = asyncio.Semaphore(4)

async def hablar(texto):
    clave = hashlib.sha1(f"{pedido['voz']}|{pedido['ritmo']}|{texto}".encode()).hexdigest()[:16]
    mp3, tiempos = carpeta / f"{clave}.mp3", carpeta / f"{clave}.json"
    if tiempos.exists():
        return
    async with turno:
        for intento in range(4):
            try:
                audio, palabras = bytearray(), []
                async for x in edge_tts.Communicate(texto, pedido["voz"], rate=pedido["ritmo"], boundary="WordBoundary").stream():
                    if x["type"] == "audio":
                        audio += x["data"]
                    else:
                        palabras.append([x["text"], round(x["offset"] / 1e7, 3), round((x["offset"] + x["duration"]) / 1e7, 3)])
                if not palabras:
                    raise RuntimeError("sin audio")
                mp3.write_bytes(audio)
                tiempos.write_text(json.dumps(palabras, ensure_ascii=False), encoding="utf8")
                return
            except Exception:
                if intento == 3:
                    raise
                await asyncio.sleep(2 * (intento + 1))

async def todo():
    await asyncio.gather(*(hablar(t) for t in dict.fromkeys(pedido["textos"])))

asyncio.run(todo())
