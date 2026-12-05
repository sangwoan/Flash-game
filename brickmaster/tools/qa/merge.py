# Merge bench files (same format as dmgbench.js output) into one, summing runs of the same point.
# Usage: python3 tools/qa/merge.py out.json in1.json in2.json ...   (for cmp.py, which takes one file per variant)
import json, sys
m = {}
for f in sys.argv[2:]:
    for G, v in json.load(open(f)).items():
        if G not in m: m[G] = v; continue
        a = m[G]
        for k in ('clears', 'runs', 'turns', 'totEff'): a[k] += v[k]
        for k in ('eff', 'ownEff', 'turnsAt'):
            for kk, vv in v[k].items(): a[k][kk] = a[k].get(kk, 0) + vv
        a['runLog'] = a.get('runLog', []) + v.get('runLog', [])
json.dump(m, open(sys.argv[1], 'w'))
