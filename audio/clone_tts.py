"""Narration with the user's cloned voice (Chatterbox Multilingual on Hugging Face, token from ~/.cache/huggingface/token).
Each chunk is generated, transcribed with faster-whisper and regenerated with a new seed if the words do not match.
usage: python audio/clone_tts.py <script.txt> <ref.wav> <exag> <temp> <cfg> <out.wav>
script.txt: one chunk per line (<= 300 chars); an empty line = longer pause.
"""
import sys, re, shutil, subprocess, difflib, unicodedata, os, tempfile
import numpy as np
from huggingface_hub import get_token
from gradio_client import Client, handle_file
from faster_whisper import WhisperModel

SR = 48000
src, ref, ex, te, cf, out = sys.argv[1], sys.argv[2], *map(float, sys.argv[3:6]), sys.argv[6]
lines = open(src, encoding="utf-8").read().split("\n")
client = Client("ResembleAI/Chatterbox-Multilingual-TTS", token=get_token(), verbose=False)
asr = WhisperModel("small", device="cpu", compute_type="int8")
tmp = tempfile.mkdtemp()

NUM = {"18": "dezoito", "xviii": "dezoito", "20": "vinte por cento", "20%": "vinte por cento"}
def norm(s):
    s = s.lower().replace("%", "% ")
    s = " ".join(NUM.get(w, w) for w in re.findall(r"[\w%]+", s))
    s = s.replace("vinte por cento por cento", "vinte por cento").replace("vinte por cento %", "vinte por cento")
    s = unicodedata.normalize("NFD", s)
    return [w for w in "".join(c for c in s if unicodedata.category(c) != "Mn").replace("%", "").split() if w]

def load(path):
    a = subprocess.run(["ffmpeg", "-loglevel", "error", "-i", path, "-ac", "1", "-ar", str(SR), "-f", "f32le", "-"], capture_output=True).stdout
    return np.frombuffer(a, np.float32).copy()

def trim(x, thr_db=-42):
    w = int(0.01 * SR); e = np.array([np.sqrt(np.mean(x[i:i + w] ** 2) + 1e-12) for i in range(0, len(x) - w, w)])
    on = np.where(e > 10 ** (thr_db / 20) * e.max())[0]
    if len(on) == 0: return x
    a, b = max(0, on[0] * w - int(0.03 * SR)), min(len(x), (on[-1] + 1) * w + int(0.08 * SR))
    y = x[a:b].copy(); f = int(0.01 * SR); y[:f] *= np.linspace(0, 1, f); y[-f:] *= np.linspace(1, 0, f)
    return y

def score(x, text):
    x16 = x[::3]
    segs, _ = asr.transcribe(x16, language="pt")
    heard = " ".join(s.text for s in segs)
    return difflib.SequenceMatcher(None, norm(text), norm(heard)).ratio(), heard

pieces = []
for i, line in enumerate(lines):
    t = line.strip()
    if not t:
        pieces.append(np.zeros(int(0.35 * SR))); continue
    part = os.path.join(out + ".parts", f"{i:02d}.wav"); os.makedirs(out + ".parts", exist_ok=True)
    if os.path.exists(part):                       # cached from an earlier run (quota resets daily)
        pieces.append(load(part)); pieces.append(np.zeros(int(0.42 * SR))); print(f"[{i:02d}] cached"); continue
    best = None
    for seed in (7, 21, 99, 1234):
        r = client.predict(t, "pt", handle_file(ref), ex, te, seed, cf, api_name="/generate_tts_audio")
        x = trim(load(r)); sc, heard = score(x, t)
        if best is None or sc > best[0]: best = (sc, x, heard, seed)
        if sc >= 0.93: break
    sc, x, heard, seed = best
    print(f"[{i:02d}] {sc:.2f} seed {seed} {len(x)/SR:.1f}s | {heard.strip()}", flush=True)
    import wave as _w
    pw = _w.open(part, "wb"); pw.setnchannels(1); pw.setsampwidth(2); pw.setframerate(SR)
    pw.writeframes((np.clip(x, -1, 1) * 32767).astype(np.int16).tobytes()); pw.close()
    pieces.append(x); pieces.append(np.zeros(int(0.42 * SR)))

y = np.concatenate([np.zeros(int(0.15 * SR))] + pieces)
y *= 0.89 / (np.max(np.abs(y)) + 1e-9)
import wave
w = wave.open(out, "wb"); w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR)
w.writeframes((np.clip(y, -1, 1) * 32767).astype(np.int16).tobytes()); w.close()
print(f"wrote {out} {len(y)/SR:.2f}s")
