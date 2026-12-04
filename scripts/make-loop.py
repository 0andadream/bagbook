#!/usr/bin/env python3
"""Render Bagbook's original background loop ("Bag House", 120 BPM, A minor, 16 bars).
Everything is synthesized here: no samples, no third-party audio. Output loops seamlessly."""
import numpy as np, wave, subprocess, sys
from pathlib import Path

SR = 44100
BPM = 120
BEAT = 60 / BPM
BAR = 4 * BEAT
BARS = 16
N = int(round(BARS * BAR * SR))
TAIL = int(4 * SR)
rng = np.random.default_rng(2026)

L = np.zeros(N + TAIL); R = np.zeros(N + TAIL)

def at(t): return int(round(t * SR))

def add(sig, t, pan=0.0, gain=1.0):
    i = at(t); sig = sig * gain
    end = min(len(L), i + len(sig)); sig = sig[: end - i]
    l = np.cos((pan + 1) * np.pi / 4); r = np.sin((pan + 1) * np.pi / 4)
    L[i:end] += sig * l * 1.414; R[i:end] += sig * r * 1.414

def adsr(n, a=0.005, d=0.1, s=0.0, rel=0.05, hold=None):
    t = np.arange(n) / SR
    e = np.zeros(n)
    A = max(1, at(a)); D = max(1, at(d)); Rl = max(1, at(rel))
    H = n - Rl if hold is None else min(n - Rl, at(hold))
    e[:A] = np.linspace(0, 1, A)[: min(A, n)]
    if A < n:
        seg = np.arange(max(0, min(D, n - A)))
        e[A:A + len(seg)] = s + (1 - s) * np.exp(-seg / (D / 4))
    if A + D < H: e[A + D:H] = s
    if H < n: e[H:] = e[H - 1 if H > 0 else 0] * np.linspace(1, 0, n - H)
    return e

def onepole_lp(x, fc):
    fc = np.broadcast_to(np.asarray(fc, float), x.shape)
    a = np.exp(-2 * np.pi * fc / SR); y = np.zeros_like(x); z = 0.0
    for i in range(len(x)):
        z = (1 - a[i]) * x[i] + a[i] * z; y[i] = z
    return y

def svf_lp(x, fc, q=0.9):
    fc = np.broadcast_to(np.asarray(fc, float), x.shape)
    y = np.zeros_like(x); lp = bp = 0.0
    for i in range(len(x)):
        f = 2 * np.sin(np.pi * min(fc[i], SR / 6) / SR)
        hp = x[i] - lp - q * bp; bp += f * hp; lp += f * bp; y[i] = lp
    return y

def saw(freq, n, detune=0.0, phase=0.0):
    t = np.arange(n) / SR
    f = freq * (1 + detune)
    return 2 * ((t * f + phase) % 1) - 1

def note(m): return 440 * 2 ** ((m - 69) / 12)

# ---------- drums ----------
def kick():
    n = at(0.42); t = np.arange(n) / SR
    f = 46 + 110 * np.exp(-t * 32)
    ph = 2 * np.pi * np.cumsum(f) / SR
    body = np.sin(ph) * np.exp(-t * 7.5)
    click = rng.standard_normal(n) * np.exp(-t * 400) * 0.25
    return np.tanh((body + click) * 1.6) * 0.95

def clap():
    n = at(0.35); t = np.arange(n) / SR
    nz = rng.standard_normal(n)
    env = np.zeros(n)
    for k, d in enumerate([0, 0.011, 0.022]):
        i = at(d); env[i:] += np.exp(-(t[: n - i]) * (90 if k < 2 else 18)) * (0.7 if k < 2 else 1)
    x = nz * env
    x = x - onepole_lp(x, 900)  # highpass-ish
    return svf_lp(x, 5200, 0.7) * 0.55

def hat(open_=False):
    n = at(0.22 if open_ else 0.05); t = np.arange(n) / SR
    x = rng.standard_normal(n)
    x = x - onepole_lp(x, 7000)
    return x * np.exp(-t * (14 if open_ else 90)) * (0.15 if open_ else 0.11)

def shaker():
    n = at(0.07); t = np.arange(n) / SR
    x = rng.standard_normal(n); x = x - onepole_lp(x, 5000)
    return x * np.sin(np.pi * t / t[-1]) * 0.06

K, C, H, O, S = kick(), clap(), hat(), hat(True), shaker()
kick_times = []
for b in range(BARS):
    t0 = b * BAR
    for q in range(4):
        add(K, t0 + q * BEAT, 0, 0.95); kick_times.append(t0 + q * BEAT)
        add(O, t0 + q * BEAT + BEAT / 2, 0.15, 0.9)
        if b >= 2:
            for s in range(4):
                add(H, t0 + q * BEAT + s * BEAT / 4, -0.25, 0.55 + 0.35 * (s % 2))
        if b >= 4: add(S, t0 + q * BEAT + BEAT * 0.75, 0.35, 1.0)
    for q in (1, 3): add(C, t0 + q * BEAT, 0.05, 0.85 if b >= 1 else 0.0)
    if b in (7, 15):  # little fill
        for s in range(4): add(C, t0 + 3 * BEAT + s * BEAT / 4, 0.1 * (s - 1.5), 0.28 + 0.12 * s)

# ---------- sidechain envelope ----------
duck = np.ones(len(L))
for kt in kick_times + [BARS * BAR]:
    i = at(kt); n = at(BEAT * 0.9)
    seg = 1 - 0.78 * np.exp(-np.arange(n) / (SR * 0.11))
    end = min(len(duck), i + n); duck[i:end] = np.minimum(duck[i:end], seg[: end - i])

music_L = np.zeros(len(L)); music_R = np.zeros(len(L))
def addm(sig, t, pan=0.0, gain=1.0):
    i = at(t); sig = sig * gain; end = min(len(L), i + len(sig)); sig = sig[: end - i]
    l = np.cos((pan + 1) * np.pi / 4); r = np.sin((pan + 1) * np.pi / 4)
    music_L[i:end] += sig * l * 1.414; music_R[i:end] += sig * r * 1.414

# Am9 – Fmaj7 – Cmaj9 – Em7 (original voicing)
prog = [
    (45, [57, 60, 64, 67, 71]),
    (41, [57, 60, 64, 65, 69]),
    (48, [55, 59, 62, 64, 67]),
    (40, [55, 59, 62, 64, 67]),
]

# bass: offbeat 8ths with a pickup
for b in range(BARS):
    root, _ = prog[b % 4]; t0 = b * BAR
    pattern = [(0.5, 0), (1.5, 0), (2.5, 0), (3.25, 12), (3.5, 0)] if b >= 1 else [(0.5, 0), (2.5, 0)]
    for pos, off in pattern:
        n = at(BEAT * 0.42); f = note(root + off)
        x = 0.6 * saw(f, n) + 0.4 * np.sin(2 * np.pi * f * np.arange(n) / SR)
        env = adsr(n, 0.004, 0.18, 0.55, 0.04)
        fc = 220 + 900 * np.exp(-np.arange(n) / (SR * 0.06))
        y = svf_lp(x * env, fc, 0.6)
        y = np.tanh(y * 2.2) * 0.42
        addm(y, t0 + pos * BEAT, 0, 1.0)

# chord stabs on the "and" of 2 and 4, plus the "a" of 3 (syncopated)
for b in range(BARS):
    _, ch = prog[b % 4]; t0 = b * BAR
    if b < 2: continue
    for pos in (1.5, 2.75, 3.5):
        n = at(BEAT * 0.55)
        x = np.zeros(n)
        for k, m in enumerate(ch):
            f = note(m)
            x += saw(f, n, 0.004, k * 0.13) + saw(f, n, -0.005, k * 0.37)
        x /= len(ch) * 2
        env = adsr(n, 0.003, 0.22, 0.0, 0.05)
        fc = 600 + 3800 * np.exp(-np.arange(n) / (SR * 0.07)) * (1.0 if b >= 8 else 0.6)
        y = svf_lp(x * env, fc, 0.8) * 0.5
        addm(y, t0 + pos * BEAT, -0.35, 1.0)
        addm(y * 0.9, t0 + pos * BEAT + 0.012, 0.35, 1.0)

# soft pad (bars 8-15), sustains the chord
for b in range(8, BARS):
    _, ch = prog[b % 4]; n = at(BAR)
    x = np.zeros(n)
    for k, m in enumerate(ch[:4]):
        f = note(m); x += np.sin(2 * np.pi * f * np.arange(n) / SR + k) + 0.3 * saw(f, n, 0.003 * k)
    x /= 4
    env = np.minimum(1, np.arange(n) / (SR * 0.3)) * np.minimum(1, (n - np.arange(n)) / (SR * 0.2))
    addm(svf_lp(x * env, 1400, 0.7) * 0.11, b * BAR, 0.0, 1.0)

# lead pluck: an original 2-bar hook, bars 4-15 (with call/response)
hook = [(0, 76), (0.75, 74), (1.5, 72), (2.25, 74), (3.0, 69), (4.5, 72), (5.0, 74), (5.75, 76), (6.5, 79), (7.25, 76)]
lead = np.zeros((len(L), 2))
for b in range(4, BARS, 2):
    t0 = b * BAR
    var = 0 if (b // 2) % 2 == 0 else -2
    for pos, m in hook:
        if b >= 12 and pos >= 6.5: m += 0
        n = at(BEAT * 0.5); f = note(m + (var if pos >= 4 else 0))
        x = 0.55 * saw(f, n, 0.003) + 0.45 * np.sign(np.sin(2 * np.pi * f * np.arange(n) / SR)) * 0.6
        env = adsr(n, 0.002, 0.12, 0.0, 0.03)
        y = svf_lp(x * env, 1200 + 4200 * np.exp(-np.arange(n) / (SR * 0.04)), 0.7) * 0.17
        addm(y, t0 + pos * BEAT, 0.12, 1.0)

# ping-pong delay on music bus (dotted 8th)
def delay(xl, xr, dt, fb, mix):
    d = at(dt); yl = xl.copy(); yr = xr.copy()
    bl = np.zeros_like(xl); br = np.zeros_like(xr)
    for i in range(d, len(xl)):
        bl[i] = xr[i - d] * 0.6 + br[i - d] * fb
        br[i] = xl[i - d] * 0.6 + bl[i - d] * fb
    return yl + mix * svf_lp(bl, 3500), yr + mix * svf_lp(br, 3500)

print("delay…", file=sys.stderr)
music_L, music_R = delay(music_L, music_R, BEAT * 0.75, 0.38, 0.22)

# simple stereo reverb: a few feedback combs + allpass on a send
def comb(x, d, g):
    y = np.zeros_like(x); dd = at(d)
    for i in range(len(x)):
        y[i] = x[i] + (g * y[i - dd] if i >= dd else 0)
    return y
def reverb(x, seed):
    out = np.zeros_like(x)
    for d, g in [(0.0297, 0.80), (0.0371, 0.78), (0.0411, 0.77), (0.0437, 0.75)]:
        out += comb(x, d * (1 + 0.03 * seed), g)
    return svf_lp(out / 4, 5000)
print("reverb…", file=sys.stderr)
send = (music_L + music_R) * 0.5 + (L + R) * 0.08
rvL = reverb(send, 0); rvR = reverb(send, 1)

mixL = L + (music_L * duck) + 0.18 * rvL * duck
mixR = R + (music_R * duck) + 0.18 * rvR * duck

# wrap the tail onto the start so the loop is seamless
outL = mixL[:N].copy(); outR = mixR[:N].copy()
outL[:TAIL] += mixL[N:N + TAIL]; outR[:TAIL] += mixR[N:N + TAIL]

# master: gentle glue + soft clip, normalize to -1 dBFS
st = np.stack([outL, outR], 1)
st = np.tanh(st * 1.15) / np.tanh(1.15)
st *= 10 ** (-1 / 20) / np.max(np.abs(st))
st *= 10 ** (-3.5 / 20)  # sit around -14 LUFS so it stays a background

out = Path(sys.argv[1] if len(sys.argv) > 1 else "public/audio/bag-house.wav")
pcm = (np.clip(st, -1, 1) * 32767).astype(np.int16)
with wave.open(str(out), "wb") as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes(pcm.tobytes())
print("wrote", out, N / SR, "s", file=sys.stderr)
