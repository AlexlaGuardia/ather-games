# blender -b --python render.py -- <outdir> <tag:path.glb> ...
import bpy,sys,os,mathutils
argv=sys.argv[sys.argv.index('--')+1:]; OD=argv[0]
sc=bpy.context.scene; sc.render.engine='BLENDER_WORKBENCH'; sc.display.shading.light='STUDIO'; sc.display.shading.color_type='VERTEX'
sc.render.resolution_x=sc.render.resolution_y=360; sc.render.film_transparent=False
sc.world=bpy.data.worlds.new('w') if not sc.world else sc.world
sc.display.shading.background_type='VIEWPORT' if hasattr(sc.display.shading,'background_type') else None
cam=bpy.data.objects.new('cam',bpy.data.cameras.new('cam')); sc.collection.objects.link(cam); sc.camera=cam; cam.data.type='ORTHO'
for item in argv[1:]:
    tag,path=item.split('=',1)
    for o in list(sc.objects):
        if o!=cam: bpy.data.objects.remove(o,do_unlink=True)
    bpy.ops.import_scene.gltf(filepath=path)
    ms=[o for o in sc.objects if o.type=='MESH']
    pts=[o.matrix_world@mathutils.Vector(c) for o in ms for c in o.bound_box]
    mn=mathutils.Vector([min(p[i] for p in pts) for i in range(3)]); mx=mathutils.Vector([max(p[i] for p in pts) for i in range(3)]); ce=(mn+mx)/2; sz=max(mx-mn)*1.1
    cam.data.ortho_scale=sz*1.15
    for view,loc,rot in (('front',(0,-10,0),(1.5708,0,0)),('side',(10,0,0),(1.5708,0,1.5708)),('three',(7.07,-7.07,3.5),(1.2566,0,0.7854))):
        cam.location=ce+mathutils.Vector(loc); cam.rotation_euler=rot
        sc.render.filepath=os.path.join(OD,f'{tag}-{view}.png'); bpy.ops.render.render(write_still=True)
