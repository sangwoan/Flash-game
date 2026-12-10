# listening audit: clicks on tonal stems, spectral balance, per-bar level drift on full mixes
import numpy as np, json, sys, os
D = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'out', 'audit'); SR = 44100
META = json.load(open(os.path.join(D, 'meta.json')))
def load(name):
    a = np.fromfile(os.path.join(D, name + '.pcm'), dtype='<i2').astype(np.float32) / 32767
    return a.reshape(-1, 2)
def hp_fft(x, fc):
    X = np.fft.rfft(x); f = np.fft.rfftfreq(len(x), 1 / SR); X[f < fc] = 0; X[(f >= fc) & (f < fc * 1.25)] *= ((f[(f >= fc) & (f < fc * 1.25)] - fc) / (fc * 0.25)); return np.fft.irfft(X, len(x))
def movmax(x, w):
    from numpy.lib.stride_tricks import sliding_window_view as sw
    pad = np.pad(x, (w // 2, w - w // 2 - 1), mode='edge'); return sw(pad, w).max(axis=1)
def clicks(name):
    x = load(name).mean(axis=1); sd = META[name]['sd']
    h = np.abs(hp_fft(x, 12000)); env = np.convolve(h, np.ones(44) / 44, mode='same')  # 1 ms
    # baseline: median of the envelope over 250 ms blocks, interpolated
    B = int(0.25 * SR); nb = len(env) // B; med = np.array([np.median(env[i * B:(i + 1) * B]) for i in range(nb)] + [np.median(env[nb * B:]) if len(env) > nb * B else 0])
    base = np.interp(np.arange(len(env)), np.arange(len(med)) * B + B / 2, med)
    pk = h.max(); score = env / (base + 2e-6)
    idx = np.where((score > 12) & (env > 3e-5))[0]
    ev = []
    for i in idx:
        if ev and i - ev[-1][0] < SR * 0.01: 
            if env[i] > ev[-1][1]: ev[-1] = (i, env[i], score[i])
            continue
        ev.append((i, env[i], score[i]))
    def where(i):
        t = i / SR - 0.06; st = t / sd; bar = int(st // 16); return f'{i / SR:6.2f}s bar {bar} step {st - bar * 16:4.1f}'
    return ev, where, float(20 * np.log10(np.sqrt(np.mean(h ** 2)) + 1e-12))
def spectrum(name):
    x = load(name).mean(axis=1); n = 8192; w = np.hanning(n); acc = np.zeros(n // 2 + 1); k = 0
    for i in range(0, len(x) - n, n // 2): acc += np.abs(np.fft.rfft(x[i:i + n] * w)) ** 2; k += 1
    f = np.fft.rfftfreq(n, 1 / SR); P = acc / k; tot = P[(f > 20)].sum()
    bands = [(20, 60), (60, 250), (250, 1000), (1000, 2000), (2000, 5000), (5000, 10000), (10000, 20000)]
    frac = [10 * np.log10(P[(f >= a) & (f < b)].sum() / tot + 1e-12) for a, b in bands]
    # tilt: dB per octave of the octave-band levels 125 Hz..8 kHz
    oc = [125 * 2 ** i for i in range(7)]; lv = [10 * np.log10(P[(f >= c / 2 ** 0.5) & (f < c * 2 ** 0.5)].sum() + 1e-12) for c in oc]
    tilt = np.polyfit(np.log2(oc), lv, 1)[0]
    return frac, tilt, lv
def bars(name):
    x = load(name); m = META[name]; sd = m['sd'] / (1.06 if '-boss' in name else 1); out = []
    for b in range(m['bars']):
        a = int((0.06 + b * 16 * sd) * SR); e = int((0.06 + (b + 1) * 16 * sd) * SR); seg = x[a:e]
        out.append(10 * np.log10(np.mean(seg ** 2) + 1e-12))
    return np.array(out), float(np.abs(x).max())
if __name__ == '__main__':
    mode = sys.argv[1] if len(sys.argv) > 1 else 'clicks'
    names = [k for k in META if (k.endswith('-tonal') if mode == 'clicks' else not k.endswith('-tonal'))]
    if len(sys.argv) > 2: names = [n for n in names if n.split('-')[0] in sys.argv[2].split(',')]
    for nm in names:
        if mode == 'clicks':
            ev, where, hfl = clicks(nm); ev.sort(key=lambda e: -e[1])
            print(f'{nm:16s} HF(>12k) rms {hfl:6.1f} dB  clicks {len(ev)}' + ''.join(f'\n    {where(i)}  env {20*np.log10(v):6.1f} dB  x{s:5.0f}' for i, v, s in ev[:6]))
        elif mode == 'spec':
            frac, tilt, lv = spectrum(nm)
            print(f'{nm:16s} tilt {tilt:5.2f} dB/oct  bands ' + ' '.join(f'{v:6.1f}' for v in frac) + '   oct125..8k ' + ' '.join(f'{v - lv[0]:5.1f}' for v in lv))
        else:
            b, pk = bars(nm); m = META[nm]
            # song: I4, then two 28-bar laps (A B A2 R, then G B A2 R); bars 4-31 against 32-59 (G differs from A on purpose)
            l1, l2 = b[4:32], b[32:60]
            print(f'{nm:16s} peak {pk:.3f}  lap1 {10*np.log10(np.mean(10**(l1/10))):6.1f} lap2 {10*np.log10(np.mean(10**(l2/10))):6.1f}  max |lap2-lap1| per bar {np.max(np.abs(l2 - l1)) if len(l2) == len(l1) else float("nan"):.2f} dB  bar range {b[4:].min():.1f}..{b[4:].max():.1f}')
