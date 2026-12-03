"""BETA M384 (look only): the Thistledown Fair settled as a carnival inside Lingston, three looks as procedural blockouts
(owned art, Blender workbench). The same layout in all three (plan.py): the midway ring with the SMASH bell at its heart,
troupe stalls round it, the CLASH big top behind-left, the DASH course right, ride 1 (the wheel) + ride 2 (the spinner) in front.
  tools/coord.sh memgate 1200 900 'blender m384' && /opt/blender/blender -b -P tools/art/m384/concept.py -- <out_dir>
Writes <out_dir>/{a,b,c}-game.png (the keeper at the carnival gate, game camera height) + {a,b,c}-top.png.
  A  BIG TOP STRIPES: classic troupe canvas, red/cream stripes, pennant cords; the garden tell = the gold kerb + lamps only
  B  GARDEN FAIR: the fair grown into Benji's garden: stalls are planters under awnings, hedged contest grounds, muted canvas
  C  LANTERN FAIR: Co. gold + ink canvas, mana-cell lanterns strung on cords over the midway, brass ride hubs that glow
Every direction: the gold kerb on each ground's edge + always-lit lanterns = 'this is Lingston, kept' (M383)."""
import bpy, sys, math, mathutils
out = sys.argv[sys.argv.index('--') + 1]
bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene
sc.render.engine = 'BLENDER_WORKBENCH'; sh = sc.display.shading; sh.light = 'STUDIO'; sh.color_type = 'MATERIAL'
sh.show_cavity = True; sh.cavity_type = 'WORLD'; sh.show_shadows = True; sh.shadow_intensity = .4; sh.show_object_outline = True
sc.view_settings.view_transform = 'Standard'; sc.world = bpy.data.worlds.new('w'); sc.world.color = (.74, .80, .86)
MATS, COLL = {}, {}
def hexc(h): h = h.lstrip('#'); return tuple((int(h[i:i + 2], 16) / 255) ** 2.2 for i in (0, 2, 4))
def mat(h):
    if h not in MATS: m = bpy.data.materials.new(h); m.diffuse_color = (*hexc(h), 1); MATS[h] = m
    return MATS[h]
def put(o, col, grp):
    o.data.materials.append(mat(col))
    for c in o.users_collection: c.objects.unlink(o)
    COLL[grp].objects.link(o); return o
def box(g, col, size, loc, rz=0., rx=0.):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc, rotation=(rx, 0, rz)); o = bpy.context.object; o.scale = size; return put(o, col, g)
def cyl(g, col, r, h, loc, v=16, r2=None, rot=(0, 0, 0)):
    if r2 is None: bpy.ops.mesh.primitive_cylinder_add(vertices=v, radius=r, depth=h, location=loc, rotation=rot)
    else: bpy.ops.mesh.primitive_cone_add(vertices=v, radius1=r, radius2=r2, depth=h, location=loc, rotation=rot)
    return put(bpy.context.object, col, g)
def sph(g, col, r, loc): bpy.ops.mesh.primitive_uv_sphere_add(radius=r, location=loc, segments=10, ring_count=6); return put(bpy.context.object, col, g)
def seg(g, col, a, b, w=.06):   # a thin rod from a to b (cords, spokes)
    a, b = mathutils.Vector(a), mathutils.Vector(b); v = b - a
    bpy.ops.mesh.primitive_cylinder_add(vertices=5, radius=w, depth=v.length, location=(a + b) / 2)
    o = bpy.context.object; o.rotation_euler = v.to_track_quat('Z', 'Y').to_euler(); return put(o, col, g)
GOLD, LAMP, INK, MEADOW, PATH, STONE, SOIL, CROP, HEDGE = '#d9b24a', '#ffe08a', '#2a2320', '#9cb86a', '#d6be96', '#b9ad97', '#6b4a33', '#3f8a3a', '#4f7d3a'
STY = {
    'a': dict(c1='#c8553d', c2='#efe6cf', pole='#6b4a33', stall='awning', cords='pennant', hub='#8a5a3a'),
    'b': dict(c1='#7d9a5a', c2='#e8d6a8', pole='#6b4a33', stall='planter', cords=None, hub='#8a5a3a'),
    'c': dict(c1='#d9b24a', c2='#2f2a3a', pole='#3a3040', stall='awning', cords='lantern', hub='#c9963a'),
}
def kerb(g, R, cx=0, cy=0, n=40, lamps=10):
    for k in range(n):
        a = k / n * math.tau; box(g, GOLD, (R * math.tau / n + .1, .3, .16), (cx + R * math.cos(a), cy + R * math.sin(a), .08), a + math.pi / 2)
    for k in range(lamps):
        a = (k + .5) / lamps * math.tau; px, py = cx + (R + .5) * math.cos(a), cy + (R + .5) * math.sin(a)
        cyl(g, INK, .07, 2, (px, py, 1)); sph(g, LAMP, .25, (px, py, 2.15))
def bell(g, s, x, y):   # SMASH: the keeper's spirit swings at a striker pad; the puck climbs a pole to the bell (M233 s1 smash-bell.ts)
    cyl(g, s['hub'], 1.2, .4, (x, y, .2)); box(g, s['c2'], (.5, .5, 8), (x, y, 4.2)); box(g, s['c1'], (.52, .1, 8), (x, y + .26, 4.2))
    for k in range(8): box(g, GOLD if k % 2 else s['c2'], (.6, .14, .08), (x, y + .3, .8 + k), )
    cyl(g, GOLD, .7, .9, (x, y, 8.9), v=16, r2=.25); sph(g, LAMP, .2, (x, y, 9.5)); box(g, INK, (1.6, 1.2, .3), (x, y + 1.3, .25))
def stall(g, s, x, y, rz):
    if s['stall'] == 'planter':
        box(g, STONE, (3, 1.6, .75), (x, y, .38), rz); box(g, SOIL, (2.7, 1.3, .05), (x, y, .78), rz)
        for k in (-1, 0, 1): cyl(g, CROP, .3, .6, (x + k * .9 * math.cos(rz), y + k * .9 * math.sin(rz), 1.1), v=6, r2=0)
    else: box(g, '#8a5a3a', (3, 1.2, 1), (x, y, .5), rz)
    for sx in (-1, 1):
        for sy in (-1, 1):
            cyl(g, s['pole'], .06, 2.6, (x + sx * 1.4 * math.cos(rz) - sy * .7 * math.sin(rz), y + sx * 1.4 * math.sin(rz) + sy * .7 * math.cos(rz), 1.3), v=6)
    for k in range(4):   # striped awning
        off = (k - 1.5) * .8; box(g, s['c1'] if k % 2 == 0 else s['c2'], (.8, 2.2, .08), (x + off * math.cos(rz), y + off * math.sin(rz), 2.7), rz, .22)
def bigtop(g, s, x, y, R=16):
    n = 16
    for k in range(n):   # striped wall
        a = k / n * math.tau; box(g, s['c1'] if k % 2 else s['c2'], (R * math.tau / n + .05, .3, 5), (x + R * math.cos(a), y + R * math.sin(a), 2.5), a + math.pi / 2)
    cyl(g, s['c1'], R + .3, 8, (x, y, 9), v=n, r2=1.2); cyl(g, s['c2'], R + .35, 1.2, (x, y, 5.4), v=n, r2=R * .86)
    cyl(g, s['pole'], .25, 16, (x, y, 8)); sph(g, '#f4f0e6', 1.1, (x, y, 16.6))   # thistledown puff finial
    box(g, INK, (5, .4, 4), (x + R * .0, y - R, 2), 0)
def dash(g, s, x, y):   # 5 lanes; a blocks / gap / climb stand-in per lane
    box(g, '#c8a670', (36, 70, .1), (x, y, .05))
    for k in range(6): box(g, s['c2'], (.2, 70, .14), (x - 18 + k * 7.2, y, .1))
    for k in range(5):
        lx = x - 14.4 + k * 7.2; box(g, s['c1'], (4, 1, 1), (lx, y - 10, .5)); box(g, '#5c7cb0', (5, 4, .2), (lx, y + 8, .1)); box(g, STONE, (5, 2, 2.2), (lx, y + 22, 1.1))
    for sx in (-1, 1): cyl(g, s['pole'], .15, 5, (x + sx * 18, y - 34, 2.5), v=6)
    box(g, s['c1'], (36, .2, 1.2), (x, y - 34, 4.5))
def wheel(g, s, x, y, R=11):   # ride 1: a slow wheel of hanging seats, turned by a mana cell at the hub
    for sx in (-1.6, 1.6):
        seg(g, s['pole'], (x + sx, y - 3, 0), (x + sx * .3, y, R + 1), .18); seg(g, s['pole'], (x + sx, y + 3, 0), (x + sx * .3, y, R + 1), .18)
    cyl(g, s['hub'], 1, 1.6, (x, y, R + 1), v=12, rot=(0, math.pi / 2, 0)); sph(g, '#7fd0e8', .6, (x + .9, y, R + 1))
    for k in range(10):
        a = k / 10 * math.tau; px, pz = y + R * math.cos(a), R + 1 + R * math.sin(a)
        seg(g, s['c2'], (x, y, R + 1), (x, px, pz), .08); box(g, s['c1'] if k % 2 else s['c2'], (1.6, 1.4, 1.1), (x, px, pz - 1.1))
def spinner(g, s, x, y):   # ride 2: bowls on arms round a mana-cell post
    cyl(g, s['hub'], 6, .4, (x, y, .2), v=24); cyl(g, s['pole'], .3, 5, (x, y, 2.5)); sph(g, '#7fd0e8', .7, (x, y, 5.3))
    cyl(g, s['c1'], 6.4, .9, (x, y, 5.6), v=12, r2=.3)
    for k in range(6):
        a = k / 6 * math.tau; px, py = x + 4.5 * math.cos(a), y + 4.5 * math.sin(a); cyl(g, s['c2'] if k % 2 else s['c1'], 1.1, .9, (px, py, .9), v=12, r2=.7)
def cords(g, s, pts, z=5.2):
    for a, b in zip(pts, pts[1:]):
        seg(g, INK, (*a, z), (*b, z), .03)
        for t in (.25, .5, .75):
            p = (a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, z - .3 - .4 * math.sin(t * math.pi))
            if s['cords'] == 'lantern': sph(g, LAMP, .25, p)
            else: cyl(g, s['c1'] if t != .5 else s['c2'], .35, .7, p, v=3, r2=0, rot=(math.pi, 0, 0))
def scene(g, s, x0):
    box(g, MEADOW, (240, 240, .2), (x0, 0, -.1)); cyl(g, PATH, 28, .06, (x0, 0, .03), v=48)   # midway floor (plan: ring 70 x 55; trimmed here)
    kerb(g, 28.3, x0)
    bell(g, s, x0, 0)
    for k in range(12):
        a = (k + .5) / 12 * math.tau
        if math.sin(a) < -.75: continue   # the gate side stays open
        stall(g, s, x0 + 19 * math.cos(a), 19 * math.sin(a), a + math.pi / 2)
    if s['cords']:
        posts = [(x0 + 11 * math.cos(a / 8 * math.tau), 11 * math.sin(a / 8 * math.tau)) for a in range(9)]
        for p in posts[:-1]: cyl(g, s['pole'], .1, 5.4, (*p, 2.7), v=6)
        cords(g, s, posts); cords(g, s, [(x0, 0)] + posts[:-1:2], 7)
    if s['stall'] == 'planter':   # B: the contest grounds hedged like beds
        for k in range(28):
            a = k / 28 * math.tau
            if abs(a - math.pi / 2) < .35: continue
            box(g, HEDGE, (4.2, 1.2, 1.4), (x0 - 56 + 20 * math.cos(a), 8 + 20 * math.sin(a), .7), a + math.pi / 2)
    bigtop(g, s, x0 - 56, 8); kerb(g, 20.5, x0 - 56, 8, 36, 8)
    dash(g, s, x0 + 58, 22)
    wheel(g, s, x0 - 22, 44); spinner(g, s, x0 + 22, 40)
    box(g, GOLD, (10, .8, .6), (x0, -31, 6)); [cyl(g, GOLD, .35, 6, (x0 + sx * 5, -31, 3), v=8) for sx in (-1, 1)]   # the carnival gate off the Green
    [sph(g, LAMP, .35, (x0 + sx * 5, -31, 6.5)) for sx in (-1, 1)]
    cyl(g, '#5b6fa8', .3, 1.2, (x0, -38, .6), v=10); sph(g, '#f0d2b0', .24, (x0, -38, 1.5))   # the keeper
def cam(loc, look, ortho=None, lens=26):
    c = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); sc.collection.objects.link(c); sc.camera = c
    if ortho: c.data.type = 'ORTHO'; c.data.ortho_scale = ortho
    else: c.data.lens = lens
    c.data.clip_end = 800; c.location = loc; c.rotation_euler = (mathutils.Vector(look) - mathutils.Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
NAMES = ('a', 'b', 'c')
for i, nm in enumerate(NAMES):
    COLL[nm] = bpy.data.collections.new(nm); sc.collection.children.link(COLL[nm]); scene(nm, STY[nm], i * 300)
for i, nm in enumerate(NAMES):
    for o in NAMES: bpy.data.collections[o].hide_render = o != nm
    x0 = i * 300
    sc.render.resolution_x, sc.render.resolution_y = 760, 420
    cam((x0 + 6, -40, 13), (x0 - 2, 18, 2), lens=22); sc.render.filepath = f'{out}/{nm}-game.png'; bpy.ops.render.render(write_still=True)
    sc.render.resolution_x, sc.render.resolution_y = 420, 420
    cam((x0, 6, 200), (x0, 6.001, 0), ortho=160); sc.render.filepath = f'{out}/{nm}-top.png'; bpy.ops.render.render(write_still=True)
