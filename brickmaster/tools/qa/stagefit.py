# Per-stage correction from stagecmp.sh: the gap in log odds (source - old) at each stage's first level, shrunk for
# noise, over the HP slope (3.2 early -> 2.5 late) gives the factor STAGE_HP[stage] (35-stages.js) is
# multiplied by. Bench the source as it is now; a stage not measured keeps its value.
# Usage: python3 tools/qa/stagefit.py [extra dirs...]   (pairs each sc-old-A-B.json with the sc-new-A-B.json beside it,
# in out/ and the extra dirs; a stage measured more than once, e.g. again at a higher HP, takes the gaps' mean weighted
# by 1/se^2)
import json, math, glob, os, re, sys
here = os.path.dirname(os.path.abspath(__file__)); dirs = [os.path.join(here, 'out')] + sys.argv[1:]
TAU = float(os.environ.get('TAU', 0.6))  # spread of the true gaps between stages (logit); a gap measured with error se is
# shrunk by TAU^2/(TAU^2+se^2). A second round on stages already fitted once: TAU=0.17, about the error the first leaves.
def load(f):
    d = json.load(open(f)); return {int(G): (len(v['runLog']), sum(r[0] for r in v['runLog'])) for G, v in d.items() if isinstance(v, dict) and 'runLog' in v}
lg = lambda n, c: math.log((c + .5) / (n - c + .5)); se = lambda n, c: math.sqrt(1 / (c + .5) + 1 / (n - c + .5))
runs = {}  # g -> [(gap, se, old%, new%)]
for d in dirs:
    for fo in sorted(glob.glob(os.path.join(d, 'sc-old-*.json'))):
        fn = os.path.join(d, os.path.basename(fo).replace('sc-old-', 'sc-new-'))
        if not os.path.exists(fn): continue
        old, new = load(fo), load(fn)
        for g in set(old) & set(new):
            (n0, c0), (n1, c1) = old[g], new[g]
            runs.setdefault(g, []).append((lg(n1, c1) - lg(n0, c0), math.hypot(se(n0, c0), se(n1, c1)), 100 * c0 / n0, 100 * c1 / n1))
src = open(os.path.join(here, '..', '..', 'src', 'js', '35-stages.js')).read()
O = [float(x) for x in re.search(r'STAGE_HP = \[([^\]]*)\]', src).group(1).split(',')]
fix = [1.0] * 40
print('stage  g    old%   new%   gap    se    x HP')
for g in sorted(runs):
    s, R = g // 5, runs[g]
    for gap, e, p0, p1 in R if len(R) > 1 else []: print(f'      {g:4d}  {p0:5.1f}  {p1:5.1f}  {gap:+.2f}  {e:.2f}')
    W = [1 / e ** 2 for _, e, _, _ in R]; gap = sum(w * r[0] for w, r in zip(W, R)) / sum(W); e = sum(W) ** -0.5
    slope = 3.2 * (2.5 / 3.2) ** min(1, max(0, (s - 6) / 24))  # 1.2 x the natural benches' 2.65 -> 2.1 at HP x1.6 (v3.28)
    fix[s] = math.exp(TAU ** 2 / (TAU ** 2 + e ** 2) * gap / slope)
    p0, p1 = (f'{R[0][2]:5.1f}', f'{R[0][3]:5.1f}') if len(R) == 1 else ('  mean', '     ')
    print(f'{s + 1:5d} {g:4d}  {p0}  {p1}  {gap:+.2f}  {e:.2f}  {fix[s]:.3f}')
print('STAGE_HP new (now x factor):'); print('[' + ', '.join(f'{O[s] * fix[s]:.2f}' for s in range(40)) + ']')
