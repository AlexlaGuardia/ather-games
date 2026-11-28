"""M267 sheet renders (render_lum.py's camera, extended): every glb in one Blender job, the SAME ortho camera for all (true relative size),
each model stood on the floor (lowest point z = 0) and centred front-to-back. A rigged glb (the live four) is posed at its idle clip, frame 0.
    /opt/blender/blender -b -P render_dino.py -- <out dir> <ortho> <name=path.glb> ...      writes <name>-three.png + <name>-side.png"""
import bpy, sys, mathutils
a = sys.argv[sys.argv.index('--') + 1:]; OUT, ORTHO, jobs = a[0], float(a[1]), [j.split('=', 1) for j in a[2:]]
for name, src in jobs:
    bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=src); sc = bpy.context.scene
    arm = next((o for o in sc.objects if o.type == 'ARMATURE'), None)
    if arm and bpy.data.actions:
        ac = next((x for n, x in bpy.data.actions.items() if n.startswith('idle')), bpy.data.actions[0]); arm.animation_data_create(); arm.animation_data.action = ac
        for o in sc.objects:
            if o.type == 'MESH' and o.animation_data: o.animation_data.action = None
        sc.frame_set(int(ac.frame_range[0]))
    dg = bpy.context.evaluated_depsgraph_get(); lo, hi = [1e9] * 3, [-1e9] * 3
    for o in sc.objects:
        if o.type != 'MESH': continue
        e = o.evaluated_get(dg); m = e.to_mesh()
        for v in m.vertices:
            w = e.matrix_world @ v.co; lo = [min(lo[i], w[i]) for i in range(3)]; hi = [max(hi[i], w[i]) for i in range(3)]
        e.to_mesh_clear()
    shift = mathutils.Vector((-(lo[0] + hi[0]) / 2, -(lo[1] + hi[1]) / 2, 0 if arm else -lo[2]))   # a rigged glb already stands on z = 0 (its lie-pose motif parts dip below)
    for o in sc.objects:
        if o.parent is None: o.location += shift
    print(name, 'size (x, len, h)', [round(hi[i] - lo[i], 3) for i in range(3)])
    sc.render.engine = 'BLENDER_WORKBENCH'; sh = sc.display.shading; sh.light = 'STUDIO'; sh.color_type = 'VERTEX'; sh.show_cavity = True; sh.show_object_outline = True
    sc.render.resolution_x, sc.render.resolution_y = 640, 500; sc.world = bpy.data.worlds.new('w'); sc.world.color = (.93, .91, .86)
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); sc.collection.objects.link(cam); sc.camera = cam; cam.data.type = 'ORTHO'; cam.data.ortho_scale = ORTHO
    for view, d in (('three', (3.2, -3.0, 1.1)), ('side', (5, 0, 0))):
        tz = ORTHO * 500 / 640 * .42; cam.location = (d[0], d[1], tz + d[2]); cam.rotation_euler = mathutils.Vector((-d[0], -d[1], -d[2])).to_track_quat('-Z', 'Y').to_euler()
        sc.render.filepath = f'{OUT}/{name}-{view}.png'; bpy.ops.render.render(write_still=True)
print('RENDERED', len(jobs))
