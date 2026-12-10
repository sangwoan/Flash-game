# the version without the melody against the song (v3.33): loudness (K-weighted and phone, blended as in loud.py) after the
# intro, the trim that would make them equal, spectral tilt, and how far the jam's bars spread (its scenes rise and fall)
import numpy as np, sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from analyze import load, META, SR, spectrum
from loud import weighted
def blend(x):
    lk = 10 * np.log10(np.mean(weighted(x, 'k') ** 2) * 2) - 0.691; lp = 10 * np.log10(np.mean(weighted(x, 'p') ** 2) * 2); return (lk + lp) / 2
ids = sys.argv[1].split(',') if len(sys.argv) > 1 else [k for k in META if not k.endswith(('-tonal', '-jam', '-boss')) and '-' not in k]
for id in ids:
    s, j = id, id + '-jam'
    if s not in META or j not in META: continue
    out = []
    for nm in (s, j):
        x = load(nm); m = META[nm]; sd = m['sd']; a = int((0.06 + 4 * 16 * sd) * SR); e = int((0.06 + m['bars'] * 16 * sd) * SR); out.append((x[a:e], m, sd))
    ls, lj = blend(out[0][0]), blend(out[1][0])
    x, m, sd = out[1]; bars = [10 * np.log10(np.mean(x[int(b * 16 * sd * SR):int((b + 1) * 16 * sd * SR)] ** 2) + 1e-12) for b in range(m['bars'] - 4)]
    tilt = spectrum(j)[1]
    print(f'{id:8s} song {ls:6.1f}  jam {lj:6.1f}  jam-song {lj - ls:+5.1f} dB  -> jamTrim {10 ** ((ls - lj) / 20):.3f}   jam tilt {tilt:5.2f} dB/oct   jam bars {min(bars):6.1f}..{max(bars):6.1f} (p10 {np.percentile(bars, 10):6.1f}, p90 {np.percentile(bars, 90):6.1f})')
