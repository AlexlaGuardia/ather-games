"""BETA M383 (look only): the ATC's garden at Lingston vs a keeper's garden, as procedural blockouts (owned art, no Meshy).
  /opt/blender/blender -b -P tools/art/m383/concept.py -- <out_dir>
Writes <out_dir>/{ref,a,b,c}-{game,top}.png. Layout numbers come from the game's own Lingston (ather/lingston.ts: SQUARE_HALF 17,
HALL 18x10, COUNTER half 6.6, CLOCKTOWER 3.4 x 15, stone #b9ad97 / roof #7b4a35 / face #efe6cf), so a pick maps onto the scene.
  REF  a keeper's garden: a round plot of beds + a cottage + a waymark stone (what every keeper has)
  A    CLOCK SQUARE: today's paved square + open hall + counter + stopped clocktower, its four corners turned into garden beds
  B    MARKET BEDS: no hall; the stalls ARE beds (awning over a planter), in rings round Benji's round counter at the tower's foot
  C    WALLED CROSSING: a low round wall with an arch where each trail comes in; terraced beds; the tower in the middle
Every ATC direction carries the same purge-safe tell: a ring of always-lit lanterns + a gold kerb on the garden's edge."""
import bpy, sys, math, mathutils
out = sys.argv[sys.argv.index('--') + 1]
bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene
sc.render.engine = 'BLENDER_WORKBENCH'; sh = sc.display.shading; sh.light = 'STUDIO'; sh.color_type = 'MATERIAL'
sh.show_cavity = True; sh.cavity_type = 'WORLD'; sh.show_shadows = True; sh.shadow_intensity = .4; sh.show_object_outline = True
sc.view_settings.view_transform = 'Standard'; sc.world = bpy.data.worlds.new('w'); sc.world.color = (.74, .80, .86)
MATS = {}
def hexc(h): h = h.lstrip('#'); return tuple((int(h[i:i + 2], 16) / 255) ** 2.2 for i in (0, 2, 4))
def mat(h):
    if h not in MATS: m = bpy.data.materials.new(h); m.diffuse_color = (*hexc(h), 1); MATS[h] = m
    return MATS[h]
COLL = {}
def put(o, col, grp):
    o.data.materials.append(mat(col))
    for c in o.users_collection: c.objects.unlink(o)
    COLL[grp].objects.link(o); return o
def box(grp, col, size, loc, rz=0.):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc, rotation=(0, 0, rz)); o = bpy.context.object; o.scale = size; return put(o, col, grp)
def cyl(grp, col, r, h, loc, v=16, r2=None):
    if r2 is None: bpy.ops.mesh.primitive_cylinder_add(vertices=v, radius=r, depth=h, location=loc)
    else: bpy.ops.mesh.primitive_cone_add(vertices=v, radius1=r, radius2=r2, depth=h, location=loc)
    return put(bpy.context.object, col, grp)
def sph(grp, col, r, loc): bpy.ops.mesh.primitive_uv_sphere_add(radius=r, location=loc, segments=10, ring_count=6); return put(bpy.context.object, col, grp)
STONE, STONE_DK, ROOF, FACE, INK = '#b9ad97', '#8f846f', '#7b4a35', '#efe6cf', '#2a2320'
GRASS, MEADOW, SOIL, CROP, PATH, GOLD, LAMP = '#7da653', '#9cb86a', '#6b4a33', '#3f8a3a', '#b59a72', '#d9b24a', '#ffe08a'
def ground(grp, x0, r=60): box(grp, MEADOW, (r * 2, r * 2, .2), (x0, 0, -.1))
def trail(grp, x0, ang, r0, r1, w=3.2):
    L = r1 - r0; c = (r0 + r1) / 2; box(grp, PATH, (L, w, .06), (x0 + c * math.cos(ang), c * math.sin(ang), .02), ang)
def bed(grp, cx, cy, w, d, rz=0., h=.35):
    box(grp, STONE_DK, (w, d, h), (cx, cy, h / 2), rz); box(grp, SOIL, (w - .3, d - .3, .05), (cx, cy, h + .01), rz)
    nx, ny = max(1, int(w / 1.1)), max(1, int(d / 1.1))
    for i in range(nx):
        for j in range(ny):
            lx, ly = (i - (nx - 1) / 2) * (w - .6) / max(nx, 1), (j - (ny - 1) / 2) * (d - .6) / max(ny, 1)
            px, py = cx + lx * math.cos(rz) - ly * math.sin(rz), cy + lx * math.sin(rz) + ly * math.cos(rz)
            cyl(grp, CROP, .32, .7, (px, py, h + .38), v=6, r2=0)
def tower(grp, x, y, rz=0.):
    W, H = 3.4, 15; box(grp, STONE_DK, (W, W, H + 1), (x, y, H / 2 - .5), rz)
    bpy.ops.mesh.primitive_cone_add(vertices=4, radius1=W * .82, depth=3.4, location=(x, y, H + 1.6), rotation=(0, 0, rz + math.pi / 4)); put(bpy.context.object, ROOF, grp)
    for s in range(4):   # a face on every side; the hands are stopped (ten to two, the same on all four)
        a = rz + s * math.pi / 2; fx, fy = x + math.sin(a) * (W / 2 + .03) * -1, y + math.cos(a) * (W / 2 + .03) * -1
        bpy.ops.mesh.primitive_cylinder_add(vertices=24, radius=1.25, depth=.06, location=(fx, fy, H - 2), rotation=(math.pi / 2, 0, -a)); put(bpy.context.object, FACE, grp)
        for ang, ln in ((.35, .8), (2.6, 1.0)):
            box(grp, INK, (.12, .08, ln), (fx - math.sin(a) * -.06 + math.cos(a) * math.sin(ang) * ln / 2, fy - math.cos(a) * -.06 - math.sin(a) * math.sin(ang) * ln / 2, H - 2 + math.cos(ang) * ln / 2), -a)
def lantern_ring(grp, x0, R, n=16):   # the purge-safe tell: a gold kerb + lamps that stay lit
    for k in range(48):
        a = k / 48 * math.tau; box(grp, GOLD, (R * math.tau / 48 + .1, .35, .18), (x0 + R * math.cos(a), R * math.sin(a), .09), a + math.pi / 2)
    for k in range(n):
        a = (k + .5) / n * math.tau; px, py = x0 + (R + .6) * math.cos(a), (R + .6) * math.sin(a)
        cyl(grp, INK, .08, 2.2, (px, py, 1.1), v=6); sph(grp, LAMP, .28, (px, py, 2.35))
def counter(grp, x, y, half=3.3, rz=0.):   # Benji's counter (the hall counter's size class, 0.72 m)
    box(grp, '#8a5a3a', (half * 2, .9, .72), (x, y, .36), rz); box(grp, '#c9a56a', (half * 2 + .2, 1.0, .08), (x, y, .76), rz)
def keeper(grp, x, y): cyl(grp, '#5b6fa8', .3, 1.2, (x, y, .6), v=10); sph(grp, '#f0d2b0', .24, (x, y, 1.5))
TRAILS = (-1.2, .5, 1.9, 3.2)   # trails come into the crossing from several sides (canon: "where several trails ... meet")
def scene_ref(g, x0):
    ground(g, x0); cyl(g, GRASS, 14, .5, (x0, 0, .25), v=40); cyl(g, SOIL, 14.3, .4, (x0, 0, -.1), v=40)
    for i in range(3):
        for j in range(2): bed(g, x0 - 6 + i * 4.2, -1 + j * 4.2, 3.4, 3.4)
    box(g, '#d8c7a6', (5, 4, 3), (x0 + 5, -7, 2)); bpy.ops.mesh.primitive_cone_add(vertices=4, radius1=4.2, depth=2.2, location=(x0 + 5, -7, 4.6), rotation=(0, 0, math.pi / 4)); put(bpy.context.object, ROOF, g)
    cyl(g, '#9aa3ad', .5, 1.4, (x0 - 8, -8, .9), v=6, r2=.3)   # waymark stone
    trail(g, x0, -math.pi / 2, 14, 60)
def square(g, x0, half=17): box(g, STONE, (half * 2, half * 2, .12), (x0, 0, .06))
def scene_a(g, x0):
    ground(g, x0); square(g, x0); [trail(g, x0, a, 17, 60) for a in TRAILS]
    for cy in (-1, 1):   # the open hall (columns + roof, no walls)
        for k in range(4): cyl(g, STONE, .36, 4.4, (x0 + (k / 3 * 2 - 1) * 9, 5 + cy * 5, 2.2), v=10)
    box(g, STONE_DK, (18.8, 10.8, .5), (x0, 5, 4.6))
    for s in (-1, 1): box(g, ROOF, (19.6, 6.6, .25), (x0, 5 + s * 2.7, 6.15)).rotation_euler = (s * .48, 0, 0)   # the hall's two roof halves (lingston-parts.ts)
    counter(g, x0, 1.6, 6.6); [bed(g, x0 + sx * 12, sy * 12, 7, 7) for sx in (-1, 1) for sy in (-1, 1)]
    tower(g, x0 + 12, 10); lantern_ring(g, x0, 19)
def scene_b(g, x0):
    ground(g, x0); cyl(g, STONE, 18, .12, (x0, 0, .06), v=48); [trail(g, x0, a, 18, 60) for a in TRAILS]
    tower(g, x0, 3); cyl(g, '#8a5a3a', 2.6, .72, (x0, -1.2, .36), v=24); cyl(g, '#c9a56a', 2.7, .08, (x0, -1.2, .76), v=24)   # Benji's round counter
    awn = ('#c8553d', '#e8d6a8', '#3f6e9c', '#e8d6a8')
    for ring, R, n in ((0, 8.5, 8), (1, 14, 12)):
        for k in range(n):
            a = (k + ring * .5) / n * math.tau
            if any(abs(math.atan2(math.sin(a - t), math.cos(a - t))) < .28 for t in TRAILS): continue   # the trails come through
            px, py = x0 + R * math.cos(a), R * math.sin(a); rz = a + math.pi / 2
            bed(g, px, py, 2.8, 1.6, rz, h=.7)
            for s in (-1, 1): cyl(g, '#6b4a33', .07, 2.6, (px + s * 1.4 * math.cos(rz), py + s * 1.4 * math.sin(rz), 1.3), v=6)
            box(g, awn[k % 4], (3.2, 2.2, .1), (px, py, 2.65), rz).rotation_euler = (.25, 0, rz)
    lantern_ring(g, x0, 19.5)
def scene_c(g, x0):
    ground(g, x0); cyl(g, GRASS, 18, .14, (x0, 0, .07), v=48); [trail(g, x0, a, 17, 60) for a in TRAILS]
    for k in range(96):   # the low wall, broken where each trail comes in
        a = k / 96 * math.tau
        if any(abs(math.atan2(math.sin(a - t), math.cos(a - t))) < .11 for t in TRAILS): continue
        box(g, STONE, (18.4 * math.tau / 96 + .05, .7, 1.3), (x0 + 18.4 * math.cos(a), 18.4 * math.sin(a), .65), a + math.pi / 2)
    for t in TRAILS:   # an arch at each way in (the fold-mouth's look is unruled: a plain stone arch stands in)
        px, py = x0 + 18.4 * math.cos(t), 18.4 * math.sin(t); rz = t + math.pi / 2
        for s in (-1, 1): box(g, STONE_DK, (.8, .9, 4.2), (px + s * 2.1 * math.cos(rz), py + s * 2.1 * math.sin(rz), 2.1), rz)
        box(g, STONE_DK, (5.2, .9, .8), (px, py, 4.5), rz)
    for R, h in ((13, .35), (8.5, .8)):   # two terraces of beds round the tower
        n = int(R * 0.9)
        for k in range(n):
            a = (k + .5) / n * math.tau
            if any(abs(math.atan2(math.sin(a - t), math.cos(a - t))) < .3 for t in TRAILS): continue
            bed(g, x0 + R * math.cos(a), R * math.sin(a), 3.2, 2.2, a + math.pi / 2, h=h)
    tower(g, x0, 0); counter(g, x0 + 15.2 * math.cos(-1.2), 15.2 * math.sin(-1.2), 2.6, -1.2 + math.pi / 2)
    lantern_ring(g, x0, 20)
SC = (('ref', scene_ref), ('a', scene_a), ('b', scene_b), ('c', scene_c))
for i, (nm, fn) in enumerate(SC):
    COLL[nm] = bpy.data.collections.new(nm); sc.collection.children.link(COLL[nm]); x0 = i * 200; fn(nm, x0); keeper(nm, x0 + 9 * math.cos(-1.2) * 0 + 0, -22)
def cam(loc, look, ortho=None, lens=30):
    c = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); sc.collection.objects.link(c); sc.camera = c
    if ortho: c.data.type = 'ORTHO'; c.data.ortho_scale = ortho
    else: c.data.lens = lens
    c.data.clip_end = 600; c.location = loc; c.rotation_euler = (mathutils.Vector(look) - mathutils.Vector(loc)).to_track_quat('-Z', 'Y').to_euler(); return c
for i, (nm, _) in enumerate(SC):
    for o in COLL: bpy.data.collections[o].hide_render = o != nm
    x0 = i * 200
    sc.render.resolution_x, sc.render.resolution_y = 720, 430
    cam((x0, -34, 9), (x0, 0, 4)); sc.render.filepath = f'{out}/{nm}-game.png'; bpy.ops.render.render(write_still=True)   # the keeper's approach, game camera height
    sc.render.resolution_x, sc.render.resolution_y = 430, 430
    cam((x0, 0, 120), (x0, .001, 0), ortho=48); sc.render.filepath = f'{out}/{nm}-top.png'; bpy.ops.render.render(write_still=True)
