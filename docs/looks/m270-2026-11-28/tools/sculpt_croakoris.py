"""M270 (world, 11-28): CROAKORIS rebuilt to her NEW locked art (athernyx assets/stage3/039-croakoris.png, Magii #19477, athernyx 83e51e4; PRIVATE,
read for shape + colour, never copied here). A BIPEDAL frog: she stands up on long legs in a fighter's stance, lean and athletic, a long thin
tail curling up at its end, and her LURES BECOME WHIPS: two long dark whip-stalks off the top of her head, each ending in a burning bulb with a
streak of fire trailing it.   python sculpt_croakoris.py <out.glb> [tris]
Starts from the LIVE Croakore (m202-croakling-line tools/sculpt_croakore.py, imported, never edited: her toad head, slit-pupilled orange eyes,
ochre coat on a golden belly, moss) and STANDS HER UP on sheet 11's upright plan (m244-croakara tools/sculpt_croakalys.py's shape, re-written for
her: a slimmer head, longer legs, arms down and out, a thin curling tail, a closed smirk). Moss in patches (crown, shoulders, elbows, knees, shins).
Whips + bulbs + fire = the AURA part (unlit, glows); rig_croakoris.py hangs each whip on its own four-bone chain off the head, so they lash.
Exposes the names rig_croakoris.py reads (the sheet 9 biped's interface): P_, HC, HS, TCU, trunk_up, head_up, legs_up, tail_up, arm_side,
AURA_BONE, AURA_DEFAULT, WHIPS."""
import sys, os
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); sys.dont_write_bytecode = True
sys.path.insert(0, os.path.join(HERE, '../../m202-croakling-line-2026-11-27/tools'))
import sculpt_croakore as F0
import croak_common as C
from croak_common import cone, ell, su, ss, V3
from sculpt_v2 import catmull
S = F0.S
nz = lambda v: np.asarray(v, float) / np.linalg.norm(v)
S.LURE = False                                                                      # her lure is two whips now (aura)
D = V3(0, .50, -.03); HS = 1.0
S.HC = S.HC + D; S.EBC = S.EBC + D + V3(-.005, -.005, .01); S.SMILE_Y += D[1]; S.HR = V3(.33, .155, .26)
HC = S.HC
P_ = dict(HIP=V3(.130, .46, -.03), KNEE=V3(.215, .26, .08), ANK=V3(.235, .055, -.01), RL=(.078, .056),
          SHO=V3(.205, .80, .02), ELB=V3(.330, .64, .08), HND=V3(.430, .50, .15), RA=(.056, .044), FIST=.046,
          trunk=((0, .64, -.02), (.235, .25, .200)), belly=((0, .60, .05), (.205, .21, .18)),
          tail=[(0, .48, -.17), (0, .36, -.32), (0, .28, -.48), (0, .28, -.64), (0, .36, -.76), (0, .50, -.80), (0, .58, -.74)], tr=[.090, .075, .058, .044, .034, .026, .018])
P_['SHO2'], P_['ELB2'], P_['HND2'] = P_['SHO'], P_['ELB'], P_['HND']
P_['chest'] = ((0, .77, .0), (.19, .12, .15))   # the rig's chest joint
TCU = catmull([(*a, r) for a, r in zip(P_['tail'], P_['tr'])], 8)
def head_up(P):
    M = np.stack([np.abs(P[..., 0]), P[..., 1], P[..., 2]], -1)
    d = su(ell(M, S.HC, S.HR), ell(M, V3(0, .455, .15) + D, (S.HR[0] - .03, .105, .210)), .05); d = su(d, ell(M, S.EBC, (.104, .094, .100)), .05)
    d = su(d, ell(M, S.EBC + V3(0, .040, -.010), (.112, .040, .090)), .03)                                    # the toad's heavy brow over each eye
    return su(d, ell(M, V3(0, .390, .215) + D, (.21, .080, .120)), .05)
def trunk_up(P):
    (c, r), (c2, r2) = P_['trunk'], P_['belly']; d = su(ell(P, c, r), ell(P, c2, r2), .07)
    return su(d, cone(P, (0, .80, .0), HC - V3(0, .10, .04), .16, .15), .07)
def legs_up(P):
    M = np.stack([np.abs(P[..., 0]), P[..., 1], P[..., 2]], -1); a, b, c = P_['HIP'], P_['KNEE'], P_['ANK']; r0, r1 = P_['RL']
    d = su(su(ell(M, a + V3(.02, .0, 0), (.12, .12, .13)), cone(M, a, b, r0, r1), .05), cone(M, b, c, r1, r1 * .78), .03)
    d = su(d, ell(M, c + V3(.02, -.025, .06), (.075, .028, .11)), .025)
    for a_, L in ((-.40, .14), (-.05, .17), (.30, .165), (.68, .13)):                                       # four long toes, round pads
        q = c + V3(.02 + L * np.sin(a_), -.026, .07 + L * np.cos(a_)); q[1] = .028
        d = su(d, su(cone(M, c + V3(.02, -.02, .07), q, .022, .016), ell(M, q, (.030, .026, .030)), .006), .012)
    return d
def arm_side(M, S_, E_, H_):
    r0, r1 = P_['RA']; d = su(cone(M, S_, E_, r0, r1), cone(M, E_, H_, r1, r1 * .85), .025)
    u = nz(H_ - E_); d = su(d, ell(M, H_ + u * .02, (P_['FIST'], P_['FIST'], P_['FIST'] * .7)), .02)
    w = nz(np.cross(u, V3(0, 0, 1)))
    for a_ in (-.80, -.27, .27, .80):                                                                      # four fingers, spread
        q = H_ + u * .02 + (u * np.cos(a_) + w * np.sin(a_)) * (P_['FIST'] + .060)
        d = su(d, su(cone(M, H_ + u * .02, q, .015, .012), ell(M, q, (.021, .021, .021)), .005), .010)
    return d
def arms_up(P): return np.minimum(arm_side(P, P_['SHO'], P_['ELB'], P_['HND']), arm_side(P * V3(-1, 1, 1), P_['SHO2'], P_['ELB2'], P_['HND2']))
def tail_up(P):
    d = np.full(P.shape[:-1], 9.)
    for a, b in zip(TCU[:-1], TCU[1:]): d = np.minimum(d, cone(P, a[:3], b[:3], a[3], b[3]))
    return d
def field(P):
    d = su(trunk_up(P), head_up(P), .08); d = su(d, legs_up(P), .045); d = su(d, arms_up(P), .040); d = su(d, tail_up(P), .05)
    return d
S.field = field
S.BOUNDS = (V3(-.70, -.033, -.90), V3(.70, 1.28, .62))
MOSS = S.C8('#6e9a34')
def classes(V):
    X, Y, Z = np.abs(V[:, 0]), V[:, 1], V[:, 2]; out = []
    qb = (X / .18) ** 2 + ((Y - .62) / .26) ** 2
    tk = trunk_up(V); hd = head_up(V); oth = np.minimum.reduce([arms_up(V), legs_up(V), tail_up(V), hd])
    out.append(np.where(((tk < oth - .004) & (Z > 0)) | ((hd < tk) & (Z > HC[2] + .05) & (Y < S.SMILE_Y - .01)), np.clip(.03 * (1 - np.minimum(qb, 1.2)), -.05, .05), -.05))   # golden belly + throat
    out.append(np.where(Y < .035, .02, -.05))                                                                     # foot pads
    n = np.sin(23 * X + 3) * np.sin(19 * Z + 1) + .7 * np.sin(31 * Y + 13 * X)                                     # ragged moss edges
    pts = [(V3(0, HC[1] + .13, HC[2] - .05), .20), (P_['SHO'] + V3(.03, .02, -.02), .10), (P_['ELB'], .07), (P_['KNEE'] + V3(.02, 0, .03), .08), ((P_['KNEE'] + P_['ANK']) / 2 + V3(.01, 0, .03), .05)]
    mo = np.max([1 - np.linalg.norm(np.c_[X, Y, Z] - c, axis=1) / r for c, r in pts], 0) + .25 * n
    out.append(np.where((Z < HC[2] + .12) | (Y < HC[1] - .2), np.clip(mo * .05, -.05, .05), -.05))
    return out
S.classes = classes; S.PAL = [S.BELLY, S.PAD, MOSS]
# the base finish refines the face only where the base frog's face was: refine hers
_fin_src = __import__('inspect').getsource(S.finish); a = "lambda V: ((V[:, 2] > .22) & (V[:, 1] > .40)) | (V[:, 1] < .07)"; assert a in _fin_src
exec(compile(_fin_src.replace(a, "lambda V: ((V[:, 2] > .20) & (V[:, 1] > .85)) | (V[:, 1] < .05)"), 'croak_finish', 'exec'), S.__dict__)
# ── her whips (aura): two long dark stalks off her crown, arcing up and out, a burning bulb at each end + a streak of fire trailing it ──
STALK, BULB, CAP, FIRE = (72, 52, 36), (255, 168, 64), (210, 104, 36), (255, 222, 120)
AURA_BONE = {}; AURA_DEFAULT = 'head'
def whip(s):
    """side s (+1 her left): the whip's centre line, root on her crown -> the bulb"""
    p0 = HC + V3(s * .085, .125, -.05); P = [p0, p0 + V3(s * .02, .22, -.06), p0 + V3(s * .14, .42, -.10), p0 + V3(s * .34, .48, -.06), p0 + V3(s * .52, .38, .02), p0 + V3(s * .62, .22, .08)]
    Q = catmull([(*p, 0) for p in P], 6)[:, :3]; return Q
WHIPS = [whip(1), whip(-1)]
def tube(Q, r0, r1, col, sides=6):
    Q = np.asarray(Q, float); n = len(Q); t = np.gradient(Q, axis=0); t /= np.linalg.norm(t, axis=1, keepdims=True); P, Fc = [], []
    a0 = nz(np.cross(t[0], V3(0, 1, 0) if abs(t[0][1]) < .9 else V3(1, 0, 0)))
    for i in range(n):
        u = nz(np.cross(np.cross(t[i], a0), t[i])); w = np.cross(t[i], u); r = r0 + (r1 - r0) * i / max(1, n - 1)
        for j in range(sides): a = 2 * np.pi * j / sides; P.append(Q[i] + r * (np.cos(a) * u + np.sin(a) * w))
    for i in range(n - 1):
        for j in range(sides):
            a, b, c, d = i * sides + j, i * sides + (j + 1) % sides, (i + 1) * sides + j, (i + 1) * sides + (j + 1) % sides; Fc += [(a, c, b), (b, c, d)]
    P.append(Q[0]); e0 = len(P) - 1; P.append(Q[-1]); e1 = len(P) - 1
    Fc += [(e0, (j + 1) % sides, j) for j in range(sides)] + [(e1 - 1 - sides + j, e1, e1 - 1 - sides + (j + 1) % sides) for j in range(sides)]   # closed ends
    return np.array(P), np.array(Fc), col
def blob(c, r, col, squash=(1, 1, 1), n=10):
    u, v = np.meshgrid(np.linspace(0, np.pi, n), np.linspace(0, 2 * np.pi, 2 * n, endpoint=False), indexing='ij')
    P = np.c_[(np.sin(u) * np.cos(v)).ravel(), np.cos(u).ravel(), (np.sin(u) * np.sin(v)).ravel()] * r * np.asarray(squash) + c; Fc = []; m = 2 * n
    for i in range(n - 1):
        for j in range(m): a, b, cc, d = i * m + j, i * m + (j + 1) % m, (i + 1) * m + j, (i + 1) * m + (j + 1) % m; Fc += [(a, b, cc), (b, d, cc)]
    return P, np.array(Fc), col
def aura_parts():
    out = []
    for s, Q in zip((1, -1), WHIPS):
        out.append(tube(Q, .016, .009, STALK, 6))
        t = nz(Q[-1] - Q[-2]); c = Q[-1] + t * .055
        out.append(blob(c, .060, BULB)); out.append(blob(Q[-1] + t * .008, .028, CAP))
        # the fire streak trailing the bulb: back along the whip and out, tapering
        k = np.linspace(0, 1, 12); back = Q[::-1][:12]; Qf = back + V3(0, .05, 0) * k[:, None] + V3(s * .0, .0, -.05) * k[:, None] ** 2
        out.append(tube(Qf, .030, .004, FIRE, 6))
    return out
_glb = S.glb
def glb_with_aura(path, parts):
    aV, aF, aC = S.join(aura_parts()); parts = dict(parts, aura=(aV, aF, aC, S.normals(aV, aF))); print('aura tris', len(aF)); return _glb(path, parts)
S.glb = glb_with_aura
_dec = S.decimate
def decimate(V, Fc, n):
    import trimesh, fast_simplification as fs
    t = _dec(V, Fc, n)
    if t is not None and len(t.faces) < n * 1.15: return t
    src = t if t is not None else trimesh.Trimesh(V, Fc, process=False)
    for agg in (1, 2, 3, 4, 5, 6, 7):
        v, f = fs.simplify(np.asarray(src.vertices, np.float32), np.asarray(src.faces, np.int32), target_count=n, agg=agg); q = trimesh.Trimesh(v, f, process=False); q.merge_vertices(); trimesh.repair.fix_winding(q)
        if q.is_watertight and q.is_winding_consistent and q.body_count == 1 and q.euler_number <= 2: return q
    return t
S.decimate = decimate
if __name__ == '__main__': C.build(S, sys.argv[1], int(sys.argv[2]) if len(sys.argv) > 2 else 7200)
