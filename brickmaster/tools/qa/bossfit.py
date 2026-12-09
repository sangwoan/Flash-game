# v3.30 boss skill HP factors (BAL.bossSkillHp) from evalvar.sh runs in out/ (DESIGN.md v3.30).
# For each skill: <k>-off (its theme, no boss skills) against <k>-on (every boss has the skill, HP x1), and for some a
# <k>-fx run with a known HP factor. The boss HP slope (logit of clearing per ln boss HP) is pooled from rg-hp13 (classic
# boss HP x1.3), steel (x1.5) and every on/fx pair. A skill's gap is the on run's, joined with the fx run's taken back to
# HP x1; a skill with no fx run has its gap shrunk toward 0 (prior spread TAU). Factor = exp(gap / slope), early (G20-40)
# and late (G130-170). Usage: python3 brickmaster/tools/qa/bossfit.py [out dir]
import math, os, re, sys
D = sys.argv[1] if len(sys.argv) > 1 else os.path.join(os.path.dirname(os.path.abspath(__file__)), 'out')
TAU = 0.4
PARTS = {'early': [20, 30, 40], 'late': [130, 170]}
# skill: (off, on, fx run or None, the fx run's factor [early, late])
SK = {'armor': ('sh-off', 'sh-on', None, None), 'regen': ('rg-off', 'rg-on', 'rg-fx', [0.49, 0.57]),
      'slime': ('sl-off', 'sl-on', 'sl-fx', [0.61, 0.75]), 'phase': ('ph-off', 'ph-on', 'ph-fx', [0.36, 0.48]),
      'drift': ('dr-off', 'dr-on', None, None), 'nest': ('ne-off', 'ne-on', None, None), 'bomb': ('bo-off', 'bo-on', None, None)}

def load(label):
    r = {}
    for part in 'EL':
        f = os.path.join(D, f'ev-{label}-{part}.log')
        for line in open(f) if os.path.exists(f) else []:
            m = re.match(r'G (\d+): runs (\d+) clears (\d+)', line)
            if m: r[int(m.group(1))] = (int(m.group(2)), int(m.group(3)))
    return r

def lg(n, c):
    p = (c + 0.5) / (n + 1)
    return math.log(p / (1 - p)), 1 / ((n + 1) * p * (1 - p))

def gap(a, b, pts):  # logit(b) - logit(a), per point, inverse-variance weighted; (gap, se)
    ra, rb = load(a), load(b)
    num = den = 0
    for g in pts:
        (x, vx), (y, vy) = lg(*ra[g]), lg(*rb[g])
        num += (y - x) / (vx + vy); den += 1 / (vx + vy)
    return num / den, math.sqrt(1 / den)

def wmean(xs):  # [(value, se)] -> (mean, se)
    w = [1 / s ** 2 for _, s in xs]
    return sum(v * x for (v, _), x in zip(xs, w)) / sum(w), math.sqrt(1 / sum(w))

out = {k: [None, None] for k in SK}
for i, (nm, pts) in enumerate(PARTS.items()):
    est = []
    for a, b, f in (('rg-off', 'rg-hp13', 1.3), ('st-off', 'st-on', 1.5)):
        d, s = gap(a, b, pts); est.append((-d / math.log(f), s / math.log(f)))
    for k, (off, on, fx, ff) in SK.items():
        if fx:
            (d0, s0), (d1, s1), lf = gap(off, on, pts), gap(off, fx, pts), math.log(ff[i])
            est.append(((d1 - d0) / -lf, math.hypot(s0, s1) / -lf))
    beta, bse = wmean(est)
    print(f'{nm}: boss HP slope {beta:.2f} ± {bse:.2f} from ' + ', '.join(f'{v:.2f}±{s:.2f}' for v, s in est))
    for k, (off, on, fx, ff) in SK.items():
        d0, s0 = gap(off, on, pts)
        if fx:
            d1, s1 = gap(off, fx, pts); lf = math.log(ff[i])
            d, s = wmean([(d0, s0), (d1 + beta * lf, math.hypot(s1, bse * lf))])
            note = f'on {d0:+.2f}±{s0:.2f}, fx {d1:+.2f}±{s1:.2f} at x{ff[i]}'
        else:
            d, s = d0 * TAU ** 2 / (TAU ** 2 + s0 ** 2), s0; note = f'on {d0:+.2f}±{s0:.2f}, shrunk'
        out[k][i] = round(math.exp(d / beta), 2)
        print(f'  {k:6s} gap {d:+.2f} ({note}) -> x{out[k][i]}')
print('bossSkillHp:', ', '.join(f'{k}: [{a}, {b}]' for k, (a, b) in out.items()), '(steel stays [1.5, 1.5])')
