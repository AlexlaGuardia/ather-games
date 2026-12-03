"""BETA M131 s2: the Rootwalker body Alex PICKED (C, 12-03: the upturned root ball carrying its cracked planter), made into the game's
model. Same distance field as sculpt.py's tangle(), call for call (same rng draws, so the same body), but every part is tagged with a
BONE as it is laid down. The mesh is skinned by that tag: a vertex takes its part's bone, blended into the core near the joint.
Bones (pivot = where the part leaves the core; dir = the limb's rest line, its local +z):
   0 core (the root ball)  1..9 the nine root legs  10 the crown (torn roots up top + the planter it carries)
  11, 12 the two heavy forward roots (armL, armR: the SLAM; armR is the SNATCH arm)
Writes  public/models/mobs/rootwalker.glb  (POSITION, NORMAL, COLOR_0, _SKIN = [bone, weight on it]; the rest of the weight is the core's)
and     src/app/shimmer/open/ather/rootwalker-rig.ts  (the bones: pivots + rest lines; the view builds the skeleton from them).
    tools/coord.sh memgate 1200 900 'sculpt m131 rig' && uv run --no-project --with numpy,scipy,scikit-image,trimesh,fast_simplification \\
        python tools/art/m131/rig.py <repo root>"""
import sys, os, json
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import sculpt as S
from sculpt import C, lumpy, add_root, capsule, ellip, plane_cut, rot

class RigField(S.Field):
    def __init__(s, lo, hi, seed):
        super().__init__(lo, hi, seed); s.b = np.full(s.d.shape, -1, np.int16); s.bone = 0
    def add(s, f, lo, hi, cls, k=0.04, mode='smooth'):
        m = k + 0.03; sl, P = s.sub(np.array(lo) - m, np.array(hi) + m)
        if sl is None: return
        p = f(P).astype(np.float32); d = s.d[sl]
        if mode == 'cut': s.d[sl] = np.maximum(d, -p); return
        take = p < d
        if mode == 'smooth' and k > 0:
            h = np.clip(0.5 + 0.5 * (d - p) / k, 0, 1); nd = d * (1 - h) + p * h - k * h * (1 - h)
        else: nd = np.minimum(d, p)
        s.d[sl] = nd; cc = s.c[sl]; cc[take] = cls; s.c[sl] = cc; bb = s.b[sl]; bb[take] = s.bone; s.b[sl] = bb

BONES = []   # (name, pivot, end)
def tangle_rig(seed=343):
    """sculpt.tangle(scale=1, carry=True), with the bone tags"""
    F = RigField((-1.3, -.05, -1.3), (1.3, 2.5, 1.35), seed); rng = F.rng; s = 1.
    core = np.array([0, 1.25 * s, 0]); BONES.append(('core', core, core + [0, 0, .3]))
    F.bone = 0; lumpy(F, core, (.46 * s, .40 * s, .42 * s), .05 * s, 'loam', .1)
    lumpy(F, core + [.1 * s, -.25 * s, .05 * s], (.3 * s, .22 * s, .3 * s), .04 * s, 'loam2', .1)
    for i in range(9):
        a = 2 * np.pi * i / 9 + rng.uniform(-.2, .2); d = np.array([np.sin(a), 0, np.cos(a)]); R = rng.uniform(.75, 1.15) * s
        p0 = core + d * .3 * s + [0, -.2 * s, 0]; p3 = d * R * 1.12 + [0, .02, 0]
        F.bone = len(BONES); BONES.append((f'leg{i}', p0, p3))
        add_root(F, [p0, core + d * .62 * R + [0, -.45 * s, 0], d * R + [0, .25 * s, 0], p3], .09 * s, .03 * s, wob=.04 * s)
    crown = len(BONES); BONES.append(('crown', core + [0, .25 * s, 0], core + [0, 1.0, 0]))
    F.bone = crown
    for i in range(7):
        a = 2 * np.pi * i / 7 + .3; d = np.array([np.sin(a), 0, np.cos(a)])
        add_root(F, [core + d * .25 * s + [0, .25 * s, 0], core + d * .55 * s + [0, .55 * s, 0], core + d * rng.uniform(.7, .95) * s + [0, rng.uniform(.75, 1.0) * s, 0]],
                 .055 * s, .024, wob=.05 * s, n=8)
    for x in (.22, -.22):   # sculpt order: +x first. +x is its LEFT (it faces +z)
        p0 = core + [x * s, -.05 * s, .3 * s]; p3 = np.array([x * 1.1 * s, .05, 1.08 * s])
        F.bone = len(BONES); BONES.append(('armL' if x > 0 else 'armR', p0, p3))
        add_root(F, [p0, core + [x * 1.4 * s, -.2 * s, .7 * s], [x * 1.3 * s, .35 * s, 1.0 * s], p3], .1 * s, .045 * s, wob=.03 * s)
    F.bone = 0
    for _ in range(6):
        p = core + rng.normal(0, .35 * s, 3); p[1] = max(p[1], .5 * s); lumpy(F, p, (.09 * s, .07 * s, .08 * s), .015, 'loam2', .03)
    F.bone = crown
    pc = core + [-.1 * s, .55 * s, -.05 * s]; R = rot(.3, .12, -.1)
    f, lo, hi = capsule(pc, pc + R @ [0, .38 * s, 0], .2 * s, .27 * s); F.add(f, lo, hi, C('clay'), .01)
    f, lo, hi = capsule(pc + R @ [0, .1 * s, 0], pc + R @ [0, .5 * s, 0], .16 * s, .23 * s); F.add(f, lo, hi, 0, 0, 'cut')
    g = plane_cut(pc + R @ [.12 * s, .3 * s, 0], R @ [1, .5, .3]); bf, _, _ = ellip(pc + R @ [0, .22 * s, 0], (.32 * s, .3 * s, .32 * s))
    F.add(lambda P: np.maximum(g(P), bf(P)), pc - .5 * s, pc + .6 * s, 0, 0, 'cut')
    lumpy(F, pc + R @ [0, .3 * s, 0], (.2 * s, .06 * s, .2 * s), .01, 'loam', .02)
    add_root(F, [pc + R @ [0, .3 * s, 0], pc + R @ [.05, .7 * s, .02], pc + R @ [.18, .95 * s, -.05]], .032 * s, .022, 'wood', .01, .03, 6)
    add_root(F, [pc + R @ [0, .5 * s, 0], pc + R @ [-.15, .8 * s, .1]], .025 * s, .02, 'wood', .01, .02, 4)
    return F

def nearest_tag(F, grid, V):
    idx = np.clip(np.round((V - F.lo) / S.H).astype(int), 0, np.array(grid.shape) - 1); t = grid[idx[:, 0], idx[:, 1], idx[:, 2]].astype(int)
    if (t < 0).any():
        from scipy.ndimage import distance_transform_edt
        _, ind = distance_transform_edt(grid < 0, return_indices=True); j = idx[t < 0]; t[t < 0] = grid[ind[0][tuple(j.T)], ind[1][tuple(j.T)], ind[2][tuple(j.T)]]
    return t

BLEND = (.06, .34)   # a limb vertex is all core at its pivot, all limb past BLEND[1] m from it (smoothstep)
if __name__ == '__main__':
    import trimesh
    root = sys.argv[1]; F = tangle_rig()
    V, Fa, Cc = S.mesh(F, S.BUDGET['tangle'], grey=.4)
    b = nearest_tag(F, F.b, V); piv = np.array([BONES[k][1] for k in range(len(BONES))])
    dist = np.linalg.norm(V - piv[b], axis=1); u = np.clip((dist - BLEND[0]) / (BLEND[1] - BLEND[0]), 0, 1); w = u * u * (3 - 2 * u)
    w[b == 0] = 1.
    skin = np.stack([b.astype(np.float32), w.astype(np.float32), np.zeros(len(b), np.float32), np.zeros(len(b), np.float32)], 1)
    m = trimesh.Trimesh(V, Fa, vertex_colors=Cc, process=False); m.vertex_attributes['_SKIN'] = skin
    out = os.path.join(root, 'public/models/mobs'); os.makedirs(out, exist_ok=True); m.export(os.path.join(out, 'rootwalker.glb'))
    stats = dict(tris=int(len(Fa)), verts=int(len(V)), height=round(float(V[:, 1].max()), 3), per_bone=np.bincount(b, minlength=len(BONES)).tolist())
    print(stats, flush=True)
    f3 = lambda v: '[' + ', '.join(f'{x:.3f}' for x in v) + ']'
    rows = '\n'.join(f"  {{ name: '{n}', pivot: {f3(p)}, end: {f3(e)} }}," for n, p, e in BONES)
    ts = f"""// GENERATED by tools/art/m131/rig.py (BETA M131 s2): the Rootwalker body C's bones. Do not edit; re-run the script.
// pivot = where the part leaves the core (metres, the model's own space: +y up, +z its front, feet on y = 0); end = its rest line's far end.
export const ROOT_RIG = {{
  glb: '/models/mobs/rootwalker.glb',
  tris: {stats['tris']}, height: {stats['height']},
  bones: [
{rows}
  ] as {{ name: string; pivot: [number, number, number]; end: [number, number, number] }}[],
}}
"""
    p = os.path.join(root, 'src/app/shimmer/open/ather/rootwalker-rig.ts'); open(p, 'w').write(ts)
