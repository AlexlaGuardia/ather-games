"""M244: NOCTORE's four AWAKENED forms (Petrakor / Noctorelle / Noctoris / Noctormyr), OWNER PREVIEW. The third Noctyx-line sheet.
    python sculpt_noctoaw.py <form> <out.glb>
Canon: CANON/world/spirits-species.md 'Named, the Noctyx line': 'Noctore (Earth): Petrakor (Champion, pure) . Noctorelle . Noctoris . Noctormyr';
branch order Champion / Virtuoso / Ace / Enigma; 'the old gargoyle keeps its stone body but loses the parapet'; no church architecture, no
musical notes. Art LOCKED athernyx assets/stage3/153-156 (PRIVATE, read for shape + colour, never copied here).
Built off the LIVE Noctore (m202-noctyx-line tools/noct.py, never edited), sheet 20's route (m244-noctara tools/sculpt_noctaw.py, imported for
its generic parts: muscle, shut eyes, the tube / blob / add helpers, aura_mesh): each form is a new noct.FORMS entry starting from the live
Noctore's (horns, brow gem, moss collar, the belly heart) plus the parts below. Her motif = AURA (the look's glow part, ENERGY); each aura
colour rides one bone (AURA_BONE; 'near' = skinned like the nearest body vertex)."""
import sys, os, numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); sys.dont_write_bytecode = True
sys.path.insert(0, os.path.join(HERE, '../../m244-noctara-2026-11-28/tools'))
import sculpt_noctaw as S
N = S.N; B = N.B
from sculpt_v2 import cone, ell, su, V3
base = dict(N.FORMS['noctore'])
N.FORMS.update(
    # CHAMPION (pure): the stone gargoyle (canon: keeps its stone body, no parapet): red-brown muscled body under grey STONE plates
    # (shoulders, chest, thighs), the widest red wings, glowing amber eyes, horns + the green brow gem, moss; green crystal shards (aura).
    petrakor=dict(base, wing=(1.42, .04), ear=(1.18, 1.26), body=(.190, .168, .154), chest=(.154, .120), headk=(1.08, 1.0), feet=1.26,
                  fur=('#7a2c20', '#a4442e'), belly='#963c2a', tuft='#6a2a1e', mem=('#c4584a', '#e08672'), rib='#8c8880', pink=('#d07a5c', '#e89a7a'),
                  iris=((232, 160, 30), (255, 224, 110)), lid=(120, 70, 52), feat=('horns', 'gem', 'moss', 'muscle', 'plates')),
    # VIRTUOSO: a round soft puff, eyes SHUT in a smile, the biggest ears, two little mushrooms on her horns, moss crown, the glowing heart;
    # orange wings, short legs; a warm glow ring round her heart + drifting motes (aura).
    noctorelle=dict(base, wing=(1.10, -.02), ear=(1.30, 1.20), body=(.204, .196, .182), chest=(.140, .114), headk=(1.10, 1.0), feet=1.0,
                    fur=('#5e4a2a', '#8e7446'), belly='#a08650', tuft='#6a5632', mem=('#d0663a', '#e88e56'), rib='#5a3e24', pink=('#d47e5a', '#ea9c78'),
                    iris=((90, 70, 40), (100, 80, 46)), lid=(94, 76, 46), feat=('horns', 'gem', 'moss', 'heart', 'closed', 'mush')),
    # ACE: the small dark dart in flight: a slim body, small head, big dark eyes with an amber ring, horns + brow gem, a thin tail, the glowing
    # heart, the longest wings; she FLIES (rig); an amber trail of light streams behind her (aura).
    noctoris=dict(base, wing=(1.56, .06), ear=(1.04, 1.08), body=(.118, .140, .114), chest=(.092, .092), headk=(.90, .94), feet=.84,
                  fur=('#33261c', '#56402e'), belly='#4a3828', tuft='#3c2c20', mem=('#cc5a34', '#e6844e'), rib='#3a2416', pink=('#c8704e', '#e0906c'),
                  iris=((28, 18, 14), (196, 124, 44)), lid=(70, 52, 38), feat=('horns', 'gem', 'moss', 'heart', 'tail')),
    # ENIGMA: the old crouching stone: broad and low, grey-brown stone hide with moss patches, big claws, glowing amber eyes, a small
    # green gem on her chest, pale GHOST wings (near-white membrane); amber glints of light on her stone (aura).
    noctormyr=dict(base, wing=(1.12, -.02), ear=(1.10, 1.06), body=(.222, .150, .180), chest=(.166, .112), headk=(1.14, .96), feet=1.40,
                   fur=('#6c6258', '#988c7e'), belly='#a49884', tuft='#7a7064', mem=('#e4dcd2', '#f4eee6'), rib='#cec4b8', pink=('#c08a78', '#d8a694'),
                   iris=((238, 140, 28), (255, 214, 96)), lid=(110, 100, 90), feat=('gem', 'moss', 'muscle', 'mossy')),
)
FORM = sys.argv[1] if __name__ == '__main__' else os.environ.get('NOCTOAW_FORM', '')
STONE, STONE_MOSS, CAP, MOSSY = '#a4a29a', '#7c9a48', '#e0863c', '#6e8a3c'

# ── shape: sheet 20's parts + three more (stone plates, mushrooms; moss patches + recoloured heart/gem are colour only) ──
s20_field, s20_classes, s20_extra = N.field, N.classes, N.extra_cols
PLATES = [((.140, .405, .005), (.094, .062, .092)), ((.000, .350, .118), (.120, .072, .036)), ((.000, .262, .132), (.098, .040, .030)), ((.118, .172, .064), (.074, .064, .052)), ((.150, .300, .060), (.050, .060, .050))]
MUSH = [((.080, .815, .072), (.084, .872, .068)), ((.145, .745, .012), (.160, .800, .004))]
def plates(M): return np.minimum.reduce([ell(M, c, r) for c, r in PLATES])
def mush(M):
    d = 9.
    for a, b in MUSH: d = np.minimum(d, su(cone(M, a, b, .009, .007), ell(M, (b[0], b[1] + .012, b[2]), (.040, .020, .040)), .006))
    return d
def field(P):
    d = s20_field(P); f = N.F['feat']; M = np.stack([np.abs(P[..., 0]), P[..., 1], P[..., 2]], -1)
    if 'plates' in f: d = su(d, plates(M), .010)                                                       # Petrakor: stone plates on shoulders, chest, thighs
    if 'mush' in f: d = su(d, mush(M), .006)                                                            # Noctorelle: a little mushroom on each horn tip
    return d
def classes(V):
    out = s20_classes(V); f = N.F['feat']; M = np.c_[np.abs(V[:, 0]), V[:, 1:]]; x, y, z = V.T
    if 'plates' in f:
        pl = (plates(M) < .006) & ~N.onwing(V); out.append(np.where(pl, .01, -.05))                      # grey stone
        blot = np.sin(x * 61 + 1.3) * np.sin(y * 47) * np.sin(z * 53 + .4); out.append(np.where(pl & (blot > .35), .01, -.05))   # moss on the stone
    if 'mush' in f:
        cap = np.minimum.reduce([ell(M, (b[0], b[1] + .012, b[2]), (.040, .020, .040)) for _, b in MUSH]) < .005
        out.append(np.where(cap, .01, -.05))
    if 'mossy' in f:
        blot = np.sin(x * 37 + .7) * np.sin(y * 29 + 2.1) * np.sin(z * 41) + .4 * np.sin(x * 83 + y * 71)
        out.append(np.where(~N.onwing(V) & (y > .22) & (y < .70) & (blot > .42), .01, -.05))            # moss patches over her stone
    return out
def extra_cols():
    out = s20_extra(); f = N.F['feat']; i = out.index('#f0a83a')                                       # the live 'gem' colours: gem, horns, moss, heart glow, heart core
    if FORM == 'petrakor': out[i:i + 2] = ['#3c9a46', '#a6f094']                                         # his chest stone is a GREEN gem, not the amber heart
    if FORM == 'noctormyr':
        out[i - 3:i - 1] = ['#8a8074', N.F['fur'][0]]                                                     # no brow gem / horns on her: stone colour
        out[i:i + 2] = [N.F['belly'], '#6ad074']                                                          # only a small green gem at her chest
    if 'plates' in f: out += [STONE, STONE_MOSS]
    if 'mush' in f: out += [CAP]
    if 'mossy' in f: out += [MOSSY]
    return out
N.field, N.classes, N.extra_cols = field, classes, extra_cols

# ── aura: energy ──
tube, blob, add, AURA, AURA_BONE, lin, aura_mesh, on_belly, belly_rings = S.tube, S.blob, S.add, S.AURA, S.AURA_BONE, S.lin, S.aura_mesh, S.on_belly, S.belly_rings
def shard(c, r, k, col, tilt=(0, 0)):
    """a long crystal (an octahedron stretched k times along y, tilted)"""
    P, F, _ = blob((0, 0, 0), 1, col); P = P * (r, r * k, r); a, b = tilt
    Rz = np.array([[np.cos(a), -np.sin(a), 0], [np.sin(a), np.cos(a), 0], [0, 0, 1]]); Rx = np.array([[1, 0, 0], [0, np.cos(b), -np.sin(b)], [0, np.sin(b), np.cos(b)]])
    return P @ Rz.T @ Rx.T + V3(*c), F, col
def aura():
    AURA.clear(); AURA_BONE.clear(); f = FORM; rng = np.random.default_rng(153)
    if f == 'petrakor':
        parts = []                                                                                        # green crystal shards growing from his stone plates
        for sg in (1, -1):
            for (x, y, z, r, k, t) in ((.16, .47, .02, .024, 2.6, -.5), (.20, .44, -.03, .018, 2.2, -.9), (.13, .48, -.05, .016, 2.0, -.2), (.16, .22, .10, .016, 2.2, -.4), (.19, .31, .07, .014, 2.0, -.7)):
                parts.append(shard((sg * x, y, z), r, k, (120, 240, 132), (sg * t, -.2)))
        p = on_belly([(0, .36)], .012)[0]; parts.append(shard(tuple(p), .034, 1.6, (120, 240, 132)))       # the green stone on his chest
        add(parts, 'near')
    elif f == 'noctorelle':
        add(belly_rings(.225, .080, .108, (255, 196, 84), wave=False), 'near')                           # a warm glow ring round her heart
        add([blob((r * np.cos(a), y, r * np.sin(a) * .8 + .05), s, (255, 232, 150)) for a, r, y, s in zip(np.linspace(0, 2 * np.pi, 10, endpoint=False) + rng.uniform(0, .4, 10),
             rng.uniform(.32, .44, 10), rng.uniform(.22, .92, 10), rng.uniform(.010, .017, 10))], 'root')      # motes drifting round her
    elif f == 'noctoris':
        add(belly_rings(.225, .050, .074, (255, 204, 96), wave=False), 'near')                           # her heart's ring
        parts = []                                                                                        # an amber trail of light streaming behind and below her
        for k, (dy, dx, ln) in enumerate(((.0, .0, .62), (.05, .07, .46), (-.04, -.06, .42))):
            s = np.linspace(0, 1, 26); Q = np.c_[dx * (1 + s) + .04 * np.sin(s * 6 + k), .26 + dy + .06 * np.sin(s * 5 + k) - .08 * s, -.13 - ln * s]
            parts.append(tube(Q, .022 * (1 - s) + .003, (255, 170, 52), 6))
        add(parts, 'root')
        add([blob((rng.uniform(-.14, .14), rng.uniform(.14, .44), rng.uniform(-.68, -.18)), rng.uniform(.010, .016), (255, 222, 140)) for _ in range(9)], 'root')
    elif f == 'noctormyr':
        pts = [(rng.uniform(-.17, .17), rng.uniform(.18, .52)) for _ in range(14)]                      # amber glints on her stone
        add([blob(tuple(p), rng.uniform(.006, .010), (255, 196, 104)) for p in on_belly(pts, .004)], 'near')
        t = np.linspace(0, 2 * np.pi, 24, endpoint=False); add([tube(on_belly([(.040 * np.sin(a), .225 + .040 * np.cos(a)) for a in t], .006), .0045, (150, 240, 160), 5, True)], 'near')   # round her chest gem

if __name__ == '__main__':
    OUT = sys.argv[2]; N.apply(FORM); aura(); orig = N.glb
    N.glb = lambda path, parts: orig(path, dict(parts, aura=aura_mesh()))
    sys.argv = [os.path.join(HERE, '../../m202-noctyx-line-2026-11-26/tools/noct.py'), FORM, OUT]
    src = open(sys.argv[0]).read().split("if __name__ == '__main__':")[1]
    exec(compile('if True:' + src, 'noct-main', 'exec'), dict(N.__dict__, __name__='__main__'))
