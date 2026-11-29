"""render_tid.py / render_awake.py's exact scene (workbench, studio, vertex colour, outline, 520x620, world .93/.91/.86, ortho cam on the 'three' offset),
one frame per ortho scale. args: <glb> <outprefix> <clip:t> <view> <cy> <cz|auto> <ortho,ortho,...>"""
import bpy, sys, mathutils
a = sys.argv[sys.argv.index('--') + 1:]; src, out, (clip, t), view, cy, czs, orthos = a[0], a[1], a[2].split(':'), a[3], float(a[4]), a[5], [float(x) for x in a[6].split(',')]
bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=src); sc = bpy.context.scene
arm = next(o for o in sc.objects if o.type == 'ARMATURE'); acts = {x.name: x for x in bpy.data.actions}
sc.render.engine = 'BLENDER_WORKBENCH'; sh = sc.display.shading; sh.light = 'STUDIO'; sh.color_type = 'VERTEX'; sh.show_cavity = False; sh.show_object_outline = True
sc.render.resolution_x, sc.render.resolution_y = 520, 620; sc.render.film_transparent = False; sc.world = bpy.data.worlds.new('w'); sc.world.color = (.93, .91, .86)
cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); sc.collection.objects.link(cam); sc.camera = cam; cam.data.type = 'ORTHO'
ac = acts.get(clip) or next(x for n, x in acts.items() if n.startswith(clip))
arm.animation_data_create(); arm.animation_data.action = ac
for o in sc.objects:
    if o.type == 'MESH' and o.animation_data: o.animation_data.action = None
f0, f1 = ac.frame_range; sc.frame_set(int(round(f0 + (f1 - f0) * float(t))))
if czs == 'auto':
    dg = bpy.context.evaluated_depsgraph_get(); zs = []
    for o in sc.objects:
        if o.type == 'MESH':
            e = o.evaluated_get(dg); m = e.to_mesh(); zs += [(e.matrix_world @ v.co).z for v in m.vertices]; e.to_mesh_clear()
    cz = (min(zs) + max(zs)) / 2
else: cz = float(czs)
d = dict(side=(4, 0, 0), front=(0, -4, 0), three=(3, -3.0, .6), rear=(0, 4, 0))[view]; cx = 0
cam.location = (cx + d[0], cy + d[1], cz + d[2]); look = (cx - cam.location[0], cy - cam.location[1], cz - cam.location[2])
cam.rotation_euler = mathutils.Vector(look).to_track_quat('-Z', 'Y').to_euler()
for s in orthos:
    cam.data.ortho_scale = s; sc.render.filepath = f'{out}-{s:.3f}.png'; bpy.ops.render.render(write_still=True)
print('CZ', cz)
