"""M244: NOCTARA's four AWAKENED forms (Noctarok / Noctaralys / Noctavex / Aethun), OWNER PREVIEW. The first Noctyx-line awakened sheet.
    python sculpt_noctaw.py <form> <out.glb>
Canon: CANON/world/spirits-species.md 'Named, the Noctyx line': 'Noctara (Mana): Noctarok (Champion) . Noctaralys (Virtuoso) . Noctavex (Ace)
. Aethun (Enigma, pure)'; 'Noctara's four must differ in BODY, not only pose'; no church architecture, no musical notes. Art LOCKED athernyx
assets/stage3/145-148 (PRIVATE, read for shape + colour, never copied here).
Built off the LIVE Noctara: her tools (m202-noctyx-line tools/noct.py, imported, never edited) re-shaped BY NAME: each form is a new entry
in noct.FORMS (her trunk, head, ears, wings, feet, colours) plus the per-form parts below; the same 32-bone flier plan rigs her (rig_noctaw.py).
Parts: body, eyes (+ fangs on the eye mesh: unlit white), AURA = her motif (the look's glow part, drawn as energy). Every aura colour rides one
bone (AURA_BONE; 'near' = skinned like the nearest body vertex). The art's gold marks are pattern only here (rings + a wave): no glyphs."""
import sys, os, numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); sys.dont_write_bytecode = True
sys.path.insert(0, os.path.join(HERE, '../../m202-noctyx-line-2026-11-26/tools'))
import noct as N
from sculpt_v2 import cone, ell, su, V3, normals
B = N.B
lin = lambda c: np.round(255 * (np.array(c, float) / 255.) ** 2.2)
base = dict(N.FORMS['noctara'])
N.FORMS.update(
    # CHAMPION: the heavy one: a broad muscled chest + arms, thick legs, tall pointed ears, fangs, glowing violet eyes, the widest wings,
    # her tail curl; gold rings on her belly (aura). No hood (her art has none).
    noctarok=dict(base, wing=(1.42, .03), ear=(1.12, 1.30), body=(.182, .168, .150), chest=(.150, .118), headk=(1.05, 1.0), feet=1.18,
                  fur=('#26223e', '#4a4470'), belly='#353058', tuft='#302a50', mem=('#8a52b0', '#c27cd2'), rib='#241c38', pink=('#c0607a', '#dc8aa0'),
                  iris=((200, 110, 255), (240, 196, 255)), lid=(52, 46, 80), feat=('tail', 'muscle', 'fangs')),
    # VIRTUOSO: a round soft puff with a fluffy crown + cheek ruff, small round ears, eyes CLOSED (she meditates), short soft wings, legs
    # tucked under her; she HOVERS (rig: every resting clip lifted); gold rings on her belly + a halo ring circling her (aura).
    noctaralys=dict(base, wing=(1.06, .0), ear=(.98, .98), body=(.188, .190, .172), chest=(.130, .110), headk=(1.08, 1.0), feet=.86,
                    fur=('#3a3a78', '#6c6cb4'), belly='#5656a0', tuft='#7a78c4', mem=('#6660b6', '#9890d8'), rib='#36326c', pink=('#c47a9a', '#dc9ab4'),
                    iris=((60, 58, 120), (70, 68, 132)), lid=(66, 64, 128), feat=('fluff', 'closed')),
    # ACE: the dart: a slim narrow body, a small sharp head, long narrow wings raised, amber eyes, small feet; a violet streak trails her (aura).
    noctavex=dict(base, wing=(1.58, .065), ear=(.86, .96), body=(.112, .138, .112), chest=(.088, .090), headk=(.86, .92), feet=.80,
                  fur=('#3a3858', '#6a6690'), belly='#55507c', tuft='#4a4670', mem=('#7c56b0', '#a886d2'), rib='#2c2648', pink=('#c47090', '#dc90ac'),
                  iris=((206, 128, 30), (252, 196, 86)), lid=(60, 56, 88), feat=('tail',)),
    # ENIGMA (pure): charcoal grey, very tall ears, a ragged mantle over her shoulders (her art's cloak, torn hem), amber eyes, small fangs,
    # her tail; amber motes drift round her (aura).
    aethun=dict(base, wing=(1.30, .0), ear=(1.04, 1.38), body=(.166, .166, .146), chest=(.122, .106), headk=(1.0, 1.0), feet=1.05,
                fur=('#303036', '#55535c'), belly='#46444e', tuft='#3c3a44', mem=('#783a58', '#a65a7a'), rib='#2a2228', pink=('#b0606e', '#cc8290'),
                iris=((214, 120, 24), (252, 190, 70)), lid=(56, 54, 62), feat=('tail', 'cloak', 'fangs')),
)
FORM = sys.argv[1] if __name__ == '__main__' else os.environ.get('NOCTAW_FORM', '')
AURA, AURA_BONE = [], {}
CAPE = '#4a4234'

# ── shape: wrap the live tools' field / classes / eyes ──
base_field, base_classes, base_extra, base_eyes = N.field, N.classes, N.extra_cols, N.eyes
def cape(M):
    """Aethun's mantle: a shell over the body's ellipsoid from her neck to a torn hem, open at the front"""
    bx, by, bz = N.F['body']; by0 = .222 + (by - .148) * .5; e = ell(M, (0, by0 + .02, -.01), (bx + .026, by + .05, bz + .026))
    sh = np.abs(e + .012) - .012; th = np.arctan2(M[..., 0], -M[..., 2]); hem = .135 + .035 * np.abs(np.sin(th * 7.5)) + .02 * np.abs(np.sin(th * 17))
    sh = np.maximum(sh, hem - M[..., 1]); sh = np.maximum(sh, M[..., 1] - .43); return np.maximum(sh, M[..., 2] - (.02 + .12 * np.clip((M[..., 1] - .30) / .13, 0, 1)))
def field(P):
    d = base_field(P); f = N.F['feat']; M = np.stack([np.abs(P[..., 0]), P[..., 1], P[..., 2]], -1)
    if 'muscle' in f:                                                                               # chest plates, shoulders, a thick belly
        d = su(d, ell(M, (.070, .355, .075), (.075, .060, .050)), .03); d = su(d, ell(M, (.118, .385, .0), (.060, .055, .060)), .03)
        d = su(d, ell(M, (0, .225, .07), (.120, .095, .085)), .04); d = su(d, ell(M, (.105, .135, .01), (.060, .075, .065)), .03)
    if 'cloak' in f: d = su(d, cape(M), .010)
    return d
def classes(V):
    out = base_classes(V)
    if 'cloak' in N.F['feat']:
        M = np.c_[np.abs(V[:, 0]), V[:, 1:]]; out.append(np.where(~N.onwing(V), .004 - cape(M) - .006 * (base_field(V) < .004), -.05))
    return out
def extra_cols(): return base_extra() + ([CAPE] if 'cloak' in N.F['feat'] else [])
def eyes():
    V, Fe, C = base_eyes(); f = N.F['feat']
    if 'closed' in f:                                                                               # Noctaralys: SHUT eyes: the eyeball in her coat colour + a dark lash arc
        e = (V[:, 1] > .40) & (np.abs(V[:, 0]) < .30); C[e, :3] = lin(tuple(int(N.F['fur'][1][i:i + 2], 16) for i in (1, 3, 5)))
        P, Fc = [], []
        for sg in (1, -1):
            k = e & (V[:, 0] * sg > 0); c = V[k].mean(0); r = .55 * np.ptp(V[k][:, 0]) / 2; zf = V[k][:, 2].max()
            Q = [(c[0] + sg * r * np.cos(t), c[1] - .35 * r * np.sin(t), zf + .002 - .25 * r * (1 - np.sin(t))) for t in np.linspace(.15, np.pi - .15, 12)]
            p_, f_, _ = tube(Q, .0055, None, 5); Fc.append(f_ + sum(len(x) for x in P)); P.append(p_)
        P = np.vstack(P); Fc = np.vstack(Fc); Fe = np.vstack([Fe, Fc + len(V)]); V = np.vstack([V, P])
        C = np.vstack([C, np.tile(np.r_[lin((16, 12, 30)), 255], (len(P), 1)).astype(C.dtype)])
    if 'fangs' in f:                                                                                # two small white fangs under her mouth
        P, Fc = [], []
        for x in (-.028, .028):
            a, b = V3(x, .470, .192), V3(x * 1.1, .432, .196); u = b - a; s1 = V3(1, 0, 0); s2 = np.cross(u / np.linalg.norm(u), s1); k = len(P)
            P += [a + .013 * (np.cos(q) * s1 + np.sin(q) * s2) for q in np.arange(5) / 5 * 2 * np.pi] + [b, a]
            Fc += [(k + i, k + (i + 1) % 5, k + 5) for i in range(5)] + [(k + (i + 1) % 5, k + i, k + 6) for i in range(5)]
        P, Fc = np.array(P), np.array(Fc); V = np.vstack([V, P]); Fe = np.vstack([Fe, Fc + len(V) - len(P)])
        C = np.vstack([C, np.tile(np.r_[lin((246, 242, 236)), 255], (len(P), 1)).astype(C.dtype)])
    return V, Fe, C
N.field, N.classes, N.extra_cols, N.eyes = field, classes, extra_cols, eyes

# ── aura ──
nz = lambda v: np.asarray(v, float) / np.linalg.norm(v)
def tube(Q, r, col, n=6, closed=False):
    Q = np.asarray(Q, float); m = len(Q); T = np.gradient(Q, axis=0); T /= np.linalg.norm(T, axis=1, keepdims=True); rr = np.full(m, r) if np.ndim(r) == 0 else np.asarray(r); P = []
    for i in range(m):
        a = nz(np.cross(T[i], V3(0, 1, 0) if abs(T[i][1]) < .9 else V3(1, 0, 0))); b = np.cross(T[i], a); P += [Q[i] + rr[i] * (np.cos(q) * a + np.sin(q) * b) for q in np.arange(n) / n * 2 * np.pi]
    seg = m if closed else m - 1; F = [f for i in range(seg) for j in range(n) for f in ((i * n + j, ((i + 1) % m) * n + j, ((i + 1) % m) * n + (j + 1) % n), (i * n + j, ((i + 1) % m) * n + (j + 1) % n, i * n + (j + 1) % n))]
    P = np.array(P)
    if not closed: P = np.vstack([P, Q[0], Q[-1]]); F += [(m * n, (j + 1) % n, j) for j in range(n)] + [(m * n + 1, (m - 1) * n + j, (m - 1) * n + (j + 1) % n) for j in range(n)]
    return P, np.array(F), col
def blob(c, r, col):
    """a small round mote (an icosphere-ish octahedron, subdivided once)"""
    P = np.array([(1, 0, 0), (-1, 0, 0), (0, 1, 0), (0, -1, 0), (0, 0, 1), (0, 0, -1)], float)
    F = np.array([(0, 2, 4), (2, 1, 4), (1, 3, 4), (3, 0, 4), (2, 0, 5), (1, 2, 5), (3, 1, 5), (0, 3, 5)]); return P * r + V3(*c), F, col
def surf_z(x, y, off=.007):
    """the body's front surface z at (x, y) (marched in from the front), + off"""
    z = np.linspace(.40, -.05, 400); P = np.stack([np.full_like(z, x), np.full_like(z, y), z], -1); d = base_field(P) if 'cloak' not in N.F['feat'] else N.field(P)
    i = int(np.argmax(d < 0)); return float(z[i]) + off
def on_belly(pts, off=.007): return np.array([(x, y, surf_z(x, y, off)) for x, y in pts])
def add(parts, bone):
    for P, F, col in parts:
        clash = [c for c, b in AURA_BONE.items() if b != bone and np.abs(lin(c) - lin(col)).max() <= 2]
        assert not clash, f'aura colour {col} ({bone}) within 2 of {clash}: the rig picks the bone BY COLOUR'
        AURA.append((P, F, col)); AURA_BONE[tuple(col)] = bone
def belly_rings(cy, r1, r2, col, wave=True):
    t = np.linspace(0, 2 * np.pi, 40, endpoint=False); parts = []
    for r in (r1, r2): parts.append(tube(on_belly([(r * np.sin(a), cy + r * np.cos(a)) for a in t]), .0055, col, 5, True))
    if wave: xs = np.linspace(-r2 * .8, r2 * .8, 24); parts.append(tube(on_belly([(x, cy + .018 * np.sin(x / r2 * 3 * np.pi)) for x in xs]), .005, col, 5))
    return parts
def aura():
    AURA.clear(); AURA_BONE.clear(); f = FORM
    if f == 'noctarok':
        add(belly_rings(.245, .052, .088, (255, 206, 92)), 'near')                                    # the gold rings + wave on his belly
        t = np.linspace(0, 2 * np.pi, 24, endpoint=False); add([tube(on_belly([(.022 * np.sin(a), .655 + .022 * np.cos(a)) for a in t], .006), .0045, (255, 214, 110), 5, True)], 'head')
    elif f == 'noctaralys':
        add(belly_rings(.235, .050, .086, (255, 214, 104)), 'near')
        t = np.linspace(0, 2 * np.pi, 72, endpoint=False)                                            # the halo ring circling her, tilted, with three motes on it
        add([tube([(.36 * np.cos(a), .30 + .06 * np.sin(a), .30 * np.sin(a)) for a in t], .007, (255, 226, 140), 6, True)], 'root')
        add([blob((.36 * np.cos(a), .30 + .06 * np.sin(a), .30 * np.sin(a)), .022, (255, 236, 176)) for a in (.4, 2.5, 4.6)], 'root')
        t2 = np.linspace(0, 2 * np.pi, 24, endpoint=False); add([tube(on_belly([(.020 * np.sin(a), .66 + .020 * np.cos(a)) for a in t2], .006), .0042, (255, 220, 120), 5, True)], 'head')
    elif f == 'noctavex':
        rng = np.random.default_rng(147); parts = []                                                 # a violet streak trailing her: three swept ribbons + specks
        for k, (dy, dx, ln) in enumerate(((.0, .0, .62), (.05, .06, .48), (-.04, -.05, .44))):
            s = np.linspace(0, 1, 26); Q = np.c_[dx * (1 + s) + .03 * np.sin(s * 7 + k), .30 + dy + .05 * np.sin(s * 5 + k) + .10 * s, -.13 - ln * s]
            parts.append(tube(Q, .022 * (1 - s) + .003, (196, 150, 255), 6))
        add(parts, 'root')
        add([blob((rng.uniform(-.14, .14), rng.uniform(.28, .56), rng.uniform(-.65, -.18)), rng.uniform(.010, .016), (236, 214, 255)) for _ in range(9)], 'root')
    elif f == 'aethun':
        rng = np.random.default_rng(148)                                                             # amber motes drifting round her head + shoulders
        add([blob((r * np.cos(a), y, r * np.sin(a)), s, (255, 186, 72)) for a, r, y, s in zip(np.linspace(0, 2 * np.pi, 9, endpoint=False) + rng.uniform(0, .5, 9),
             rng.uniform(.30, .42, 9), rng.uniform(.45, .95, 9), rng.uniform(.011, .019, 9))], 'root')
        t = np.linspace(0, 2 * np.pi, 24, endpoint=False); add([tube(on_belly([(.020 * np.sin(a), .665 + .024 * np.cos(a)) for a in t], .006), .0045, (255, 198, 96), 5, True)], 'head')
def aura_mesh():
    P = np.vstack([p for p, _, _ in AURA]); off = np.cumsum([0] + [len(p) for p, _, _ in AURA])[:-1]
    F = np.vstack([f + o for (_, f, _), o in zip(AURA, off)]); C = np.vstack([np.tile(np.r_[lin(c), 255], (len(p), 1)) for p, _, c in AURA])
    return P, F, C, normals(P, F)

if __name__ == '__main__':
    OUT = sys.argv[2]; N.apply(FORM); aura(); orig = N.glb
    N.glb = lambda path, parts: orig(path, dict(parts, aura=aura_mesh()))
    sys.argv = [os.path.join(HERE, '../../m202-noctyx-line-2026-11-26/tools/noct.py'), FORM, OUT]
    src = open(sys.argv[0]).read().split("if __name__ == '__main__':")[1]
    exec(compile('if True:' + src, 'noct-main', 'exec'), dict(N.__dict__, __name__='__main__'))
