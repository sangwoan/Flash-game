# Outcome lifts per card, stratified by point (inverse-variance pooled log odds), relative to the mean of the skill cards.
# Usage: python3 tools/qa/lift.py 20,30,40 base=tools/qa/ref/base-E.json V1=tools/qa/out/ev-V1-E.json
#        python3 tools/qa/lift.py 130,170 base=tools/qa/ref/base-L1.json+tools/qa/ref/base-L2.json V1=tools/qa/out/ev-V1-L.json
import json, sys, re, math
Gs = sys.argv[1].split(','); arms = [a.split('=') for a in sys.argv[2:]]
NAME = dict(fire='화염탄', rush='폭주', crit='치명타', frost='서리', bounce='바운스', acid='부식', split='분열', void='블랙홀', iron='철구',
            encore='앙코르', twin='거울', chain='연쇄', headshot='헤드샷', meteor='운석', pierce='관통', power='공격력', multi='공추가', xp='학습')
SKILL = ['fire', 'rush', 'crit', 'frost', 'bounce', 'acid', 'split', 'void', 'iron', 'encore', 'twin', 'chain', 'headshot', 'meteor', 'pierce']
rows = {}; hdr = []
for lab, fs in arms:
    byG = {G: [] for G in Gs}
    for f in fs.split('+'):
        d = json.load(open(f))
        for G in Gs:
            if G in d: byG[G] += d[G].get('runLog', [])
    allr = [r for G in Gs for r in byG[G]]
    clear = sum(r[0] for r in allr) / len(allr); out = {}
    for c in NAME:
        num = den = 0
        for G in Gs:
            rs = byG[G]; has = [bool(re.search(r'\b' + c + r'\d', r[1])) for r in rs]
            a = sum(1 for r, h in zip(rs, has) if h and r[0]); b = sum(1 for r, h in zip(rs, has) if h and not r[0])
            cc = sum(1 for r, h in zip(rs, has) if not h and r[0]); dd = sum(1 for r, h in zip(rs, has) if not h and not r[0])
            if a + b < 15 or cc + dd < 15: continue
            l = math.log((a + .5) / (b + .5)) - math.log((cc + .5) / (dd + .5)); v = 1/(a+.5) + 1/(b+.5) + 1/(cc+.5) + 1/(dd+.5)
            num += l / v; den += 1 / v
        if den: out[c] = (num / den, 1 / math.sqrt(den))
    ks = [c for c in SKILL if c in out]; m = sum(out[c][0] for c in ks) / len(ks)
    rows[lab] = (out, m); hdr.append(f'{lab}({len(allr)} runs, clear {clear*100:.1f}%, mean {m:+.2f})')
print('  '.join(hdr))
print(f"{'':8s}" + ''.join(f'{lab:>14s}' for lab, _ in arms) + '   (lift - mean, ±SE)')
for c in NAME:
    print(f'{NAME[c]:6s}' + ''.join((f"{rows[l][0][c][0] - rows[l][1]:>+8.2f}±{rows[l][0][c][1]:.2f}" if c in rows[l][0] else ' ' * 14) for l, _ in arms))
