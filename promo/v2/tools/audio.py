"""Assemble the V2 voiceover, music bed, sound design and frame-exact timeline."""
import json
import math
import wave
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parents[3]
V2 = ROOT / "promo" / "v2"
BUILD = V2 / "build"
VOICE = BUILD / "voice"
FPS = 30
SR = 48000


def read_wav(path):
    with wave.open(str(path), "rb") as w:
        ch = w.getnchannels()
        sw = w.getsampwidth()
        rate = w.getframerate()
        raw = w.readframes(w.getnframes())
    if sw != 2:
        raise ValueError(f"unsupported sample width {sw}: {path}")
    data = np.frombuffer(raw, dtype="<i2").astype(np.float32) / 32768.0
    if ch > 1:
        data = data.reshape(-1, ch).mean(axis=1)
    return data, rate


def resample(x, src, dst):
    if src == dst:
        return x.astype(np.float32)
    n = int(round(len(x) * dst / src))
    t_old = np.arange(len(x), dtype=np.float64) / src
    t_new = np.arange(n, dtype=np.float64) / dst
    return np.interp(t_new, t_old, x).astype(np.float32)


def place(dst, src, at, gain=1.0):
    i = int(round(at * SR))
    if i >= len(dst):
        return
    n = min(len(src), len(dst) - i)
    if n > 0:
        dst[i:i + n] += src[:n] * gain


def env_fade(x, attack=0.01, release=0.05):
    n = len(x)
    a = max(1, int(attack * SR))
    r = max(1, int(release * SR))
    e = np.ones(n, dtype=np.float32)
    if a < n:
        e[:a] = np.linspace(0, 1, a) ** 1.5
    else:
        e[:] = np.linspace(0, 1, n)
    if r < n:
        e[-r:] *= np.linspace(1, 0, r) ** 1.2
    return x * e


def make_whoosh(dur=0.75, seed=3):
    rng = np.random.default_rng(seed)
    n = int(dur * SR)
    t = np.arange(n) / SR
    noise = rng.normal(0, 0.18, n).astype(np.float32)
    # crude sweeping band emphasis via ring modulation + envelope
    sweep = 0.5 + 0.5 * np.sin(2 * np.pi * (170 + 900 * t / dur) * t)
    x = noise * (0.35 + 0.65 * sweep)
    e = np.sin(np.pi * np.clip(t / dur, 0, 1)) ** 1.7
    return (x * e).astype(np.float32)


def make_boom(dur=1.5, seed=7):
    rng = np.random.default_rng(seed)
    n = int(dur * SR)
    t = np.arange(n) / SR
    f = 55 * np.exp(-1.8 * t) + 32
    phase = 2 * np.pi * np.cumsum(f) / SR
    sub = np.sin(phase) * np.exp(-3.2 * t)
    noise = rng.normal(0, 0.2, n) * np.exp(-14 * t)
    click = rng.normal(0, 0.5, int(0.012 * SR)) * np.exp(-np.linspace(0, 1, int(0.012 * SR)) * 8)
    x = 0.8 * sub + 0.55 * noise
    x[:len(click)] += 0.5 * click
    return x.astype(np.float32)


def make_tick(freq=1380, dur=0.08):
    n = int(dur * SR)
    t = np.arange(n) / SR
    x = np.sin(2 * np.pi * freq * t) * np.exp(-48 * t)
    x += 0.35 * np.sin(2 * np.pi * freq * 1.6 * t) * np.exp(-65 * t)
    return (x * 0.5).astype(np.float32)


def main():
    data = json.loads((V2 / "script.json").read_text(encoding="utf-8"))
    durations = {r["id"]: r for r in json.loads((VOICE / "durations.json").read_text(encoding="utf-8"))}

    lead = 0.30
    tail = 0.55
    sections = []
    cursor = 0.0
    for sec in data["sections"]:
        audio_dur = float(durations[sec["id"]]["duration"])
        dur = max(float(sec.get("min", 0)), audio_dur + lead + tail)
        # frame-exact duration
        frames = int(math.ceil(dur * FPS - 1e-9))
        dur = frames / FPS
        sections.append({
            "id": sec["id"],
            "index": sec["index"],
            "kicker": sec["kicker"],
            "heading": sec["heading"],
            "start": round(cursor, 6),
            "duration": round(dur, 6),
            "frames": frames,
            "audio_duration": round(audio_dur, 3),
        })
        cursor += dur

    total_frames = sum(s["frames"] for s in sections)
    total_duration = total_frames / FPS
    timeline = {
        "fps": FPS,
        "resolution": [1920, 1080],
        "total_frames": total_frames,
        "total_duration": round(total_duration, 6),
        "sections": sections,
    }
    (BUILD / "timeline.json").write_text(json.dumps(timeline, ensure_ascii=False, indent=2), encoding="utf-8")

    n_total = total_frames * SR // FPS
    master = np.zeros(n_total, dtype=np.float32)

    # Voiceover, with a short lead-in per scene.
    for sec in sections:
        arr, rate = read_wav(VOICE / f"{sec['id']}.wav")
        arr = resample(arr, rate, SR)
        arr = env_fade(arr, 0.006, 0.03)
        place(master, arr, sec["start"] + lead, 0.98)

    # Music bed: loop the faction BGM, ducked under narration.
    bgm, bgm_rate = read_wav(BUILD / "bgm.wav")
    if bgm_rate != SR:
        bgm = resample(bgm, bgm_rate, SR)
    trim = int(2.0 * SR)
    if len(bgm) > trim + SR * 4:
        bgm = bgm[trim:]
    reps = int(math.ceil(n_total / max(1, len(bgm)))) + 1
    bed = np.tile(bgm, reps)[:n_total]
    bed = bed / (np.max(np.abs(bed)) + 1e-9)
    bed *= 0.13
    fade_in = int(2.0 * SR)
    bed[:fade_in] *= np.linspace(0, 1, fade_in) ** 1.3
    fade_out = int(4.0 * SR)
    bed[-fade_out:] *= np.linspace(1, 0, fade_out) ** 1.2
    master += bed

    # Transition whooshes and impacts.
    for i, sec in enumerate(sections):
        if i > 0:
            wh = make_whoosh(0.70 + 0.05 * (i % 2), seed=10 + i)
            place(master, wh, sec["start"] - 0.28, 0.20)
    for idx, gain in [(0, 0.32), (2, 0.20), (6, 0.22), (7, 0.26)]:
        if idx < len(sections):
            place(master, make_boom(seed=40 + idx), sections[idx]["start"] + 0.05, gain)

    # Keyword page ticks: four pages across the keyword scene.
    kw = next(s for s in sections if s["id"] == "keywords")
    for p in range(4):
        at = kw["start"] + kw["duration"] * p / 4.0
        place(master, make_tick(), at, 0.11)

    # Gentle master bus: remove DC, soft-limit, normalize.
    master -= float(np.mean(master))
    peak = float(np.max(np.abs(master))) + 1e-9
    master = np.tanh((master / peak) * 1.2) / np.tanh(1.2)
    master *= 0.92 / (float(np.max(np.abs(master))) + 1e-9)
    pcm = (np.clip(master, -1, 1) * 32767).astype("<i2")
    stereo = np.column_stack([pcm, pcm]).reshape(-1)
    with wave.open(str(BUILD / "master.wav"), "wb") as w:
        w.setnchannels(2)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes(stereo.tobytes())

    print(json.dumps(timeline, ensure_ascii=False, indent=2))
    print(f"master.wav: {total_duration:.2f}s, {n_total} samples @ {SR}Hz stereo")


if __name__ == "__main__":
    main()
