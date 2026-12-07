"""Video A v2 (toy 3D format): light continuous music ~7.5 dB under the voice, SFX on the beats, final -14 LUFS.
usage: python audio/fogosv2_mix.py voice/04/voice_final.wav out/v2/mix.wav
"""
import sys, os, re, json, subprocess
import numpy as np
sys.path.insert(0, os.path.dirname(__file__))
from santo_mix import read_wav, write_wav, put, tone, noise, env_exp, sfx_whoosh, sfx_pop, sfx_ting, sfx_chime, sfx_tick, sfx_shimmer, gated_rms, SR
from fogos_mix import sfx_launch, sfx_whistle, sfx_boom, sfx_fuse

src = open(os.path.join(os.path.dirname(__file__), "..", "src", "videos", "toy", "timing.ts"), encoding="utf-8").read()
T = json.loads(src[src.index("{"): src.rindex("}") + 1])
N = int(SR * (T["end"] + 1.6))

def sfx_crowd(dur=1.2, seed=3, cheer=True):
    n = int(dur * SR); r = np.random.default_rng(seed).standard_normal(n)
    k = np.ones(40) / 40; r = np.convolve(r, k, mode="same")
    env = np.minimum(1, np.arange(n) / (0.1 * SR)) * np.minimum(1, (n - np.arange(n)) / (0.4 * SR))
    x = r * env * 3
    if cheer:
        for i in range(10): put(x, 0.05 + i * 0.09, tone(600 + 90 * (i % 5), 0.25, 0.08), 0.15)
    return x
def sfx_cricket():
    x = np.zeros(int(1.4 * SR))
    for k in range(4):
        n = int(0.18 * SR); t = np.arange(n) / SR
        put(x, k * 0.32, np.sin(2 * np.pi * 4300 * t) * (np.sin(2 * np.pi * 30 * t) > 0) * 0.4)
    return x
def sfx_sad():
    x = np.zeros(int(1.4 * SR))
    for i, fr in enumerate([392, 370, 349, 330]): put(x, i * 0.3, tone(fr, 0.5 if i < 3 else 0.9, 0.25), 0.6)
    return x
def sfx_place():
    return tone(1200, 0.08, 0.02) * 0.6 + np.pad(noise(0.02, 0.004, 9), (0, int(0.06 * SR)))[: int(0.08 * SR)] * 0.3

def build_sfx():
    b = np.zeros(N)
    put(b, 0.0, sfx_fuse(T["chao"]), 0.5)
    put(b, T["chao"] - 0.05, sfx_boom(3, 1.2), 1.0)
    put(b, T["s2"], sfx_whoosh(0.4), 0.4)
    put(b, T["tubo"], sfx_pop(), 0.6)
    put(b, T["acendeu"], sfx_fuse(T["explode1"] - T["acendeu"]), 0.5)
    put(b, T["explode1"], sfx_launch(), 1.0); put(b, T["explode1"] + 0.1, sfx_whistle(1.4), 0.4)
    put(b, T["morteiro"] - 0.05, sfx_ting(1760), 0.6)
    put(b, T["s3"], sfx_whoosh(0.4), 0.4)
    put(b, T["cai"], sfx_whistle(0.7, 2600, 700), 0.5)
    put(b, T["explode2"], sfx_boom(7, 1.0), 1.0); put(b, T["explode2"] + 0.1, sfx_crowd(1.0, 5, False), 0.6)
    put(b, T["s4"], sfx_whoosh(0.4), 0.4)
    put(b, T["lancamento"], sfx_fuse(T["miolo"] + 0.6 - T["lancamento"]), 0.45)
    for k in range(int((T["estopim"] - T["pavio"]) * 2)): put(b, T["pavio"] + k * 0.5, sfx_tick(), 0.45)
    put(b, T["estopim"] - 0.05, sfx_ting(1760), 0.6)
    put(b, T["tiro"], sfx_launch(), 0.8); put(b, T["estouro"], sfx_boom(11, 0.8), 0.7)
    put(b, T["s5"], sfx_whoosh(0.35), 0.35)
    put(b, T["clarao"], sfx_boom(13, 0.5), 0.5); put(b, T["ninguem"], sfx_cricket(), 0.6)
    put(b, T["s6"], sfx_whoosh(0.4), 0.4)
    for k in range(12): put(b, T["bolinhas"] + 0.1 + k * 0.17, sfx_place(), 0.45)
    put(b, T["carga"] + 0.4, sfx_pop(), 0.6)
    put(b, T["estoura"], sfx_boom(17, 0.6), 0.8)
    put(b, 51.0, sfx_ting(1760), 0.6)
    put(b, T["laranja"] - 0.3, sfx_boom(19, 0.8), 0.7); put(b, T["vai2"], sfx_sad(), 0.6)
    put(b, T["s8"], sfx_whoosh(0.4), 0.4)
    for k, key in enumerate(("vermelho", "verde", "amarelo", "azul")): put(b, T[key] - 0.15, sfx_boom(21 + k, 0.6), 0.6); put(b, T[key], sfx_ting(1568 + 220 * k), 0.35)
    put(b, T["perde"], sfx_pop(), 0.5)
    put(b, T["baguncadas"] - 0.3, sfx_boom(27, 0.8), 0.7)
    put(b, T["s10"], sfx_whoosh(0.4), 0.4)
    for k in range(16): put(b, T["arruma"] + 0.1 + k * 0.2, sfx_place(), 0.4)
    put(b, T["explode3"] - 0.05, sfx_boom(31, 0.9), 0.8); put(b, T["explode3"] + 0.2, sfx_shimmer(1.4, 1976), 0.5)
    put(b, T["carcaca"] - 0.05, sfx_ting(1760), 0.6)
    put(b, T["s11"], sfx_whoosh(0.4), 0.4); put(b, T["isqueiro"], sfx_fuse(0.6), 0.5)
    put(b, T["fio"] - 0.3, sfx_shimmer(1.0, 1568), 0.4); put(b, T["computador"], sfx_chime(), 0.5)
    put(b, T["ignicao"] - 0.05, sfx_ting(1760), 0.6)
    beat = 60 / 116
    tt = T["porisso3"] + 0.2
    while tt < T["end"] + 1.2: put(b, tt, sfx_boom(int(tt * 10) % 97, 0.6), 0.45); tt += beat * 2
    put(b, T["parabens"], sfx_crowd(2.4, 9, True), 0.8)
    return b

def pluck(freq, dur=0.4):
    n = int(dur * SR); t = np.arange(n) / SR
    return (np.sin(2 * np.pi * freq * t) + 0.3 * np.sin(2 * np.pi * 2 * freq * t)) * env_exp(n, 0.12) * np.minimum(1, np.arange(n) / 100)
def build_music():
    b = np.zeros(N); bpm = 116; beat = 60 / bpm
    prog = [(261.63, [0, 4, 7, 12]), (220.00, [0, 3, 7, 12]), (174.61, [0, 4, 7, 12]), (196.00, [0, 4, 7, 11])]   # C Am F G, bouncy
    t = 0.0; bar = 0
    while t < N / SR:
        root, ints = prog[bar % 4]
        for k in range(8):                                     # eighth-note arpeggio + soft kick on beats
            tt = t + k * beat / 2
            put(b, tt, pluck(root * 2 ** (ints[k % 4] / 12) * 2, 0.3), 0.35)
            if k % 2 == 0: put(b, tt, tone(55, 0.18, 0.05) * 1.2 + noise(0.02, 0.003, k) * 0.1, 0.6)
            if k in (2, 6): put(b, tt, noise(0.05, 0.012, 50 + k), 0.18)   # snare-ish clap
        put(b, t, pluck(root / 2, 1.6), 0.5)
        t += 4 * beat; bar += 1
    fade = np.minimum(1, np.minimum(np.arange(N) / (SR * 0.4), (N - np.arange(N)) / (SR * 1.5)))
    gate = np.ones(N)
    for t0 in (T["chao"] - 0.05, T["explode2"]):               # tiny duck under the big booms
        i0, i1 = int(t0 * SR), int((t0 + 0.6) * SR); gate[i0:i1] = 0.4
    return b * fade * gate

def main():
    vin, out = sys.argv[1], sys.argv[2]
    v = read_wav(vin); voice = np.zeros(N); voice[: min(N, len(v))] = v[:N]
    rv, pv = gated_rms(voice), float(np.max(np.abs(voice)))
    mus, sfx = build_music(), build_sfx()
    mus *= 0.42 * rv / (gated_rms(mus) + 1e-9)          # ~7.5 dB under the voice, like the references
    sfx *= 0.5 * rv / (gated_rms(sfx, gate_db=-60) + 1e-9)
    sfx *= min(1.0, 0.8 * pv / (np.max(np.abs(sfx)) + 1e-9))
    mix = voice + mus + sfx
    mix *= 0.9 / (np.max(np.abs(mix)) + 1e-9)
    os.makedirs(os.path.dirname(out), exist_ok=True)
    tmp = out + ".pre.wav"; write_wav(tmp, mix)
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", tmp, "-af", "loudnorm=I=-14:TP=-1.0:LRA=7", "-ar", "48000", out], check=True)
    os.remove(tmp)
    print("ok", round(N / SR, 2), "s")

if __name__ == "__main__":
    main()
