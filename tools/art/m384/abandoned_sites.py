"""BETA M384 (look only): ABANDONED CARNIVAL SITES across the Wilds (Magii c4d30b9: placement + contents are ours).
Picks site spots on the REAL Wilds data, the way the game's own systems would see them:
  - a site sits at the CENTRE of one 200 m zone square (wilds-voids.ts SQ, zoneGrid), so the cloud voids on the zone
    borders (VOID_HALF 12 + VOID_FADE 10) stay >= 60 m from a 40 m site's edge;
  - the square is land of a wild zone (meadows / arid / thicket / springs; never trails, never caverns = the Spine);
  - inside the land RIM (wilds-rim.ts, M131) by >= 250 m;
  - >= 220 m off every baked trail (network-s1.json paths): the roads stay clean;
  - >= 450 m from every settlement, >= 550 m from Lingston's Green (ATC, the 300 m kept square + margin),
    >= 800 m from Greg's waymark (spawn + the M360 ?tower=1 city round it).
Then spreads N picks by farthest-point sampling (seeded from the candidate nearest the land centre).
  python3 tools/art/m384/abandoned_sites.py <out.json>"""
import json, math, os, re, sys
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../..'); B = f'{ROOT}/public/open/wilds'
T = json.load(open(f'{B}/tiles.json')); N = json.load(open(f'{B}/network-s1.json'))
rim_src = open(f'{ROOT}/src/app/shimmer/open/ather/wilds-rim.ts').read()
nums = [int(v) for v in re.findall(r'-?\d+', rim_src[rim_src.index('= [', rim_src.index('WILDS_RIM')):rim_src.index(']', rim_src.index('= [', rim_src.index('WILDS_RIM')))])]
RIM = list(zip(nums[0::2], nums[1::2]))
ATC, GREG = (-1700, -1260), (-300, 300)
WILD = {'meadows', 'arid', 'thicket', 'springs'}

def inside(x, z, poly=RIM):
    c = False
    for (x1, z1), (x2, z2) in zip(poly, poly[1:] + poly[:1]):
        if (z1 > z) != (z2 > z) and x < x1 + (z - z1) * (x2 - x1) / (z2 - z1): c = not c
    return c
def dseg(px, pz, a, b):
    vx, vz = b[0] - a[0], b[1] - a[1]; L = vx * vx + vz * vz
    t = 0 if L == 0 else max(0, min(1, ((px - a[0]) * vx + (pz - a[1]) * vz) / L))
    return math.hypot(px - a[0] - t * vx, pz - a[1] - t * vz)
def dpoly(px, pz, pts, closed=False):
    P = pts + pts[:1] if closed else pts
    return min(dseg(px, pz, a, b) for a, b in zip(P, P[1:]))

def candidates():
    out = []
    for t in T['tiles']:
        for n in t['nodes']:
            z = n.get('zone', 'meadows')
            if z not in WILD: continue
            gi, gj = t['tx'] * 5 + n['i'] - 2, t['ty'] * 5 + n['j'] - 2; x, y = gi * 200, gj * 200
            if not inside(x, y) or dpoly(x, y, RIM, True) < 250: continue
            road = min(dpoly(x, y, [tuple(q) for q in p['pts']]) for p in N['paths'])
            if road < 220: continue
            if min(math.hypot(x - s['x'], y - s['z']) for s in N['settlements']) < 450: continue
            if math.hypot(x - ATC[0], y - ATC[1]) < 550 or math.hypot(x - GREG[0], y - GREG[1]) < 800: continue
            pitch = min(math.hypot(x - p['x'], y - p['z']) for p in N['tents'])
            out.append(dict(x=x, z=y, zone=z, road=round(road), pitch=round(pitch), lingston=round(math.hypot(x - ATC[0], y - ATC[1]))))
    return out

def spread(C, n):
    cx = sum(p[0] for p in RIM) / len(RIM); cz = sum(p[1] for p in RIM) / len(RIM)
    pick = [min(C, key=lambda c: math.hypot(c['x'] - cx, c['z'] - cz))]
    while len(pick) < n:
        pick.append(max(C, key=lambda c: min(math.hypot(c['x'] - p['x'], c['z'] - p['z']) for p in pick)))
    return pick

if __name__ == '__main__':
    C = candidates()
    res = dict(candidates=C, five=spread(C, 5), nine=spread(C, 9), three=spread(C, 3))
    json.dump(res, open(sys.argv[1], 'w'), indent=1)
    print('candidates', len(C))
    for k in ('three', 'five', 'nine'): print(k, [(c['x'], c['z'], c['zone'], c['road'], c['lingston']) for c in res[k]])
