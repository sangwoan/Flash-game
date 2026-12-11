# Second pass of stagetarget.py (v3.34): each stage measured at two HP values (before and after the first correction)
# gets a line logit(clear) = a - k*ln(HP). k is the secant slope between the two measurements, pooled with the prior
# slope stagetarget.py uses (2.65 at stage 7 -> 2.1 at stage 31, prior SD 1.5) and kept within 1.5..6; a is the
# error-weighted mean of both points on that slope. The new HP puts the line on the target; the move is shrunk by the
# line's own error (TAU) and skipped when the line already passes within DEAD logit of the target at today's HP.
# Stages 1-4 never end up harder than they were before.
# Usage: python3 tools/qa/stagesecant.py before.json <HP before, comma-separated> after.json[+more.json]
#        (after = runs at the HP the source has now; prints the stages and the new STAGE_HP)
import json, math, os, re, sys
here = os.path.dirname(os.path.abspath(__file__))
lg = lambda p: math.log(p / (1 - p))
TAU = float(os.environ.get('TAU', 0.6)); DEAD = float(os.environ.get('DEAD', 0.25))
S0, S1 = (float(x) for x in os.environ.get('SLOPE', '2.65,2.1').split(','))
ALL_OUT = {9, 19, 29, 39}
def target(s):
    if s < 3: return [0.97, 0.94, 0.91][s]
    t = lg(0.88) + (lg(0.76) - lg(0.88)) * (s - 3) / 36
    return 1 / (1 + math.exp(-(t - (0.6 if s in ALL_OUT else 0))))
def load(fs):
    R = {}
    for f in fs.split('+'):
        for G, v in json.load(open(f)).items():
            if isinstance(v, dict) and 'runLog' in v:
                n, c = R.get(int(G) // 5, (0, 0)); R[int(G) // 5] = (n + len(v['runLog']), c + sum(r[0] for r in v['runLog']))
    return R
def pt(n, c):
    p = (c + .5) / (n + 1); return lg(p), 1 / (c + .5) + 1 / (n - c + .5)
B = load(sys.argv[1]); H0 = [float(x) for x in sys.argv[2].split(',')]; A = load(sys.argv[3])
src = open(os.path.join(here, '..', '..', 'src', 'js', '35-stages.js')).read()
H1 = [float(x) for x in re.search(r'STAGE_HP = \[([^\]]*)\]', src).group(1).split(',')]
out = list(H1)
print('stage  before        after         target  slope   new HP')
for s in sorted(A):
    if s not in B or abs(H0[s] - H1[s]) < 1e-9: continue
    (L0, v0), (L1, v1) = pt(*B[s]), pt(*A[s]); d = math.log(H1[s]) - math.log(H0[s])
    k0 = S0 * (S1 / S0) ** min(1, max(0, (s - 6) / 24))
    ks, vk = (L0 - L1) / d, (v0 + v1) / d ** 2  # the secant and its variance
    k = min(6, max(1.5, (ks / vk + k0 / 1.5 ** 2) / (1 / vk + 1 / 1.5 ** 2)))
    a = ((L0 + k * math.log(H0[s])) / v0 + (L1 + k * math.log(H1[s])) / v1) / (1 / v0 + 1 / v1); va = 1 / (1 / v0 + 1 / v1)
    T = lg(target(s)); gap = a - k * math.log(H1[s]) - T  # the line's gap at today's HP (+ = too easy)
    w = TAU ** 2 / (TAU ** 2 + va)
    if abs(gap * w) > DEAD: out[s] = round(H1[s] * math.exp(w * gap / k), 2)
    if s < 4: out[s] = min(out[s], H0[s])  # stages 1-4: never harder than before (the start must not get harder)
    n0, c0 = B[s]; n1, c1 = A[s]
    print(f'{s + 1:5d}  {100 * c0 / n0:5.1f}@{H0[s]:.2f}  {100 * c1 / n1:5.1f}@{H1[s]:.2f}  {100 * target(s):5.1f}  {k:5.2f}  '
          f'{out[s]:.2f}' + ('  <-' if out[s] != H1[s] else ''))
print('STAGE_HP new:'); print('[' + ', '.join(f'{x:.2f}' for x in out) + ']')
