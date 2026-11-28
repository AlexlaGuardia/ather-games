"""M244: NOCTARC's four AWAKENED forms (Noctarkor / Noctarcelle / Keravis / Noctarceth), OWNER PREVIEW. The second Noctyx-line sheet.
    python sculpt_noctcaw.py <form> <out.glb>
Canon: CANON/world/spirits-species.md 'Named, the Noctyx line': 'Noctarc (Storm): Noctarkor . Noctarcelle . Keravis (Ace, pure) . Noctarceth';
branch order Champion / Virtuoso / Ace / Enigma; 'sound shows as rings, as on the Noctarc lock'; no musical notes, no church architecture.
Art LOCKED athernyx assets/stage3/149-152 (PRIVATE, read for shape + colour, never copied here).
Built off the LIVE Noctarc (m202-noctyx-line tools/noct.py, never edited), the same route as sheet 20 (m244-noctara tools/sculpt_noctaw.py,
imported for its generic parts: muscle, fangs, the tube / blob / add helpers, aura_mesh): each form is a new noct.FORMS entry starting from
the live Noctarc's (her pale fluff, brow crystal, lightning veins) plus the parts below. Her motif = AURA (the look's glow part, ENERGY):
sound RINGS on all four (the lock's own sign), Keravis + Noctarceth add lightning. Each aura colour rides one bone (AURA_BONE)."""
import sys, os, numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); sys.dont_write_bytecode = True
sys.path.insert(0, os.path.join(HERE, '../../m244-noctara-2026-11-28/tools'))
import sculpt_noctaw as S
N = S.N; B = N.B
from sculpt_v2 import cone, ell, su, V3
base = dict(N.FORMS['noctarc'])
N.FORMS.update(
    # CHAMPION: the brute: a muscled chest + shoulders, thick legs and big claws, spines down his forearms, tall ears, a fanged snarl,
    # red eyes, the brow crystal, wide brown-ribbed wings; sound rings beside his head (aura).
    noctarkor=dict(base, wing=(1.40, .03), ear=(1.18, 1.30), body=(.186, .170, .152), chest=(.152, .120), headk=(1.06, 1.0), feet=1.24,
                   fur=('#5f82bc', '#9cbce8'), belly='#d0e2f6', tuft='#b4cdee', mem=('#8a9ccc', '#b2c0e4'), rib='#6c5c74', pink=('#d87c8e', '#eca2b2'),
                   iris=((196, 52, 40), (238, 112, 84)), lid=(96, 124, 176), feat=('crystal', 'veins', 'fluff', 'muscle', 'fangs', 'spines')),
    # VIRTUOSO: a round fluffy puff sitting up, big soft ears, the brow crystal, a curled tail, pale GHOST wings (near-white membrane),
    # wide blue eyes; a halo ring over her head and faint rings round her (aura).
    noctarcelle=dict(base, wing=(1.02, -.02), ear=(1.20, 1.12), body=(.192, .194, .176), chest=(.134, .114), headk=(1.08, 1.02), feet=.92,
                     fur=('#8eb0de', '#cde0f6'), belly='#eef4fc', tuft='#dbe8f8', mem=('#dce4f2', '#eef2fa'), rib='#c2cee4', pink=('#e8a2b2', '#f6c6d0'),
                     iris=((40, 110, 200), (120, 186, 246)), lid=(140, 166, 210), feat=('crystal', 'fluff', 'tail')),
    # ACE (pure): the dart in flight: a slim body, a scaled pale chest, small head, the LONGEST wings spread, legs hanging; she HOVERS
    # (rig); concentric sound rings behind her and lightning beside her (aura).
    keravis=dict(base, wing=(1.62, .07), ear=(1.04, 1.06), body=(.116, .140, .112), chest=(.090, .092), headk=(.90, .94), feet=.82,
                 fur=('#a4b8d6', '#e2eaf8'), belly='#f0f4fa', tuft='#d6e2f2', mem=('#bcc6e2', '#dae0f0'), rib='#97a3c6', pink=('#e4a0b0', '#f2c2cc'),
                 iris=((24, 86, 196), (96, 160, 240)), lid=(150, 170, 206), feat=('fluff', 'scales')),
    # ENIGMA: tall and thin, standing straight up, the tallest ears of the line, a pointed chest ruff, a spike of a tail between her legs,
    # grey-white coat, lavender wings held wide; rings round her ears and a crackle behind her legs (aura).
    noctarceth=dict(base, wing=(1.44, .06), ear=(1.20, 1.48), body=(.136, .176, .122), chest=(.102, .106), headk=(.92, 1.0), feet=1.0,
                    fur=('#868ea6', '#d0d4e0'), belly='#e4e6ee', tuft='#c4c8d8', mem=('#9a7cb6', '#c6a8d6'), rib='#7a7896', pink=('#d8909c', '#eab4bc'),
                    iris=((40, 96, 190), (110, 166, 236)), lid=(128, 134, 160), feat=('fluff', 'spike')),
)
FORM = sys.argv[1] if __name__ == '__main__' else os.environ.get('NOCTCAW_FORM', '')

# ── shape: two more parts on top of sheet 20's (spines, a tail spike); scales are colour only ──
s20_field, s20_classes, s20_extra = N.field, N.classes, N.extra_cols
SPINES = [((.150, .330, .030), (.190, .372, .006)), ((.170, .300, .036), (.214, .336, .014)), ((.186, .268, .044), (.232, .296, .026)), ((.200, .238, .052), (.244, .258, .040))]
def field(P):
    d = s20_field(P); f = N.F['feat']; M = np.stack([np.abs(P[..., 0]), P[..., 1], P[..., 2]], -1)
    if 'spines' in f:                                                                                   # Noctarkor: spines down the outside of each forearm
        for a, b in SPINES: d = su(d, cone(M, a, b, .020, .003), .008)
    if 'spike' in f:                                                                                    # Noctarceth: a tail like a spearhead hanging between her legs
        d = su(d, cone(M, (0, .160, -.070), (0, .065, -.045), .040, .004), .02)
    return d
def classes(V):
    out = s20_classes(V)
    if 'scales' in N.F['feat']:                                                                         # Keravis: a scaled chest: rows of small pale lens marks
        x, y, z = V.T; A = np.abs(x); u = (y - .24) / .026; row = np.floor(u); xs = A / .030 + .5 * (row % 2)
        mk = .30 - np.hypot((xs - np.round(xs)) * 1.1, (u - row - .5)) ; front = (z > .04) & ~N.onwing(V) & (y > .20) & (y < .43) & (A < .10)
        out.append(np.where(front, mk * .02, -.05))
    return out
def extra_cols(): return s20_extra() + (['#fbfdff'] if 'scales' in N.F['feat'] else [])
N.field, N.classes, N.extra_cols = field, classes, extra_cols

# ── aura: rings (sound) + lightning, as energy ──
tube, blob, add, AURA, AURA_BONE, lin, aura_mesh = S.tube, S.blob, S.add, S.AURA, S.AURA_BONE, S.lin, S.aura_mesh
def arc(c, r, t0, t1, n=22, z=0.):
    """an arc in the x-y plane (facing her front) round c, angles t0..t1 from +x"""
    t = np.linspace(t0, t1, n); return np.c_[c[0] + r * np.cos(t), c[1] + r * np.sin(t), np.full(n, c[2] + z)]
def side_rings(c, radii, half, col, rad=.0045):
    """sound rings beside a centre: the same arcs out to either side (left arc about pi, right arc about 0)"""
    out = []
    for i, r in enumerate(radii):
        h = half - .06 * i
        out += [tube(arc(c, r, -h, h), rad, col, 5), tube(arc(c, r, np.pi - h, np.pi + h), rad, col, 5)]
    return out
def bolt(p0, p1, n, rng, jit):
    p0, p1 = np.array(p0, float), np.array(p1, float); Q = [p0 + (p1 - p0) * k / n for k in range(n + 1)]
    return [q + (np.r_[rng.uniform(-jit, jit, 2), 0] if 0 < k < n else 0) for k, q in enumerate(Q)]
def aura():
    AURA.clear(); AURA_BONE.clear(); f = FORM; rng = np.random.default_rng(149)
    if f == 'noctarkor':
        add(side_rings((0, .60, .02), (.30, .36, .42), .78, (206, 236, 255)), 'head')                   # sound rings either side of his head
    elif f == 'noctarcelle':
        t = np.linspace(0, 2 * np.pi, 48, endpoint=False)                                              # the halo, flat over her head, between her ears
        add([tube(np.c_[.13 * np.cos(t), np.full(48, .90) + .015 * np.sin(t), -.02 + .11 * np.sin(t)], .007, (240, 248, 255), 6, True)], 'head')
        add(side_rings((0, .46, -.04), (.40, .47), .55, (214, 232, 255), .004), 'root')                 # faint rings round her body
    elif f == 'keravis':
        add([tube(arc((0, .42, -.17), r, 0, 2 * np.pi, 64), .0045, (200, 232, 255), 5, True) for r in (.34, .45, .56)], 'root')   # rings behind her
        parts = []                                                                                    # lightning beside her
        for sg in (1, -1):
            Q = bolt((sg * .30, .34, -.02), (sg * .48, .05, .02), 6, rng, .035); parts.append(tube(Q, .0055, (232, 246, 255), 5))
            Q = bolt((sg * .40, .20, -.02), (sg * .56, .12, -.04), 3, rng, .02); parts.append(tube(Q, .004, (232, 246, 255), 5))
        add(parts, 'root')
    elif f == 'noctarceth':
        parts = []                                                                                    # rings round each ear, opening outward
        for sg in (1, -1):
            for i, r in enumerate((.12, .17, .22)):
                h = 1.05 - .1 * i; t0, t1 = (-h, h) if sg > 0 else (np.pi - h, np.pi + h)
                parts.append(tube(arc((sg * .20, .78, -.06), r, t0, t1, 20), .004, (224, 236, 250), 5))
        add(parts, 'head')
        parts = []                                                                                    # a crackle of lightning behind her legs
        for sg in (1, -1): parts.append(tube(bolt((sg * .07, .36, -.15), (sg * .17, .09, -.13), 6, rng, .03), .0042, (236, 228, 255), 5))
        add(parts, 'root')

if __name__ == '__main__':
    OUT = sys.argv[2]; N.apply(FORM); aura(); orig = N.glb
    N.glb = lambda path, parts: orig(path, dict(parts, aura=aura_mesh()))
    sys.argv = [os.path.join(HERE, '../../m202-noctyx-line-2026-11-26/tools/noct.py'), FORM, OUT]
    src = open(sys.argv[0]).read().split("if __name__ == '__main__':")[1]
    exec(compile('if True:' + src, 'noct-main', 'exec'), dict(N.__dict__, __name__='__main__'))
