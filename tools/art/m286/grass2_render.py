"""M286 s2: the four GRASS variants, rendered top-down in headless Blender (Cycles) so they are seamless BY CONSTRUCTION
(every clump / stone is placed in the unit tile and copied at the 8 wrap offsets; the ortho camera sees exactly one tile).
Objects only, over a shadow catcher with a transparent film: grass2_compose.py lays them on ONE shared base green, so the
four tiles share colour + value and blend into each other.
  /opt/blender/blender -b -P grass2_render.py -- OUTDIR VARIANT   (VARIANT = clumps | empty | light | stones)"""
import sys, math, random
import bpy

argv = sys.argv[sys.argv.index('--') + 1:]
OUT, VAR = argv[0], argv[1]
rng = random.Random({'clumps': 286, 'empty': 1, 'light': 2862, 'stones': 28620}[VAR])
S = lambda c: tuple(((v / 255) / 12.92 if v / 255 <= 0.04045 else ((v / 255 + 0.055) / 1.055) ** 2.4) for v in c)  # sRGB -> linear

bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = 32; sc.cycles.use_denoising = True
sc.render.resolution_x = sc.render.resolution_y = 1024; sc.render.film_transparent = True
sc.render.image_settings.file_format = 'PNG'; sc.render.image_settings.color_mode = 'RGBA'
sc.view_settings.view_transform = 'Standard'

w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True
w.node_tree.nodes['Background'].inputs[0].default_value = (1, 1, 1, 1); w.node_tree.nodes['Background'].inputs[1].default_value = 0.9
sun = bpy.data.objects.new('sun', bpy.data.lights.new('sun', 'SUN')); sc.collection.objects.link(sun)
sun.data.energy = 2.6; sun.data.angle = math.radians(35); sun.rotation_euler = (math.radians(14), math.radians(8), 0)
cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); sc.collection.objects.link(cam); sc.camera = cam
cam.data.type = 'ORTHO'; cam.data.ortho_scale = 1.0; cam.location = (0.5, 0.5, 3.0)

# the ground: a shadow catcher (its shadows + the AO between clumps land in the alpha)
bpy.ops.mesh.primitive_plane_add(size=3, location=(0.5, 0.5, 0)); bpy.context.object.is_shadow_catcher = True

def vc_mat(name, rough=0.85):
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree
    a = nt.nodes.new('ShaderNodeVertexColor'); a.layer_name = 'col'
    b = nt.nodes['Principled BSDF']; b.inputs['Roughness'].default_value = rough
    nt.links.new(a.outputs['Color'], b.inputs['Base Color'])
    return m
GRASS, STONE = vc_mat('grass'), vc_mat('stone', 0.95)

verts, faces, cols, mats = [], [], [], []
def emit(vs, fs, cs, mi):
    o = len(verts); verts.extend(vs); cols.extend(cs)
    for f in fs: faces.append(tuple(i + o for i in f)); mats.append(mi)

DARK, TIP = (34, 84, 26), (156, 210, 84)
def clump(cx, cy, size, blades):
    hue = rng.uniform(-0.06, 0.06)
    for k in range(blades):
        a = k / blades * math.tau + rng.uniform(-0.3, 0.3)
        lean = math.radians(rng.uniform(18, 48)); L = size * rng.uniform(0.7, 1.05); wd = size * rng.uniform(0.32, 0.46)
        rr = size * rng.uniform(0.05, 0.32); ba = rng.uniform(0, math.tau); bx, by = cx + math.cos(ba) * rr, cy + math.sin(ba) * rr
        dx, dy = math.cos(a), math.sin(a); px, py = -dy, dx
        ring = []
        segs = 3
        for s in range(segs + 1):
            t = s / segs; ln = lean + t * 0.35   # curls outward toward the tip
            r = L * t; x = bx + dx * math.sin(ln) * r; y = by + dy * math.sin(ln) * r; z = math.cos(ln) * r * 0.9
            hw = wd * (1 - t) ** 0.8 * 0.5
            c = tuple(min(1, (d + (tt - d) * t ** 0.85) / 255 * (1 + hue * (1 if i == 0 else -0.5))) for i, (d, tt) in enumerate(zip(DARK, TIP)))
            c = S(tuple(v * 255 for v in c)) + (1,)
            ring.append(((x + px * hw, y + py * hw, z), (x - px * hw, y - py * hw, z), c))
        vs, cs = [], []
        for l, r_, c in ring: vs += [l, r_]; cs += [c, c]
        fs = [(2 * s, 2 * s + 1, 2 * s + 3, 2 * s + 2) for s in range(segs)]
        emit(vs, fs, cs, 0)

def stone(cx, cy, r):
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2, radius=1)
    o = bpy.context.object; me = o.data
    g = rng.uniform(0.85, 1.1); base = (int(128 * g), int(124 * g), int(110 * g))
    sx, sy, sz = r * rng.uniform(0.9, 1.3), r * rng.uniform(0.7, 1.0), r * rng.uniform(0.35, 0.5); rot = rng.uniform(0, math.tau)
    vs, cs = [], []
    for v in me.vertices:
        x, y, z = v.co; j = 1 + rng.uniform(-0.12, 0.12)
        x, y, z = x * sx * j, y * sy * j, max(z, -0.2) * sz * j
        x, y = x * math.cos(rot) - y * math.sin(rot), x * math.sin(rot) + y * math.cos(rot)
        vs.append((cx + x, cy + y, z)); sh = 0.82 + 0.18 * max(0, v.co.z)
        cs.append(S(tuple(c * sh for c in base)) + (1,))
    fs = [tuple(p.vertices) for p in me.polygons]
    bpy.data.objects.remove(o)
    emit(vs, fs, cs, 1)

def scatter(n, mind):
    pts = []
    for _ in range(n * 60):
        if len(pts) >= n: break
        p = (rng.random(), rng.random())
        if all(min(abs(p[0] - q[0]), 1 - abs(p[0] - q[0])) ** 2 + min(abs(p[1] - q[1]), 1 - abs(p[1] - q[1])) ** 2 > mind ** 2 for q in pts):
            pts.append(p)
    return pts

items = []
if VAR == 'clumps':
    for p in scatter(58, 0.1): items.append(('c', p, rng.uniform(0.075, 0.105), rng.randint(16, 22)))
elif VAR == 'light':
    for p in scatter(18, 0.18): items.append(('c', p, rng.uniform(0.05, 0.07), rng.randint(10, 14)))
elif VAR == 'stones':
    for p in scatter(5, 0.3):
        items.append(('s', p, rng.uniform(0.04, 0.06)))
        if rng.random() < 0.6: items.append(('s', ((p[0] + rng.uniform(0.06, 0.08)) % 1, (p[1] + rng.uniform(-0.04, 0.04)) % 1), rng.uniform(0.02, 0.03)))
    for p in scatter(9, 0.2): items.append(('c', p, rng.uniform(0.045, 0.06), rng.randint(8, 12)))
for ox in (-1, 0, 1):
    for oy in (-1, 0, 1):
        for it in items:
            x, y = it[1][0] + ox, it[1][1] + oy
            if -0.15 < x < 1.15 and -0.15 < y < 1.15:
                (clump(x, y, it[2], it[3]) if it[0] == 'c' else stone(x, y, it[2]))

if verts:
    me = bpy.data.meshes.new('g'); me.from_pydata(verts, [], faces); me.update()
    ca = me.color_attributes.new('col', 'FLOAT_COLOR', 'POINT')
    for i, c in enumerate(cols): ca.data[i].color = c
    for i, p in enumerate(me.polygons): p.material_index = mats[i]
    ob = bpy.data.objects.new('g', me); sc.collection.objects.link(ob); ob.data.materials.append(GRASS); ob.data.materials.append(STONE)
sc.render.filepath = f'{OUT}/{VAR}.png'
bpy.ops.render.render(write_still=True)
print('rendered', VAR, len(items), 'items', len(verts), 'verts')
