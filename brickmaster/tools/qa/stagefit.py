# Per-stage correction from stagecmp.sh: the gap in log odds (source - old) at each stage's first level, shrunk for
# noise, over the HP slope (2.65 early -> 2.1 late, like themeHp) gives the factor OLD_MIX_HP[stage] is divided by.
# Usage: python3 tools/qa/stagefit.py [extra sc-*.json dirs...]   (reads out/sc-old-*.json and out/sc-new-*.json;
# a later dir wins for a stage measured twice, e.g. a re-run at higher HP)
import json, math, glob, os, re, sys
here = os.path.dirname(os.path.abspath(__file__)); dirs = [os.path.join(here, 'out')] + sys.argv[1:]
TAU = 0.6  # spread of the true gaps between stages (logit); a gap measured with error se is shrunk by TAU^2/(TAU^2+se^2)
def load(f):
    d = json.load(open(f)); return {int(G): (len(v['runLog']), sum(r[0] for r in v['runLog'])) for G, v in d.items() if isinstance(v, dict) and 'runLog' in v}
old, new = {}, {}
for d in dirs:
    for f in glob.glob(os.path.join(d, 'sc-old-*.json')): old.update(load(f))
    for f in glob.glob(os.path.join(d, 'sc-new-*.json')): new.update(load(f))
lg = lambda n, c: math.log((c + .5) / (n - c + .5)); se = lambda n, c: math.sqrt(1 / (c + .5) + 1 / (n - c + .5))
src = open(os.path.join(here, '..', '..', 'src', 'js', '35-stages.js')).read()
O = [float(x) for x in re.search(r'OLD_MIX_HP = \[([^\]]*)\]', src).group(1).split(',')]
fix = [1.0] * 40
print('stage  g    old%   new%   gap    se    x HP')
for g in sorted(set(old) & set(new)):
    s = g // 5; (n0, c0), (n1, c1) = old[g], new[g]
    gap, e = lg(n1, c1) - lg(n0, c0), math.hypot(se(n0, c0), se(n1, c1))
    slope = 2.65 * (2.1 / 2.65) ** min(1, max(0, (s - 6) / 24))
    fix[s] = math.exp(TAU ** 2 / (TAU ** 2 + e ** 2) * gap / slope)
    print(f'{s + 1:5d} {g:4d}  {100 * c0 / n0:5.1f}  {100 * c1 / n1:5.1f}  {gap:+.2f}  {e:.2f}  {fix[s]:.3f}')
print('OLD_MIX_HP new (old / factor):'); print('[' + ', '.join(f'{O[s] / fix[s]:.2f}' for s in range(40)) + ']')
