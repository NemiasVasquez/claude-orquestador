"""Monta la grabación de guia.mjs: python montar.py <carpeta> [--musica pista.mp3] [--foto s1,s2,...]
Salen <id>.mp4 (1080p, 30 fps, capítulos y voz a -16 LUFS), <id>.srt y capitulos.txt."""
import bisect, json, os, pathlib, re, subprocess, sys
from concurrent.futures import ProcessPoolExecutor
from functools import lru_cache
import cv2
import numpy as np
from PIL import Image, ImageDraw, ImageFont

W, H, FPS = 1920, 1080, 30
VX, VY, VW, VH = 160, 52, 1600, 900  # ventana de la app; debajo van los subtítulos
RADIO, FUNDIDO = 18, 0.4
ENTRADA, SALIDA = 1.2, 3.0  # la música sola, antes y después de la voz
D = pathlib.Path(sys.argv[1])
L = json.load(open(D / "linea.json", encoding="utf8"))
M = L["marca"]
rgb = lambda h: tuple(int(h[i:i + 2], 16) for i in (1, 3, 5))
bgr = lambda h: rgb(h)[::-1]
suave = lambda k: k * k * (3 - 2 * k)
frena = lambda k: 1 - (1 - k) ** 3
cv2.setNumThreads(1)

@lru_cache(None)
def fuente(tam, peso):
    ttf = D / "marca.ttf"
    if not ttf.exists():
        from fontTools.ttLib import TTFont
        f = TTFont(M["fuente"]); f.flavor = None; f.save(ttf)
    f = ImageFont.truetype(str(ttf), tam)
    try: f.set_variation_by_axes([peso])
    except OSError: pass  # fuente estática: un solo peso
    return f

@lru_cache(12)
def leer(ruta):
    return cv2.imdecode(np.fromfile(ruta, np.uint8), cv2.IMREAD_COLOR)

# --- Nada se encima: un resaltado acaba cuando empieza otro, cuando hay un clic o cuando cambia lo que enmarca
def cambia(a, b, caja):
    A, B = leer(a), leer(b); e = A.shape[1] / L["vista"]["width"]
    x, y, w, h = [max(0, int(n * e)) for n in caja]
    return cv2.absdiff(A[y:y + h:4, x:x + w:4], B[y:y + h:4, x:x + w:4]).mean() > 6

def ordenar(s):
    ev = s["eventos"]; marcos = [e for e in ev if e["e"] == "marco"]; fotos = [e for e in ev if e["e"] == "img"]
    for i, m in enumerate(marcos):
        fin = min([m["t"] + m["dur"], s["fin"]] + [x["t"] for x in marcos[i + 1:i + 2]] + [x["t"] for x in ev if x["e"] == "clic" and x["t"] > m["t"]])
        vista = [f for f in fotos if f["t"] <= m["t"]][-1]["img"]
        for f in fotos:
            if m["t"] < f["t"] < fin and cambia(vista, f["img"], m["caja"]): fin = f["t"]; break
        m["dur"] = fin - m["t"]
    s["eventos"] = [e for e in ev if e["e"] != "marco" or e["dur"] >= 0.6]

# --- Subtítulos: frases cortas, con el tiempo real de sus palabras
def subtitulos():
    salida = []
    for v in L["voces"]:
        trozos, actual = [], ""
        for parte in re.findall(r"[^.,;:?!]+[.,;:?!]*\s*", v["texto"]):
            if actual and len(actual) + len(parte) > 78:
                trozos.append(actual); actual = ""
            actual += parte
            if re.search(r"[.?!]\s*$", parte) and len(actual) > 28:
                trozos.append(actual); actual = ""
        if actual: trozos.append(actual)
        cuentas = [len(re.findall(r"\w+", x)) for x in trozos]
        n, total, i = len(v["palabras"]), sum(cuentas), 0
        limites = []
        for c in cuentas:
            limites.append(v["palabras"][min(n - 1, round(i * n / total))][1]); i += c
        limites.append(v["dur"] + 0.3)
        salida += [(v["ini"] + limites[j], v["ini"] + limites[j + 1], x.strip()) for j, x in enumerate(trozos)]
    return salida

SUBS = subtitulos()

def partir(texto, f, ancho):
    if f.getlength(texto) <= ancho: return [texto]
    p = texto.split()
    corte = min(range(1, len(p)), key=lambda i: abs(f.getlength(" ".join(p[:i])) - f.getlength(" ".join(p[i:]))))
    return [" ".join(p[:corte]), " ".join(p[corte:])]

@lru_cache(8)
def rotulo(texto, oscura):
    f = fuente(33, 600)
    im = Image.new("RGBA", (W, 110)); d = ImageDraw.Draw(im)
    lineas = partir(texto, f, 1500)
    for i, x in enumerate(lineas):
        d.text((W / 2, 55 + (i - (len(lineas) - 1) / 2) * 43), x, font=f, fill=("#ffffff" if oscura else M["texto"]), anchor="mm")
    return np.array(im)[:, :, [2, 1, 0, 3]].astype(np.float32)

def pegar(lienzo, capa, x, y, op=1.0):
    h, w = capa.shape[:2]
    x0, y0, x1, y1 = max(0, x), max(0, y), min(W, x + w), min(H, y + h)
    if x0 >= x1 or y0 >= y1: return
    c = capa[y0 - y:y1 - y, x0 - x:x1 - x]
    a = c[:, :, 3:] / 255 * op
    z = lienzo[y0:y1, x0:x1]
    z[:] = z * (1 - a) + c[:, :, :3] * a

@lru_cache(None)
def flecha():
    k = 8
    im = Image.new("RGBA", (44 * k, 52 * k)); d = ImageDraw.Draw(im)
    p = [(4, 3), (4, 37), (12.5, 29.5), (18.2, 43), (24.6, 40.2), (19, 27), (30.5, 26.5)]
    p = [(x * k, y * k) for x, y in p]
    d.line(p + p[:2], fill="#ffffff", width=6 * k, joint="curve")
    d.polygon(p, fill="#16201b")
    return np.array(im.resize((44, 52), Image.LANCZOS))[:, :, [2, 1, 0, 3]].astype(np.float32)

@lru_cache(None)
def fondo(capitulo):
    im = Image.new("RGB", (W, H), M["lienzo"]); d = ImageDraw.Draw(im)
    if capitulo:
        d.rounded_rectangle((VX, 24, VX + 7, 42), 3, fill=M["acento"])
        d.text((VX + 20, 33), capitulo, font=fuente(23, 650), fill=M["primario"], anchor="lm")
    a = np.array(im)[:, :, ::-1].copy()
    s = np.zeros((H, W), np.float32)
    cv2.rectangle(s, (VX + 4, VY + 14), (VX + VW - 4, VY + VH + 8), 1.0, -1)
    s = cv2.GaussianBlur(s, (0, 0), 16)[:, :, None] * 0.2
    return (a * (1 - s)).astype(np.uint8)

@lru_cache(None)
def esquinas():
    k = 4
    im = Image.new("L", (VW * k, VH * k)); ImageDraw.Draw(im).rounded_rectangle((0, 0, VW * k - 1, VH * k - 1), RADIO * k, fill=255)
    return np.array(im.resize((VW, VH), Image.LANCZOS)).astype(np.float32)[:, :, None] / 255

def redondear(v, detras):
    v, m, r = v.copy(), esquinas(), RADIO + 1
    for z in ((slice(0, r), slice(0, r)), (slice(0, r), slice(-r, None)), (slice(-r, None), slice(0, r)), (slice(-r, None), slice(-r, None))):
        v[z] = detras[z] * (1 - m[z]) + v[z] * m[z]
    return v

@lru_cache(6)
def mascaras(caja):
    """Interior y borde del marco, solo en su zona."""
    x0, y0, x1, y1 = max(0, caja[0] - 4), max(0, caja[1] - 4), min(VW, caja[2] + 5), min(VH, caja[3] + 5)
    if x0 >= x1 or y0 >= y1: return None
    r = [caja[0] - x0, caja[1] - y0, caja[2] - x0, caja[3] - y0]
    dentro, borde = Image.new("L", (x1 - x0, y1 - y0)), Image.new("L", (x1 - x0, y1 - y0))
    ImageDraw.Draw(dentro).rounded_rectangle(r, 16, fill=255); ImageDraw.Draw(borde).rounded_rectangle(r, 16, outline=255, width=5)
    f = lambda m: np.array(m)[:, :, None].astype(np.float32) / 255
    return (slice(y0, y1), slice(x0, x1)), f(dentro), f(borde)

def marco(v, caja, op):
    r = cv2.convertScaleAbs(v, alpha=1 - 0.42 * op)
    if m := mascaras(caja):
        z, dentro, borde = m
        x = r[z] * (1 - dentro) + v[z] * dentro
        r[z] = x * (1 - borde * op) + np.array(bgr(M["acento"]), np.float32) * borde * op
    return r

def ultimo(ev, t):
    i = bisect.bisect_right([e["t"] for e in ev], t) - 1
    return i

def imagen(ev, t):
    return leer(ev[max(0, ultimo(ev, t))]["img"])  # corte directo: un fundido encima los textos de las dos pantallas

def interpola(ev, t, defecto, curva):
    i = ultimo(ev, t)
    if i < 0: return ev[0]["de"] if ev else defecto
    e = ev[i]; k = curva(min(1, (t - e["t"]) / e["dur"]))
    return [a + (b - a) * k for a, b in zip(e["de"], e["a"])]

REPOSO = 1.8
def cursor_visible(ev, t):
    """El cursor se desvanece en reposo para no tapar el texto."""
    if not ev["cursor"]: return 0
    pasados = [e for e in ev["cursor"] + ev["clic"] if e["t"] <= t]
    if not pasados: return 0
    quieto_desde = max(e["t"] + e.get("dur", 0.4) for e in pasados)
    mov = [e for e in ev["cursor"] if e["t"] <= t][-1]
    return min(1, max(0, 1 - (t - quieto_desde - REPOSO) / 0.3)) if t >= mov["t"] + mov["dur"] else min(1, (t - mov["t"]) / 0.12)

def escena(s, t):
    if "ev" not in s:
        s["ev"] = {n: [e for e in s["eventos"] if e["e"] == n] for n in ("img", "camara", "cursor", "clic", "marco")}
    ev = s["ev"]; im = imagen(ev["img"], t)
    if s["tipo"] == "lamina": return im.copy()
    vw, vh = L["vista"]["width"], L["vista"]["height"]
    cam = interpola(ev["camara"], t, [0, 0, vw, vh], suave)
    esc = im.shape[1] / vw
    x, y, w, h = [round(v * esc) for v in cam]
    # Un marco atenúa el resto en coordenadas de la página, así sigue a la cámara.
    v = cv2.resize(im[y:y + h, x:x + w], (VW, VH), interpolation=cv2.INTER_AREA if w > VW else cv2.INTER_CUBIC)
    k = VW / cam[2]
    en = lambda px, py: ((px - cam[0]) * k, (py - cam[1]) * k)
    for e in ev["marco"]:
        op = min(1, (t - e["t"]) / 0.3, (e["t"] + e["dur"] - t) / 0.3)
        if op <= 0: continue
        cx, cy, cw, ch = e["caja"]; q = 8
        v = marco(v, tuple(round(n) for n in (*en(cx - q, cy - q), *en(cx + cw + q, cy + ch + q))), op)
    lienzo = fondo(s.get("capitulo")).copy()
    lienzo[VY:VY + VH, VX:VX + VW] = redondear(v, lienzo[VY:VY + VH, VX:VX + VW])
    visto = cursor_visible(ev, t)
    if visto > 0:
        cx, cy = en(*interpola(ev["cursor"], t, None, frena)); cx, cy = cx + VX, cy + VY
        for e in ev["clic"]:
            q = (t - e["t"]) / 0.5
            if 0 <= q < 1:
                capa = lienzo.copy(); cv2.circle(capa, (int(cx), int(cy)), int(12 + 46 * frena(q)), bgr(M["acento"]), -1, cv2.LINE_AA)
                cv2.addWeighted(capa, 0.5 * (1 - q), lienzo, 1 - 0.5 * (1 - q), 0, lienzo)
        if VX - 5 < cx < VX + VW and VY - 5 < cy < VY + VH: pegar(lienzo, flecha(), int(cx) - 4, int(cy) - 3, visto)
    return lienzo

for s in L["escenas"]: ordenar(s)
INICIOS = [s["ini"] for s in L["escenas"]]
def quieto(s, t0, t):
    """¿Se ve igual en t que en t0? Nada empieza ni está en curso entre ambos."""
    if t < s["ini"] + FUNDIDO + 0.05 or t0 < s["ini"]: return False
    for e in s["eventos"]:
        fin = e["t"] + (e["dur"] if "dur" in e else 0.55)
        if e["t"] <= t and fin + 0.04 >= t0: return False
        if e["e"] in ("cursor", "clic") and e["t"] <= t:  # el cursor se está desvaneciendo
            r = e["t"] + e.get("dur", 0.4) + REPOSO
            if r - 0.04 <= t and r + 0.38 >= t0: return False
    return True

previo = {}
def base(t):
    i = max(0, bisect.bisect_right(INICIOS, t) - 1); s = L["escenas"][i]
    sub = next(((a, x) for a, b, x in SUBS if a <= t < b), None)
    entra = min(1, (t - sub[0]) / 0.12) if sub else 1
    clave = (i, sub)
    if previo.get("clave") == clave and previo["entra"] == entra == 1 and quieto(s, previo["t"], t):
        previo["t"] = t
        return previo["c"]
    c = escena(s, t); k = (t - s["ini"]) / FUNDIDO
    if i and k < 1:
        antes = escena(L["escenas"][i - 1], s["ini"])
        if cv2.absdiff(antes[::8, ::8], c[::8, ::8]).mean() < 3: c = cv2.addWeighted(antes, 1 - k, c, k, 0)
        else:  # pantallas distintas: pasa por un color liso, sin encimar textos
            liso = np.full_like(c, bgr(M["primario"] if s.get("oscura") else M["lienzo"]))
            c = cv2.addWeighted(antes, 1 - 2 * k, liso, 2 * k, 0) if k < 0.5 else cv2.addWeighted(liso, 2 - 2 * k, c, 2 * k - 1, 0)
    if sub: pegar(c, rotulo(sub[1], s.get("oscura", False)), 0, 957, entra)
    previo.update(clave=clave, entra=entra, t=t, c=c)
    return c

def cuadro(t):
    c = base(t).copy()
    cv2.rectangle(c, (0, H - 7), (int(W * t / L["dur"]), H), bgr(M["acento"]), -1)
    return c

def tramo(n, a, b):
    sal = D / f"tramo{n}.mp4"
    p = subprocess.Popen(["ffmpeg", "-y", "-v", "error", "-f", "rawvideo", "-pix_fmt", "bgr24", "-s", f"{W}x{H}", "-r", str(FPS), "-i", "-",
        "-vf", "scale=out_color_matrix=bt709:out_range=tv", "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709",
        "-c:v", "libx264", "-preset", "fast", "-crf", "19", "-pix_fmt", "yuv420p", "-threads", "2", "-g", "60", str(sal)], stdin=subprocess.PIPE)
    for f in range(a, b): p.stdin.write(cuadro(min(max(0, f / FPS - ENTRADA), L["dur"] - 0.04)).tobytes())
    p.stdin.close()
    if p.wait(): raise RuntimeError("ffmpeg")
    return sal

def audio():
    sr = 48000; pista = np.zeros(int((L["dur"] + 1) * sr), np.float32)
    for v in L["voces"]:
        x = np.frombuffer(subprocess.run(["ffmpeg", "-v", "error", "-i", v["mp3"], "-ac", "1", "-ar", str(sr), "-f", "f32le", "-"], capture_output=True, check=True).stdout, np.float32)
        i = int(v["ini"] * sr); x = x[:len(pista) - i]; pista[i:i + len(x)] += x
    pista.tofile(D / "voz.f32")

def mezclar(musica):
    """Voz a -16 LUFS; la música la acompaña 18 dB por debajo y sube solo cuando nadie habla."""
    sr = 48000; largo = int((L["dur"] + ENTRADA + SALIDA) * sr)
    pcm = lambda *a: np.frombuffer(subprocess.run(["ffmpeg", "-v", "error", *a, "-ar", str(sr), "-ac", "2", "-f", "f32le", "-"], capture_output=True, check=True).stdout, np.float32).reshape(-1, 2)
    v = pcm("-f", "f32le", "-ar", str(sr), "-ac", "1", "-i", str(D / "voz.f32"), "-af", "loudnorm=I=-16:TP=-1.5:LRA=11")
    mezcla = np.zeros((largo, 2), np.float32); i = int(ENTRADA * sr); v = v[:largo - i]; mezcla[i:i + len(v)] = v
    if musica:
        # Pareja y sin competir con las consonantes de la voz
        m = pcm("-i", musica, "-af", "silenceremove=start_periods=1:start_threshold=-45dB,acompressor=threshold=-28dB:ratio=3:attack=80:release=900,equalizer=f=2500:t=o:w=2:g=-5,loudnorm=I=-16:TP=-1.5:LRA=7")
        r = np.sqrt((m[:len(m) // sr * sr].reshape(-1, sr * 2) ** 2).mean(1)); firme = np.nonzero(r > np.median(r) * 0.5)[0]
        m = m[:(firme[-1] + 1) * sr]  # sin el final apagado de la pista: el cierre lo hace el video
        if len(m) < largo and len(m) < 10 * sr: sys.exit("La música dura menos de 10 s: usa una pista más larga")
        while len(m) < largo:  # si es corta, se une consigo misma con un fundido de 4 s
            n = 4 * sr; r = np.linspace(0, 1, n)[:, None]
            m = np.vstack([m[:-n], m[-n:] * np.cos(r * np.pi / 2) + m[:n] * np.sin(r * np.pi / 2), m[n:]]).astype(np.float32)
        t = np.arange(largo) / sr
        puntos = [(0, -60), (0.8, -12), (ENTRADA - 0.1, -13)]
        tramos = []
        for x in L["voces"]:
            a, b = x["ini"] + ENTRADA, x["ini"] + x["dur"] + ENTRADA
            if tramos and a - tramos[-1][1] < 2: tramos[-1][1] = b  # una pausa corta no la hace subir y bajar
            else: tramos.append([a, b])
        for a, b in tramos: puntos += [(a + 0.25, -18), (b + 0.1, -18), (b + 0.9, -13)]
        fin = largo / sr
        puntos = [p for p in puntos if p[0] < fin - 2] + [(fin - 1.9, -14), (fin, -60)]
        g = np.interp(t, *zip(*sorted(puntos)))
        mezcla += m[:largo] * (10 ** (g / 20))[:, None].astype(np.float32)
    mezcla.tofile(D / "mezcla.f32")

def marca_srt(s): return f"{int(s // 3600):02}:{int(s // 60) % 60:02}:{int(s) % 60:02},{int(s * 1000) % 1000:03}"

if __name__ == "__main__":
    fuente(20, 400)  # deja el .ttf listo antes de repartir
    if "--foto" in sys.argv:  # hoja de control sin montar todo
        ts = [float(x) for x in sys.argv[sys.argv.index("--foto") + 1].split(",")]
        c = [cv2.resize(cuadro(t), (960, 540), interpolation=cv2.INTER_AREA) for t in ts]
        while len(c) % 2: c.append(np.zeros_like(c[0]))
        cv2.imencode(".jpg", np.vstack([np.hstack(c[i:i + 2]) for i in range(0, len(c), 2)]))[1].tofile(D / "control.jpg")
        sys.exit()
    (D / f"{L['id']}.srt").write_text("\n".join(f"{i}\n{marca_srt(a + ENTRADA)} --> {marca_srt(b + ENTRADA)}\n{x}\n" for i, (a, b, x) in enumerate(SUBS, 1)), encoding="utf8")
    caps = [s for s in L["escenas"] if s.get("capitulo")]
    (D / "capitulos.txt").write_text("\n".join(f"{int((s['ini'] + ENTRADA) // 60)}:{int((s['ini'] + ENTRADA) % 60):02} {s['capitulo']}" for s in caps), encoding="utf8")
    meta = ";FFMETADATA1\ntitle=" + L["titulo"] + "\n"
    for i, s in enumerate(caps):
        fin = caps[i + 1]["ini"] if i + 1 < len(caps) else L["dur"] + SALIDA
        meta += f"[CHAPTER]\nTIMEBASE=1/1000\nSTART={int((s['ini'] + ENTRADA) * 1000)}\nEND={int((fin + ENTRADA) * 1000)}\ntitle={s['capitulo']}\n"
    (D / "meta.txt").write_text(meta, encoding="utf8")
    total = int((L["dur"] + ENTRADA + SALIDA) * FPS); n = max(1, min(6, (os.cpu_count() or 4) // 2)); c = [round(total * i / n) for i in range(n + 1)]
    with ProcessPoolExecutor(n) as pool:
        tramos = list(pool.map(tramo, range(n), c[:-1], c[1:]))
    audio(); mezclar(sys.argv[sys.argv.index("--musica") + 1] if "--musica" in sys.argv else None)
    (D / "tramos.txt").write_text("".join(f"file '{p.name}'\n" for p in tramos))
    subprocess.run(["ffmpeg", "-y", "-v", "error", "-f", "concat", "-i", "tramos.txt", "-f", "f32le", "-ar", "48000", "-ac", "2", "-i", "mezcla.f32", "-i", "meta.txt",
        "-map", "0:v", "-map", "1:a", "-map_metadata", "2", "-map_chapters", "2", "-c:v", "copy", "-af", "alimiter=limit=0.84:level=0", "-c:a", "aac", "-b:a", "192k",
        "-shortest", "-movflags", "+faststart", f"{L['id']}.mp4"], cwd=D, check=True)
    for p in [*tramos, D / "voz.f32", D / "mezcla.f32", D / "tramos.txt"]: p.unlink()
    print(f"{L['id']}.mp4 listo: {L['dur']:.0f} s")
