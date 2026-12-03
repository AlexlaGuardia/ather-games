"""M396 CLOUD MILL concept: three directions (A/B/C) of one cloud-mill tower + press shed.

Concept only: NOT imported by the game. Headless Blender 4.2, Workbench (flat studio light + ink outline,
close to the M286 s5 comic ground: flat fills, a few marks).

Canon used (read in full, built from nothing else):
  glossary.md:212 'Cloud mill' + CANON_GAPS.md M396 ruling (Alex 12-03): a Moglin city's Works is a district
  of cloud mills, tall towers with sails and nets that pull cloud down, and sheds below that press and dry it
  into athercret slabs. Idle now, nets torn.
  design-briefs/moglins.md guards: free folk craft, NO METAL EVER on a structure (metal = a hold),
  drab-but-warm. So: wood, cord, cloth, glass, athercret. Every joint is a peg or a cord lash.

Usage:
  /opt/blender/blender -b -P tools/art/cloud-mill/cloud_mill.py -- <outdir> [A|B|C|ALL]
Writes per direction: <d>-hero.png, <d>-shed.png, <d>-district.png, and stats.json (tris per mill + shed,
material count = draw calls for one merged/instanced mill).
"""
import bpy, bmesh, math, random, sys, json, os
from mathutils import Vector, Matrix

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
OUT = argv[0] if argv else '/tmp/cloud-mill'
WHICH = (argv[1] if len(argv) > 1 else 'ALL').upper()
os.makedirs(OUT, exist_ok=True)

KEEPER_H = 1.713

PAL = {
    'wood':      (0.50, 0.36, 0.23),
    'wood_dk':   (0.34, 0.23, 0.15),
    'shingle':   (0.45, 0.30, 0.22),
    'cord':      (0.78, 0.69, 0.50),
    'cloth':     (0.90, 0.85, 0.72),
    'net':       (0.62, 0.55, 0.40),
    'crete':     (0.80, 0.80, 0.77),   # athercret: colour NOT canon (open question); cloud-pale stone guess
    'crete_dk':  (0.66, 0.66, 0.64),
    'glass':     (0.66, 0.80, 0.84),
    'meadow':    (0.66, 0.79, 0.53),
    'meadow_dk': (0.58, 0.72, 0.46),
    'keeper':    (0.55, 0.38, 0.72),
    'path':      (0.86, 0.81, 0.66),
}
MATS = {}


def mat(name):
    if name in MATS:
        return MATS[name]
    m = bpy.data.materials.new(name)
    c = PAL[name]
    m.diffuse_color = (c[0], c[1], c[2], 1.0)
    MATS[name] = m
    return m


def link(ob, coll):
    coll.objects.link(ob)
    return ob


def new_obj(name, me, coll, material):
    ob = bpy.data.objects.new(name, me)
    ob.data.materials.append(mat(material))
    return link(ob, coll)


def box(coll, material, size, loc, rot=(0, 0, 0), name='box'):
    me = bpy.data.meshes.new(name)
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, vec=Vector(size), verts=bm.verts)
    bm.to_mesh(me); bm.free()
    ob = new_obj(name, me, coll, material)
    ob.location = loc; ob.rotation_euler = rot
    return ob


def cyl(coll, material, r1, r2, depth, loc, rot=(0, 0, 0), seg=8, name='cyl', cap=True):
    me = bpy.data.meshes.new(name)
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=cap, cap_tris=False, segments=seg, radius1=r1, radius2=r2, depth=depth)
    bm.to_mesh(me); bm.free()
    ob = new_obj(name, me, coll, material)
    ob.location = loc; ob.rotation_euler = rot
    return ob


def beam(coll, material, a, b, w=0.25, seg=0, name='beam'):
    """Square timber (seg=0) or round pole/cord (seg>=3) from a to b."""
    a = Vector(a); b = Vector(b)
    d = b - a; L = d.length
    if seg:
        ob = cyl(coll, material, w, w, L, (0, 0, 0), seg=seg, name=name, cap=False)
    else:
        ob = box(coll, material, (w, w, L), (0, 0, 0), name=name)
    ob.matrix_world = Matrix.Translation((a + b) / 2) @ d.to_track_quat('Z', 'Y').to_matrix().to_4x4()
    return ob


def gable_roof(coll, material, w, l, h, loc, rot_z=0.0, over=0.4, name='roof'):
    """Two-plank pitched roof, ridge along local X."""
    x, y, z = loc
    hw = w / 2 + over
    ang = math.atan2(h, w / 2)
    slope = math.hypot(hw, h * hw / (w / 2))
    obs = []
    for s in (-1, 1):
        ob = box(coll, material, (l + 2 * over, slope, 0.18), (0, 0, 0), name=name)
        ob.rotation_euler = (s * -ang, 0, 0)
        ob.location = (0, s * slope / 2 * math.cos(ang), h - slope / 2 * math.sin(ang) + 0.05)
        obs.append(ob)
    # gable ends (triangles) as thin boxes of planks
    for s in (-1, 1):
        me = bpy.data.meshes.new('gable')
        bm = bmesh.new()
        v = [bm.verts.new((s * l / 2, -w / 2, 0)), bm.verts.new((s * l / 2, w / 2, 0)), bm.verts.new((s * l / 2, 0, h))]
        bm.faces.new(v)
        bm.to_mesh(me); bm.free()
        obs.append(new_obj('gable', me, coll, 'wood_dk'))
    root = bpy.data.objects.new(name + '_root', None); link(root, coll)
    for ob in obs:
        ob.parent = root
    root.location = (x, y, z); root.rotation_euler = (0, 0, rot_z)
    return root


def net(coll, pts_fn, nu, nv, torn, seed, thick=0.05, name='net', hang=None, centre=None):
    """A cord net over a param surface pts_fn(u,v)->Vector, torn: fraction of cells cut out in a patch,
    plus loose strands hanging from the tear edge (hang = metres)."""
    rnd = random.Random(seed)
    me = bpy.data.meshes.new(name)
    bm = bmesh.new()
    grid = [[bm.verts.new(pts_fn(i / nu, j / nv)) for j in range(nv + 1)] for i in range(nu + 1)]
    faces = []
    for i in range(nu):
        for j in range(nv):
            faces.append(((i, j), bm.faces.new((grid[i][j], grid[i + 1][j], grid[i + 1][j + 1], grid[i][j + 1]))))
    # a tear = a ragged blob of cut cells around a random centre, plus a few stray holes
    ci, cj = rnd.uniform(0.3, 0.7) * nu, rnd.uniform(0.25, 0.6) * nv
    if centre:
        ci, cj = centre[0] * nu, centre[1] * nv
    rad = math.sqrt(torn * nu * nv / math.pi)
    kill = []
    for (i, j), f in faces:
        d = math.hypot((i - ci) / 1.0, (j - cj) / 0.8)
        if d < rad * rnd.uniform(0.7, 1.25) or rnd.random() < 0.04:
            kill.append(f)
    bmesh.ops.delete(bm, geom=kill, context='FACES_ONLY')
    loose = [v for v in bm.verts if not v.link_faces]
    tear_edge = [v for v in bm.verts if v.link_faces and len(v.link_faces) < 4 and v.is_boundary]
    bmesh.ops.delete(bm, geom=loose, context='VERTS')
    bm.to_mesh(me); bm.free()
    ob = new_obj(name, me, coll, 'net')
    mod = ob.modifiers.new('cord', 'WIREFRAME')
    mod.thickness = thick; mod.use_relative_offset = False; mod.use_boundary = True
    # hanging strands off the tear
    if hang:
        me2 = ob.data
        edge_pts = []
        for v in me2.vertices:
            edge_pts.append(Vector(v.co))
        rnd.shuffle(edge_pts)
        for p in edge_pts[:6]:
            L = hang * rnd.uniform(0.4, 1.0)
            beam(coll, 'net', p, p + Vector((rnd.uniform(-0.4, 0.4), rnd.uniform(-0.4, 0.4), -L)), w=thick * 0.8, seg=3, name='strand')
    return ob


def keeper(coll, loc):
    x, y, z = loc
    body = cyl(coll, 'keeper', 0.26, 0.22, 1.25, (x, y, z + 0.625), seg=8, name='keeper')
    me = bpy.data.meshes.new('head'); bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=10, v_segments=6, radius=0.23)
    bm.to_mesh(me); bm.free()
    h = new_obj('keeper_head', me, coll, 'keeper'); h.location = (x, y, z + KEEPER_H - 0.23)
    return body


def slab_stack(coll, loc, n=6, rot=0.0, seed=0):
    rnd = random.Random(seed)
    x, y, z = loc
    for k in range(n):
        box(coll, 'crete', (1.2, 0.6, 0.12), (x + rnd.uniform(-0.04, 0.04), y + rnd.uniform(-0.04, 0.04), z + 0.06 + k * 0.13),
            (0, 0, rot + rnd.uniform(-0.05, 0.05)), name='slab')


def lever_press(coll, loc, rot=0.0):
    """Wooden beam press: two posts, a long lever beam, a platen, a slab bed. Pegged, no metal."""
    root = bpy.data.objects.new('press', None); link(root, coll)
    parts = [
        box(coll, 'wood_dk', (0.35, 0.35, 3.0), (-1.6, 0, 1.5)),
        box(coll, 'wood_dk', (0.35, 0.35, 3.0), (-1.6, 1.4, 1.5)),
        box(coll, 'wood', (0.3, 1.8, 0.3), (-1.6, 0.7, 2.9)),
        box(coll, 'crete_dk', (1.6, 1.2, 0.6), (0, 0.7, 0.3)),   # bed
        box(coll, 'wood', (1.3, 1.0, 0.25), (0, 0.7, 0.85)),    # platen
        box(coll, 'cloth', (1.3, 1.0, 0.18), (0, 0.7, 0.69)),   # cloud bale being pressed (cloth-wrapped)
    ]
    lev = beam(coll, 'wood', (-1.7, 0.7, 2.5), (4.0, 0.7, 1.4), w=0.28, name='lever')
    parts.append(lev)
    parts.append(box(coll, 'crete', (0.6, 0.6, 0.6), (4.0, 0.7, 1.0)))  # counterweight = an athercret block
    for p in parts:
        p.parent = root
    root.location = loc; root.rotation_euler = (0, 0, rot)
    return root


def drying_rack(coll, loc, rot=0.0, n=4, seed=0):
    root = bpy.data.objects.new('rack', None); link(root, coll)
    parts = []
    for sx in (-1.2, 1.2):
        for sy in (-0.4, 0.4):
            parts.append(box(coll, 'wood_dk', (0.12, 0.12, 2.2), (sx, sy, 1.1)))
    for k in range(n):
        z = 0.4 + k * 0.5
        parts.append(box(coll, 'wood', (2.6, 0.9, 0.06), (0, 0, z)))
        if k % 2 == 0 or k == 1:
            parts.append(box(coll, 'crete', (1.1, 0.55, 0.1), (-0.6, 0, z + 0.08)))
            parts.append(box(coll, 'crete', (1.1, 0.55, 0.1), (0.6, 0, z + 0.08)))
    for p in parts:
        p.parent = root
    root.location = loc; root.rotation_euler = (0, 0, rot)
    return root


# ------------------------------------------------------------------ direction A: timber trestle + net funnel
def mill_A(coll, seed=1):
    rnd = random.Random(seed)
    H = 26.0
    base, top = 3.2, 1.3
    legs = []
    for sx, sy in ((1, 1), (1, -1), (-1, -1), (-1, 1)):
        a = (sx * base, sy * base, 0); b = (sx * top, sy * top, H)
        beam(coll, 'wood_dk', a, b, w=0.45, name='leg'); legs.append((Vector(a), Vector(b)))
    levels = [0.0, 6.5, 13.0, 19.5, H]
    for k in range(len(levels) - 1):
        for i in range(4):
            a0, a1 = legs[i]; b0, b1 = legs[(i + 1) % 4]
            t0 = levels[k] / H; t1 = levels[k + 1] / H
            p0 = a0.lerp(a1, t0); p1 = b0.lerp(b1, t1)
            q0 = b0.lerp(b1, t0); q1 = a0.lerp(a1, t1)
            beam(coll, 'wood', p0, p1, w=0.2, name='brace'); beam(coll, 'wood', q0, q1, w=0.2, name='brace')
            beam(coll, 'wood', p1, q1, w=0.22, name='ring')
    # cap house on the platform
    box(coll, 'wood', (4.2, 4.2, 0.35), (0, 0, H + 0.17), name='platform')
    box(coll, 'wood', (3.0, 3.0, 2.6), (0, 0, H + 1.65), name='cap')
    gable_roof(coll, 'shingle', 3.0, 3.0, 1.4, (0, 0, H + 2.95), rot_z=math.pi / 2, over=0.3, name='caproof')
    # sails: 4 lattice arms on a horizontal shaft facing -Y, idle at a slant
    hub = Vector((0, -1.9, H + 1.8))
    cyl(coll, 'wood_dk', 0.45, 0.45, 1.2, (hub.x, hub.y, hub.z), rot=(math.pi / 2, 0, 0), seg=8, name='hub')
    for k in range(4):
        ang = k * math.pi / 2 + 0.35
        d = Vector((math.cos(ang), 0, math.sin(ang)))
        tip = hub + d * 10.5 + Vector((0, -0.4, 0))
        beam(coll, 'wood', hub + Vector((0, -0.5, 0)), tip, w=0.3, name='stock')
        side = Vector((-d.z, 0, d.x))
        # the cloth panel (idle; furled half on two arms)
        frac = 1.0 if k % 2 == 0 else 0.45
        L = 8.6 * frac
        mid = hub + d * (1.6 + L / 2 + (8.6 - L)) + side * 0.95 + Vector((0, -0.55, 0))
        pan = box(coll, 'cloth', (1.7, 0.05, L), (0, 0, 0), name='sail')
        pan.matrix_world = Matrix.Translation(mid) @ Matrix.Rotation(-(ang - math.pi / 2), 4, 'Y')
        for t in (0.3, 0.65, 1.0):
            p = hub + d * (1.6 + 8.6 * t) + Vector((0, -0.45, 0))
            beam(coll, 'wood', p, p + side * 1.9, w=0.09, name='bar')
    # net funnel: a mast above the cap holding a hoop; the net hangs as a funnel from the hoop to a throat
    beam(coll, 'wood_dk', (0, 0, H + 3), (0, 0, H + 13.5), w=0.35, name='mast')
    R, zr = 6.5, H + 12.5
    hoop_pts = [Vector((R * math.cos(t), R * math.sin(t), zr)) for t in [i * 2 * math.pi / 12 for i in range(13)]]
    for i in range(12):
        beam(coll, 'wood', hoop_pts[i], hoop_pts[i + 1], w=0.2, name='hoop')
    for i in range(0, 12, 3):
        beam(coll, 'cord', (0, 0, H + 13.4), hoop_pts[i], w=0.05, seg=3, name='stay')
    def funnel(u, v):
        t = u * 2 * math.pi
        r = R * (1 - v) + 1.2 * v
        z = zr - v * 7.5
        return Vector((r * math.cos(t), r * math.sin(t), z))
    net(coll, funnel, 28, 7, torn=0.3, seed=seed, name='net', hang=3.0, centre=(0.64, 0.45))
    # cloud chute: a plank trough down to the shed roof
    beam(coll, 'wood', (1.0, 0.0, H + 2.0), (7.0, 0.0, 6.0), w=0.9, name='chute')
    return H + 13.5


def shed_A(coll, ox=15.0, seed=1):
    L, W, Hw = 12.0, 7.0, 3.6
    for sy in (-1, 1):
        box(coll, 'wood', (L, 0.25, Hw), (ox, sy * W / 2, Hw / 2), name='wall')
    box(coll, 'wood', (0.25, W, Hw), (ox + L / 2, 0, Hw / 2), name='wall')
    # posts for the open end
    for sy in (-1, 1):
        box(coll, 'wood_dk', (0.35, 0.35, Hw), (ox - L / 2, sy * (W / 2 - 0.2), Hw / 2))
    box(coll, 'wood_dk', (0.3, W, 0.35), (ox - L / 2, 0, Hw))
    gable_roof(coll, 'shingle', W, L, 2.4, (ox, 0, Hw), over=0.6, name='shedroof')
    # a torn-off roof plank gap reads as idle: skip one; a press out front and slabs
    lever_press(coll, (ox - L / 2 - 3.5, -2.5, 0), rot=0.0)
    drying_rack(coll, (ox + 1.0, W / 2 + 2.0, 0))
    slab_stack(coll, (ox - L / 2 - 2.0, 2.4, 0), n=7, seed=seed)
    slab_stack(coll, (ox - L / 2 - 0.4, 2.6, 0), n=4, rot=0.3, seed=seed + 1)
    return (ox - L / 2 - 4.5, -0.5, 0)


# ------------------------------------------------------------------ direction B: athercret spire + net crown
def mill_B(coll, seed=2):
    rnd = random.Random(seed)
    H = 24.0
    drums = 6
    for k in range(drums):
        z0 = k * H / drums
        r0 = 3.4 - 1.5 * (k / drums); r1 = 3.4 - 1.5 * ((k + 1) / drums)
        cyl(coll, 'crete', r0, r1, H / drums - 0.25, (0, 0, z0 + (H / drums) / 2 - 0.1), seg=10, name='drum')
        cyl(coll, 'wood_dk', r1 + 0.12, r1 + 0.12, 0.3, (0, 0, z0 + H / drums - 0.1), seg=10, name='band')
    # door + windows (glass)
    box(coll, 'wood_dk', (1.3, 0.3, 2.3), (0, -3.25, 1.15), name='door')
    for k in range(1, 5):
        r = 3.4 - 1.5 * (k / drums) - 0.05
        box(coll, 'glass', (0.6, 0.25, 0.9), (0, -r, k * H / drums + 1.6), name='win')
    # turning cap: glass lantern + shingle cone
    cyl(coll, 'wood', 2.2, 2.2, 0.4, (0, 0, H + 0.2), seg=10, name='curb')
    cyl(coll, 'glass', 1.8, 1.8, 2.2, (0, 0, H + 1.5), seg=10, name='lantern')
    cyl(coll, 'shingle', 2.4, 0.2, 2.6, (0, 0, H + 3.9), seg=10, name='cone')
    # six sails on a forward shaft, cloth on lattice, idle
    hub = Vector((0, -2.6, H + 1.5))
    cyl(coll, 'wood_dk', 0.5, 0.5, 1.4, tuple(hub), rot=(math.pi / 2, 0, 0), seg=8, name='hub')
    for k in range(6):
        ang = k * math.pi / 3 + 0.2
        d = Vector((math.cos(ang), 0, math.sin(ang)))
        side = Vector((-d.z, 0, d.x))
        tip = hub + d * 8.5 + Vector((0, -0.3, 0))
        beam(coll, 'wood', hub + Vector((0, -0.5, 0)), tip, w=0.22, name='stock')
        mid = hub + d * 5.0 + side * 0.7 + Vector((0, -0.45, 0))
        pan = box(coll, 'cloth', (1.3, 0.05, 6.5), (0, 0, 0), name='sail')
        pan.matrix_world = Matrix.Translation(mid) @ Matrix.Rotation(-(ang - math.pi / 2), 4, 'Y')
    # net crown: three tall booms leaning out from the curb; triangular nets strung between boom tips and the curb
    tips = []
    for k in range(3):
        t = k * 2 * math.pi / 3 + math.pi / 2
        a = Vector((1.9 * math.cos(t), 1.9 * math.sin(t), H + 0.3))
        b = Vector((6.0 * math.cos(t), 6.0 * math.sin(t), H + 13.0))
        beam(coll, 'wood_dk', a, b, w=0.3, name='boom'); tips.append((a, b))
    for k in range(3):
        a0, b0 = tips[k]; a1, b1 = tips[(k + 1) % 3]
        beam(coll, 'cord', b0, b1, w=0.06, seg=3, name='headrope')
        def panel(u, v, a0=a0, b0=b0, a1=a1, b1=b1):
            top = b0.lerp(b1, u); bot = a0.lerp(a1, u)
            sag = Vector((0, 0, -1.4 * math.sin(math.pi * u) * (1 - v)))
            return bot.lerp(top, v) + sag * 0 + (top - bot).normalized() * 0 + sag * v
        net(coll, panel, 12, 9, torn=0.18 + 0.1 * k, seed=seed * 10 + k, name='net', hang=2.5 if k != 1 else None)
    return H + 13.0


def shed_B(coll, ox=16.0, seed=2):
    L, W, Hw = 13.0, 7.5, 3.2
    # athercret walls, a glass drying roof on a timber frame
    for sy in (-1, 1):
        box(coll, 'crete', (L, 0.45, Hw), (ox, sy * W / 2, Hw / 2), name='wall')
    box(coll, 'crete', (0.45, W, Hw), (ox + L / 2, 0, Hw / 2), name='wall')
    box(coll, 'crete', (0.45, W, Hw), (ox - L / 2, 0, Hw / 2), name='wall')
    box(coll, 'wood_dk', (0.5, 2.0, 2.4), (ox - L / 2 - 0.05, 0, 1.2), name='door')
    gable_roof(coll, 'glass', W, L, 2.0, (ox, 0, Hw), over=0.3, name='glassroof')
    for k in range(7):
        x = ox - L / 2 + k * L / 6
        for sy in (-1, 1):
            beam(coll, 'wood_dk', (x, sy * (W / 2 + 0.3), Hw + 0.05), (x, 0, Hw + 2.1), w=0.16, name='rafter')
    beam(coll, 'wood_dk', (ox - L / 2 - 0.3, 0, Hw + 2.1), (ox + L / 2 + 0.3, 0, Hw + 2.1), w=0.2, name='ridge')
    # a press tower at the end: a wooden frame over an athercret bed
    lever_press(coll, (ox - L / 2 - 4.0, 2.0, 0), rot=math.pi)
    slab_stack(coll, (ox - L / 2 - 2.2, -2.6, 0), n=8, seed=seed)
    slab_stack(coll, (ox - L / 2 - 3.8, -2.4, 0), n=5, rot=0.2, seed=seed + 3)
    slab_stack(coll, (ox - L / 2 - 2.0, -3.6, 0), n=3, rot=1.4, seed=seed + 4)
    return (ox - L / 2 - 5.5, -1.0, 0)


# ------------------------------------------------------------------ direction C: rigged net mast (ship-rigged)
def mill_C(coll, seed=3):
    rnd = random.Random(seed)
    H = 30.0
    # a stout tapering mast in a stone-and-timber step, guyed with cords
    cyl(coll, 'crete', 3.0, 2.6, 2.0, (0, 0, 1.0), seg=8, name='step')
    cyl(coll, 'wood_dk', 0.75, 0.35, H, (0, 0, H / 2 + 1.0), seg=8, name='mast')
    yards = [(H - 1.0, 9.0), (H - 8.0, 11.0), (H - 15.0, 12.0)]
    ypts = []
    for z, half in yards:
        a = Vector((-half, 0, z)); b = Vector((half, 0, z))
        beam(coll, 'wood', a, b, w=0.3, name='yard'); ypts.append((a, b))
        beam(coll, 'cord', (0, 0, H + 1.0), a, w=0.05, seg=3, name='lift'); beam(coll, 'cord', (0, 0, H + 1.0), b, w=0.05, seg=3, name='lift')
    # top: a furled cloth sail on the top yard; idle
    a, b = ypts[0]
    cyl(coll, 'cloth', 0.45, 0.45, 2 * 8.6, (0, 0, a.z - 0.55), rot=(0, math.pi / 2, 0), seg=8, name='furl')
    # windmill sails at the masthead (four, small), turned to face -Y: the drive
    hub = Vector((0, -1.2, H - 4.0))
    cyl(coll, 'wood_dk', 0.4, 0.4, 1.0, tuple(hub), rot=(math.pi / 2, 0, 0), seg=8, name='hub')
    for k in range(4):
        ang = k * math.pi / 2 + 0.7
        d = Vector((math.cos(ang), 0, math.sin(ang)))
        side = Vector((-d.z, 0, d.x))
        beam(coll, 'wood', hub, hub + d * 6.0 + Vector((0, -0.3, 0)), w=0.2, name='stock')
        mid = hub + d * 3.7 + side * 0.6 + Vector((0, -0.4, 0))
        pan = box(coll, 'cloth', (1.1, 0.05, 4.4), (0, 0, 0), name='sail')
        pan.matrix_world = Matrix.Translation(mid) @ Matrix.Rotation(-(ang - math.pi / 2), 4, 'Y')
    # two big nets: between yard 1-2 and yard 2-3, bellied out to -Y (as a sail catches wind), torn
    for k in range(2):
        a0, b0 = ypts[k]; a1, b1 = ypts[k + 1]
        def panel(u, v, a0=a0, b0=b0, a1=a1, b1=b1):
            p = a0.lerp(b0, u).lerp(a1.lerp(b1, u), v)
            belly = -2.2 * math.sin(math.pi * u) * math.sin(math.pi * v)
            return p + Vector((0, belly, 0))
        net(coll, panel, 18, 7, torn=0.16 + 0.12 * k, seed=seed * 7 + k, name='net', hang=3.5)
    # a long collecting sock from the lowest yard down to a hopper on the step
    def sock(u, v):
        t = u * 2 * math.pi
        r = 2.4 * (1 - v) + 0.8 * v
        return Vector((r * math.cos(t), -3.0 + r * math.sin(t) * 0.6, (H - 15.0) * (1 - v) + 3.0 * v))
    net(coll, sock, 12, 8, torn=0.12, seed=seed + 99, name='net', hang=None)
    box(coll, 'wood', (2.6, 2.6, 1.6), (0, -3.0, 2.8), name='hopper')
    for k in range(4):
        t = k * math.pi / 2 + math.pi / 4
        beam(coll, 'cord', (0, 0, H - 2), (13 * math.cos(t), 13 * math.sin(t), 0.2), w=0.06, seg=3, name='guy')
        box(coll, 'wood_dk', (0.4, 0.4, 0.8), (13 * math.cos(t), 13 * math.sin(t), 0.3), name='stake')
    return H + 1.0


def shed_C(coll, ox=17.0, seed=3):
    # an open pressing barn: roof on posts, presses inside, racks along the sides
    L, W, Hp = 14.0, 8.0, 3.8
    for k in range(5):
        x = ox - L / 2 + k * L / 4
        for sy in (-1, 1):
            box(coll, 'wood_dk', (0.35, 0.35, Hp), (x, sy * W / 2, Hp / 2), name='post')
        box(coll, 'wood', (0.3, W + 0.4, 0.35), (x, 0, Hp), name='tie')
    for sy in (-1, 1):
        box(coll, 'wood', (L + 0.4, 0.3, 0.35), (ox, sy * W / 2, Hp), name='plate')
    gable_roof(coll, 'shingle', W, L, 2.6, (ox, 0, Hp), over=0.8, name='barnroof')
    box(coll, 'crete_dk', (L, W, 0.15), (ox, 0, 0.075), name='floor')
    lever_press(coll, (ox - 3.0, -2.5, 0.15), rot=0.0)
    lever_press(coll, (ox + 3.0, -2.5, 0.15), rot=0.0)
    drying_rack(coll, (ox - 3.0, 2.6, 0.15), seed=seed)
    drying_rack(coll, (ox + 1.0, 2.6, 0.15), seed=seed + 1)
    drying_rack(coll, (ox + 5.0, 2.6, 0.15), seed=seed + 2)
    slab_stack(coll, (ox - L / 2 - 1.6, -1.0, 0), n=7, seed=seed)
    slab_stack(coll, (ox - L / 2 - 1.6, 0.6, 0), n=5, rot=0.25, seed=seed + 5)
    return (ox - L / 2 - 3.0, -2.5, 0)


BUILDERS = {'A': (mill_A, shed_A), 'B': (mill_B, shed_B), 'C': (mill_C, shed_C)}


# ------------------------------------------------------------------ scene
def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    MATS.clear()
    s = bpy.context.scene
    s.render.engine = 'BLENDER_WORKBENCH'
    sh = s.display.shading
    sh.light = os.environ.get('MILL_LIGHT', 'FLAT')
    sh.color_type = 'MATERIAL'
    sh.show_object_outline = True
    sh.object_outline_color = (0.16, 0.12, 0.09)
    sh.show_cavity = True; sh.cavity_type = 'WORLD'
    sh.cavity_ridge_factor = 0.4; sh.cavity_valley_factor = 1.0
    sh.show_shadows = True; sh.shadow_intensity = 0.35
    sh.use_world_space_lighting = True
    sh.studiolight_rotate_z = math.radians(-40)
    s.display.light_direction = (0.45, -0.35, 0.82)
    sh.background_type = 'WORLD'
    w = bpy.data.worlds.new('sky'); w.color = (0.45, 0.66, 0.88); s.world = w
    s.display.render_aa = '8'
    s.view_settings.view_transform = 'Standard'
    s.render.film_transparent = False
    return s


def ground(coll, size=400, paving=None):
    box(coll, 'meadow', (size, size, 0.1), (0, 0, -0.05), name='ground')
    rnd = random.Random(5)
    # a few comic ground marks: darker cel patches + ink tufts
    for _ in range(int(size * size / 900)):
        x, y = rnd.uniform(-size / 2, size / 2), rnd.uniform(-size / 2, size / 2)
        box(coll, 'meadow_dk', (rnd.uniform(6, 20), rnd.uniform(4, 12), 0.02), (x, y, 0.01), (0, 0, rnd.uniform(0, 3)), name='cel')
    if paving:
        for (x, y, w, l) in paving:
            box(coll, 'crete_dk', (w, l, 0.06), (x, y, 0.03), name='paving')


def camera(s, loc, target, lens=35):
    cam = bpy.data.cameras.new('cam'); cam.lens = lens; cam.clip_end = 2000
    ob = bpy.data.objects.new('cam', cam); s.collection.objects.link(ob)
    d = Vector(target) - Vector(loc)
    ob.location = loc; ob.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler()
    s.camera = ob


def render(s, path, w=960, h=720):
    s.render.resolution_x = w; s.render.resolution_y = h; s.render.resolution_percentage = 100
    s.render.filepath = path
    s.render.image_settings.file_format = 'PNG'
    bpy.ops.render.render(write_still=True)


def tri_count(coll):
    dg = bpy.context.evaluated_depsgraph_get()
    tris = 0; mats = set()
    for ob in coll.all_objects:
        if ob.type != 'MESH':
            continue
        ev = ob.evaluated_get(dg)
        me = ev.to_mesh()
        me.calc_loop_triangles()
        tris += len(me.loop_triangles)
        for m in ob.data.materials:
            mats.add(m.name)
        ev.to_mesh_clear()
    return tris, sorted(mats)


def net_tris(coll):
    dg = bpy.context.evaluated_depsgraph_get(); t = 0
    for ob in coll.all_objects:
        if ob.type == 'MESH' and (ob.name.startswith('net') or ob.name.startswith('strand')):
            ev = ob.evaluated_get(dg); me = ev.to_mesh(); me.calc_loop_triangles(); t += len(me.loop_triangles); ev.to_mesh_clear()
    return t


stats = {}
for D in (['A', 'B', 'C'] if WHICH == 'ALL' else [WHICH]):
    mill_fn, shed_fn = BUILDERS[D]
    # ---- single mill: hero + shed close-up
    s = reset()
    world = bpy.data.collections.new('world'); s.collection.children.link(world)
    mc = bpy.data.collections.new('mill'); s.collection.children.link(mc)
    sc = bpy.data.collections.new('shed'); s.collection.children.link(sc)
    ground(world, 300, paving=[(6, 0, 40, 26)])
    top = mill_fn(mc)
    kloc = shed_fn(sc)
    keeper(world, kloc)
    mt, mm = tri_count(mc); st, sm = tri_count(sc)
    stats[D] = {'tower_top_m': round(top, 1), 'mill_tris': mt, 'mill_net_tris_wireframe': net_tris(mc), 'shed_tris': st,
                'materials': sorted(set(mm) | set(sm)), 'keeper_m': KEEPER_H}
    camera(s, (-34, -44, 14), (3, 0, top * 0.5), lens=28)
    render(s, f'{OUT}/{D}-hero.png')
    xs = [ (ob.matrix_world @ Vector(c)) for ob in sc.all_objects if ob.type == 'MESH' for c in ob.bound_box]
    cx = (min(v.x for v in xs) + max(v.x for v in xs)) / 2; cy = (min(v.y for v in xs) + max(v.y for v in xs)) / 2
    camera(s, (cx - 7, cy - 21, 3.4), (cx - 1, cy, 3.0), lens=26)
    render(s, f'{OUT}/{D}-shed.png')
    # ---- district: 4 mills + sheds on a paved patch of meadow (Brightstead's Works mock, not a layout)
    s = reset()
    world = bpy.data.collections.new('world'); s.collection.children.link(world)
    ground(world, 700, paving=[(0, 0, 150, 110)])
    rnd = random.Random(11)
    spots = [(-45, -25, 0.2), (8, -32, -0.15), (55, -12, 0.35), (-20, 28, -0.4), (38, 34, 0.1)]
    for i, (x, y, r) in enumerate(spots):
        c = bpy.data.collections.new(f'm{i}'); s.collection.children.link(c)
        mill_fn(c, seed=i + 1); shed_fn(c, seed=i + 1)
        root = bpy.data.objects.new('root', None); c.objects.link(root)
        for ob in list(c.objects):
            if ob is not root and ob.parent is None:
                ob.parent = root
        root.location = (x, y, 0); root.rotation_euler = (0, 0, r)
    box(world, 'path', (8, 260, 0.05), (0, -150, 0.04), name='road')
    keeper(world, (2, -70, 0))
    camera(s, (-55, -125, 42), (5, 0, 12), lens=30)
    render(s, f'{OUT}/{D}-district.png', 960, 720)

with open(f'{OUT}/stats.json', 'w') as f:
    json.dump(stats, f, indent=1)
print('STATS', json.dumps(stats))
