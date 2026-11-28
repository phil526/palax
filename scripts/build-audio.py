#!/usr/bin/env python3
"""Builds the game's recorded sound from the recordings in audio/originals.

    python3 -I scripts/build-audio.py [sfx] [voice] [music] [find]   (no words: all three;
                                      find: look for the music's loop points again, slow)

audio/originals/sfx/<sound>_<take>.mp3   one clip per take of each effect
audio/originals/voice/vNNN.mp3           one clip per spoken line, numbered as audio/voice-lines.json
audio/originals/music/<piece>.mp3        the soundtrack (win and lose are jingles and go with the effects)

It writes public/assets/palax/audio/ and src/audio/recorded.json (what src/audio/recorded.ts reads):

  sfx.mp3            every effect, one after another, behind a click at 0.1 s that tells the game
                     where the clips lie once a browser has decoded the file
  voice-<pack>.mp3   the spoken lines of one world (or 'common'), packed the same way
  <piece>.mp3        music, one file each; a looping piece is cut so that jumping from the end of
                     its loop to the start cannot be heard (see bake_loop)

Each effect is trimmed to its attack, cut to about the length of the sound it replaces, and set to
that sound's loudness (audio/levels.json, measured from the worked-out sounds in src/audio).
Needs numpy and the ffmpeg program.
"""
import json, os, subprocess, sys, tempfile, wave
import numpy as np

SR = 44100
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, 'audio', 'originals')
OUT = os.path.join(ROOT, 'public', 'assets', 'palax', 'audio')
MANIFEST = os.path.join(ROOT, 'src', 'audio', 'recorded.json')
SYNC = 0.1          # where the click sits in a packed file, seconds
GAP = 0.08          # silence between packed clips
TMP = tempfile.mkdtemp(prefix='palax-audio-')


def decode(path, ch=1):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-f', 'f32le', '-ac', str(ch), '-ar', str(SR), '-'],
                         stdin=subprocess.DEVNULL, capture_output=True, check=True).stdout
    x = np.frombuffer(raw, dtype=np.float32).astype(np.float64)
    return x if ch == 1 else x.reshape(-1, ch)


def encode(x, path, kbps):
    x = np.clip(x, -1, 1)
    tmp = os.path.join(TMP, 'enc.wav')
    with wave.open(tmp, 'wb') as w:
        w.setnchannels(1 if x.ndim == 1 else x.shape[1]); w.setsampwidth(2); w.setframerate(SR)
        w.writeframes((x * 32767).round().astype('<i2').tobytes())
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', tmp, '-c:a', 'libmp3lame', '-b:a', '%dk' % kbps, path],
                   stdin=subprocess.DEVNULL, check=True)
    return os.path.getsize(path)


def env(x, ms=4):
    """How loud the sound is around each sample (a short running average of its size)."""
    n = max(1, int(SR * ms / 1000))
    return np.convolve(np.abs(x), np.ones(n) / n, 'same')


def loud(x, ms=150):
    """The loudness of the loudest stretch of that length (root mean square)."""
    n = int(SR * ms / 1000)
    if len(x) < n: x = np.concatenate([x, np.zeros(n - len(x))])
    c = np.concatenate([[0.0], np.cumsum(x * x)])
    return float(np.sqrt(np.max(c[n:] - c[:-n]) / n))


def fade(x, a_ms, r_ms):
    x = x.copy(); a = min(len(x) // 2, int(SR * a_ms / 1000)); r = min(len(x) - a, int(SR * r_ms / 1000))
    if a: x[:a] *= np.linspace(0, 1, a)
    if r: x[-r:] *= np.cos(np.linspace(0, np.pi / 2, r)) ** 2
    return x


def pack(clips, path, kbps):
    """Lay clips end to end behind the click. Returns (start, length) of each, in seconds."""
    lead = np.zeros(int(SR * 0.3)); k = int(SR * SYNC)
    lead[k:k + 15] = 0.9 * np.sin(2 * np.pi * np.arange(15) / 15)      # one cycle at about 3 kHz
    parts, at, t = [lead], [], len(lead)
    for c in clips:
        at.append((round(t / SR, 4), round(len(c) / SR, 4)))
        parts += [c, np.zeros(int(SR * GAP))]; t += len(c) + int(SR * GAP)
    size = encode(np.concatenate(parts), path, kbps)
    back = decode(path)                                                  # where did the click really land?
    hit = int(np.argmax(np.abs(back[:SR // 2]) > 0.25))
    return at, size, hit / SR - SYNC


# ---- effects -----------------------------------------------------------------------------------
def build_sfx(man):
    levels = json.load(open(os.path.join(ROOT, 'audio', 'levels.json')))
    takes = {}
    for f in sorted(os.listdir(os.path.join(SRC, 'sfx'))):
        name, take = f[:-4].rsplit('_', 1); takes.setdefault(name, []).append(os.path.join(SRC, 'sfx', f))
    for j in ('win', 'lose'):
        p = os.path.join(SRC, 'music', j + '.mp3')
        if os.path.exists(p): takes[j] = [p]
    clips, index, rows = [], {}, []
    for name in sorted(takes):
        lv = levels.get(name)
        if not lv: print('  no level for', name, '(left out)'); continue
        jingle = name in ('win', 'lose')
        cap = 8.0 if jingle else min(6.0, max(0.12, lv['dur'] * 1.5 + 0.1))
        for path in takes[name]:
            x = decode(path); e = env(x); pk = float(e.max())
            if pk < 0.003: print('  silent:', path); continue
            on = int(np.argmax(e > max(0.012, 0.12 * pk)))
            x = x[max(0, on - int(SR * 0.003)):]
            x = x[:int(SR * cap)]
            e = env(x, 12); alive = np.nonzero(e > 0.03 * e.max())[0]
            x = x[:min(len(x), alive[-1] + int(SR * 0.03))]
            x = fade(x, 2, min(250, 1000 * 0.4 * len(x) / SR))
            want = lv['rms'] * (1.0 if not jingle else 1.6)
            g = want / max(1e-6, loud(x))
            g = min(g, min(0.98, lv['peak'] * 1.15 if not jingle else 0.95) / max(1e-6, float(np.abs(x).max())))
            x = x * g
            index.setdefault(name, []).append(len(clips)); clips.append(x)
            rows.append('  %-13s %5.2fs (was %4.2fs)  loud %.2f (want %.2f)  peak %.2f' % (os.path.basename(path)[:-4], len(x) / SR, lv['dur'], loud(x), lv['rms'], np.abs(x).max()))
    at, size, off = pack(clips, os.path.join(OUT, 'sfx.mp3'), 128)
    man['sfx'] = {'file': 'sfx.mp3', 'clips': {n: [list(at[i]) for i in ix] for n, ix in index.items()}}
    print('\n'.join(rows))
    print('sfx.mp3: %d sounds, %d clips, %.1f s, %d kB (click lands %+.1f ms from where it was put)' % (len(index), len(clips), at[-1][0] + at[-1][1], size // 1024, off * 1000))


# ---- voices ------------------------------------------------------------------------------------
def unknown_signal(x):
    """The Lyria signal is not a person on a radio: echoes behind the voice and a slow flutter."""
    n = len(x) + int(SR * 0.6); y = np.zeros(n); y[:len(x)] = x
    for d, g in ((0.13, 0.5), (0.26, 0.32), (0.39, 0.2), (0.52, 0.12)):
        k = int(SR * d); y[k:k + len(x)] += g * x
    t = np.arange(n) / SR
    y = y * (0.72 + 0.28 * np.sin(2 * np.pi * 7.5 * t)) + 0.28 * y * np.sin(2 * np.pi * 140 * t)
    return y


def build_voice(man):
    lines = json.load(open(os.path.join(ROOT, 'audio', 'voice-lines.json')))
    packs, total = {}, 0
    for l in lines:
        path = os.path.join(SRC, 'voice', 'v%03d.mp3' % l['i'])
        if not os.path.exists(path): print('  no recording for line', l['i'], l['key']); continue
        x = decode(path); e = env(x, 10); pk = float(e.max())
        live = np.nonzero(e > 0.035 * pk)[0]
        x = x[max(0, live[0] - int(SR * 0.03)):min(len(x), live[-1] + int(SR * 0.12))]
        if l['who'] == 'signal': x = unknown_signal(x)
        x = x * (0.10 / max(1e-6, loud(x, 400)))
        x = np.tanh(x / 0.8) * 0.8                                       # the odd shouted peak, rounded off
        x = fade(x, 4, 60)
        packs.setdefault(l['pack'], []).append((l['key'], x)); total += len(x) / SR
    man['voice'] = {'packs': {}, 'lines': {}}
    for pk, items in sorted(packs.items()):
        f = 'voice-%s.mp3' % pk
        at, size, off = pack([x for _, x in items], os.path.join(OUT, f), 96)
        man['voice']['packs'][pk] = f
        for (key, _), (t, d) in zip(items, at): man['voice']['lines'][key] = [pk, t, d]
        print('%s: %d lines, %.0f s, %d kB (click %+.1f ms)' % (f, len(items), at[-1][0] + at[-1][1], size // 1024, off * 1000))
    print('voices: %d lines, %.0f s spoken' % (len(man['voice']['lines']), total))


# ---- music -------------------------------------------------------------------------------------
LOOPS = ('title', 'brief', 'themeA', 'tuneKoran', 'tuneVelta', 'tuneDraxis', 'tuneNexus', 'tuneLyria', 'tuneBoss', 'results', 'failed')
ONCE = ('themeB', 'titleHit')
MARGIN = 0.3        # the loop still joins cleanly if a browser decodes the file this much early or late


def features(m):
    """What the music sounds like, 43 times a second: the energy in 48 bands, each moment scaled alike."""
    n, hop = 2048, 1024
    frames = 1 + (len(m) - n) // hop
    win = np.hanning(n)
    edges = np.unique(np.round(np.geomspace(2, n // 2, 49)).astype(int))
    F = np.empty((frames, len(edges) - 1))
    for i in range(frames):
        s = np.abs(np.fft.rfft(m[i * hop:i * hop + n] * win)) ** 2
        F[i] = np.log1p(1e4 * np.add.reduceat(s, edges[:-1])[:len(edges) - 1])
    F -= F.mean(axis=1, keepdims=True)
    F /= np.maximum(1e-9, np.linalg.norm(F, axis=1, keepdims=True))
    return F, hop


def find_loop(m, min_len):
    """The two moments (t0 early, t1 late) around which the music is most alike: a jump from t1 back to t0."""
    F, hop = features(m); fps = SR / hop; N = len(F)
    W = int(2.0 * fps)                                                   # compare two seconds either side
    e = np.sqrt(np.convolve(m * m, np.ones(SR) / SR, 'same'))[::hop][:N]  # loudness, to keep out of fades
    full = np.median(e)
    best = (-1, 0, 0, 0.0)
    for L in range(int(min_len * fps), N - int(6 * fps)):
        s = np.einsum('ij,ij->i', F[:N - L], F[L:])                      # likeness of each moment and the one L later
        c = np.concatenate([[0.0], np.cumsum(s)])
        lo, hi = int(3.5 * fps) + W, N - L - W - int(1.5 * fps)
        if hi <= lo: continue
        t = np.arange(lo, hi)
        score = (c[t + W] - c[t - W]) / (2 * W)
        score[e[t + L] < 0.55 * full] = -1                               # not while the piece is dying away
        score[e[t] < 0.4 * full] = -1
        k = int(np.argmax(score)); sc = float(score[k]) + 4e-6 * L       # of near equals, the longer loop
        if sc > best[0]: best = (sc, t[k], L, float(score[k]))
    _, a, L, sc = best
    return a * hop, (a + L) * hop, sc


def refine(m, a, b):
    """Slide t0 by up to 30 ms so the two waveforms line up, and say how alike they then are."""
    w, r = int(SR * 0.06), int(SR * 0.03)
    if a - w - r < 0 or b + w > len(m): return a, 0.0
    y = m[b - w:b + w]; best = (-2, 0)
    for d in range(-r, r + 1, 3):
        x = m[a + d - w:a + d + w]
        c = float(np.dot(x, y) / max(1e-9, np.linalg.norm(x) * np.linalg.norm(y)))
        if c > best[0]: best = (c, d)
    return a + best[1], best[0]


def bake_loop(x, a, b, X):
    """Cut the piece so that playing up to b and jumping to a is seamless: the last stretch before b
    is cross-faded into what came before a, MARGIN seconds early, and what follows a is copied in
    after b, so a browser that is a little out still joins on identical sound."""
    M = int(SR * MARGIN); X = int(SR * X)
    f = np.sin(np.linspace(0, np.pi / 2, X))[:, None] ** 2
    head = x[:b - X - M]
    cross = x[b - X - M:b - M] * (1 - f) + x[a - X - M:a - M] * f
    tail = x[a - M:a + M].copy()
    tail[-int(SR * 0.05):] *= np.linspace(1, 0, int(SR * 0.05))[:, None]
    return np.concatenate([head, cross, tail])


def build_music(man):
    man['music'] = {}; total = 0
    lp = os.path.join(ROOT, 'audio', 'loops.json')                        # delete a piece from it to look again
    found = json.load(open(lp)) if os.path.exists(lp) and 'find' not in sys.argv else {}
    for name in LOOPS + ONCE:
        path = os.path.join(SRC, 'music', name + '.mp3')
        if not os.path.exists(path): print('  no file for', name); continue
        x = decode(path, 2); m = x.mean(axis=1)
        e = env(m, 50); live = np.nonzero(e > 0.01 * e.max())[0]
        x = x[live[0]:min(len(x), live[-1] + int(SR * 0.2))]; m = x.mean(axis=1)
        loop, note = None, 'plays once'
        if name in LOOPS:
            n = len(m) / SR
            if name in found: a, b, sc, corr = found[name]                # found on an earlier run (audio/loops.json)
            else:
                a, b, sc = find_loop(m, min(40.0, n * 0.45))
                a, corr = refine(m, a, b)
                found[name] = [int(a), int(b), round(sc, 4), round(corr, 4)]
            X = 0.15 if corr > 0.6 else (0.6 if sc > 0.9 else 2.0)
            if sc < 0.75:                                                # nothing comes round again: fade the end into the start
                a, b, X = int(SR * 3.0), len(m) - int(SR * 0.5), 2.2
            x = bake_loop(x, a, b, X); loop = [round(a / SR, 6), round(b / SR, 6)]
            note = 'loops %.2f to %.2f s (%.1f s), alike %.3f, waves %.2f, fade %.2f s' % (a / SR, b / SR, (b - a) / SR, sc, corr, X)
        else:
            x[-int(SR * 0.3):] *= np.linspace(1, 0, int(SR * 0.3))[:, None]
        m = x.mean(axis=1)
        g = min(0.15 / max(1e-6, float(np.sqrt(np.mean(m * m)))), 0.97 / float(np.abs(x).max()))
        x = x * g
        size = encode(x, os.path.join(OUT, name + '.mp3'), 160); total += size
        if loop:                                                         # heard back from the file: is the sound either side of the jump the same?
            y = decode(os.path.join(OUT, name + '.mp3')); w = int(SR * 0.2); a0, b0 = int(loop[0] * SR), int(loop[1] * SR)
            u, v = y[a0 - w:a0 + w], y[b0 - w:b0 + w]
            note += ', join %.3f' % (float(np.dot(u, v)) / max(1e-9, float(np.linalg.norm(u) * np.linalg.norm(v))))
        man['music'][name] = {'file': name + '.mp3', 'len': round(len(x) / SR, 3), 'loop': loop, 'gain': 1.0}
        print('%-11s %6.1f s  %4d kB  gain %.2f  %s' % (name, len(x) / SR, size // 1024, g, note))
    json.dump(found, open(lp, 'w'), indent=1, sort_keys=True)
    print('music: %d pieces, %.1f MB' % (len(man['music']), total / 1e6))


def main():
    what = [a for a in sys.argv[1:] if a in ('sfx', 'voice', 'music')] or ['sfx', 'voice', 'music']
    os.makedirs(OUT, exist_ok=True)
    man = json.load(open(MANIFEST)) if os.path.exists(MANIFEST) else {}
    man.setdefault('sfx', None); man.setdefault('music', {}); man.setdefault('voice', {'packs': {}, 'lines': {}})
    man['v'] = 1
    if 'sfx' in what: build_sfx(man)
    if 'voice' in what: build_voice(man)
    if 'music' in what: build_music(man)
    with open(MANIFEST, 'w') as f: json.dump(man, f, separators=(',', ':')); f.write('\n')
    print('wrote', os.path.relpath(MANIFEST, ROOT))


main()
