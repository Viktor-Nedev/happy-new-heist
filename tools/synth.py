"""Synthesises every instrument and sound effect of the game. No samples, no licences.

    python tools/synth.py            -> public/audio/*.wav (32 kHz mono)
    python tools/synth.py vib bark   -> only these
"""
import sys
from pathlib import Path

import numpy as np
from scipy.io import wavfile
from scipy.signal import butter, sosfilt, fftconvolve, lfilter

SR = 32000
OUT = Path(__file__).resolve().parent.parent / 'public' / 'audio'
rng = np.random.default_rng(10)
SOUNDS = {}


def sound(fn):
    SOUNDS[fn.__name__] = fn
    return fn


def T(d): return np.arange(int(d * SR)) / SR
def noise(d): return rng.standard_normal(int(d * SR))
def filt(x, f, kind, order=2): return sosfilt(butter(order, f, kind, fs=SR, output='sos'), x)
def lp(x, f, o=2): return filt(x, f, 'low', o)
def hp(x, f, o=2): return filt(x, f, 'high', o)
def bp(x, a, b, o=2): return filt(x, [a, b], 'band', o)
def env(d, tau, a=0.002): t = T(d); return np.exp(-t / tau) * np.clip(t / a, 0, 1)
def tone(d, f0, f1=None, tau=None, a=0.002):
    t = T(d)
    f = np.full(len(t), float(f0)) if f1 is None else f0 * (f1 / f0) ** (t / d)
    x = np.sin(2 * np.pi * np.cumsum(f) / SR)
    return x * (env(d, tau, a) if tau else 1)


def mix(d, *parts):
    out = np.zeros(int(d * SR))
    for at, x, g in parts:
        i = int(at * SR)
        n = min(len(x), len(out) - i)
        if n > 0:
            out[i:i + n] += x[:n] * g
    return out


def room(x, d=0.5, wet=0.25, bright=4000):
    ir = noise(d) * np.exp(-T(d) / (d / 5))
    ir = lp(ir, bright)
    ir /= np.sqrt((ir ** 2).sum())
    y = np.concatenate([x, np.zeros(int(d * SR))])
    tail = fftconvolve(x, ir)[:len(y)]
    y[:len(tail)] += wet * tail
    return y


def pluck(f, d, bright=0.5, damp=0.996):
    n = int(SR / f)
    burst = lp(noise(n / SR + 0.001)[:n], 800 + 9000 * bright, 1)
    x = np.zeros(int(d * SR)); x[:n] = burst
    # y[i] = x[i] + damp * (y[i-n] + y[i-n-1]) / 2
    a = np.zeros(n + 2); a[0] = 1; a[n] = -damp / 2; a[n + 1] = -damp / 2
    return lfilter([1], a, x)


D2, D4, D5 = 73.416, 293.665, 587.33

# ------------------------------------------------------------------ instruments (all tuned to D)


@sound
def bass():
    x = pluck(D2, 1.1, 0.22, 0.992)
    x = x / np.abs(x).max() + 0.7 * tone(1.1, D2, tau=0.35) + 0.35 * tone(1.1, D2 * 2, tau=0.22)
    x += 0.12 * mix(1.1, (0, bp(noise(0.03), 900, 2600) * env(0.03, 0.008), 1))  # finger
    return lp(x, 2400) * env(1.1, 0.5)


@sound
def vib():
    d = 1.6; t = T(d)
    x = tone(d, D4, tau=0.62) + 0.32 * tone(d, D4 * 3.98, tau=0.16) + 0.1 * tone(d, D4 * 10.1, tau=0.04)
    return room(x * (1 - 0.22 * (0.5 - 0.5 * np.cos(2 * np.pi * 5.2 * t))), 0.5, 0.18)


@sound
def harpsi():
    x = pluck(D4, 1.2, 1.0, 0.9965) + 0.5 * pluck(D4 * 2, 1.2, 1.0, 0.995)
    return room(hp(x, 200) * env(1.2, 0.45), 0.4, 0.15)


@sound
def celesta():
    d = 1.5; t = T(d)
    mod = np.sin(2 * np.pi * D5 * 3 * t) * env(d, 0.12) * 1.4
    x = np.sin(2 * np.pi * D5 * t + mod) * env(d, 0.45) + 0.25 * tone(d, D5 * 4.02, tau=0.1)
    return room(x, 0.6, 0.22, 7000)


@sound
def keys():
    d = 1.0
    x = sum(g * tone(d, D4 * k * np.sqrt(1 + 0.0004 * k * k), tau=0.42 / k ** 0.7) for k, g in
            [(1, 1), (2, 0.55), (3, 0.3), (4, 0.2), (5, 0.12), (6, 0.07), (7, 0.05)])
    x += 0.06 * mix(d, (0, lp(noise(0.02), 1800) * env(0.02, 0.006), 1))
    return room(x, 0.3, 0.12)


@sound
def trumpet():
    d = 1.3; t = T(d)
    f = D4 * (1 + 0.0055 * np.sin(2 * np.pi * 5.4 * t) * np.clip((t - 0.18) / 0.3, 0, 1)) * (1 - 0.035 * np.exp(-t / 0.018))
    ph = 2 * np.pi * np.cumsum(f) / SR
    x = np.zeros(len(t))
    for k in range(1, 24):
        fk = D4 * k
        mute = np.exp(-((fk - 1650) / 620) ** 2) + 0.55 * np.exp(-((fk - 2700) / 500) ** 2) + 0.16
        x += np.sin(k * ph) * mute / k ** 0.35 * np.clip(t / (0.012 + 0.0025 * k), 0, 1)
    x += 0.03 * bp(noise(d), 1500, 4000)
    return room(x * np.clip(t / 0.02, 0, 1) * np.clip((d - t) / 0.12, 0, 1), 0.5, 0.2)


@sound
def sax():
    d = 1.3; t = T(d)
    f = D4 * (1 + 0.007 * np.sin(2 * np.pi * 5.1 * t) * np.clip((t - 0.15) / 0.3, 0, 1)) * (1 - 0.06 * np.exp(-t / 0.03))
    ph = 2 * np.pi * np.cumsum(f) / SR
    x = np.zeros(len(t))
    for k in range(1, 20):
        fk = D4 * k
        body = np.exp(-((fk - 720) / 420) ** 2) + 0.6 * np.exp(-((fk - 1500) / 420) ** 2) + 0.25 * np.exp(-((fk - 2600) / 600) ** 2) + 0.05
        x += np.sin(k * ph + 0.3 * k) * body * (1 if k % 2 else 0.75) * np.clip(t / (0.02 + 0.003 * k), 0, 1)
    x = np.tanh(1.3 * x) + 0.09 * bp(noise(d), 900, 5000) * np.clip(t / 0.03, 0, 1)
    return room(x * np.clip((d - t) / 0.25, 0, 1) * np.exp(-t / 1.6), 0.7, 0.3)


@sound
def toybox():
    d = 1.4
    x = sum(g * tone(d, D5 * k, tau=q) for k, g, q in ((1, 1, 0.5), (2.76, 0.45, 0.22), (5.4, 0.25, 0.1), (8.9, 0.12, 0.05)))
    return room(x + 0.15 * mix(d, (0, bp(noise(0.02), 3000, 9000) * env(0.02, 0.003), 1)), 0.4, 0.2, 8000)


@sound
def pizz():
    x = pluck(D4, 0.8, 0.35, 0.985) + 0.4 * pluck(D4 * 1.003, 0.8, 0.3, 0.983) + 0.5 * pluck(D4 / 2, 0.8, 0.3, 0.985)
    return room(lp(x, 3200) * env(0.8, 0.22), 0.5, 0.25)


@sound
def ride():
    x = hp(noise(0.5), 6500) * env(0.5, 0.05) + 0.3 * sum(tone(0.5, f, tau=0.12) for f in (4130, 5320, 6710, 7900))
    return hp(x, 3500)


@sound
def brush(): return bp(noise(0.22), 2200, 8000) * np.sin(np.pi * T(0.22) / 0.22) ** 2


@sound
def snap():
    x = bp(noise(0.12), 1300, 3400) * env(0.12, 0.012) + 0.6 * tone(0.12, 1900, 1500, tau=0.01)
    return room(mix(0.14, (0, x, 0.35), (0.011, x, 1)), 0.35, 0.3)


@sound
def kick(): return tone(0.3, 120, 48, tau=0.09) + 0.1 * mix(0.3, (0, noise(0.01) * env(0.01, 0.003), 1))


@sound
def tick(): return bp(noise(0.05), 2600, 5200) * env(0.05, 0.005) + 0.5 * tone(0.05, 2900, tau=0.006)


@sound
def timp():
    x = tone(1.6, D2 * 1.02, D2, tau=0.5) + 0.5 * tone(1.6, D2 * 1.5, tau=0.3) + 0.3 * tone(1.6, D2 * 1.99, tau=0.22)
    return room(x + 0.4 * mix(1.6, (0, lp(noise(0.05), 700) * env(0.05, 0.012), 1)), 0.6, 0.2)


@sound
def crash():
    d = 2.4
    return hp(noise(d), 3000) * env(d, 0.6) + 0.12 * sum(tone(d, f, tau=0.7) for f in (3010, 4270, 5390, 6830, 8120))


@sound
def riser():
    d = 1.0; t = T(d)
    return bp(noise(d), 2500, 9000) * (t / d) ** 3 + 0.1 * tone(d, 300, 1500) * (t / d) ** 2


# ------------------------------------------------------------------ picking things up

@sound
def coin(): return mix(0.6, (0, tone(0.5, 1975, tau=0.07), 0.7), (0.06, tone(0.5, 2637, tau=0.16), 1), (0.06, tone(0.5, 5274, tau=0.06), 0.3))


@sound
def gift():
    rustle = bp(noise(0.28), 2500, 9000) * env(0.28, 0.07) * (0.4 + 0.6 * (np.sin(2 * np.pi * 23 * T(0.28)) > 0))
    return mix(0.8, (0, rustle, 0.5), (0.05, tone(0.6, 880, tau=0.12), 0.7), (0.13, tone(0.6, 1318, tau=0.2), 0.8))


@sound
def treasure():
    p = [(i * 0.055, tone(1.0, f, tau=0.35) + 0.3 * tone(1.0, f * 3, tau=0.08), 0.6) for i, f in enumerate((587, 740, 880, 1175, 1480, 1760))]
    shimmer = hp(noise(1.2), 6000) * env(1.2, 0.3) * (0.5 + 0.5 * np.sin(2 * np.pi * 17 * T(1.2)))
    return room(mix(1.5, *p, (0.2, shimmer, 0.12)), 0.6, 0.3, 7000)


@sound
def key(): return mix(0.6, *[(a, tone(0.3, f, tau=0.05), 0.6) for a, f in ((0, 3100), (0.045, 4200), (0.1, 3500), (0.15, 5100))])


@sound
def plate(): return mix(0.6, (0, tone(0.3, 130, 60, tau=0.07), 1), (0, lp(noise(0.12), 900) * env(0.12, 0.03), 0.6), (0.1, bp(noise(0.4), 200, 900) * env(0.4, 0.14), 0.7))


@sound
def shut(): return room(mix(0.5, (0, tone(0.4, 95, 45, tau=0.1), 1.2), (0, lp(noise(0.2), 1200) * env(0.2, 0.03), 0.8)), 0.5, 0.3)


@sound
def clock():
    d = 1.6; t = T(d)
    hits = 0.5 + 0.5 * np.sign(np.sin(2 * np.pi * 21 * t))
    x = sum(g * np.sin(2 * np.pi * f * t) for f, g in ((2090, 1), (2660, 0.7), (4170, 0.5), (5870, 0.3)))
    return x * (0.25 + 0.75 * hits) * np.clip((d - t) / 0.4, 0, 1)


@sound
def hide(): return mix(0.35, (0, lp(noise(0.12), 700) * env(0.12, 0.03), 1), (0.09, bp(noise(0.2), 400, 1600) * env(0.2, 0.04), 0.7))


@sound
def unhide(): return hide()[::-1] * 0.8


@sound
def leave():
    clank = sum(tone(0.7, f, tau=0.13) * g for f, g in ((420, 1), (1130, 0.6), (1790, 0.5), (2570, 0.3)))
    whoosh = bp(noise(0.35), 500, 2600) * np.sin(np.pi * T(0.35) / 0.35)
    return room(mix(1.0, (0, whoosh, 0.6), (0.25, clank, 0.5), (0.25, tone(0.3, 110, 60, tau=0.08), 0.8)), 0.6, 0.3)


@sound
def tube():
    d = 0.5; t = T(d)
    air = bp(noise(d), 500, 3200) * np.sin(np.pi * t / d) ** 1.5
    return room(mix(0.7, (0, air, 0.7), (0, tone(d, 180, 900) * np.sin(np.pi * t / d), 0.6), (0.42, tone(0.2, 520, 260, tau=0.05), 1)), 0.4, 0.3)


@sound
def lever():
    clunk = sum(tone(0.3, f, tau=0.05) * g for f, g in ((310, 1), (870, 0.6), (1490, 0.4)))
    down = lp(np.sign(tone(0.7, 420, 55)), 1800) * env(0.7, 0.25)
    return room(mix(1.0, (0, clunk, 1), (0, lp(noise(0.08), 1500) * env(0.08, 0.015), 0.8), (0.12, down, 0.4)), 0.4, 0.25)


@sound
def cap():
    def blow(d):
        t = T(d)
        return (np.sin(2 * np.pi * np.cumsum(2500 + 130 * np.sign(np.sin(2 * np.pi * 38 * t))) / SR) + 0.25 * bp(noise(d), 2000, 6000)) * np.clip(t / 0.01, 0, 1) * np.clip((d - t) / 0.03, 0, 1)
    return room(mix(0.5, (0, blow(0.09), 0.8), (0.13, blow(0.22), 1)), 0.3, 0.2)


@sound
def pop(): return room(mix(0.3, (0, tone(0.12, 330, 900, tau=0.03), 1), (0, lp(noise(0.03), 3000) * env(0.03, 0.006), 0.7)), 0.25, 0.2)


@sound
def whew():
    d = 0.75; t = T(d)
    sigh = bp(noise(d), 700, 2600) * np.sin(np.pi * np.clip(t / d, 0, 1)) ** 0.8 * np.exp(-t / 0.35)
    return room(mix(0.9, (0, sigh, 0.8), (0.02, tone(0.5, 1320, 660) * np.sin(np.pi * T(0.5) / 0.5), 0.35)), 0.3, 0.2)


@sound
def medal():
    p = [(at, tone(1.0, f, tau=0.28) + 0.35 * tone(1.0, f * 2, tau=0.15) + 0.2 * tone(1.0, f * 3, tau=0.08), 0.7) for at, f in ((0, 587), (0.09, 740), (0.18, 880), (0.3, 1175))]
    return room(mix(1.3, *p), 0.6, 0.3, 7000)


@sound
def glass():
    d = 1.8; t = T(d)
    x = sum(g * np.sin(2 * np.pi * D5 * k * t + 0.4 * np.sin(2 * np.pi * 4.6 * t)) * np.exp(-t / q) for k, g, q in ((1, 1, 0.7), (2.71, 0.28, 0.3), (5.15, 0.14, 0.12), (8.4, 0.06, 0.05)))
    return room(x * np.clip(t / 0.012, 0, 1), 1.0, 0.4, 8000)


@sound
def marimba():
    d = 0.7
    x = tone(d, D4, tau=0.17) + 0.35 * tone(d, D4 * 3.93, tau=0.045) + 0.12 * tone(d, D4 * 9.6, tau=0.015)
    return room(x + 0.12 * mix(d, (0, lp(noise(0.02), 2200) * env(0.02, 0.004), 1)), 0.3, 0.15)


@sound
def accordion():
    d = 1.2; t = T(d); x = np.zeros(len(t))
    for det in (0.9955, 1, 1.0048):  # three reeds, slightly out of tune with each other
        for k in range(1, 14):
            x += np.sin(2 * np.pi * D4 * det * k * t + k * det * 9) / k ** 0.9 * (1 if k % 2 else 0.7) * np.exp(-((D4 * k - 900) / 2200) ** 2)
    return room(x * np.clip(t / 0.035, 0, 1) * np.clip((d - t) / 0.16, 0, 1), 0.4, 0.18)


@sound
def shaker(): return hp(noise(0.09), 5200) * np.sin(np.pi * np.clip(T(0.09) / 0.09, 0, 1)) ** 1.6


@sound
def surdo(): return room(mix(0.6, (0, tone(0.6, 92, 62, tau=0.17), 1), (0, lp(noise(0.03), 700) * env(0.03, 0.008), 0.5)), 0.3, 0.12)


@sound
def slide():
    d = 0.45; t = T(d)
    scrape = bp(noise(d), 2600, 7500) * np.exp(-t / 0.16) * (0.7 + 0.3 * np.sin(2 * np.pi * 31 * t))
    return room(mix(0.5, (0, scrape, 0.7), (0, tone(d, 1250, 620) * np.sin(np.pi * t / d) ** 2, 0.16)), 0.3, 0.2)


@sound
def puff():
    d = 0.9; t = T(d)
    return room(mix(1.0, (0, tone(0.2, 210, 60, tau=0.05), 1), (0.01, lp(noise(d), 1500) * np.exp(-t / 0.2), 1.1), (0.05, bp(noise(d), 1800, 5200) * np.exp(-t / 0.3), 0.25)), 0.4, 0.25)


@sound
def luck(): return room(mix(1.0, *[(i * 0.05, tone(0.6, f, tau=0.16) + 0.25 * tone(0.6, f * 3, tau=0.05), 0.6) for i, f in enumerate((1175, 1480, 1760, 2349, 2960))]), 0.6, 0.35, 8000)


@sound
def card():
    d = 0.16; flick = bp(noise(d), 1800, 8000) * env(d, 0.028)
    return mix(0.3, (0, flick, 0.5), (0.05, flick, 0.9), (0.055, tone(0.14, 440, 300, tau=0.03), 0.35))


@sound
def fly():
    d = 1.5; t = T(d); bell = np.sin(np.pi * np.clip(t / d, 0, 1)) ** 1.4
    wind = bp(noise(d), 350, 1900) * bell * (0.8 + 0.2 * np.sin(2 * np.pi * 3 * t))
    return room(mix(1.6, (0, wind, 0.9), (0, tone(d, 260, 780) * bell, 0.18)), 0.5, 0.3)


# ------------------------------------------------------------------ trouble

@sound
def caught():
    d = 1.1; t = T(d)
    brass = np.zeros(len(t))
    for f in (293.7, 349.2, 415.3, 493.9, 587.3):
        for k in range(1, 12):
            brass += np.sin(2 * np.pi * f * k * t * (1 + 0.002 * np.sin(2 * np.pi * 7 * t))) / k ** 0.9
    scratch = bp(noise(0.22), 700, 4500) * np.sin(2 * np.pi * np.cumsum(90 - 60 * np.sin(np.pi * T(0.22) / 0.22)) / SR)
    return room(mix(1.2, (0, scratch, 1.6), (0.12, lp(brass, 3600) * env(d, 0.3, 0.008), 0.22)), 0.5, 0.25)


@sound
def bark():
    def woof(f, d=0.16):
        t = T(d); g = f * (1 + 0.5 * np.exp(-t / 0.03)) * (1 - 0.4 * t / d)
        src = np.sign(np.sin(2 * np.pi * np.cumsum(g) / SR)) + 0.8 * noise(d)
        return (bp(src, 380, 900) + 0.7 * bp(src, 1100, 2000)) * np.sin(np.pi * np.clip(t / d, 0, 1)) ** 0.6
    return room(mix(0.55, (0, woof(190), 1), (0.24, woof(170), 1)), 0.3, 0.2)


@sound
def honk():
    def one(f, d=0.2):
        t = T(d); g = f * (1 + 0.12 * np.sin(np.pi * t / d))
        ph = 2 * np.pi * np.cumsum(g) / SR
        src = sum(np.sin(k * ph) / k ** 0.3 for k in range(1, 18)) + 0.6 * noise(d)
        return (bp(src, 700, 1300) + 0.9 * bp(src, 1900, 2900)) * np.clip(t / 0.01, 0, 1) * np.clip((d - t) / 0.05, 0, 1)
    return room(mix(0.6, (0, one(330), 1), (0.25, one(300, 0.28), 1)), 0.3, 0.15)


@sound
def hoot():
    def one(f, d):
        t = T(d)
        return (np.sin(2 * np.pi * np.cumsum(f * (1 + 0.04 * np.sin(np.pi * t / d))) / SR) + 0.1 * bp(noise(d), 300, 900)) * np.sin(np.pi * t / d) ** 0.7
    return room(mix(0.9, (0, one(410, 0.16), 0.8), (0.24, one(400, 0.5), 1)), 0.6, 0.35)


@sound
def zap():
    d = 0.5; t = T(d)
    return bp(np.sign(np.sin(2 * np.pi * np.cumsum(900 * np.exp(-t / 0.12) + 60) / SR)) + noise(d), 300, 6000) * env(d, 0.12)


@sound
def late():
    d = 1.0; t = T(d)
    buzz = lp(np.sign(np.sin(2 * np.pi * 98 * t)) + np.sign(np.sin(2 * np.pi * 103 * t)), 1500) * np.clip((d - t) / 0.1, 0, 1)
    return room(mix(1.2, (0, lp(noise(0.06), 2500) * env(0.06, 0.012), 1.4), (0.08, buzz, 0.4)), 0.6, 0.3)


@sound
def rewind():  # loops
    d = 0.8; t = T(d)
    chirp = sum(np.sin(2 * np.pi * np.cumsum(f * (1 + 0.35 * np.sin(2 * np.pi * r / d * t))) / SR) for f, r in ((1450, 7), (2150, 11), (980, 5)))
    return 0.35 * chirp * (0.6 + 0.4 * np.sin(2 * np.pi * 20 * t)) + 0.25 * bp(noise(d), 1500, 6000)


@sound
def crack():
    def clack(f): return sum(tone(0.12, f * k, tau=0.014) * g for k, g in ((1, 1), (2.7, 0.6), (4.3, 0.4))) + bp(noise(0.12), 900, 4000) * env(0.12, 0.008)
    return room(mix(0.6, *[(i * 0.085, clack(520 + 90 * (i % 2)), 1) for i in range(5)]), 0.25, 0.25)


# ------------------------------------------------------------------ interface

@sound
def click(): return tone(0.09, 620, 930, tau=0.02) + 0.2 * mix(0.09, (0, hp(noise(0.01), 3000) * env(0.01, 0.002), 1))


@sound
def paper():
    d = 0.55; t = T(d)
    return bp(noise(d), 900, 7000) * np.sin(np.pi * t / d) ** 2 * (0.6 + 0.4 * np.sin(2 * np.pi * 13 * t))


@sound
def stamp(): return room(mix(0.4, (0, tone(0.3, 160, 55, tau=0.06), 1.2), (0, lp(noise(0.1), 2200) * env(0.1, 0.016), 1)), 0.25, 0.2)


@sound
def star(): return room(mix(0.9, (0, tone(0.8, 1175, tau=0.2), 1), (0, tone(0.8, 2350, tau=0.12), 0.4), (0.05, tone(0.8, 1760, tau=0.25), 0.7)), 0.5, 0.3, 8000)


@sound
def step(): return lp(noise(0.05), 1100) * env(0.05, 0.01)


# ------------------------------------------------------------------ midnight

@sound
def launch():
    d = 0.9; t = T(d)
    return (0.5 * tone(d, 700, 2300) * (1 + 0.4 * np.sin(2 * np.pi * 31 * t)) + 0.4 * bp(noise(d), 1500, 6000)) * np.sin(np.pi * t / d) ** 1.4


@sound
def boom():
    x = tone(1.0, 95, 34, tau=0.22) + lp(noise(1.0), 520) * env(1.0, 0.16) * 1.6
    return room(x, 1.2, 0.5, 1400)


@sound
def crackle():
    d = 1.6; x = np.zeros(int(d * SR))
    for at in np.sort(rng.uniform(0, 1, 90) ** 1.5) * (d - 0.05):
        n = noise(0.012) * env(0.012, 0.0025)
        i = int(at * SR); x[i:i + len(n)] += n * rng.uniform(0.3, 1) * (1 - at / d)
    return hp(x, 2200)


# A crowd shouting: additive voices, every harmonic shaped by moving vowel formants, plus noise consonants.
VOWEL = {
    'EH': (580, 1800, 2500), 'IH': (400, 1990, 2600), 'IY': (290, 2290, 3010), 'AE': (700, 1720, 2450), 'AH': (660, 1190, 2450),
    'AO': (580, 860, 2450), 'UW': (320, 900, 2250), 'EY': (460, 2050, 2650), 'AA': (740, 1110, 2500), 'N': (260, 1500, 2500),
    'V': (260, 1100, 2300), 'R': (400, 1150, 1600), 'W': (300, 620, 2200), 'AX': (500, 1450, 2500), 'Y': (280, 2250, 3000), 'P': (400, 1100, 2400),
}
NOISY = {'S': (4500, 11000, 0.5), 'T': (3000, 9000, 0.7), 'F': (2500, 9000, 0.25), 'TH': (2500, 8000, 0.2), 'K': (1500, 4000, 0.6), 'H': (700, 3500, 0.25), 'p': (500, 3000, 0.5)}
WORDS = {
    10: 'T:.05 EH:.2 N:.13', 9: 'N:.07 AA:.13 IY:.12 N:.11', 8: 'EY:.14 IY:.1 _:.04 T:.06', 7: 'S:.11 EH:.12 V:.05 AX:.08 N:.12',
    6: 'S:.11 IH:.14 _:.03 K:.04 S:.12', 5: 'F:.09 AA:.14 IY:.1 V:.09', 4: 'F:.09 AO:.2 R:.14', 3: 'TH:.07 R:.07 IY:.26', 2: 'T:.06 UW:.32',
    1: 'W:.09 AH:.2 N:.14', 0: 'H:.07 AE:.15 _:.03 p:.03 IY:.13 N:.07 UW:.22 Y:.06 IY:.12 R:.3',
}


def voice(script, f0, scale, shout=1.0):
    parts = [(p.split(':')[0], float(p.split(':')[1])) for p in script.split()]
    d = sum(x for _, x in parts); t = T(d); n = len(t)
    times, forms, amps, hiss = [], [], [], np.zeros(n)
    at, last = 0.0, None
    nxt = [next((q for q, _ in parts[i:] if q in VOWEL), 'AX') for i in range(len(parts))]
    for i, (p, q) in enumerate(parts):
        v = VOWEL[p] if p in VOWEL else VOWEL[last or nxt[i]]
        g = {'N': 0.4, 'V': 0.35, 'W': 0.6, 'R': 0.7, 'Y': 0.7}.get(p, 1.0) if p in VOWEL else 0.0
        times += [at + q * 0.25, at + q * 0.8]; forms += [v, v]; amps += [g, g]
        if p in NOISY:
            a, b, lvl = NOISY[p]
            i0, i1 = int(at * SR), min(n, int((at + q) * SR)); m = i1 - i0
            hiss[i0:i1] += bp(noise(q + 0.01)[:m], a, min(b, SR / 2 - 200)) * lvl * np.sin(np.pi * np.linspace(0.02, 0.98, m)) ** 0.5
        if p in VOWEL: last = p
        at += q
    F = [np.interp(t, times, [f[j] * scale for f in forms]) for j in range(3)]
    A = np.interp(t, times, amps)
    pitch = f0 * (1.12 - 0.22 * (t / d) ** 1.5) * (1 + 0.012 * np.sin(2 * np.pi * 5 * t + rng.uniform(0, 6)))
    ph = 2 * np.pi * np.cumsum(pitch) / SR
    x = np.zeros(n)
    for k in range(1, int(3800 / f0) + 1):
        fk = pitch * k
        e = sum(g * np.exp(-0.5 * ((fk - f) / bw) ** 2) for f, g, bw in zip(F, (1, 0.8, 0.45), (95, 130, 180)))
        x += np.sin(k * ph + rng.uniform(0, 6)) * (e + 0.02) / k ** 0.15
    return (x * A + hiss * 1.4) * np.clip(t / 0.015, 0, 1) * np.clip((d - t) / 0.06, 0, 1)


def crowd(script, people=9, length=0.95):
    out = np.zeros(int(length * SR))
    for i in range(people):
        low = i % 2 == 0
        v = voice(script, rng.uniform(135, 190) if low else rng.uniform(230, 310), rng.uniform(0.96, 1.03) if low else rng.uniform(1.1, 1.2))
        out += mix(length, (rng.uniform(0, 0.035), v / (np.abs(v).max() + 1e-9), rng.uniform(0.6, 1)))
    return room(out, 0.5, 0.28, 3500)


for _n in WORDS:
    SOUNDS[f'say{_n}' if _n else 'hny'] = (lambda n=_n: crowd(WORDS[n], 9 if n else 14, 0.8 if n else 1.6))


@sound
def cheer():
    d = 3.6; t = T(d); out = np.zeros(len(t))
    for i in range(26):
        f0 = rng.uniform(170, 420); q = rng.uniform(0.7, 1.6)
        v = voice(f'{rng.choice(["AE", "EY", "UW", "AA"])}:{q:.2f} {rng.choice(["EY", "UW", "IY"])}:{q:.2f}', f0, rng.uniform(1, 1.2))
        out += mix(d, (rng.uniform(0, 0.9) ** 1.5, v / np.abs(v).max(), rng.uniform(0.3, 1)))
    whistle = tone(0.5, 1700, 2900) * np.sin(np.pi * T(0.5) / 0.5)
    out = out + 5 * bp(noise(d), 500, 3500) + mix(d, (0.5, whistle, 2.5), (1.4, whistle, 2))
    return out * np.clip(t / 0.12, 0, 1) * np.clip((d - t) / 2.2, 0, 1)


LOUD = {'tick': 0.5, 'ride': 0.5, 'brush': 0.5, 'step': 0.4}



def render(name):
    global rng
    rng = np.random.default_rng(sum(map(ord, name)))  # every sound is reproducible on its own
    x = SOUNDS[name]()
    x = x - x.mean()
    x = x / (np.abs(x).max() + 1e-9) * 0.89 * LOUD.get(name, 1)
    if name != 'rewind':
        # cut the inaudible tail, then fade the last few milliseconds
        loud = np.nonzero(np.abs(x) > 0.004)[0]
        x = x[:loud[-1] + 1]
        m = min(len(x), 200)
        x[-m:] *= np.linspace(1, 0, m)
    wavfile.write(OUT / f'{name}.wav', SR, (x * 32767).astype(np.int16))
    return len(x) * 2


if __name__ == '__main__':
    OUT.mkdir(parents=True, exist_ok=True)
    names = sys.argv[1:] or list(SOUNDS)
    if len(names) > 8:
        from concurrent.futures import ProcessPoolExecutor
        with ProcessPoolExecutor(4) as pool:
            sizes = list(pool.map(render, names, chunksize=3))
    else:
        sizes = [render(n) for n in names]
    print(f'{len(sizes)} sounds, {sum(sizes) / 1e6:.2f} MB')
