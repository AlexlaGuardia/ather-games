"""M439 s1: the 12 Meadows filler plans as 3D graybox shots (headless Blender, Workbench). Standalone: nothing in the world.
Input = scripts/m439-meadow-sheet.mts dump (parts.json: per plan [kind, x0, y0, z0, x1, y1, z1] boxes in game metres, y up).
Roofs are LIFTED (not drawn) so the rooms read from above; below-ground rooms show through a hole in the ground plate.

  tools/coord.sh memgate 1200 900 'm439 graybox' && /opt/blender/blender -b -P tools/art/m439/graybox_render.py -- PARTS.json OUTDIR
"""
import bpy, bmesh, sys, json, math
from mathutils import Vector

argv = sys.argv[sys.argv.index('--') + 1:]
SRC, OUT = argv[0], argv[1]
data = json.load(open(SRC))

COL = {
    'floor': (0.80, 0.78, 0.72), 'wall': (0.88, 0.87, 0.84), 'rail': (0.55, 0.70, 0.42), 'stair': (0.45, 0.45, 0.48),
    'rubble': (0.55, 0.47, 0.38), 'ladder': (0.62, 0.42, 0.22), 'column': (0.40, 0.40, 0.42), 'prop': (0.35, 0.33, 0.30),
    'water': (0.35, 0.58, 0.80), 'ground': (0.50, 0.62, 0.40), 'upperwall': (0.86, 0.66, 0.46), 'cellarwall': (0.55, 0.62, 0.75),
}


def lin(c):
    return tuple(x ** 2.2 for x in c) + (1.0,)


mats = {}
for k, c in COL.items():
    m = bpy.data.materials.new(k); m.diffuse_color = lin(c); mats[k] = m


def setup():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    sc.render.engine = 'BLENDER_WORKBENCH'
    sh = sc.display.shading
    sh.light = 'STUDIO'; sh.color_type = 'MATERIAL'; sh.show_shadows = True; sh.shadow_intensity = 0.45
    sh.show_cavity = True; sh.cavity_type = 'WORLD'; sh.show_object_outline = True; sh.object_outline_color = (0.1, 0.1, 0.1)
    sc.display.light_direction = (0.45, -0.35, 0.82)
    sc.render.resolution_x = 900; sc.render.resolution_y = 930
    sc.render.film_transparent = False
    sc.view_settings.view_transform = 'Standard'
    w = bpy.data.worlds.new('w'); sc.world = w; w.color = (0.62, 0.66, 0.58)
    for k, c in COL.items():
        m = bpy.data.materials.new(k); m.diffuse_color = lin(c); mats[k] = m
    return sc


def boxes_obj(name, boxes):
    """boxes: [(matkey, x0, y0, z0, x1, y1, z1)] in game metres -> one mesh (blender: x, -z, y)"""
    me = bpy.data.meshes.new(name); ob = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(ob)
    keys = sorted({b[0] for b in boxes})
    for k in keys: me.materials.append(mats[k])
    bm = bmesh.new()
    for b in boxes:
        k, x0, y0, z0, x1, y1, z1 = b
        X0, X1, Y0, Y1, Z0, Z1 = x0, x1, -z1, -z0, y0, y1
        v = [bm.verts.new(p) for p in [(X0, Y0, Z0), (X1, Y0, Z0), (X1, Y1, Z0), (X0, Y1, Z0), (X0, Y0, Z1), (X1, Y0, Z1), (X1, Y1, Z1), (X0, Y1, Z1)]]
        for f in [(0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)]:
            face = bm.faces.new([v[i] for i in f]); face.material_index = keys.index(k)
    bm.to_mesh(me); bm.free()
    return ob


for plan in data['plans']:
    sc = setup()
    boxes = []
    lo, hi = [1e9, 1e9, 1e9], [-1e9, -1e9, -1e9]
    for p in plan['parts']:
        k, x0, y0, z0, x1, y1, z1 = p
        if k == 'roof':
            continue
        if k in ('wall',):
            k = 'cellarwall' if y0 < -1 else 'upperwall' if y0 > 1 else 'wall'
        boxes.append((k, x0, y0, z0, x1, y1, z1))
        for i, (a, b) in enumerate(((x0, x1), (y0, y1), (z0, z1))):
            lo[i] = min(lo[i], a); hi[i] = max(hi[i], b)
    for g in plan['ground']:
        boxes.append(('ground', g[0], -0.62, g[1], g[2], -0.52, g[3]))
    boxes_obj(plan['id'], boxes)
    # camera: orthographic, from the south-east-ish, 38 deg down, framing the building's box
    cx, cy, cz = (lo[0] + hi[0]) / 2, (max(lo[1], -6) + hi[1]) / 2, (lo[2] + hi[2]) / 2
    tgt = Vector((cx, -cz, cy))
    yaw, pitch = math.radians(-35), math.radians(40)
    d = Vector((math.sin(yaw) * math.cos(pitch), -math.cos(yaw) * math.cos(pitch), math.sin(pitch)))
    cam = bpy.data.cameras.new('c'); cam.type = 'ORTHO'
    span = max(hi[0] - lo[0], hi[2] - lo[2]) * 1.0 + (hi[1] - max(lo[1], -6)) * 0.7 + 6
    cam.ortho_scale = span
    co = bpy.data.objects.new('c', cam); bpy.context.collection.objects.link(co)
    co.location = tgt + d * 120
    co.rotation_euler = (-d).to_track_quat('-Z', 'Y').to_euler()
    cam.clip_end = 400
    sc.camera = co
    sc.render.filepath = f"{OUT}/3d-{plan['id']}.png"
    bpy.ops.render.render(write_still=True)
    print('rendered', plan['id'], len(boxes))
