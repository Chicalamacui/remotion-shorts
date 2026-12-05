"""Narration with the user's cloned voice, Chatterbox Multilingual running locally on CPU (venv .venv-tts).
Each chunk: generate -> transcribe (faster-whisper) -> retry with another seed if the words do not match.
Chunks are cached in <out>.parts/ so an interrupted run resumes.
usage: D:/ohvr-ia/venv-tts/Scripts/python audio/clone_tts_local.py <script.txt> <ref.wav> <exag> <temp> <cfg> <out.wav> [max_tries]
script.txt: one chunk per line; an empty line = longer pause.
Env and models live on the external drive D: (OHVR_2025): D:/ohvr-ia/venv-tts and D:/ohvr-ia/hf-cache.
"""
import sys, re, os, time, wave, difflib, unicodedata, subprocess
if os.path.isdir("D:/ohvr-ia"): os.environ.setdefault("HF_HOME", "D:/ohvr-ia/hf-cache")
import numpy as np
import torch
from chatterbox.mtl_tts import ChatterboxMultilingualTTS
from faster_whisper import WhisperModel

SR = 48000
src, ref, ex, te, cf, out = sys.argv[1], sys.argv[2], *map(float, sys.argv[3:6]), sys.argv[6]
tries = int(sys.argv[7]) if len(sys.argv) > 7 else 3
torch.set_num_threads(os.cpu_count() or 4)
lines = open(src, encoding="utf-8").read().split("\n")
tts = ChatterboxMultilingualTTS.from_pretrained(device="cpu")
asr = WhisperModel("small", device="cpu", compute_type="int8")

NUM = {"18": "dezoito", "xviii": "dezoito", "20": "vinte por cento"}
def norm(s):
    s = s.lower().replace("%", " ")
    s = " ".join(NUM.get(w, w) for w in re.findall(r"\w+", s))
    s = s.replace("vinte por cento por cento", "vinte por cento")
    s = unicodedata.normalize("NFD", s)
    return "".join(c for c in s if unicodedata.category(c) != "Mn").split()

def resample(x, sr_in):
    p = subprocess.run(["ffmpeg", "-loglevel", "error", "-f", "f32le", "-ar", str(sr_in), "-ac", "1", "-i", "-",
                        "-ar", str(SR), "-f", "f32le", "-"], input=x.astype(np.float32).tobytes(), capture_output=True)
    return np.frombuffer(p.stdout, np.float32).copy()

def load(path):
    a = subprocess.run(["ffmpeg", "-loglevel", "error", "-i", path, "-ac", "1", "-ar", str(SR), "-f", "f32le", "-"], capture_output=True).stdout
    return np.frombuffer(a, np.float32).copy()

def save(path, x):
    w = wave.open(path, "wb"); w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR)
    w.writeframes((np.clip(x, -1, 1) * 32767).astype(np.int16).tobytes()); w.close()

def trim(x, thr_db=-42):
    w = int(0.01 * SR); e = np.array([np.sqrt(np.mean(x[i:i + w] ** 2) + 1e-12) for i in range(0, len(x) - w, w)])
    on = np.where(e > 10 ** (thr_db / 20) * e.max())[0]
    if len(on) == 0: return x
    a, b = max(0, on[0] * w - int(0.03 * SR)), min(len(x), (on[-1] + 1) * w + int(0.08 * SR))
    y = x[a:b].copy(); f = int(0.01 * SR); y[:f] *= np.linspace(0, 1, f); y[-f:] *= np.linspace(1, 0, f)
    return y

def score(x, text):
    segs, _ = asr.transcribe(x[::3], language="pt")
    heard = " ".join(s.text for s in segs)
    return difflib.SequenceMatcher(None, norm(text), norm(heard)).ratio(), heard

os.makedirs(out + ".parts", exist_ok=True)
pieces = [np.zeros(int(0.15 * SR))]
for i, line in enumerate(lines):
    t = line.strip()
    if not t:
        pieces.append(np.zeros(int(0.35 * SR))); continue
    part = os.path.join(out + ".parts", f"{i:02d}.wav")
    if os.path.exists(part):
        pieces += [load(part), np.zeros(int(0.42 * SR))]; print(f"[{i:02d}] cached", flush=True); continue
    best = None
    for seed in (7, 21, 99, 1234)[:tries]:
        t0 = time.time(); torch.manual_seed(seed)
        wav = tts.generate(t, language_id="pt", audio_prompt_path=ref, exaggeration=ex, temperature=te, cfg_weight=cf)
        x = trim(resample(wav.squeeze().cpu().numpy(), tts.sr))
        sc, heard = score(x, t)
        print(f"   try seed {seed}: {sc:.2f} in {time.time() - t0:.0f}s", flush=True)
        if best is None or sc > best[0]: best = (sc, x, heard, seed)
        if sc >= 0.93: break
    sc, x, heard, seed = best
    save(part, x)
    print(f"[{i:02d}] {sc:.2f} seed {seed} {len(x)/SR:.1f}s | {heard.strip()}", flush=True)
    pieces += [x, np.zeros(int(0.42 * SR))]

y = np.concatenate(pieces); y *= 0.89 / (np.max(np.abs(y)) + 1e-9)
save(out, y)
print(f"wrote {out} {len(y)/SR:.2f}s", flush=True)
