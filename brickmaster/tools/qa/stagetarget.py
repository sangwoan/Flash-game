# Per-stage correction toward a target curve (v3.34): the first-try clear rate of each stage's first level (aiming bot,
# random cards, progress points from mksnaps.py ws) against the target below. The gap in log odds, shrunk for noise,
# over the HP slope gives the factor STAGE_HP[stage] (35-stages.js) is multiplied by. The slope is the one the balance
# bench found at the game's own HP, 2.65 at stage 7 and 2.1 at stage 31 (DESIGN.md v3.28; stagefit.py's 3.2 -> 2.5 is
# for its x1.6 HP bench), SLOPE=a,b to change it.
# Target: 97% at stage 1 down to 88% at stage 4 (the first theme), then log-odds falling evenly to 76% at stage 40; an
# all-out stage (10, 20, 30, 40) 0.6 logit below that (v3.29). Stages within DEAD logit of the target keep their value.
# Usage: python3 tools/qa/stagetarget.py out/st-base.json [more runs of the same source...]
import json, math, os, re, sys
here = os.path.dirname(os.path.abspath(__file__))
lg = lambda p: math.log(p / (1 - p))
TAU = float(os.environ.get('TAU', 0.6)); DEAD = float(os.environ.get('DEAD', 0.25))
S0, S1 = (float(x) for x in os.environ.get('SLOPE', '2.65,2.1').split(','))
ALL_OUT = {9, 19, 29, 39}
def target(s):  # s 0-based
    if s < 3: return [0.97, 0.94, 0.91][s]
    t = lg(0.88) + (lg(0.76) - lg(0.88)) * (s - 3) / 36
    return 1 / (1 + math.exp(-(t - (0.6 if s in ALL_OUT else 0))))
runs = {}
for f in sys.argv[1:]:
    for G, v in json.load(open(f)).items():
        if not isinstance(v, dict) or 'runLog' not in v: continue
        n, c = runs.get(int(G), (0, 0)); runs[int(G)] = (n + len(v['runLog']), c + sum(r[0] for r in v['runLog']))
src = open(os.path.join(here, '..', '..', 'src', 'js', '35-stages.js')).read()
O = [float(x) for x in re.search(r'STAGE_HP = \[([^\]]*)\]', src).group(1).split(',')]
fix = [1.0] * 40
print('stage   runs  clear  target   gap    se   x HP')
for g in sorted(runs):
    s = g // 5; n, c = runs[g]
    p, e = (c + .5) / (n + 1), math.sqrt(1 / (c + .5) + 1 / (n - c + .5))
    gap = lg(p) - lg(target(s)); w = TAU ** 2 / (TAU ** 2 + e ** 2)
    slope = S0 * (S1 / S0) ** min(1, max(0, (s - 6) / 24))
    if abs(gap * w) > DEAD: fix[s] = math.exp(w * gap / slope)
    print(f'{s + 1:5d} {n:6d}  {100 * c / n:5.1f}  {100 * target(s):5.1f}  {gap:+.2f}  {e:.2f}  {fix[s]:.3f}' + ('' if fix[s] == 1 else '  <-'))
print('STAGE_HP new (now x factor):'); print('[' + ', '.join(f'{O[s] * fix[s]:.2f}' for s in range(40)) + ']')
