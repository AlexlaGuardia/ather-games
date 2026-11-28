"""M244: NOCTIX's four AWAKENED forms (Noctithar / Undelle / Noctivex / Noctixeth), OWNER PREVIEW. The fourth (last) Noctyx-line sheet.
    python sculpt_noctxaw.py <form> <out.glb>
Canon: CANON/world/spirits-species.md 'Named, the Noctyx line': 'Noctix (Water): Noctithar . Undelle (Virtuoso, pure) . Noctivex . Noctixeth';
branch order Champion / Virtuoso / Ace / Enigma; no musical notes, no church architecture. Art direction (Alex 11-28): a POSE or a new idea
before a solid element prop. Art LOCKED athernyx assets/stage3/157-160 (PRIVATE, read for shape + colour, never copied here).
Built off the LIVE Noctix (m202-noctyx-line tools/noct.py, never edited), the route of sheets 20 + 21 (m244-noctara tools/sculpt_noctaw.py,
imported for its generic parts: muscle, fangs, the tube / blob / add helpers, aura_mesh): each form is a new noct.FORMS entry starting from
the live Noctix's (teal coat, water-drop gem, bubbles + swirls, open smile) plus the parts below. Her motif = AURA (the look's glow part,
ENERGY), each one a thing she is DOING with the water: Noctithar's downdraft wake on the water under him (he hovers), Undelle's ripple rings
round the toe she dances on, Noctivex's spray kicked up behind her fin feet as she runs, Noctixeth's glowing lure drop. Each aura colour
rides one bone (AURA_BONE)."""
import sys, os, numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); sys.dont_write_bytecode = True
sys.path.insert(0, os.path.join(HERE, '../../m244-noctara-2026-11-28/tools'))
import sculpt_noctaw as S
N = S.N; B = N.B
from sculpt_v2 import cone, ell, su, V3
base = dict(N.FORMS['noctix'])
N.FORMS.update(
    # CHAMPION: the stocky one hovering low over the water: a shaggy crown + cheek ruff, a muscled chest, thick arms and claws, the widest
    # wings held out, legs hanging (rig); his downdraft parts the water under him into a wake (aura).
    noctithar=dict(base, wing=(1.42, .03), ear=(1.08, 1.14), body=(.184, .170, .154), chest=(.150, .118), headk=(1.06, 1.0), feet=1.10,
                   fur=('#1c7e8a', '#48b2bc'), belly='#62c4c4', tuft='#3aa0aa', mem=('#46aeb8', '#7ccad0'), rib='#28707c', pink=('#e08e9c', '#f0b4bc'),
                   iris=((18, 30, 42), (60, 96, 118)), lid=(44, 132, 142), feat=('drop', 'bubbles', 'swirls', 'fluff', 'muscle')),
    # VIRTUOSO (pure): the dancer: a slim pale body, tall soft ears, a long curled tail, wings raised like arms, on her toes; ripple rings
    # spread on the water round her feet (aura).
    undelle=dict(base, wing=(1.30, .05), ear=(1.12, 1.20), body=(.120, .160, .112), chest=(.092, .096), headk=(.92, 1.0), feet=.84,
                 fur=('#5cb4c4', '#bfe8ee'), belly='#e2f6f6', tuft='#a6dce4', mem=('#7ccad6', '#b6e6ec'), rib='#4c9cac', pink=('#e8a2b0', '#f6c6d0'),
                 iris=((20, 34, 48), (66, 104, 128)), lid=(110, 180, 192), feat=('drop', 'tail')),
    # ACE: the runner across the water: a lean body, long wings swept back, a wide open grin, big flat FIN feet; spray kicks up behind
    # each fin (aura).
    noctivex=dict(base, wing=(1.48, .06), ear=(1.06, 1.12), body=(.130, .150, .120), chest=(.098, .096), headk=(.96, .98), feet=.90,
                  fur=('#2496a8', '#5cc4cc'), belly='#8adcd8', tuft='#46b0bc', mem=('#52bcc8', '#8ad8dc'), rib='#2a7c8a', pink=('#e8929e', '#f4b8c0'),
                  iris=((16, 28, 40), (56, 92, 116)), lid=(48, 146, 156), feat=('drop', 'bubbles', 'swirls', 'fins')),
    # ENIGMA: round as a pebble, small wings, bubbles all over, the drop gem on her crown, a fanged grin, and a LURE: a thin stalk off her
    # brow curving out in front of her with a glowing water drop at its tip (aura), like a deep-water fish.
    noctixeth=dict(base, wing=(.96, -.03), ear=(1.14, 1.20), body=(.212, .200, .196), chest=(.150, .122), headk=(1.10, 1.0), feet=1.0,
                   fur=('#1f8086', '#4cb0b2'), belly='#5cc0bc', tuft='#36a0a4', mem=('#3a9ea4', '#6cc0c2'), rib='#1c686e', pink=('#e0888e', '#f0aeb2'),
                   iris=((10, 16, 24), (40, 66, 84)), lid=(40, 128, 134), feat=('drop', 'bubbles', 'swirls', 'fangs')),
)
FORM = sys.argv[1] if __name__ == '__main__' else os.environ.get('NOCTXAW_FORM', '')

# ── shape: fin feet on top of sheet 20's parts ──
s20_field = N.field
def field(P):
    d = s20_field(P); f = N.F['feat']; M = np.stack([np.abs(P[..., 0]), P[..., 1], P[..., 2]], -1)
    if 'fins' in f:                                                                                     # Noctivex: a broad flat fin under each foot, out past her toes
        d = su(d, ell(M, (.100, .014, .085), (.060, .012, .110)), .012)
    return d
N.field = field

# ── aura: water as energy ──
tube, blob, add, AURA, AURA_BONE, lin, aura_mesh = S.tube, S.blob, S.add, S.AURA, S.AURA_BONE, S.lin, S.aura_mesh
def ring(c, rx, rz, n=48, wob=0., k=5, ph=0.):
    """a flat ring on the water (x-z plane) round c, a little wobbly"""
    t = np.linspace(0, 2 * np.pi, n, endpoint=False); r = 1 + wob * np.sin(k * t + ph)
    return np.c_[c[0] + rx * r * np.cos(t), np.full(n, c[1]), c[2] + rz * r * np.sin(t)]
def aura():
    AURA.clear(); AURA_BONE.clear(); f = FORM; rng = np.random.default_rng(157)
    if f == 'noctithar':
        # the downdraft: two wake rings pressed into the water under him + a V of spray kicked out to the sides (all under his feet)
        y = -.17
        add([tube(ring((0, y, .02), r, r * .8, 56, .05, 6), .006, (190, 242, 255), 5, True) for r in (.20, .30)], 'root')
        parts = []
        for sg in (1, -1):
            s = np.linspace(0, 1, 18); Q = np.c_[sg * (.18 + .30 * s), y + .10 * np.sin(np.pi * s) * (1 - .4 * s), .14 - .30 * s]; parts.append(tube(Q, .009 * (1 - s) + .003, (206, 248, 255), 6))
        add(parts, 'root')
        add([blob((sg * rng.uniform(.25, .48), y + rng.uniform(.03, .14), rng.uniform(-.14, .10)), rng.uniform(.010, .016), (226, 252, 255)) for sg in (1, -1) for _ in range(5)], 'root')
    elif f == 'undelle':
        # ripple rings spreading on the water round her feet (she dances on its skin)
        y = .004
        add([tube(ring((0, y, .07), r, r, 64, .02, 7, i), .005 - .0008 * i, (200, 240, 255), 5, True) for i, r in enumerate((.14, .23, .33))], 'root')
    elif f == 'noctivex':
        # spray kicked up behind each fin as she runs + a short wake line behind her
        parts = []
        for sg in (1, -1):
            for k in range(3):
                s = np.linspace(0, 1, 14); a = .35 * (k - 1)
                Q = np.c_[sg * (.11 + .10 * s * np.cos(a) + .03 * k), .012 + .16 * np.sin(np.pi * .8 * s) * (1 - .25 * k), -.02 - .20 * s - .03 * k]; parts.append(tube(Q, .008 * (1 - s) + .0025, (196, 244, 255), 6))
        add(parts, 'root')
        add([blob((sg * rng.uniform(.08, .26), rng.uniform(.06, .22), rng.uniform(-.30, -.10)), rng.uniform(.008, .014), (224, 250, 255)) for sg in (1, -1) for _ in range(6)], 'root')
    elif f == 'noctixeth':
        # the lure: a thin stalk off her brow arcing up, out and down in front of her, a glowing drop hanging at its tip
        s = np.linspace(0, 1, 28); Q = np.c_[.0 * s, .76 + .14 * np.sin(np.pi * s * .9) - .42 * s ** 2, .14 + .30 * s]
        add([tube(Q, .009 - .004 * s, (120, 210, 214), 6)], 'head')
        tip = Q[-1]; t = np.linspace(0, np.pi, 14); drop = []
        for i, u in enumerate(t):                                                                         # a teardrop: point up at the stalk, round below
            r = .045 * np.sin(u) * (1 - .55 * np.cos(u) * 0) * (.35 + .65 * u / np.pi); drop.append((tip[0], tip[1] - .012 - .11 * (1 - np.cos(u)) / 2, tip[2], r))
        P = []; Fc = []; n = 10
        for i, (x, y, z, r) in enumerate(drop): P += [(x + r * np.cos(q), y, z + r * np.sin(q)) for q in np.arange(n) / n * 2 * np.pi]
        for i in range(len(drop) - 1):
            for j in range(n): a, b = i * n + j, i * n + (j + 1) % n; Fc += [(a, a + n, b + n), (a, b + n, b)]
        add([(np.array(P), np.array(Fc), (196, 250, 255))], 'head')
        add([blob((rng.uniform(-.06, .06), tip[1] - rng.uniform(.0, .12), tip[2] + rng.uniform(-.06, .06)), rng.uniform(.006, .010), (232, 254, 255)) for _ in range(5)], 'head')

if __name__ == '__main__':
    OUT = sys.argv[2]; N.apply(FORM); aura(); orig = N.glb
    N.glb = lambda path, parts: orig(path, dict(parts, aura=aura_mesh()))
    sys.argv = [os.path.join(HERE, '../../m202-noctyx-line-2026-11-26/tools/noct.py'), FORM, OUT]
    src = open(sys.argv[0]).read().split("if __name__ == '__main__':")[1]
    exec(compile('if True:' + src, 'noct-main', 'exec'), dict(N.__dict__, __name__='__main__'))
