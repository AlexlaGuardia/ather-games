"""M267 s2a look renders: one glb (rigged or not) at the ART's angle (three-quarter from her left front, head on the left of the
frame, a little above) + a side view, the same ortho camera for both forms (true relative size). Rigged: posed at <clip> frame 0.
    /opt/blender/blender -b -P render_cmp.py -- <in.glb> <out prefix> [ortho=2.6] [clip=idle] [views=art,side]"""
import bpy, sys, mathutils
a = sys.argv[sys.argv.index('--') + 1:]; SRC, OUT = a[0], a[1]; ORTHO = float(a[2]) if len(a) > 2 else 2.6; CLIP = a[3] if len(a) > 3 else 'idle'
VIEWS = (a[4] if len(a) > 4 else 'art,side').split(',')
bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=SRC); sc = bpy.context.scene
arm = next((o for o in sc.objects if o.type == 'ARMATURE'), None)
if arm and bpy.data.actions:
    ac = next((x for n, x in bpy.data.actions.items() if n.startswith(CLIP)), bpy.data.actions[0]); arm.animation_data_create(); arm.animation_data.action = ac
    sc.frame_set(int(ac.frame_range[0] + (ac.frame_range[1] - ac.frame_range[0]) * float(a[5]) if len(a) > 5 else ac.frame_range[0]))
sc.render.engine = 'BLENDER_WORKBENCH'; sh = sc.display.shading; sh.light = 'STUDIO'; sh.color_type = 'VERTEX'; sh.show_cavity = True; sh.show_object_outline = True
sh.cavity_type = 'BOTH'; sh.show_shadows = True
sc.render.resolution_x, sc.render.resolution_y = 700, 700; sc.world = bpy.data.worlds.new('w'); sc.world.color = (.98, .93, .84)
cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); sc.collection.objects.link(cam); sc.camera = cam; cam.data.type = 'ORTHO'; cam.data.ortho_scale = ORTHO
# glTF +z forward -> blender -y forward. ART = from her left front: camera at -y (in front) and +x (her left side... mirrored creature)
D = dict(art=(3.0, -2.3, 1.3), side=(5, 0, 0.0), front=(0, -5, .4), top=(0.01, 0, 5))
for v in VIEWS:
    d = D[v]; tz = .55; cam.location = (d[0], d[1] - .05, tz + d[2]); cam.rotation_euler = mathutils.Vector((-d[0], -d[1] - 0, -d[2])).to_track_quat('-Z', 'Y').to_euler()
    sc.render.filepath = f'{OUT}-{v}.png'; bpy.ops.render.render(write_still=True)
print('RENDERED', VIEWS)
