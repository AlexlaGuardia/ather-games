# THE PUPPET GUARDS (BETA M493, sprites lane): the Three (Seren, Cade, Wren) + one empty manalic armour SUIT on its stand.
# Brief: /root/athernyx/CANON/design-briefs/puppet-guards.md (Magii 2026-12-12, 1e5e68d + 7d5f1de). Every look call below cites it.
#   - HUMAN-SIZED (brief "Silhouette and size", lazerin.md:177): ~1.8 m, the keeper's height (keeper-figure.ts buildKeeper = 1.80 m).
#   - Three silhouettes FROM THE STANCES (elite-guards.md :49/:53, :59-75, :85-91), each held a beat too perfectly (static, symmetric-clean).
#   - The Three are IN COLOUR, never grey (elite-guards.md:180-200). The suit IS grey: empty, rank and file (brief "When the guards turn").
#   - Colours here are the BUILD's (model detail, brief "Boundary"); their soul-frequency is unpinned, so no colour here claims one.
#   - Under the surface: grey construct stuff (RULED 12-12). The loader (puppet-guards.ts) flakes the surface to it on a hit; no blood.
# Contract with puppet-guards.ts: one glb per figure, metres, origin between the feet, the figure faces glTF +Z (Blender -Y),
#   a node 'hand-r' = the right-hand socket (same name as the keeper's, keeper-figure.ts bodyHand), a gun hangs on it exactly as on a
#   keeper (gunProp(id), rotation.y = PI). The suit: nodes 'stand' + 'suit' (parts arm-l/arm-r/leg-l/leg-r/torso/head under it) and
#   one animation 'wake' (frame 0 = standing still on the stand, end = stepped off onto the floor, facing +Z).
# Run:  OUT=<dir> /opt/blender/blender -b -P tools/render/puppet_guards.py   (writes <dir>/{seren,cade,wren,suit}.glb + preview.png)
# ⚠ Never write under public/ from here (an untracked public file blocks every lane's coord build): copy + commit in one go.
import bpy, math, os
from mathutils import Vector, Matrix, Quaternion

OUT = os.environ.get("OUT", "/tmp/puppet_guards")
os.makedirs(OUT, exist_ok=True)
PREVIEW = os.environ.get("NO_RENDER", "0") != "1"

def hexc(h):
    h = h.lstrip('#'); return tuple(int(h[i:i + 2], 16) / 255 for i in (0, 2, 4))

MATS = {}
def mat(name, hexcol, rough=0.6, metal=0.0):
    if name in MATS: return MATS[name]
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    c = hexc(hexcol)
    # sRGB -> linear so the glb's baseColorFactor reads back as the hex (three converts it back for display)
    lin = tuple(((x + 0.055) / 1.055) ** 2.4 if x > 0.04045 else x / 12.92 for x in c)
    b.inputs['Base Color'].default_value = (*lin, 1); b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal
    m.diffuse_color = (*lin, 1)
    MATS[name] = m; return m

def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True); MATS.clear()

def V(x, y, z): return Vector((x, y, z))

def _finish(o, m, name):
    o.name = name; o.data.materials.clear(); o.data.materials.append(m)
    for p in o.data.polygons: p.use_smooth = True
    return o

def seg(name, a, b, r1, r2, m, n=10, depth=1.0):
    a, b = Vector(a), Vector(b); d = b - a
    bpy.ops.mesh.primitive_cone_add(vertices=n, radius1=r1, radius2=r2, depth=d.length, location=(a + b) / 2)
    o = bpy.context.object; o.rotation_mode = 'QUATERNION'; o.rotation_quaternion = Vector((0, 0, 1)).rotation_difference(d.normalized())
    if depth != 1.0: o.scale = (1, depth, 1)   # flattened front-to-back (vertical segments only)
    return _finish(o, m, name)

def ball(name, c, r, m, scale=(1, 1, 1), n=12, rings=8, rot=None):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=n, ring_count=rings, radius=r, location=c)
    o = bpy.context.object; o.scale = scale
    if rot: o.rotation_euler = rot
    return _finish(o, m, name)

def box(name, c, size, m, rot=None, bevel=0.0):
    bpy.ops.mesh.primitive_cube_add(size=1, location=c)
    o = bpy.context.object; o.scale = size
    if rot: o.rotation_euler = rot
    _finish(o, m, name)
    if bevel > 0:
        bpy.ops.object.transform_apply(scale=True, rotation=False, location=False)
        mod = o.modifiers.new('bv', 'BEVEL'); mod.width = bevel; mod.segments = 1
        bpy.ops.object.modifier_apply(modifier='bv')
    return o

def join(objs, name):
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs: o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.object.join(); o = bpy.context.object; o.name = name
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
    return o

def empty(name, loc, parent=None):
    e = bpy.data.objects.new(name, None); e.empty_display_size = 0.05; e.location = loc
    bpy.context.scene.collection.objects.link(e)
    if parent: e.parent = parent
    return e

# ── one human figure from joint points (Blender: +Z up, the figure faces -Y, its RIGHT is -X) ──────────────────────────────────
def figure(J, P):
    """J = joint points; P = parts/materials/dress. Returns the list of mesh objects (all to be joined into one body)."""
    o = []
    face_mats()
    sk, ar, ar2, lt, bt, hr = P['skin'], P['armour'], P['armour2'], P['limb'], P['boot'], P['hair']
    # legs: thigh, knee, shin, boot
    for s in ('l', 'r'):
        hip, knee, ank = J['hip_' + s], J['knee_' + s], J['ankle_' + s]
        o.append(seg(f'thigh_{s}', hip, knee, P['thigh'], P['thigh'] * 0.72, lt))
        o.append(ball(f'knee_{s}', knee, P['thigh'] * 0.78, ar2, n=10, rings=6))
        o.append(seg(f'shin_{s}', knee, ank, P['thigh'] * 0.7, P['thigh'] * 0.5, bt))
        toe = Vector(ank) + Vector(J.get('toe_' + s, (0, -0.15, 0)))
        o.append(box(f'foot_{s}', ((Vector(ank) + toe) / 2) + V(0, 0, -0.035), (0.1, 0.24, 0.07), bt,
                     rot=(0, 0, math.atan2(toe.x - ank[0], -(toe.y - ank[1]))), bevel=0.02))
    # pelvis + torso (a waist cylinder, a chest ellipsoid, the armour shell)
    pel, waist, chest, neck = Vector(J['pelvis']), Vector(J['waist']), Vector(J['chest']), Vector(J['neck'])
    o.append(ball('pelvis', pel, 0.16, lt, scale=(1.0 * P['hipw'], 0.75, 0.6), n=12, rings=7))
    o.append(seg('waist', pel, waist + V(0, 0, 0.02), 0.14 * P['hipw'], P['waistr'], ar2, n=12))
    # the torso: a tapered trunk from the waist to the shoulder line (flattened front-to-back), a rounded chest over it
    top = V(chest.x, chest.y, J['sh_r'][2] + 0.02)
    o.append(seg('trunk', waist - V(0, 0, 0.04), top, P['waistr'] * 1.05, 0.17 * P['chestw'], ar, n=14, depth=0.68))
    o.append(ball('chest', chest + V(0, -0.015, 0.02), 0.19, ar, scale=(P['chestw'] * 0.95, 0.6, 0.72), n=14, rings=9))
    o.append(ball('shoulders', top - V(0, 0, 0.01), 0.17, ar, scale=(P['chestw'] * 1.05, 0.62, 0.32), n=14, rings=7))
    o.append(seg('neck', top - V(0, 0, 0.02), neck + V(0, 0, 0.04), 0.058, 0.05, sk, n=8))
    # shoulders + arms
    for s in ('l', 'r'):
        sh, el, wr = Vector(J['sh_' + s]), Vector(J['el_' + s]), Vector(J['wr_' + s])
        o.append(ball(f'pauldron_{s}', sh + V(0, 0, 0.01), P['pauldron'], ar, scale=(1.05, 1, 0.8), n=12, rings=7))
        o.append(seg(f'upper_{s}', sh, el, 0.055, 0.045, lt, n=8))
        o.append(ball(f'elbow_{s}', el, 0.046, ar2, n=8, rings=6))
        o.append(seg(f'fore_{s}', el, wr, 0.05, 0.04, P.get('bracer', ar2), n=8))
        d = (wr - el).normalized(); hand = wr + d * 0.05
        o.append(ball(f'hand_{s}', hand, 0.048, P.get('glove', sk), scale=(0.8, 1, 1.15), n=8, rings=6))
    # head: skull, jaw, nose, eyes, hair; pitched about the head centre by P['pitch'] (Seren's chin up = negative)
    hc = Vector(J['head']); R = Matrix.Rotation(P.get('pitch', 0.0), 4, 'X'); Rz = Matrix.Rotation(P.get('yaw', 0.0), 4, 'Z')
    T = Matrix.Translation(hc) @ Rz @ R
    def hp(x, y, z): return T @ V(x, y, z)
    head = []
    head.append(ball('skull', hp(0, 0, 0), 0.105, sk, scale=(0.9, 1.0, 1.08), n=14, rings=10))
    # s2 (review 12-12: the s1 faces read as SMILING toy soldiers): the jaw now sits INSIDE the skull's front (s1's jaw stood 1.2 cm
    # proud of it and its ink hull drew a curve under the nose = a smile). The face is a remembered one worn by a puppet: doll eyes
    # (a dull flat almond, a dark iris dead centre under a flat heavy lid: a fixed stare), a STRAIGHT closed mouth line, level brows. No smile.
    fr = (P.get('pitch', 0.0), 0, P.get('yaw', 0.0))   # face parts turn with the head
    # face-detail materials ('-face' / 'guard-' / 'eye-'): the loader gives them no ink hull (puppet-guards.ts FACE_NOINK)
    skf = sk.copy(); skf.name = sk.name + '-face'; hrf = hr.copy(); hrf.name = hr.name + '-face'
    head.append(ball('jaw', hp(0, 0.0, -0.06), 0.075, sk, scale=(P.get('jaw', 1.0), 0.92, 0.8), n=10, rings=6))
    head.append(seg('nose', hp(0, -0.09, 0.0), hp(0, -0.115, -0.025), 0.016, 0.006, skf, n=6))
    for x in (-0.036, 0.036):
        head.append(ball('sclera', hp(x, -0.093, 0.012), 0.016, SCLERA, scale=(1.0, 0.35, 0.6), n=10, rings=6, rot=fr))
        head.append(ball('iris', hp(x, -0.098, 0.011), 0.0078, P['eye'], scale=(1, 0.45, 1), n=8, rings=5, rot=fr))
        head.append(box('lid', hp(x, -0.0985, 0.0185), (0.036, 0.008, 0.009), skf, rot=fr))   # a flat heavy lid: no lift, no blink
        head.append(box('brow', hp(x, -0.095, 0.036), (0.042, 0.012, 0.009), hrf, rot=fr))
    head.append(box('mouth', hp(0, -0.091, -0.052), (0.046, 0.01, 0.0045), MOUTH, rot=fr))
    head += P['hairfn'](hp)
    for h in head:
        h.rotation_mode = 'XYZ'
    o += head
    o += P.get('extras', lambda J: [])(J)
    return o

SCLERA = None; MOUTH = None   # set per figure (materials reset with the scene)
def face_mats():
    global SCLERA, MOUTH
    SCLERA = mat('guard-sclera', '#d6d2c8', 0.5)   # dull, no shine: painted-on eyes
    MOUTH = mat('guard-mouth', '#4a2a24', 0.8)     # a closed line, never a curve

def flip(p):
    return (-p[0], p[1], p[2])

def mirror_pairs(J):
    """fill *_l from *_r mirrored when only the right side is given"""
    for k in list(J):
        if k.endswith('_r') and k[:-2] + '_l' not in J: J[k[:-2] + '_l'] = flip(J[k])
    return J

def export(objs, name, socket_at):
    root = empty(name, (0, 0, 0))
    body = join(objs, name + '-body'); body.parent = root
    empty('hand-r', socket_at, root)
    bpy.ops.object.select_all(action='DESELECT')
    root.select_set(True)
    for c in root.children: c.select_set(True)
    bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, name + '.glb'), export_format='GLB', use_selection=True,
                              export_apply=True, export_yup=True, export_animations=False)
    tris = sum(len(p.vertices) - 2 for p in body.data.polygons)
    print(f'[guards] {name}: {tris} tris, {len(body.material_slots)} materials')
    return root

# ── SEREN, THE PROUD: feet planted wide, arms loose at her sides, chin up; armour that fits like it grew there, NO decoration ─────
def seren():
    J = mirror_pairs({
        'ankle_r': (-0.25, 0.0, 0.08), 'knee_r': (-0.18, -0.01, 0.5), 'hip_r': (-0.1, 0.0, 0.92), 'toe_r': (-0.04, -0.16, 0),
        'pelvis': (0, 0, 0.95), 'waist': (0, 0, 1.08), 'chest': (0, 0.01, 1.3), 'neck': (0, 0.0, 1.55), 'head': (0, 0.0, 1.67),
        'sh_r': (-0.2, 0.02, 1.43), 'el_r': (-0.25, 0.03, 1.15), 'wr_r': (-0.27, 0.0, 0.9),
    })
    armour, under = mat('seren-plate', '#3d5a80', 0.45, 0.3), mat('seren-under', '#22324a', 0.7)
    skin, hair = mat('seren-skin', '#d9a98a', 0.8), mat('seren-hair', '#2b1d16', 0.9)
    def hairfn(hp):   # hair pulled back tight into a low knot: military, nothing loose
        return [ball('hair', hp(0, 0.01, 0.02), 0.11, hair, scale=(0.93, 1.0, 1.02), n=14, rings=8),
                ball('knot', hp(0, 0.1, -0.04), 0.045, hair, n=8, rings=6)]
    P = dict(skin=skin, armour=armour, armour2=under, limb=under, boot=mat('seren-boot', '#1c2533', 0.6), hair=hair,
             eye=mat('eye-dark', '#14110e', 0.5), glove=under, bracer=armour, hairfn=hairfn,
             thigh=0.085, hipw=1.0, waistr=0.13, chestw=1.12, pauldron=0.085, pitch=-0.27, jaw=0.95)
    objs = figure(J, P)
    # plain fitted plate: a breastplate shell over the chest, greaves over the shins, a tasset skirt; no crest, no trim
    for s in (-1, 1):
        objs.append(seg('greave', (s * 0.245, -0.005, 0.12), (s * 0.185, -0.012, 0.48), 0.066, 0.068, armour, n=10))
    objs.append(seg('tasset', (0, 0, 1.0), (0, 0, 0.8), 0.17, 0.21, armour, n=12))
    return export(objs, 'seren', V(-0.27, -0.02, 0.84))

# ── CADE, THE GREEDY: weight on the back foot, hands at his pouches; quality leather, hidden pockets, rings ───────────────────────
def cade():
    J = {
        'ankle_r': (-0.13, 0.2, 0.08), 'knee_r': (-0.12, 0.13, 0.5), 'hip_r': (-0.1, 0.06, 0.92), 'toe_r': (-0.06, -0.15, 0),   # the back foot, weight on it
        'ankle_l': (0.14, -0.2, 0.08), 'knee_l': (0.12, -0.12, 0.49), 'hip_l': (0.1, 0.02, 0.92), 'toe_l': (0.05, -0.15, 0),
        'pelvis': (0, 0.05, 0.95), 'waist': (0, 0.07, 1.08), 'chest': (0, 0.09, 1.3), 'neck': (0, 0.1, 1.55), 'head': (0, 0.09, 1.67),
        'sh_r': (-0.19, 0.1, 1.42), 'el_r': (-0.27, 0.12, 1.17), 'wr_r': (-0.18, -0.06, 1.0),
        'sh_l': (0.19, 0.1, 1.42), 'el_l': (0.27, 0.12, 1.17), 'wr_l': (0.18, -0.05, 1.0),
    }
    leather, dark = mat('cade-leather', '#8a5a34', 0.55), mat('cade-leather-dark', '#4a2e1c', 0.6)
    skin, hair, gold = mat('cade-skin', '#c48a64', 0.8), mat('cade-hair', '#5a3a22', 0.9), mat('cade-rings', '#d8b04a', 0.3, 0.9)
    def hairfn(hp):   # swept-back hair, a short trimmed beard line
        return [ball('hair', hp(0, 0.02, 0.03), 0.108, hair, scale=(0.95, 1.02, 0.98), n=14, rings=8),
                ball('beard', hp(0, -0.055, -0.075), 0.06, hair, scale=(1.05, 0.7, 0.75), n=10, rings=6)]
    P = dict(skin=skin, armour=leather, armour2=dark, limb=dark, boot=mat('cade-boot', '#2e1f16', 0.5), hair=hair,
             eye=mat('eye-dark', '#14110e', 0.5), glove=dark, bracer=leather, hairfn=hairfn,
             thigh=0.08, hipw=1.0, waistr=0.13, chestw=1.02, pauldron=0.07, pitch=0.06, jaw=1.05, yaw=0.12)
    objs = figure(J, P)
    # a long fitted leather coat: the skirt flares back past the knees (the back-foot lean reads in it)
    objs.append(seg('coat', (0, 0.06, 1.03), (0, 0.11, 0.5), 0.16, 0.25, leather, n=14, depth=0.8))
    objs.append(seg('collar', (0, 0.1, 1.47), (0, 0.11, 1.56), 0.13, 0.09, leather, n=12))
    # the belt and its pouches (empty now: the hands still check them, elite-guards.md:166)
    objs.append(seg('belt', (0, 0.05, 1.0), (0, 0.05, 1.05), 0.165, 0.165, dark, n=14))
    for s in (-1, 1):
        objs.append(box('pouch', (s * 0.15, -0.08, 0.97), (0.08, 0.06, 0.09), dark, rot=(0, 0, s * 0.5), bevel=0.012))
        for k in range(2):   # rings on both hands
            objs.append(ball('ring', (s * (0.19 + 0.01 * k), -0.12 - 0.015 * k, 0.95), 0.014, gold, n=6, rings=4))
    return export(objs, 'cade', V(-0.18, -0.12, 0.95))

# ── WREN, THE DOUBTFUL: weight centred but coiled, hands half-raised; androgynous, forgettable, armour that doesn't catch light ────
def wren():
    J = mirror_pairs({
        'ankle_r': (-0.16, 0.06, 0.08), 'knee_r': (-0.15, -0.1, 0.44), 'hip_r': (-0.09, 0.04, 0.84), 'toe_r': (-0.04, -0.15, 0),
        'pelvis': (0, 0.05, 0.87), 'waist': (0, 0.03, 1.0), 'chest': (0, -0.02, 1.2), 'neck': (0, -0.05, 1.43), 'head': (0, -0.06, 1.55),
        'sh_r': (-0.17, -0.01, 1.33), 'el_r': (-0.24, -0.08, 1.1), 'wr_r': (-0.16, -0.3, 1.2),
    })
    J['ankle_l'] = (0.15, -0.06, 0.08); J['knee_l'] = (0.15, -0.2, 0.45); J['toe_l'] = (0.06, -0.15, 0)   # left foot a step ahead
    J['wr_l'] = (0.15, -0.32, 1.26)
    wrap, dark = mat('wren-wrap', '#3a4034', 1.0), mat('wren-under', '#24281f', 1.0)   # matte: roughness 1, no metal (doesn't catch light)
    skin, hair = mat('wren-skin', '#e0b897', 0.85), mat('wren-hair', '#6b5440', 0.95)
    def hairfn(hp):   # short, plain, cropped: forgettable by design
        return [ball('hair', hp(0, 0.015, 0.025), 0.104, hair, scale=(0.92, 1.0, 1.0), n=12, rings=8)]
    P = dict(skin=skin, armour=wrap, armour2=dark, limb=dark, boot=mat('wren-boot', '#1e201a', 1.0), hair=hair,
             eye=mat('eye-dark', '#14110e', 0.5), glove=dark, bracer=wrap, hairfn=hairfn,
             thigh=0.072, hipw=0.92, waistr=0.115, chestw=0.92, pauldron=0.06, pitch=0.12, jaw=0.9)
    objs = figure(J, P)
    # a close hood + cowl and quilted matte wraps; nothing that would shine
    objs.append(ball('hood', V(0, -0.04, 1.575), 0.125, wrap, scale=(0.95, 1.02, 1.0), n=12, rings=8))
    objs.append(seg('cowl', (0, -0.04, 1.36), (0, -0.05, 1.47), 0.15, 0.09, wrap, n=12))
    objs.append(seg('wrapskirt', (0, 0.04, 0.95), (0, 0.06, 0.74), 0.14, 0.17, wrap, n=12))
    objs = [x for x in objs if x.name not in ('hair',) or True]
    return export(objs, 'wren', V(-0.15, -0.36, 1.2))

# ── THE SUIT: empty grey manalic armour on a stand; wakes and steps off (brief "When the guards turn") ─────────────────────────
STAND_H = 0.22
WAKE = 'wake'

def rename_anims(path, name):
    """the exporter names a SCENE-mode clip after an object; the loader looks it up by WAKE, so set it in the glb's JSON chunk"""
    import json, struct
    b = open(path, 'rb').read()
    jl = struct.unpack_from('<I', b, 12)[0]
    j = json.loads(b[20:20 + jl]); rest = b[20 + jl:]
    for a in j.get('animations', []): a['name'] = name
    js = json.dumps(j, separators=(',', ':')).encode(); js += b' ' * ((4 - len(js) % 4) % 4)
    out = struct.pack('<III', 0x46546C67, 2, 12 + 8 + len(js) + len(rest)) + struct.pack('<II', len(js), 0x4E4F534A) + js + rest
    open(path, 'wb').write(out)
def suit():
    plate, joint = mat('suit-plate', '#7a7d80', 0.55, 0.6), mat('suit-joint', '#4c4f52', 0.6, 0.5)
    stone, dark = mat('stand-stone', '#5b544b', 0.9), mat('suit-visor', '#16181a', 0.4, 0.3)
    root = empty('suit-guard', (0, 0, 0))
    st = join([box('plinth', (0, 0, STAND_H / 2), (0.62, 0.62, STAND_H), stone, bevel=0.03),
               seg('pole', (0, 0.2, STAND_H), (0, 0.2, 1.2), 0.025, 0.025, joint, n=8)], 'stand')
    st.parent = root
    suitR = empty('suit', (0, 0, STAND_H), root)   # the suit's origin sits between its feet, on the plinth top
    def part(name, objs, pivot):
        o = join(objs, name)
        # move the origin to the pivot (hip / shoulder) so a turn swings the limb
        bpy.context.scene.cursor.location = pivot; bpy.ops.object.origin_set(type='ORIGIN_CURSOR')
        o.location = Vector(pivot); o.parent = suitR
        o.location = Vector(pivot)   # local to 'suit' (its origin is the plinth top; pivots given in suit space)
        return o
    bpy.context.scene.cursor.location = (0, 0, 0)
    # built in suit space (origin at feet, z up), then parented
    parts = {}
    for s, nm in ((-1, 'r'), (1, 'l')):
        hip, knee, ank = V(s * 0.11, 0, 0.92), V(s * 0.12, -0.01, 0.5), V(s * 0.13, 0, 0.09)
        parts['leg-' + nm] = part('leg-' + nm, [seg('thigh', hip, knee, 0.095, 0.075, plate), ball('knee', knee, 0.07, joint, n=10, rings=6),
            seg('shin', knee, ank, 0.075, 0.06, plate), box('sabaton', (s * 0.13, -0.06, 0.04), (0.12, 0.28, 0.09), plate, bevel=0.025)], hip)
        sh, el, wr = V(s * 0.22, 0.02, 1.43), V(s * 0.26, 0.02, 1.15), V(s * 0.27, -0.01, 0.9)
        arm = [ball('pauldron', sh + V(0, 0, 0.02), 0.11, plate, scale=(1.15, 1, 0.85), n=12, rings=7), seg('upper', sh, el, 0.06, 0.05, joint, n=8),
               ball('elbow', el, 0.055, plate, n=8, rings=6), seg('vambrace', el, wr, 0.06, 0.05, plate, n=8),
               ball('gauntlet', wr + V(0, -0.01, -0.06), 0.055, plate, scale=(0.85, 1, 1.2), n=8, rings=6)]
        parts['arm-' + nm] = part('arm-' + nm, arm, sh)
    parts['torso'] = part('torso', [ball('pelvis', V(0, 0, 0.95), 0.17, joint, scale=(1.05, 0.75, 0.6), n=12, rings=7),
        seg('faulds', V(0, 0, 1.02), V(0, 0, 0.8), 0.17, 0.22, plate, n=12),
        seg('waist', V(0, 0, 0.95), V(0, 0, 1.1), 0.15, 0.14, joint, n=12),
        ball('cuirass', V(0, -0.01, 1.3), 0.22, plate, scale=(1.15, 0.68, 0.85), n=14, rings=9),
        seg('gorget', V(0, 0, 1.45), V(0, 0, 1.55), 0.1, 0.07, joint, n=10)], V(0, 0, 0.95))
    # a closed helm: no face (nobody is inside, CANON_GAPS.md:3691), a dark visor slit
    parts['head'] = part('head', [ball('helm', V(0, 0, 1.67), 0.12, plate, scale=(0.92, 1.02, 1.1), n=14, rings=9),
        box('visor', V(0, -0.105, 1.68), (0.15, 0.03, 0.025), dark), seg('crestline', V(0, 0.0, 1.79), V(0, -0.12, 1.66), 0.012, 0.012, plate, n=6)], V(0, 0, 1.55))
    empty('hand-r', V(-0.27, -0.03, 0.82), parts['arm-r'])
    parts['arm-r'].children[0].location = V(-0.27, -0.03, 0.82) - V(-0.22, 0.02, 1.43)
    # ── the 'wake' clip, 24 fps: 0-12 still (a beat too still), 12-24 the head lifts + arms unlock, 24-44 steps forward off the plinth
    sc = bpy.context.scene; sc.render.fps = 24; sc.frame_start = 0; sc.frame_end = 44
    def key(o, f, loc=None, rot=None):
        if loc is not None: o.location = loc; o.keyframe_insert('location', frame=f)
        if rot is not None: o.rotation_mode = 'XYZ'; o.rotation_euler = rot; o.keyframe_insert('rotation_euler', frame=f)
    base = Vector(suitR.location)
    key(suitR, 0, loc=base); key(suitR, 24, loc=base)
    key(suitR, 32, loc=base + V(0, -0.25, 0.08)); key(suitR, 44, loc=V(0, -0.7, 0))
    hd = parts['head']; key(hd, 0, rot=(0.25, 0, 0)); key(hd, 12, rot=(0.25, 0, 0)); key(hd, 20, rot=(0, 0, 0)); key(hd, 44, rot=(0, 0, 0))
    for nm, s in (('arm-l', 1), ('arm-r', -1)):
        a = parts[nm]; key(a, 0, rot=(0, 0, 0)); key(a, 12, rot=(0, 0, 0)); key(a, 22, rot=(0.25, s * 0.12, 0)); key(a, 44, rot=(0.15, s * 0.08, 0))
    ll, lr = parts['leg-l'], parts['leg-r']
    key(lr, 0, rot=(0, 0, 0)); key(lr, 24, rot=(0, 0, 0)); key(lr, 30, rot=(0.55, 0, 0)); key(lr, 38, rot=(0.1, 0, 0)); key(lr, 44, rot=(0, 0, 0))
    key(ll, 0, rot=(0, 0, 0)); key(ll, 30, rot=(-0.3, 0, 0)); key(ll, 38, rot=(0.4, 0, 0)); key(ll, 44, rot=(0, 0, 0))
    sc.frame_set(0)
    for o in [suitR] + list(parts.values()):
        if o.animation_data and o.animation_data.action: o.animation_data.action.name = 'wake'
    bpy.ops.object.select_all(action='DESELECT')
    for o in [root, st, suitR] + list(parts.values()) + [c for p in parts.values() for c in p.children]: o.select_set(True)
    bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, 'suit.glb'), export_format='GLB', use_selection=True, export_apply=True,
                              export_yup=True, export_animations=True, export_animation_mode='SCENE', export_frame_range=True)
    rename_anims(os.path.join(OUT, 'suit.glb'), WAKE)
    tris = sum(len(p.vertices) - 2 for o in [st] + list(parts.values()) for p in o.data.polygons)
    print(f'[guards] suit: {tris} tris (with stand)')
    return root

def preview():
    """A quick workbench lineup (own iteration only; the looks come from the prod gallery)."""
    for f, x in (('seren', -1.6), ('cade', -0.55), ('wren', 0.5), ('suit', 1.6)):
        bpy.ops.import_scene.gltf(filepath=os.path.join(OUT, f + '.glb'))
        for o in bpy.context.selected_objects:
            if o.parent is None: o.location.x += x
    sc = bpy.context.scene; sc.render.engine = 'BLENDER_WORKBENCH'; sc.display.shading.light = 'STUDIO'; sc.display.shading.color_type = 'MATERIAL'
    sc.render.resolution_x, sc.render.resolution_y = 1400, 700
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); sc.collection.objects.link(cam); sc.camera = cam
    cam.data.type = 'ORTHO'; cam.data.ortho_scale = 4.6; cam.location = (2.6, -6, 1.6); cam.rotation_euler = (math.radians(86), 0, math.radians(23))
    sc.render.filepath = os.path.join(OUT, 'preview.png'); bpy.ops.render.render(write_still=True)

reset(); seren()
reset(); cade()
reset(); wren()
reset(); suit()
if PREVIEW:
    reset(); preview()
