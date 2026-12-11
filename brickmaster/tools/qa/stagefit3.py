# Check after stagesecant.py (v3.34): for each stage benched at three or more HP values, a weighted least-squares line
# logit(clear) = a - k*ln(HP) through all of them (k kept within 1.5..6), and the gap that line gives at today's HP.
# Usage: python3 tools/qa/stagefit3.py run.json:HP,HP,... run.json:HP,... ...   (each file with the STAGE_HP it ran)
import json, math, os, re, sys
here = os.path.dirname(os.path.abspath(__file__))
lg = lambda p: math.log(p / (1 - p))
ALL_OUT = {9, 19, 29, 39}
def target(s):
    if s < 3: return [0.97, 0.94, 0.91][s]
    t = lg(0.88) + (lg(0.76) - lg(0.88)) * (s - 3) / 36
    return 1 / (1 + math.exp(-(t - (0.6 if s in ALL_OUT else 0))))
pts = {}
for arg in sys.argv[1:]:
    f, hp = arg.split(':'); H = [float(x) for x in hp.split(',')]
    for G, v in json.load(open(f)).items():
        if not isinstance(v, dict) or 'runLog' not in v: continue
        s = int(G) // 5; n = len(v['runLog']); c = sum(r[0] for r in v['runLog'])
        p = (c + .5) / (n + 1); pts.setdefault(s, []).append((math.log(H[s]), lg(p), 1 / (c + .5) + 1 / (n - c + .5), 100 * c / n, H[s]))
src = open(os.path.join(here, '..', '..', 'src', 'js', '35-stages.js')).read()
HN = [float(x) for x in re.search(r'STAGE_HP = \[([^\]]*)\]', src).group(1).split(',')]
print('stage  points (clear@HP)                         k     fit@now  target  gap')
for s in sorted(pts):
    P = pts[s]
    if len(P) < 3: continue
    W = [1 / v for _, _, v, _, _ in P]; sw = sum(W)
    mx = sum(w * x for w, (x, *_) in zip(W, P)) / sw; my = sum(w * y for w, (_, y, *_) in zip(W, P)) / sw
    sxx = sum(w * (x - mx) ** 2 for w, (x, *_) in zip(W, P)); sxy = sum(w * (x - mx) * (y - my) for w, (x, y, *_) in zip(W, P))
    k = min(6, max(1.5, -sxy / sxx)) if sxx > 0 else 2.5
    fit = my - k * (math.log(HN[s]) - mx); T = lg(target(s))
    print(f'{s + 1:5d}  ' + ' '.join(f'{c:4.1f}@{h:.2f}' for *_, c, h in P).ljust(42) + f'{k:5.2f}  {100 / (1 + math.exp(-fit)):5.1f}  {100 * target(s):5.1f}  {fit - T:+.2f}')
