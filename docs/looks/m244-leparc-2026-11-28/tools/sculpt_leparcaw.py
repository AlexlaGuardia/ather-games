"""M244 sheet 30: LEPARC's four AWAKENED forms (canon spirits-species.md 'Named, the Lepara line': Leparkor . Leparaya . Brontis (Ace,
pure) . Leparceth; art LOCKED athernyx #125-128, Magii #19149; Leparceth = Alex's pick: meditative, hovering, no element prop). Canon names
no break-out for Leparc, so her awakening is a RE-SHAPE: the live Leparc (docs/looks/m202-lepara-line-2026-11-27, sculpt_leparc.py, loaded
fresh, never edited) re-shaped by name; she keeps the storm hare (violet brow crystal, cheek tufts, tufted ears, puff tail, lightning veins).
Joints stay where the live Leparc has them, so the base Lepara rig (20 bones) + clips carry over; the art's POSE (M250: pose over a prop) is
in her idle (rig_leparcaw.py): three of the four STAND UP on their hind feet, Leparceth sits up with closed eyes, paws together, HOVERING.
  leparkor   Champion  the heavy one: a broad trunk, big hind feet, thick arms, big cheek tufts; stands in a fighter's guard (art #125
                        mid-kick in a burst of lightning); aura = forked bolts bursting out round her (energy)
  leparaya   Virtuoso  slender, a pale chevron on her chest; stands with her arms spread and sways (art #126 the dancer); aura = storm
                        ribbons trailing off both arms + a ribbon off her tail
  brontis    Ace       lean, long jagged ears; stands leaning into a sprint (art #127); aura = a lightning ring behind her + speed streaks
  leparceth  Enigma    round and calm, lavender-blue, eyes shut; sits up hovering, paws together (art #128); aura = a halo ring round her
                        + a few still motes
Her MOTIF is a separate 'aura' part (unlit, energy), each piece on one bone (written to <out>-aura.json for the rig). Pieces are placed
in the STOOD-UP pose's world and carried back to rest (to_rest) so they read upright once she stands.
    /tmp/vulnyx-spike/venv/bin/python sculpt_leparcaw.py <form> <out.glb>"""
import sys, os, json, importlib.util, numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); sys.dont_write_bytecode = True
M202 = os.path.join(HERE, '../../m202-lepara-line-2026-11-27/tools'); sys.path.insert(0, M202)
FORM = os.environ.get('LEPARCAW_FORM') or sys.argv[1]
spec = importlib.util.spec_from_file_location('sculpt_leparc', os.path.join(M202, 'sculpt_leparc.py')); F = importlib.util.module_from_spec(spec)
sys.modules['sculpt_leparc'] = F; spec.loader.exec_module(F)
S, C = F.S, F.C
from lep_common import cone, ell, su, ss, V3
from sculpt_v2 import normals
# the stood-up pose (rig_leparcaw.py reads these): root turned STAND rad about x round PIVOT (her rump on the ground), hover lift in glb
STAND = {'leparkor': -.45, 'leparaya': -.50, 'brontis': -.40, 'leparceth': -.50}[FORM]   # the live Leparc already sits half up: a little turn stands her
PIVOT = V3(0, .03, -.16); HOVER = .07 if FORM == 'leparceth' else 0.
GLOWJ = V3(0, .17, -.03)                                                                     # her 'glow' bone (root child) the whole aura rides
def to_rest(Q, lift=0.):
    """world points of the stood-up pose (rump at PIVOT, raised `lift`) -> rest points on the glow bone, which the idle keeps UPRIGHT
    (its local turn cancels the root's STAND), so the aura reads as drawn: only its joint moves, from GLOWJ to Wg"""
    a = STAND; R = np.array([[1, 0, 0], [0, np.cos(a), -np.sin(a)], [0, np.sin(a), np.cos(a)]]); Wg = R @ (GLOWJ - PIVOT) + PIVOT
    return np.asarray(Q, float) - V3(0, lift, 0) - Wg + GLOWJ
AURA = []                                                                                   # (P, F, col, bone)
BOLT, ARC, HALO = (200, 236, 255), (250, 252, 255), (150, 200, 255)
rng = np.random.default_rng({'leparkor': 125, 'leparaya': 126, 'brontis': 127, 'leparceth': 128}[FORM])

def tube(Q, r0, r1, col, bone, k=6, closed=False):
    Q = np.asarray(Q, float); n = len(Q); T = np.gradient(Q, axis=0); T /= np.linalg.norm(T, axis=1, keepdims=True)
    a = np.cross(T[0], V3(0, 1, 0) if abs(T[0][1]) < .9 else V3(1, 0, 0)); a /= np.linalg.norm(a); P = []
    for i in range(n):
        a = a - T[i] * (a @ T[i]); a /= np.linalg.norm(a); b = np.cross(T[i], a); r = r0 + (r1 - r0) * i / (n - 1); an = np.arange(k) / k * 2 * np.pi
        P += list(Q[i] + r * (np.cos(an)[:, None] * a + np.sin(an)[:, None] * b))
    P = np.array(P); Fc = []
    for i in range(n - 1):
        for j in range(k): p0, p1, q0, q1 = i * k + j, i * k + (j + 1) % k, (i + 1) * k + j, (i + 1) * k + (j + 1) % k; Fc += [(p0, q1, p1), (p0, q0, q1)]
    if not closed:
        P = np.vstack([P, Q[0] - T[0] * r0 * .3, Q[-1] + T[-1] * max(r1, .002)]); s0, s1 = n * k, n * k + 1
        Fc += [(s0, j, (j + 1) % k) for j in range(k)] + [(s1, (n - 1) * k + (j + 1) % k, (n - 1) * k + j) for j in range(k)]
    AURA.append((P, np.array(Fc), col, 'glow'))
def bolt(a, b, col, bone, n=7, jag=.03, r0=.008, r1=.002, lift=0.):
    """a forked lightning bolt from a to b (world, stood-up), zigzag sideways, carried back to rest"""
    a, b = np.asarray(a, float), np.asarray(b, float); t = np.linspace(0, 1, n); Q = a + (b - a) * t[:, None]; d = (b - a) / np.linalg.norm(b - a)
    s = np.cross(d, V3(0, 0, 1) if abs(d[2]) < .9 else V3(1, 0, 0)); s /= np.linalg.norm(s)
    Q[1:-1] += s * (jag * np.where(np.arange(1, n - 1) % 2, 1, -1) * rng.uniform(.6, 1.2, n - 2))[:, None]
    tube(to_rest(Q, lift), r0, r1, col, bone, 5)
def ring(c, r, th, col, bone, axis='z', n=48, lift=0.):
    a = np.linspace(0, 2 * np.pi, n + 1)[:-1]; ca, sa = np.cos(a) * r, np.sin(a) * r
    Q = {'y': np.c_[ca, np.zeros(n), sa], 'z': np.c_[ca, sa, np.zeros(n)]}[axis] + np.asarray(c, float); Q = np.vstack([Q, Q[:1]])
    tube(to_rest(Q, lift), th, th, col, bone, 6, closed=True)
def mote(c, r, col, bone, lift=0.):
    import trimesh; t = trimesh.creation.icosphere(subdivisions=1); AURA.append((to_rest(np.asarray(c, float) + np.array(t.vertices) * r, lift), np.array(t.faces), col, 'glow'))

def scaled(fn, c, s):
    """fn's field re-shaped by a per-axis scale s about c (a distance kept in metres by the smallest scale)"""
    c, s = V3(*c), V3(*s); return lambda M: fn(c + (M - c) / s) * s.min()
_body, _feet, _arms, _ears, _head = S.body, S.feet, S.arms, S.ears, S.head
EXTRA_CLS, EXTRA_PAL = [], []
if FORM == 'leparkor':
    S.body = scaled(_body, (0, .20, -.01), (1.16, 1.06, 1.10))
    S.feet = lambda M: su(_feet(M), ell(M, (.135, .040, .200), (.085, .046, .110)), .02)
    S.arms = lambda M: su(_arms(M), ell(M, (.150, .250, .175), (.052, .052, .052)), .03)  # a heavy fist of a paw
    def head(M):
        d = _head(M)
        for dy, l in ((-.08, .07), (-.12, .06)): d = su(d, cone(M, S.HC + V3(.20, dy, .02), S.HC + V3(.21 + l, dy - .05, -.01), .030, .005), .022)   # bigger tufts
        return d
    S.head = head
    for k in range(9):                                                                      # bolts bursting out round her (stood-up world)
        a = np.pi * (-.15 + 1.3 * k / 8); c = V3(np.cos(a) * .17, .30 + np.sin(a) * .20, .02); dvec = V3(np.cos(a), np.sin(a) * .8, .15 * rng.normal())
        bolt(c, c + dvec * rng.uniform(.17, .26), ARC if k % 2 else BOLT, 'chest', 6, .028)
    for x in (1, -1): bolt((x * .10, .09, .05), (x * .30, .06, .12), BOLT, 'hips', 5, .015)
elif FORM == 'leparaya':
    S.body = scaled(_body, (0, .20, -.01), (.86, 1.04, .92))
    CHEV = S.C8('#bfe8ff')
    def chevron(V):
        M = np.c_[np.abs(V[:, 0]), V[:, 1:]]; X, Y, Z = M.T
        v = np.abs(Y - (.25 + 1.1 * X)) < .016; return np.where(v & (Z > .10) & (X < .09) & (S.body(M) < .004), .02, -.05)
    EXTRA_CLS.append(chevron); EXTRA_PAL.append(CHEV)
    t = np.linspace(0, 1, 14)
    for x in (1, -1):                                                                       # storm ribbons trailing off her arms (arms spread)
        for k, (dy, ln) in enumerate(((0, .34), (.04, .26))):
            Q = np.c_[x * (.25 + ln * t), .43 + dy + .05 * np.sin(t * 5 + k), -.02 - .14 * t ** 1.4]
            tube(to_rest(Q), .010, .002, ARC if k else BOLT, 'arm_' + ('l' if x > 0 else 'r'), 5)
    Q = np.c_[.05 * np.sin(t * 6), .10 + .06 * t, -.14 - .36 * t]; tube(to_rest(Q), .014, .003, BOLT, 'tail', 6)
elif FORM == 'brontis':
    S.body = scaled(_body, (0, .20, -.01), (.86, 1.0, .94))
    S.feet = lambda M: su(_feet(M), ell(M, (.130, .036, .215), (.060, .036, .115)), .02)   # long racing feet
    def ears(M):
        d = ell(M, S.EC + S.ER @ V3(0, .04, 0), (.074, .235, .030), S.ER); d = ss(d, -ell(M, S.EC + S.ER @ V3(0, .05, .024), (.048, .190, .019), S.ER), .008)
        for dy in (-.06, .04, .13):                                                         # jagged storm points off the outer edge
            b = S.EC + S.ER @ V3(.060, dy, -.004); d = su(d, cone(M, b, b + S.ER @ V3(.060, .045, -.006), .022, .003), .012)
        t = S.EC + S.ER @ V3(0, .25, 0); return su(d, cone(M, t + S.ER @ V3(0, -.03, -.004), t + S.ER @ V3(.01, .06, -.01), .020, .003), .012)
    S.ears = ears
    ring((0, .36, -.20), .20, .009, ARC, 'chest'); ring((0, .36, -.21), .16, .005, BOLT, 'chest')
    for x in (1, -1):
        for k in range(3): Q = np.c_[np.full(8, x * (.14 + .02 * k)), np.full(8, .20 + .10 * k), np.linspace(-.10, -.50 - .05 * k, 8)]; tube(to_rest(Q), .007, .002, BOLT if k % 2 else ARC, 'hips', 5)
elif FORM == 'leparceth':
    S.body = scaled(_body, (0, .20, -.01), (1.08, 1.04, 1.04))
    S.CREAM, S.HEADC = S.C8('#aab4da'), S.C8('#b0bade')
    S.PAL[1] = S.HEADC
    ring((0, .42, .00), .34, .008, HALO, 'hips', lift=HOVER); ring((0, .42, -.01), .37, .004, ARC, 'hips', lift=HOVER)
    for x, y, z in ((.30, .62, .10), (-.32, .50, .05), (.34, .22, .00), (-.28, .18, .08), (.12, .80, -.05), (-.16, .76, .00)): mote((x, y, z), .014, ARC, 'hips', lift=HOVER)
else: raise SystemExit('form? leparkor | leparaya | brontis | leparceth')

S.BOUNDS = (V3(-.46, -.033, -.60), V3(.46, 1.22, .46))
if EXTRA_CLS:
    _cls = S.classes
    S.classes = lambda V: _cls(V) + [f(V) for f in EXTRA_CLS]; S.PAL = S.PAL + EXTRA_PAL
_glb = S.glb
def glb_with_aura(path, parts):
    V, Fs, Cc, bones, o = [], [], [], [], 0
    for P, f, col, bone in AURA:
        V.append(P); Fs.append(f + o); Cc.append(np.c_[np.broadcast_to(np.round(255 * (np.array(col, float) / 255.) ** 2.2), (len(P), 3)), np.full(len(P), 255)]); bones.append([len(P), bone]); o += len(P)
    V, Fs, Cc = np.vstack(V), np.vstack(Fs), np.vstack(Cc); print('aura tris', len(Fs), 'verts', len(V), 'lowest', V[:, 1].min().round(3))
    json.dump(bones, open(path.replace('.glb', '-aura.json'), 'w'))
    return _glb(path, dict(parts, aura=(V, Fs, Cc, normals(V, Fs))))
S.glb = glb_with_aura
if __name__ == '__main__': C.build(S, sys.argv[2], 10000)
