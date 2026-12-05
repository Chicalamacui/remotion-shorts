"""Video 02 "Santo do pau oco": synthesized music + SFX, mixed under the narrator.
Rules (from the skill): never touch the voice; music at 50 % of the voice's gated RMS (-6 dB), SFX at 50 % or less with
peaks capped at 0.7 x the voice peak; one linear gain per stem, no ducking or compression.
usage: python audio/santo_mix.py voice/02/voice.wav out/santo/mix.wav
"""
import sys, wave
import numpy as np

SR = 48000
FPS = 30
TOTAL_F = 1973
N = int(SR * TOTAL_F / FPS)

def read_wav(path):
    w = wave.open(path)
    ch, sw, sr, n = w.getnchannels(), w.getsampwidth(), w.getframerate(), w.getnframes()
    raw = np.frombuffer(w.readframes(n), dtype=np.int16).astype(np.float32) / 32768.0
    raw = raw.reshape(-1, ch).mean(axis=1)
    assert sr == SR, f"voice must be {SR} Hz, got {sr}"
    return raw

def write_wav(path, x):
    x = np.clip(x, -1, 1)
    st = np.stack([x, x], axis=1)
    w = wave.open(path, "wb")
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
    w.writeframes((st * 32767).astype(np.int16).tobytes()); w.close()

def t_of(f): return f / FPS

def put(buf, t0, x, gain=1.0):
    i = int(t0 * SR)
    if i >= len(buf): return
    j = min(len(buf), i + len(x))
    buf[i:j] += x[: j - i] * gain

def env_exp(n, tau): return np.exp(-np.arange(n) / (tau * SR))
def tone(freq, dur, tau, phase=0.0):
    n = int(dur * SR); t = np.arange(n) / SR
    return np.sin(2 * np.pi * freq * t + phase) * env_exp(n, tau)
def noise(dur, tau, seed=1):
    n = int(dur * SR); r = np.random.default_rng(seed).standard_normal(n)
    return r * env_exp(n, tau)

# ---------------- sound effects ----------------
def sfx_clunk():
    """metal token dropping into the coin box"""
    x = np.zeros(int(0.9 * SR))
    put(x, 0, tone(150, 0.5, 0.09), 1.0)
    put(x, 0, tone(2300, 0.6, 0.12), 0.35)
    put(x, 0, tone(3170, 0.6, 0.09), 0.25)
    put(x, 0, noise(0.05, 0.01, 3), 0.6)
    put(x, 0.04, tone(95, 0.5, 0.12), 0.7)
    return x
def sfx_ring():
    """old phone bell: 2 bursts"""
    x = np.zeros(int(1.0 * SR))
    for k in range(2):
        n = int(0.4 * SR); t = np.arange(n) / SR
        b = (np.sin(2 * np.pi * 1350 * t) + np.sin(2 * np.pi * 1590 * t)) * (np.sin(2 * np.pi * 22 * t) > 0)
        put(x, k * 0.5, b * np.minimum(1, np.arange(n) / 200) * 0.5)
    return x
def sfx_tick():
    x = np.zeros(int(0.03 * SR))
    put(x, 0, noise(0.02, 0.004, 5), 0.8)
    put(x, 0, tone(900, 0.03, 0.01), 0.3)
    return x
def sfx_ting(freq=1760):
    x = np.zeros(int(0.7 * SR))
    put(x, 0, tone(freq, 0.7, 0.18), 0.8)
    put(x, 0, tone(freq * 1.5, 0.5, 0.1), 0.25)
    return x
def sfx_bonk():
    n = int(0.5 * SR); t = np.arange(n) / SR
    f = 260 * np.exp(-t * 7) + 70
    sweep = np.sin(2 * np.pi * np.cumsum(f) / SR) * env_exp(n, 0.1)
    x = sweep.copy()
    put(x, 0, noise(0.04, 0.008, 9), 0.5)
    return x
def sfx_chime():
    x = np.zeros(int(0.8 * SR))
    for k, fr in enumerate([1320, 1760, 2093]):
        put(x, 0.05 * k, tone(fr, 0.5, 0.1), 0.5)
    return x
def sfx_whoosh(dur=0.5):
    n = int(dur * SR); r = np.random.default_rng(11).standard_normal(n)
    k = np.ones(300) / 300; r = np.convolve(r, k, mode="same")
    env = np.sin(np.linspace(0, np.pi, n)) ** 2
    return r * env * 6
def sfx_pop():
    x = np.zeros(int(0.12 * SR))
    put(x, 0, tone(520, 0.12, 0.03), 0.8)
    put(x, 0, noise(0.04, 0.01, 4), 0.5)
    return x
def sfx_ah():
    """rising 'aha' sparkle"""
    x = np.zeros(int(0.7 * SR))
    for k, fr in enumerate([660, 880, 1175, 1568]):
        put(x, 0.07 * k, tone(fr, 0.4, 0.09), 0.5)
    return x

def sfx_crack():
    """wood splitting: dry noise crackle + low creak"""
    x = np.zeros(int(0.7 * SR))
    for k in range(5): put(x, 0.03 * k + 0.01 * (k % 2), noise(0.04, 0.008, 20 + k), 0.7 - 0.1 * k)
    n = int(0.6 * SR); t = np.arange(n) / SR
    put(x, 0, np.sin(2 * np.pi * (180 - 90 * t) * t) * env_exp(n, 0.2), 0.5)
    return x
def sfx_knock():
    """hollow wooden knock"""
    x = np.zeros(int(0.35 * SR))
    put(x, 0, tone(310, 0.3, 0.05), 0.9); put(x, 0, tone(620, 0.2, 0.03), 0.4); put(x, 0, noise(0.02, 0.004, 31), 0.6)
    return x
def sfx_shimmer(dur=1.0, base=1568):
    x = np.zeros(int(dur * SR))
    for k in range(int(dur * 14)): put(x, k / 14, tone(base * (1 + 0.5 * ((k * 7) % 5) / 4), 0.25, 0.06), 0.25)
    return x
def sfx_bell():
    x = np.zeros(int(1.2 * SR))
    for fr, g in ((880, 0.6), (2217, 0.25), (1320, 0.3)): put(x, 0, tone(fr, 1.2, 0.35), g)
    return x

# event table (frames from voice/02/PLAN.md)
def build_sfx():
    b = np.zeros(N)
    put(b, t_of(0), sfx_whoosh(0.6), 0.4)
    put(b, t_of(118), sfx_crack(), 1.0)                         # crack on "perigoso"
    put(b, t_of(150), sfx_whoosh(0.35), 0.3)
    put(b, t_of(196), sfx_shimmer(2.0), 0.8)                    # gold dust pours
    put(b, t_of(222), sfx_chime(), 0.9); put(b, t_of(222), sfx_ting(2093), 0.6)
    put(b, t_of(265), sfx_whoosh(0.6), 0.45)                    # wide over the town
    put(b, t_of(280), sfx_bell(), 0.5)                          # church bell
    for k in range(4): put(b, t_of(352 + 17 * k), sfx_ting(2349 - 120 * k), 0.3)   # glints on the river
    put(b, t_of(420), sfx_whoosh(0.3), 0.3)
    put(b, t_of(445), sfx_chime(), 0.6)                         # the king
    for k in range(5): put(b, t_of(482 + 4 * k), sfx_tick(), 0.8)   # heap splits in five
    put(b, t_of(500), sfx_pop(), 0.6)
    put(b, t_of(525), sfx_whoosh(0.3), 0.3)
    put(b, t_of(552), sfx_whoosh(0.25), 0.5); put(b, t_of(556), sfx_pop(), 0.5)  # hides the sack
    put(b, t_of(625), sfx_whoosh(0.5), 0.4)
    put(b, t_of(706), sfx_ting(1976), 0.7)                      # light bulb
    for f in range(724, 836, 10): put(b, t_of(f), sfx_knock(), 0.35)   # mallet on wood
    put(b, t_of(805), sfx_whoosh(0.3), 0.3)
    put(b, t_of(830), sfx_shimmer(1.2, 1760), 0.7)              # gold dust into the hollow
    put(b, t_of(872), sfx_clunk(), 0.5)                         # lid
    for k in range(3): put(b, t_of(905 + 14 * k), sfx_whoosh(0.22), 0.3)   # brush strokes
    put(b, t_of(960), sfx_whoosh(0.5), 0.4)
    for f in range(975, 1085, 36): put(b, t_of(f), sfx_bell(), 0.25)      # procession bell
    put(b, t_of(1090), sfx_whoosh(0.3), 0.3)
    put(b, t_of(1104), sfx_tick(), 0.6); put(b, t_of(1150), sfx_pop(), 0.6)
    put(b, t_of(1220), sfx_whoosh(0.3), 0.3)
    put(b, t_of(1262), sfx_chime(), 0.4)                        # sign of the cross
    put(b, t_of(1300), sfx_shimmer(1.4, 1568), 0.6)             # treasure passes
    put(b, t_of(1360), sfx_whoosh(0.6), 0.4)
    put(b, t_of(1490), sfx_whoosh(0.3), 0.35)
    put(b, t_of(1530), sfx_whoosh(0.4), 0.35)
    put(b, t_of(1670), sfx_knock(), 1.0); put(b, t_of(1678), sfx_knock(), 1.0)   # "pau oco": hollow knocks
    put(b, t_of(1695), sfx_whoosh(0.3), 0.3)
    put(b, t_of(1776), sfx_pop(), 0.6); put(b, t_of(1778), sfx_shimmer(1.0, 1976), 0.6)   # inside: coins
    put(b, t_of(1860), sfx_whoosh(0.3), 0.3)
    put(b, t_of(1941), sfx_bonk(), 1.0); put(b, t_of(1941), sfx_chime(), 0.6)            # final coin on the last word
    return b

# ---------------- music: warm pluck bed ----------------
def pluck(freq, dur=0.5):
    n = int(dur * SR); t = np.arange(n) / SR
    x = (np.sin(2 * np.pi * freq * t) + 0.4 * np.sin(2 * np.pi * 2 * freq * t) + 0.15 * np.sin(2 * np.pi * 3 * freq * t)) * env_exp(n, 0.16)
    return x * np.minimum(1, np.arange(n) / 120)
def build_music():
    b = np.zeros(N)
    bpm = 104; beat = 60 / bpm
    prog = [(220.00, [0, 3, 7]), (174.61, [0, 4, 7]), (261.63, [0, 4, 7]), (196.00, [0, 4, 7])]  # Am F C G
    dur = N / SR
    bar = 0; t = 0.0
    while t < dur - 0.2:
        root, ints = prog[bar % 4]
        for k in range(4):                                   # bass on beats 1 and 3, plucks on every beat
            tt = t + k * beat
            if k % 2 == 0: put(b, tt, pluck(root / 2, 0.7), 0.9)
            semi = ints[[0, 1, 2, 1][k]]
            put(b, tt + beat / 2, pluck(root * 2 ** (semi / 12), 0.4), 0.45)
        t += 4 * beat; bar += 1
    fade = np.minimum(1, np.minimum(np.arange(N) / (SR * 1.0), (N - np.arange(N)) / (SR * 1.5)))
    # drop the music for the two story hits: "Clunque!" and the final line
    gate = np.ones(N)
    for f0, f1 in ((EV_CLUNK - 4, EV_CLUNK + 12),):
        i0, i1 = int(t_of(f0) * SR), int(t_of(f1) * SR); gate[i0:i1] = 0.25
    return b * fade * gate
EV_CLUNK = 118

def gated_rms(x, gate_db=-50, win=0.4):
    w = int(win * SR); hop = w // 2
    frames = [x[i:i + w] for i in range(0, max(1, len(x) - w), hop)]
    r = np.array([np.sqrt(np.mean(f ** 2) + 1e-12) for f in frames])
    keep = r > 10 ** (gate_db / 20)
    return float(np.sqrt(np.mean(r[keep] ** 2))) if keep.any() else float(r.mean())

def main():
    voice_in, out = sys.argv[1], sys.argv[2]
    v = read_wav(voice_in)
    voice = np.zeros(N); voice[: min(N, len(v))] = v[:N]
    rv, pv = gated_rms(voice), float(np.max(np.abs(voice)))
    mus, sfx = build_music(), build_sfx()
    mus *= 0.5 * rv / (gated_rms(mus) + 1e-9)               # music = 50 % of the voice (gated RMS)
    sfx *= 0.5 * rv / (gated_rms(sfx, gate_db=-60) + 1e-9)  # SFX = 50 % or less
    sfx *= min(1.0, 0.7 * pv / (np.max(np.abs(sfx)) + 1e-9))  # peak cap
    mix = voice + mus + sfx
    peak = np.max(np.abs(mix))
    if peak > 0.97: mix *= 0.97 / peak                      # one linear gain, no compression
    write_wav(out, mix)
    db = lambda a, b: 20 * np.log10((a + 1e-12) / (b + 1e-12))
    print(f"voice rms {rv:.4f} peak {pv:.3f} | music {db(gated_rms(mus), rv):+.1f} dB vs voice | sfx {db(gated_rms(sfx, -60), rv):+.1f} dB | sfx peak/voice peak {np.max(np.abs(sfx)) / pv:.2f} | mix peak {np.max(np.abs(mix)):.3f}")
    print(f"length {len(mix) / SR:.3f} s ({N} samples)")

if __name__ == "__main__":
    main()
