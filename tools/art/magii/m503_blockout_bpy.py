"""M503 s2: tavern hero BLOCKOUT (headless Blender 4.2, Cycles CPU). A layout sketch only, never shipped: flux-kontext-pro
repaints it (m503_tavern_heroes.py). One floating-island diorama per Magi tavern, same island, camera and light across all
three so the heroes read as one set. Shapes come only from SETTLED canon (athernyx world/locations.md, glossary, gale-haven.md):
  fallen-cap : Ashfeld, badlands rim; the tavern built under a LIVING MUSHROOM, gills across the ceiling black with soot.
  gale-haven : the Slack Sail; Gale Haven = cliff harbour town, sail weavers, sky-port mooring towers.
  michivile  : the Mooring Post; Michivile = remote coastal port-village with a small mooring-platform sky-port.
  /opt/blender/blender -b -P m503_blockout_bpy.py -- <variant> <out.png>"""
import bpy, sys, math, random
from mathutils import Vector

V, OUT = sys.argv[sys.argv.index('--') + 1:][:2]
random.seed(7)
bpy.ops.wm.read_factory_settings(use_empty=True)
S = bpy.context.scene


def mat(name, rgb, emit=0.0, rough=0.8):
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*rgb, 1); b.inputs['Roughness'].default_value = rough
    if emit:
        b.inputs['Emission Color'].default_value = (*rgb, 1); b.inputs['Emission Strength'].default_value = emit
    return m


def put(obj, m, loc=(0, 0, 0), rot=(0, 0, 0), scale=(1, 1, 1)):
    obj.location = loc; obj.rotation_euler = [math.radians(a) for a in rot]; obj.scale = scale
    obj.data.materials.append(m)
    bpy.ops.object.shade_smooth() if obj.type == 'MESH' and m.name.startswith('s_') else None
    return obj


def cube(m, loc, size, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_cube_add(size=1); return put(bpy.context.object, m, loc, rot, size)


def cyl(m, loc, r, d, rot=(0, 0, 0), v=24, r2=None):
    if r2 is None:
        bpy.ops.mesh.primitive_cylinder_add(vertices=v, radius=r, depth=d)
    else:
        bpy.ops.mesh.primitive_cone_add(vertices=v, radius1=r, radius2=r2, depth=d)
    return put(bpy.context.object, m, loc, rot)


def sphere(m, loc, scale):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=32, ring_count=16, radius=1); o = put(bpy.context.object, m, loc, (0, 0, 0), scale)
    bpy.ops.object.shade_smooth(); return o


ROCK = mat('rock', (0.30, 0.25, 0.22)); ROCK2 = mat('rock2', (0.20, 0.17, 0.16))
WOOD = mat('wood', (0.36, 0.20, 0.10)); WOOD2 = mat('wood2', (0.22, 0.12, 0.06))
WIN = mat('win', (1.0, 0.62, 0.22), emit=6); ROOF = mat('roof', (0.35, 0.16, 0.10))
STONE = mat('stone', (0.55, 0.52, 0.48))

# ── the island (same for all three): flat top, jagged rock cone below ───────────────────────────────────────────────────
GROUND = {'fallen-cap': (0.55, 0.38, 0.20), 'gale-haven': (0.30, 0.48, 0.22), 'michivile': (0.42, 0.40, 0.30)}[V]
cyl(mat('ground', GROUND), (0, 0, -0.05), 2.4, 0.2, v=40)
cyl(ROCK, (0, 0, -1.25), 2.35, 2.2, v=14, r2=0.35)
for i in range(9):   # rock chunks hanging under the rim
    a = i / 9 * 2 * math.pi + random.random() * 0.4
    cyl(ROCK2, (1.8 * math.cos(a), 1.8 * math.sin(a), -0.75), 0.55 + random.random() * 0.3, 1.2, v=6, r2=0.1)
for i in range(5):   # little floating shards
    a = random.random() * 2 * math.pi
    cyl(ROCK2, (3.0 * math.cos(a), 3.0 * math.sin(a), -1.2 - random.random()), 0.22, 0.5, v=5, r2=0.03)


def tavern(x, y, w=1.7, d=1.2, h=1.0, rot=0):
    g = cube(WOOD, (x, y, h / 2), (w, d, h), (0, 0, rot))
    cube(STONE, (x, y, 0.12), (w + 0.1, d + 0.1, 0.24), (0, 0, rot))
    # front windows + door (front = -y)
    for dx in (-0.5, 0.5):
        cube(WIN, (x + dx, y - d / 2 - 0.01, h * 0.55), (0.3, 0.02, 0.28))
    cube(WOOD2, (x, y - d / 2 - 0.02, 0.35), (0.32, 0.03, 0.6))
    return g


if V == 'fallen-cap':
    tavern(0.1, 0.0)
    # the living mushroom the tavern is built under: stem behind, cap over the roof, dark sooty gills underneath
    cyl(mat('stem', (0.85, 0.78, 0.62)), (0.5, 0.75, 1.3), 0.42, 2.6, r2=0.32)
    sphere(mat('cap', (0.62, 0.30, 0.14), rough=0.5), (0.3, 0.2, 2.55), (1.95, 1.75, 0.55))
    cyl(mat('gills', (0.08, 0.06, 0.05)), (0.3, 0.2, 2.25), 1.85, 0.12, v=48)
    for i in range(14):   # cap spots
        a = random.random() * 2 * math.pi; r = random.random() * 1.2
        sphere(mat(f'spot{i}', (0.93, 0.85, 0.68)), (0.3 + r * math.cos(a), 0.2 + r * math.sin(a), 2.95 - r * 0.18), (0.16, 0.16, 0.05))
    cyl(STONE, (-0.55, 0.4, 1.4), 0.14, 0.8)   # chimney poking out from under the cap
    for x, y in ((-1.4, -1.0), (1.5, -0.9)):   # lanterns on posts
        cyl(WOOD2, (x, y, 0.45), 0.04, 0.9); sphere(WIN, (x, y, 0.95), (0.1, 0.1, 0.13))
    cube(WOOD, (-1.2, -0.3, 0.2), (0.35, 0.35, 0.4))   # barrels / crates
    cyl(WOOD, (1.2, -0.2, 0.22), 0.18, 0.44)
    for i in range(6):   # small mushrooms in the dust
        a = random.random() * 2 * math.pi; r = 1.6 + random.random() * 0.5
        cyl(mat(f'ms{i}', (0.85, 0.78, 0.62)), (r * math.cos(a), r * math.sin(a), 0.12), 0.04, 0.24)
        sphere(mat(f'mc{i}', (0.62, 0.30, 0.14)), (r * math.cos(a), r * math.sin(a), 0.26), (0.14, 0.14, 0.06))
    LIGHT = (1.0, 0.62, 0.30)
elif V == 'gale-haven':
    # s4 rework (Alex 12-08: s2's cliff read as a flat box and the hut as boxed). Cliff harbour: a CRAGGY sea cliff of stacked,
    # displaced rock masses on the back half, stepping down to the right; the Slack Sail is CUT INTO its face (a timber front
    # set in a rock arch, a little gabled porch roof), an old sail hung slack over the door as the awning (glossary 'Slack Sail'),
    # the sky-port mooring tower on the cliff top, a harbour pool + dock on the front edge. No boat (skyships carry no sails).
    tex = bpy.data.textures.new('crag', 'VORONOI'); tex.noise_scale = 0.45
    def crag(loc, scale, rot=(0, 0, 0)):
        bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=4, radius=1); o = put(bpy.context.object, ROCK, loc, rot, scale)
        d = o.modifiers.new('d', 'DISPLACE'); d.texture = tex; d.strength = 0.35; d.texture_coords = 'GLOBAL'
        return o
    for loc, sc in (((-1.5, 1.25, 1.4), (1.1, 0.8, 1.6)), ((-0.3, 1.45, 1.2), (1.2, 0.75, 1.35)), ((0.95, 1.4, 0.95), (1.0, 0.75, 1.05)),
                    ((1.85, 1.1, 0.55), (0.7, 0.65, 0.7)), ((-2.0, 0.6, 0.5), (0.5, 0.55, 0.6)), ((0.3, 1.7, 2.2), (0.9, 0.5, 0.6))):
        crag(loc, sc, (random.random() * 20, random.random() * 20, random.random() * 60))
    for loc in ((-1.0, 0.75, 2.3), (0.6, 0.85, 1.9), (1.6, 0.75, 1.15)):   # grassy ledges on the cliff steps
        cyl(mat('moss', (0.28, 0.45, 0.20)), loc, 0.45, 0.08, v=9)
    # the tavern front cut into the face: a stone arch frame, a timber wall inside it, a small gabled porch roof
    cube(STONE, (0.1, 0.62, 0.75), (1.7, 0.3, 1.5))
    cube(WOOD, (0.1, 0.47, 0.65), (1.35, 0.06, 1.2))
    for dx in (-0.42, 0.62):
        cube(WIN, (0.1 + dx, 0.43, 0.75), (0.26, 0.02, 0.3)); cube(WOOD2, (0.1 + dx, 0.42, 0.75), (0.32, 0.02, 0.04))
    cube(WOOD2, (0.1, 0.43, 0.38), (0.36, 0.03, 0.72))   # door
    for sx in (-1, 1):   # gable: two roof planks meeting over the door
        cube(ROOF, (0.1 + sx * 0.42, 0.3, 1.47), (0.95, 0.55, 0.06), (0, sx * 28, 0))
    cyl(STONE, (0.95, 0.9, 1.75), 0.11, 0.7)   # chimney flue coming out of the rock above
    # the slack sail awning: two leaning poles out front, the canvas sagging between them and the porch
    for x in (-0.55, 0.75):
        cyl(WOOD2, (x, -0.35, 0.6), 0.035, 1.2, rot=(8, 0, 0))
    bpy.ops.mesh.primitive_grid_add(x_subdivisions=16, y_subdivisions=10, size=1); s = put(bpy.context.object, mat('sail', (0.90, 0.85, 0.72)), (0.1, 0.0, 1.12), (0, 0, 0), (1.45, 0.8, 1))
    for vtx in s.data.vertices:   # sag in the middle, frayed lower front corner
        u, w = vtx.co.x * 2, vtx.co.y * 2
        vtx.co.z -= 0.32 * (1 - u * u) * (1 - abs(w)) + (0.12 if (u > 0.5 and w < -0.5) else 0)
        vtx.co.z -= 0.18 * (0.5 - vtx.co.y)
    # harbour pool + dock on the front edge
    cyl(mat('water', (0.18, 0.45, 0.60), rough=0.1), (0.3, -1.45, 0.06), 1.05, 0.06, v=40)
    cube(WOOD, (-0.75, -1.25, 0.12), (0.38, 1.3, 0.07))
    for y in (-0.7, -1.2, -1.75):
        cyl(WOOD2, (-0.95, y, 0.1), 0.04, 0.4)
    # path stones from the door to the dock
    for i, (x, y) in enumerate(((0.05, -0.15), (-0.2, -0.45), (-0.45, -0.7))):
        cyl(STONE, (x, y, 0.06), 0.16, 0.05, v=7)
    # sky-port: a timber mooring tower on the cliff top (a braced mast + a landing deck)
    for dx, dy in ((-0.15, -0.15), (0.15, -0.15), (-0.15, 0.15), (0.15, 0.15)):
        cyl(WOOD2, (-1.5 + dx, 1.3 + dy, 3.0), 0.05, 1.4)
    cube(WOOD, (-1.5, 1.3, 3.7), (0.75, 0.75, 0.07)); cyl(WOOD2, (-1.5, 1.3, 3.95), 0.04, 0.5)
    for x, y, z in ((-0.75, 0.25, 1.15), (0.95, 0.3, 1.0), (1.9, 0.55, 1.2)):   # lanterns on the rock
        sphere(WIN, (x, y, z), (0.08, 0.08, 0.11))
    LIGHT = (0.55, 0.78, 1.0)
else:  # michivile
    # a tall mooring post on a plank platform; the tavern squats at its foot; a small skyship tied to the top
    cube(WOOD, (0, -0.2, 0.08), (3.2, 2.6, 0.06))
    cyl(WOOD2, (0.6, 0.5, 1.6), 0.22, 3.2, v=10)
    cube(WOOD, (0.6, 0.5, 3.2), (0.9, 0.9, 0.1))
    tavern(-0.5, -0.1, w=1.6, d=1.1, h=0.9)
    cube(ROOF, (-0.5, -0.1, 1.0), (1.8, 1.3, 0.12))
    hull = sphere(WOOD, (1.6, 1.0, 3.5), (1.1, 0.35, 0.32)); hull.rotation_euler[2] = math.radians(25)
    cube(WOOD2, (1.6, 1.0, 3.8), (1.4, 0.05, 0.05), (0, 0, 25))
    sphere(mat('rune', (0.75, 0.6, 1.0), emit=8), (1.6, 1.0, 3.2), (0.18, 0.18, 0.06))
    bpy.ops.curve.primitive_bezier_curve_add(); c = bpy.context.object   # mooring rope post -> ship
    c.data.bevel_depth = 0.02; c.data.splines[0].bezier_points[0].co = Vector((0.6, 0.5, 3.25)); c.data.splines[0].bezier_points[1].co = Vector((1.2, 0.9, 3.5))
    c.data.materials.append(mat('rope', (0.6, 0.5, 0.35)))
    cyl(mat('water', (0.18, 0.40, 0.55), rough=0.1), (-1.3, -1.6, 0.02), 0.7, 0.06, v=32)
    for x, y in ((-1.6, -0.9), (1.4, -1.0)):
        cyl(WOOD2, (x, y, 0.45), 0.04, 0.9); sphere(WIN, (x, y, 0.95), (0.1, 0.1, 0.13))
    LIGHT = (0.78, 0.65, 1.0)

# ── light + camera (identical for all three) ────────────────────────────────────────────────────────────────────────
bpy.ops.object.light_add(type='SUN', location=(4, -4, 8)); sun = bpy.context.object
sun.data.energy = 3.5; sun.rotation_euler = (math.radians(50), 0, math.radians(40)); sun.data.color = (1, 0.92, 0.82)
bpy.ops.object.light_add(type='AREA', location=(-4, 4, 3)); rim = bpy.context.object
rim.data.energy = 900; rim.data.size = 4; rim.data.color = LIGHT
rim.rotation_euler = (Vector((0, 0, 1)) - rim.location).to_track_quat('-Z', 'Y').to_euler()
bpy.ops.object.camera_add(location=(0, -12.5, 6.2)); cam = bpy.context.object; S.camera = cam
cam.rotation_euler = (Vector((0, 0, 0.5)) - cam.location).to_track_quat('-Z', 'Y').to_euler()
cam.data.lens = 40
w = bpy.data.worlds.new('w'); S.world = w; w.use_nodes = True
w.node_tree.nodes['Background'].inputs['Color'].default_value = (0.05, 0.05, 0.07, 1); w.node_tree.nodes['Background'].inputs['Strength'].default_value = 0.6
S.render.engine = 'CYCLES'; S.cycles.device = 'CPU'; S.cycles.samples = 32; S.cycles.use_denoising = True
S.render.film_transparent = True; S.render.resolution_x = 1024; S.render.resolution_y = 768
S.render.image_settings.file_format = 'PNG'; S.render.image_settings.color_mode = 'RGBA'
S.render.filepath = OUT
bpy.ops.render.render(write_still=True)
print('wrote', OUT)
