# Mixes typography-narration.mp3 with the sound kit: each effect is shifted so its peak lands on its cue time.
#   python3 mix.py sfx.json duration from to out.wav
import json, subprocess, sys, os
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); KIT = os.path.join(HERE, "..", "sounds"); SR = 48000
def load(f):
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", f, "-f", "f32le", "-ac", "1", "-ar", str(SR), "-"], capture_output=True, check=True).stdout
    return np.frombuffer(raw, dtype=np.float32).copy()
ev, dur, t0, t1, out = json.load(open(sys.argv[1])), float(sys.argv[2]), float(sys.argv[3]), float(sys.argv[4]), sys.argv[5]
mix = np.zeros(int(dur * SR) + SR, dtype=np.float32)
voice = load(os.path.join(HERE, "typography-narration.mp3")); mix[:len(voice)] += voice
cache = {}
for e in ev:
    if e["n"] not in cache:
        x = load(os.path.join(KIT, e["n"] + ".mp3"))
        env = np.convolve(np.abs(x), np.ones(480) / 480, mode="same")      # 10 ms envelope
        cache[e["n"]] = (x / (np.abs(x).max() + 1e-9), int(env.argmax()))
    x, peak = cache[e["n"]]
    start = int(e["t"] * SR) - peak
    if start < 0: x, start = x[-start:], 0
    end = min(len(mix), start + len(x)); mix[start:end] += x[:end - start] * e["g"]
mix = mix[int(t0 * SR):int(t1 * SR)]
mix = np.tanh(mix * 1.2) / np.tanh(1.2)                                     # gentle limiter
import wave
with wave.open(out, "wb") as w:
    w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((np.clip(mix, -1, 1) * 32767).astype(np.int16).tobytes())
print(f"mixed voice + {len(ev)} effects")
