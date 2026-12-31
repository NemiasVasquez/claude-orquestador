"""Segundo real de cada palabra de la locución: python tiempos.py <salida>/<id>/voz tiempos.json
Escucha cada mp3 (faster-whisper), corrige los subtítulos del motor y guarda los tiempos que usa el guion para animar."""
import difflib, json, re, sys
from pathlib import Path

from faster_whisper import WhisperModel

n = lambda s: re.sub(r"[^a-záéíóúñü0-9]", "", s.lower())
modelo, todo = WhisperModel("small", device="cpu", compute_type="int8"), {}
for f in sorted(Path(sys.argv[1]).glob("*.json")):
    ps = json.loads(f.read_text(encoding="utf8"))
    texto = " ".join(p[0] for p in ps)
    segs, _ = modelo.transcribe(str(f.with_suffix(".mp3")), language="es", word_timestamps=True, initial_prompt=texto)
    oido = [w for s in segs for w in s.words]
    for b in difflib.SequenceMatcher(None, [n(p[0]) for p in ps], [n(w.word) for w in oido]).get_matching_blocks():
        for k in range(b.size):
            ps[b.a + k][1:] = [round(float(oido[b.b + k].start), 2), round(float(oido[b.b + k].end), 2)]
    iguales = sum(n(p[0]) in {n(w.word) for w in oido} for p in ps)
    print(f"{iguales}/{len(ps)}", " ".join(w.word.strip() for w in oido))
    f.write_text(json.dumps(ps, ensure_ascii=False), encoding="utf8")
    todo[texto] = ps
Path(sys.argv[2]).write_text(json.dumps(todo, ensure_ascii=False, indent=1), encoding="utf8")
