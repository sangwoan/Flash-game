# Progress snapshots for the first level of every stage 1-40 (g = 0, 5, ..., 195), from ref/snaps.json: a saved
# point is used as it is; between two saved points the numbers (meta, mastery, enhancement, runs) are interpolated,
# cards come from the lower point (plus the upper one's past halfway), stars from the upper point below g; past the
# last point (170) only workshop power keeps growing at its 130-170 pace. Stage 1 is a new save, stage 2 half of the
# progress at g 10. unlocked = g. Not a natural save, but the same for both builds, which is all stagecmp.sh needs.
# Usage: python3 tools/qa/mksnaps.py  ->  out/snaps-stages.json
import json, os
here = os.path.dirname(os.path.abspath(__file__))
S = json.load(open(os.path.join(here, 'ref', 'snaps.json')))
pts = sorted(int(k) for k in S)
def lerp_dict(a, b, t):
    return {k: round((a.get(k, 0) or 0) + ((b.get(k, 0) or 0) - (a.get(k, 0) or 0)) * t) for k in set(a) | set(b)}
A = S['10']  # stages 1-2: a new save, and half of the progress at g 10
out = {'0': dict(json.loads(json.dumps(A)), meta={k: 0 for k in A['meta']}, mastery={}, stars={}, runs=0, unlocked=0),
       '5': dict(json.loads(json.dumps(A)), meta={k: round(v / 2) for k, v in A['meta'].items()},
                 mastery={k: round(v / 2) for k, v in A['mastery'].items()}, stars={k: v for k, v in A['stars'].items() if int(k) < 5},
                 runs=5, unlocked=5)}
for g in range(10, 200, 5):
    if g in pts:
        out[str(g)] = S[str(g)]; continue
    lo = max(p for p in pts if p < g); hi = min((p for p in pts if p > g), default=None)
    A = json.loads(json.dumps(S[str(lo)]))
    if hi is None:  # past the last saved point: power keeps its late pace
        a, b = S['130']['meta']['power'], S['170']['meta']['power']
        A['meta']['power'] = round(b + (b - a) / 40 * (g - 170))
    else:
        B, t = S[str(hi)], (g - lo) / (hi - lo)
        for k in ('meta', 'mastery', 'enh'): A[k] = lerp_dict(S[str(lo)][k], B[k], t)
        A['runs'] = round(S[str(lo)]['runs'] + (B['runs'] - S[str(lo)]['runs']) * t)
        if t >= 0.5: A['cards'] = dict(S[str(lo)]['cards'], **B['cards'])
        A['stars'] = {k: v for k, v in B['stars'].items() if int(k) < g}
    A['unlocked'] = g
    out[str(g)] = A
os.makedirs(os.path.join(here, 'out'), exist_ok=True)
json.dump(out, open(os.path.join(here, 'out', 'snaps-stages.json'), 'w'))
print('snapshots', len(out), 'g', min(map(int, out)), '-', max(map(int, out)))
