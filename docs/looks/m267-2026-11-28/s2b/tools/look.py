"""render an unrigged / rigged glb front-3/4 + side + front in workbench, side-by-side with the art -> one png"""
import bpy, sys, mathutils
a = sys.argv[sys.argv.index('--') + 1:]; SRC, OUT = a[0], a[1]; CLIP = a[2] if len(a) > 2 else 'idle'; T = float(a[3]) if len(a) > 3 else 0
bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=SRC); sc = bpy.context.scene
arm = next((o for o in sc.objects if o.type == 'ARMATURE'), None)
if arm and bpy.data.actions:
    ac = next((x for n, x in bpy.data.actions.items() if n.startswith(CLIP)), bpy.data.actions[0]); arm.animation_data_create(); arm.animation_data.action = ac
    sc.frame_set(int(ac.frame_range[0] + (ac.frame_range[1] - ac.frame_range[0]) * T))
sc.render.engine = 'BLENDER_WORKBENCH'; sh = sc.display.shading; sh.light = 'STUDIO'; sh.color_type = 'VERTEX'; sh.show_cavity = True; sh.show_object_outline = True
sc.render.resolution_x, sc.render.resolution_y = 600, 600; sc.world = bpy.data.worlds.new('w'); sc.world.color = (.98, .93, .84)
cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); sc.collection.objects.link(cam); sc.camera = cam; cam.data.type = 'ORTHO'; cam.data.ortho_scale = 1.9
D = dict(art=(2.0, -4.0, 1.0), side=(5, 0, 0.0), front=(0, -5, .3), back=(-3, 3, 1.5))
for v in ('front', 'art', 'side', 'back'):
    d = D[v]; tz = .65; cam.location = (d[0], d[1], tz + d[2]); cam.rotation_euler = mathutils.Vector((-d[0], -d[1], -d[2])).to_track_quat('-Z', 'Y').to_euler()
    sc.render.filepath = f'{OUT}-{v}.png'; bpy.ops.render.render(write_still=True)
