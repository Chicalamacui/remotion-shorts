"""Video 03 "Como funciona um fogo de artifício?": synthesized festive music + fireworks SFX under the narrator.
Same rules as santo_mix.py: voice untouched; music at 50 % of the voice's gated RMS, SFX 50 % or less with peaks capped
at 0.7 x the voice peak; one linear gain per stem. Event times are read from src/videos/fogos/story.ts (table T) and
the burst list is rebuilt here with the same timings.
usage: python audio/fogos_mix.py voice/03/voice.wav out/fogos/mix.wav
"""
import sys, re, wave, os
import numpy as np
sys.path.insert(0, os.path.dirname(__file__))
from santo_mix import read_wav, write_wav, put, tone, noise, env_exp, sfx_whoosh, sfx_pop, sfx_ting, sfx_chime, sfx_tick, sfx_knock, sfx_shimmer, gated_rms, SR

FPS = 30
src = open(os.path.join(os.path.dirname(__file__), "..", "src", "videos", "fogos", "story.ts"), encoding="utf-8").read()
block = src[src.index("export const T = {"): src.index("};", src.index("export const T = {"))]
T = {k: float(v) for k, v in re.findall(r"(\w+):\s*([\d.]+)", block)}
N = int(SR * round(T["total"] * FPS) / FPS)
F = lambda s: round(s * FPS) / FPS          # snap to the frame grid like story.ts

def sfx_launch():
    """mortar thump: low punch + air"""
    x = np.zeros(int(1.0 * SR)); n = int(0.6 * SR); t = np.arange(n) / SR
    put(x, 0, np.sin(2 * np.pi * np.cumsum(90 * np.exp(-t * 9) + 45) / SR) * env_exp(n, 0.12), 1.0)
    put(x, 0, noise(0.25, 0.05, 41), 0.5)
    return x
def sfx_whistle(dur=1.6, f0=900, f1=2600):
    n = int(dur * SR); t = np.arange(n) / SR
    f = f0 + (f1 - f0) * (t / dur) ** 0.7
    env = np.minimum(1, t / 0.08) * np.minimum(1, (dur - t) / 0.15)
    r = np.random.default_rng(5).standard_normal(n) * 0.15
    return (np.sin(2 * np.pi * np.cumsum(f) / SR) * 0.5 + r) * env * 0.5
def sfx_boom(seed=1, big=1.0):
    """burst: deep thud + bright crack, then a long crackle tail"""
    x = np.zeros(int(3.2 * SR)); n = int(1.6 * SR); t = np.arange(n) / SR
    put(x, 0, np.sin(2 * np.pi * np.cumsum(70 * np.exp(-t * 4) + 32) / SR) * env_exp(n, 0.35), 1.0 * big)
    put(x, 0, noise(0.12, 0.03, seed), 0.9)
    rng = np.random.default_rng(seed + 100)
    for k in range(int(40 * big)):
        tt = 0.25 + rng.random() * 2.6
        put(x, tt, noise(0.012, 0.003, seed * 97 + k), 0.35 * (1 - tt / 3.2))
    return x
def sfx_fuse(dur):
    n = int(dur * SR); r = np.random.default_rng(77).standard_normal(n)
    pops = (np.random.default_rng(78).random(n) > 0.9993) * 6
    return (r * 0.25 + pops) * np.minimum(1, np.arange(n) / 400)

def build_sfx():
    b = np.zeros(N)
    for k, key in enumerate(("red", "green", "blue")): put(b, F(T[key]), sfx_boom(3 + k, 0.8), 0.8)
    for i in range(5): put(b, F(T["s2"]) + (14 + 16 * i) / FPS, sfx_boom(10 + i, 0.5), 0.25)   # far show behind the kid
    put(b, F(T["papelao"]), sfx_pop(), 0.5)
    for key in ("s3", "s4", "s5", "s6", "s8", "s9", "s11", "s12"): put(b, F(T[key]), sfx_whoosh(0.35), 0.25)
    put(b, F(T["morteiro"]), sfx_knock(), 0.7)
    put(b, F(T["bomba"]) + 0.9, sfx_knock(), 0.6)                 # shell drops into the tube
    put(b, F(T["melao"]), sfx_pop(), 0.6)
    put(b, F(T["acende"]), sfx_fuse(F(T["explode"]) - F(T["acende"])), 0.5)
    put(b, F(T["explode"]), sfx_launch(), 1.0)
    put(b, F(T["explode"]) + 0.15, sfx_whistle(min(3.0, F(T["s6"]) - F(T["explode"]) + 0.6)), 0.5)
    put(b, F(T["pavio"]), sfx_fuse(F(T["bum"]) - F(T["pavio"])), 0.35)
    for k in range(int((F(T["s7"]) - F(T["segundos"])) * 2)): put(b, F(T["segundos"]) + k * 0.5, sfx_tick(), 0.5)
    put(b, F(T["bum"]), sfx_boom(21, 1.4), 1.0)
    put(b, F(T["estrelas"]), sfx_shimmer(1.4, 1760), 0.4)
    for k, key in enumerate(("sr", "ba", "cu", "na")): put(b, F(T[key]) - 4 / FPS, sfx_boom(30 + k, 0.7), 0.7); put(b, F(T[key]), sfx_ting(1568 + 220 * k), 0.4)
    for k in range(8): put(b, F(T["s9"]) + 0.6 + 0.45 * k, sfx_tick(), 0.4)        # stars placed with tweezers
    put(b, F(T["coracao"]), sfx_chime(), 0.6)
    put(b, F(T["sai"]) - 3 / FPS, sfx_boom(50, 0.9), 0.8); put(b, F(T["sai"]) + 0.3, sfx_shimmer(1.6, 1976), 0.5)
    for i in range(12):
        t0 = F(T["s12"]) + (6 + round((round(T["tres"] * FPS) - round(T["s12"] * FPS) - 30) * (i / 11))) / FPS
        put(b, t0, sfx_boom(60 + i, 0.6), 0.45)
    put(b, F(T["tres"]) - 6 / FPS, sfx_boom(80, 1.0), 0.6)
    return b

def pluck(freq, dur=0.45):
    n = int(dur * SR); t = np.arange(n) / SR
    x = (np.sin(2 * np.pi * freq * t) + 0.35 * np.sin(2 * np.pi * 2 * freq * t) + 0.12 * np.sin(2 * np.pi * 3 * freq * t)) * env_exp(n, 0.14)
    return x * np.minimum(1, np.arange(n) / 120)
def bell(freq, dur=0.9):
    return tone(freq, dur, 0.3) * 0.6 + tone(freq * 2.76, dur, 0.12) * 0.15
def build_music():
    b = np.zeros(N)
    bpm = 116; beat = 60 / bpm
    prog = [(261.63, [0, 4, 7]), (196.00, [0, 4, 7]), (220.00, [0, 3, 7]), (174.61, [0, 4, 7])]  # C G Am F
    t = 0.0; bar = 0
    while t < N / SR - 0.2:
        root, ints = prog[bar % 4]
        for k in range(4):
            tt = t + k * beat
            if k % 2 == 0: put(b, tt, pluck(root / 2, 0.6), 0.9)
            put(b, tt + beat / 2, pluck(root * 2 ** (ints[[0, 1, 2, 1][k]] / 12), 0.35), 0.45)
        if bar % 2 == 0: put(b, t, bell(root * 4), 0.25)
        t += 4 * beat; bar += 1
    fade = np.minimum(1, np.minimum(np.arange(N) / (SR * 1.0), (N - np.arange(N)) / (SR * 2.0)))
    gate = np.ones(N)
    i0, i1 = int((F(T["bum"]) - 0.4) * SR), int((F(T["bum"]) + 1.2) * SR); gate[i0:i1] = 0.2   # silence before "Bum"
    return b * fade * gate

def main():
    voice_in, out = sys.argv[1], sys.argv[2]
    v = read_wav(voice_in)
    voice = np.zeros(N); voice[: min(N, len(v))] = v[:N]
    rv, pv = gated_rms(voice), float(np.max(np.abs(voice)))
    mus, sfx = build_music(), build_sfx()
    mus *= 0.5 * rv / (gated_rms(mus) + 1e-9)
    sfx *= 0.5 * rv / (gated_rms(sfx, gate_db=-60) + 1e-9)
    sfx *= min(1.0, 0.7 * pv / (np.max(np.abs(sfx)) + 1e-9))
    mix = voice + mus + sfx
    peak = np.max(np.abs(mix))
    if peak > 0.97: mix *= 0.97 / peak
    os.makedirs(os.path.dirname(out), exist_ok=True)
    write_wav(out, mix)
    print(f"voice rms {rv:.4f} | length {len(mix) / SR:.2f} s | mix peak {np.max(np.abs(mix)):.3f}")

if __name__ == "__main__":
    main()
