# loudness per track: K-weighted (BS.1770-like, ungated) and through a phone-speaker curve (HP 350 Hz 24 dB/oct, LP 10 kHz)
import numpy as np, json, sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from analyze import load, META, SR
def weighted(x, kind):
    X = np.fft.rfft(x, axis=0); f = np.fft.rfftfreq(len(x), 1 / SR); f[0] = 1e-3
    if kind == 'k':
        hp = (f / 38) ** 2 / np.sqrt((1 - (f / 38) ** 2) ** 2 + ((f / 38) / 0.5) ** 2)
        sh = 1 + (10 ** (4 / 20) - 1) * (f ** 2 / (f ** 2 + 1500 ** 2)); H = hp * sh
    else:
        H = 1 / np.sqrt(1 + (350 / f) ** 8) / np.sqrt(1 + (f / 10000) ** 4)
    return np.fft.irfft(X * H[:, None], len(x), axis=0)
if __name__ == '__main__':
    names = [k for k in META if not k.endswith('-tonal') and (len(sys.argv) < 2 or k.split('-')[0] in sys.argv[1].split(','))]
    rows = []
    for nm in names:
        x = load(nm); m = META[nm]; sd = m['sd']; a = int((0.06 + 4 * 16 * sd) * SR); e = int((0.06 + min(60, m['bars']) * 16 * sd) * SR); x = x[a:e]
        lk = 10 * np.log10(np.mean(weighted(x, 'k') ** 2) * 2) - 0.691; lp = 10 * np.log10(np.mean(weighted(x, 'p') ** 2) * 2); lr = 10 * np.log10(np.mean(x ** 2) * 2)
        rows.append((nm, lr, lk, lp))
    mk = np.mean([r[2] for r in rows]); mp = np.mean([r[3] for r in rows])
    TR = {}
    for nm, lr, lk, lp in rows: TR[nm] = (lk + lp) / 2
    mb = np.mean(list(TR.values()))
    for nm, lr, lk, lp in rows: print(f'{nm:10s} blend {TR[nm] - mb:+.1f}  trim x{10 ** ((mb - TR[nm]) / 20):.3f}  ', end=''); print(f'{nm:10s} rms {lr:6.1f}  LUFS~ {lk:6.1f} ({lk - mk:+.1f})  phone {lp:6.1f} ({lp - mp:+.1f})  phone-minus-K {lp - lk:+.1f}')
