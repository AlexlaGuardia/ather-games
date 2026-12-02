"""M286 s2: the four GRASS variants, rendered top-down in headless Blender (Cycles) so they are seamless BY CONSTRUCTION
(every clump / stone is placed in the unit tile and copied at the 8 wrap offsets; the ortho camera sees exactly one tile).
Objects only, over a shadow catcher with a transparent film: grass2_compose.py lays them on ONE shared base green, so the
four tiles share colour + value and blend into each other.
  /opt/blender/blender -b -P grass2_render.py -- OUTDIR VARIANT [SHAPE]   (VARIANT = clumps | empty | light | stones)
M286 s3 (Alex 12-02: the s2 tufts read as green LEAVES laid flat): SHAPE picks the tuft shape, everything else stays.
  leaf = s2 (default) · A = fine pointed blades fanning up from a tight base, sheared obliquely so blade LENGTH shows
  B = short dense strokes, dark roots + light tips · C = mixed blade heights + a few seed heads
The oblique shear (y += z * SHEAR) keeps the ground 1:1 under the ortho camera, so tiles stay seamless.
M286 s3b (hub 12-02: at game distance A/B/C read as one pale green; thin blades die under the mips): the SAME three ideas made
BOLD: blades 2-3x wider, near-black roots, pale tips, bigger + more tufts per tile (scored by grass2_compose.py's mip-3 lum sd)."""
import sys, math, random
import bpy

argv = sys.argv[sys.argv.index('--') + 1:]
OUT, VAR = argv[0], argv[1]
SHAPE = argv[2] if len(argv) > 2 else 'leaf'
SHEAR = {'leaf': 0.0, 'A': 0.55, 'B': 0.3, 'C': 0.5}[SHAPE]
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
def blade(bx, by, a, lean, curl, L, wd, segs, dark, tip, hue, gamma=0.85):
    """one tapered blade: rises from (bx, by) toward angle a, leaning `lean` from vertical, curling `curl` more at the tip"""
    dx, dy = math.cos(a), math.sin(a); px, py = -dy, dx
    vs, cs = [], []
    for s in range(segs + 1):
        t = s / segs; ln = lean + t * curl
        r = L * t; x = bx + dx * math.sin(ln) * r; y = by + dy * math.sin(ln) * r; z = math.cos(ln) * r * 0.9
        hw = wd * (1 - t) ** 0.8 * 0.5
        c = tuple(min(1, (d + (tt - d) * t ** gamma) / 255 * (1 + hue * (1 if i == 0 else -0.5))) for i, (d, tt) in enumerate(zip(dark, tip)))
        c = S(tuple(v * 255 for v in c)) + (1,)
        vs += [(x + px * hw, y + py * hw + z * SHEAR, z), (x - px * hw, y - py * hw + z * SHEAR, z)]; cs += [c, c]
    emit(vs, [(2 * s, 2 * s + 1, 2 * s + 3, 2 * s + 2) for s in range(segs)], cs, 0)

def seed_head(bx, by, a, lean, L, hue):
    """C: a thin straw stalk with a small oval head at the top"""
    blade(bx, by, a, lean, 0.15, L, 0.012, 4, (50, 80, 24), (200, 190, 104), hue)
    t = math.sin(lean + 0.15); hx, hy, hz = bx + math.cos(a) * t * L, by + math.sin(a) * t * L, math.cos(lean + 0.15) * L * 0.9
    bpy.ops.mesh.primitive_uv_sphere_add(segments=8, ring_count=5, radius=1)
    o = bpy.context.object; me = o.data; vs, cs = [], []
    for v in me.vertices:
        x, y, z = v.co.x * 0.011, v.co.y * 0.011, v.co.z * 0.026
        xr, zr = x * math.cos(lean) + z * math.sin(lean), -x * math.sin(lean) + z * math.cos(lean)
        x2, y2 = xr * math.cos(a) - y * math.sin(a), xr * math.sin(a) + y * math.cos(a)
        vs.append((hx + x2, hy + y2 + (hz + zr) * SHEAR, hz + zr)); cs.append(S((226, 210, 128)) + (1,))
    fs = [tuple(p.vertices) for p in me.polygons]; bpy.data.objects.remove(o); emit(vs, fs, cs, 0)

def tuft(cx, cy, size, blades):
    """s3 shapes: grass that reads as GRASS from above-ish, not leaves"""
    hue = rng.uniform(-0.06, 0.06)
    for k in range(blades):
        a = k / blades * math.tau + rng.uniform(-0.4, 0.4)
        if SHAPE == 'A':   # pointed blades fanning from a tight base (s3b: wide, near-black root, pale tip)
            rr = size * rng.uniform(0, 0.08); ba = rng.uniform(0, math.tau)
            blade(cx + math.cos(ba) * rr, cy + math.sin(ba) * rr, a, math.radians(rng.uniform(14, 50)), 0.4,
                  size * rng.uniform(0.8, 1.15), size * rng.uniform(0.17, 0.24), 5, (12, 36, 10), (196, 238, 112), hue, 0.7)
        elif SHAPE == 'B':  # short dense strokes: very dark root, bright tip (s3b: fat strokes)
            rr = size * rng.uniform(0, 0.3); ba = rng.uniform(0, math.tau)
            blade(cx + math.cos(ba) * rr, cy + math.sin(ba) * rr, a, math.radians(rng.uniform(18, 45)), 0.25,
                  size * rng.uniform(0.5, 0.72), size * rng.uniform(0.2, 0.28), 3, (8, 30, 8), (206, 242, 124), hue, 0.5)
        else:               # C: mixed heights, a few long ones + seed heads (s3b: wider, darker roots)
            rr = size * rng.uniform(0, 0.12); ba = rng.uniform(0, math.tau); long_ = rng.random() < 0.25
            blade(cx + math.cos(ba) * rr, cy + math.sin(ba) * rr, a, math.radians(rng.uniform(10, 48)), 0.35,
                  size * (rng.uniform(1.0, 1.5) if long_ else rng.uniform(0.4, 0.75)), size * rng.uniform(0.13, 0.18), 5, (12, 38, 10), (190, 232, 108), hue, 0.7)
    if SHAPE == 'C' and rng.random() < 0.3:
        for _ in range(rng.randint(1, 2)): seed_head(cx, cy, rng.uniform(0, math.tau), math.radians(rng.uniform(15, 35)), size * rng.uniform(1.2, 1.6), hue)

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
    if SHAPE == 'leaf':
        for p in scatter(58, 0.1): items.append(('c', p, rng.uniform(0.075, 0.105), rng.randint(16, 22)))
    elif SHAPE == 'B':   # more, smaller, denser (s3b: bigger + more)
        for p in scatter(120, 0.07): items.append(('t', p, rng.uniform(0.055, 0.075), rng.randint(18, 24)))
    else:
        for p in scatter(90, 0.085): items.append(('t', p, rng.uniform(0.07, 0.1), rng.randint(14, 20)))
elif VAR == 'light':
    if SHAPE == 'leaf':
        for p in scatter(18, 0.18): items.append(('c', p, rng.uniform(0.05, 0.07), rng.randint(10, 14)))
    else:
        for p in scatter(30, 0.14): items.append(('t', p, rng.uniform(0.05, 0.07), rng.randint(10, 14)))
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
                st = rng.getstate()   # s3: each wrap copy of an item is built from the same draws, so the copies match exactly
                if SHAPE != 'leaf': rng.seed(int(it[1][0] * 1e6) * 1000003 + int(it[1][1] * 1e6) + ord(SHAPE) * 7919 + len(VAR))
                (clump(x, y, it[2], it[3]) if it[0] == 'c' else tuft(x, y, it[2], it[3]) if it[0] == 't' else stone(x, y, it[2]))
                rng.setstate(st)

if verts:
    me = bpy.data.meshes.new('g'); me.from_pydata(verts, [], faces); me.update()
    ca = me.color_attributes.new('col', 'FLOAT_COLOR', 'POINT')
    for i, c in enumerate(cols): ca.data[i].color = c
    for i, p in enumerate(me.polygons): p.material_index = mats[i]
    ob = bpy.data.objects.new('g', me); sc.collection.objects.link(ob); ob.data.materials.append(GRASS); ob.data.materials.append(STONE)
sc.render.filepath = f'{OUT}/{VAR}.png'
bpy.ops.render.render(write_still=True)
print('rendered', VAR, len(items), 'items', len(verts), 'verts')
