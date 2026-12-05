# Compare dmgbench outputs: clears and damage per point, then each card's share (early 10-40 / late 80-170) overall and at L1-L3.
# Usage: python3 tools/qa/cmp.py base.json var.json [...]  (one merged file per variant, see merge.py)
import json, sys, collections
files = sys.argv[1:]; D = [json.load(open(f)) for f in files]; lab = [f.split('/')[-1].replace('dm-', '').replace('.json', '') for f in files]
NAME = dict(fire='화염탄', chain='연쇄', acid='부식', crit='치명타', headshot='헤드샷', rush='폭주', iron='철구', frost='서리', split='분열', twin='거울',
            encore='앙코르', bounce='바운스', meteor='운석', void='블랙홀')
E, Lt = ['10', '20', '30', '40'], ['80', '130', '170']
print('point   ' + ''.join(f'{l:>22s}' for l in lab))
for G in ['10', '20', '30', '40', '80', '130', '170']:
    row = ''
    for d in D:
        if G in d: a = d[G]; row += f"{a['clears']:>4d}/{a['runs']:<3d} {a['totEff']/a['turns']:>8.0f} {a['turns']/a['runs']:>5.1f}t"
        else: row += ' ' * 22
    print(f'G{G:<6s}' + row)
def pool(d, Gs):
    eff = collections.defaultdict(float); own = collections.defaultdict(float); tA = collections.defaultdict(float)
    for G in Gs:
        if G not in d: continue
        a = d[G]
        for k, v in a['eff'].items(): eff[k] += v
        for k, v in a['ownEff'].items(): own[k] += v
        for k, v in a['turnsAt'].items(): tA[k] += v
    return eff, own, tA
def share(p, c, lv=None):
    eff, own, tA = p
    ks = [k for k in tA if k.split('@')[0] == c and (lv is None or k.split('@')[1] == str(lv))]
    de = sum(eff.get(k, 0) for k in ks); ow = sum(own.get(k, 0) for k in ks); t = sum(tA.get(k, 0) for k in ks)
    return (de / ow * 100 if ow else None), t
P = [(pool(d, E), pool(d, Lt)) for d in D]
f = lambda x: '  -' if x is None else f'{x:3.0f}'
print('\nshare % while owned: all(early/late) L1 L2 L3 (early/late), per file')
for c in NAME:
    line = f'{NAME[c]:5s}'
    for (pe, pl) in P:
        s = [share(pe, c), share(pl, c)] + [x for L in (1, 2, 3) for x in (share(pe, c, L), share(pl, c, L))]
        line += ' |' + ' '.join(f'{f(a[0])}/{f(b[0])}' for a, b in zip(s[0::2], s[1::2]))
    print(line)
