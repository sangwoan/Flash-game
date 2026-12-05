# Clear rates per point: base (ref/, measured on v3.26) and labels from evalvar.sh (out/ev-<label>-E/L.json).
# Usage: python3 tools/qa/clr.py base V1 V2 ...
import json, sys, os
os.chdir(os.path.dirname(os.path.abspath(__file__)))
Gs = ['10', '20', '30', '40', '130', '170']
print(f"{'':8s}" + ''.join(f'{"G"+g:>15s}' for g in Gs) + f"{'early':>9s}{'late':>9s}")
for lab in sys.argv[1:]:
    files = ['ref/base-E.json', 'ref/base-L1.json', 'ref/base-L2.json'] if lab == 'base' else [f'out/ev-{lab}-E.json', f'out/ev-{lab}-L.json', f'out/g10-{lab}.json']
    r = {}
    for f in files:
        if not os.path.exists(f): continue
        for G, v in json.load(open(f)).items():
            a, n = r.get(G, (0, 0)); r[G] = (a + v['clears'], n + v['runs'])
    cell = lambda G: f'{r[G][0]:>4d}/{r[G][1]:<4d}{r[G][0]/r[G][1]*100:6.1f}' if G in r else ' ' * 15
    agg = lambda gs: (lambda a, n: f'{a/n*100:9.1f}' if n else ' ' * 9)(sum(r[g][0] for g in gs if g in r), sum(r[g][1] for g in gs if g in r))
    print(f'{lab:8s}' + ''.join(cell(G) for G in Gs) + agg(['20', '30', '40']) + agg(['130', '170']))
