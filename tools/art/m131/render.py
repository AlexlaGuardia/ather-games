"""BETA M131 Rootwalker concepts: workbench renders (vertex colours) through Blender's own glTF importer.
  turn:  /opt/blender/blender -b -P render.py -- turn <body.glb> <keeper.glb> <out_prefix>
         four frames (front, three-quarter, side, back) of the body turned on the spot, ortho, the keeper stand-in fixed beside it
  game:  /opt/blender/blender -b -P render.py -- game <out.png> <keeper.glb> <a.glb> <b.glb> ...
         every body in a row on grass with the keeper, from a third-person game camera (~11.5 m back, 5 m up, perspective)"""
import bpy, sys, math, mathutils
a = sys.argv[sys.argv.index('--') + 1:]; mode = a[0]
bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene
sc.render.engine = 'BLENDER_WORKBENCH'; sh = sc.display.shading; sh.light = 'STUDIO'; sh.color_type = 'VERTEX'
sh.show_cavity = True; sh.cavity_type = 'WORLD'; sh.show_shadows = True; sh.shadow_intensity = .35; sh.show_object_outline = True
sc.world = bpy.data.worlds.new('w'); sc.world.color = (.80, .80, .76); sc.render.film_transparent = False
def imp(p, x=0., y=0., yaw=0.):
    before = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=p); new = [o for o in bpy.data.objects if o not in before]
    root = bpy.data.objects.new('root', None); sc.collection.objects.link(root)
    for o in new:
        if o.parent is None: o.parent = root
    root.location = (x, y, 0); root.rotation_euler = (0, 0, yaw); return root
def ground(size, col):
    bpy.ops.mesh.primitive_plane_add(size=size); g = bpy.context.object; m = bpy.data.materials.new('g'); m.diffuse_color = (*col, 1); g.data.materials.append(m)
    me = g.data; attr = me.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT')
    for i in range(len(me.vertices)): attr.data[i].color = (*col, 1)
    me.color_attributes.active_color = attr; me.color_attributes.render_color_index = me.color_attributes.active_color_index
def cam(loc, look, ortho=None, lens=35):
    c = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); sc.collection.objects.link(c); sc.camera = c
    if ortho: c.data.type = 'ORTHO'; c.data.ortho_scale = ortho
    else: c.data.lens = lens
    c.location = loc; c.rotation_euler = (mathutils.Vector(look) - mathutils.Vector(loc)).to_track_quat('-Z', 'Y').to_euler(); return c
# glTF +z (its front) -> blender -y; so a camera at -y looks at its front
if mode == 'turn':
    body, kp, pre = a[1], a[2], a[3]
    sc.render.resolution_x, sc.render.resolution_y = 560, 520
    ground(12, (.62, .60, .52)); imp(kp, 1.55, 0, 0); r = imp(body)
    osz = float(a[4]) if len(a) > 4 else 4.4; cam((0, -9, 2.6), (.55, 0, 1.0), ortho=osz)
    for i, (nm, yaw) in enumerate((('front', 0), ('three', -math.pi / 4), ('side', -math.pi / 2), ('back', math.pi))):
        r.rotation_euler = (0, 0, yaw); sc.render.filepath = f'{pre}-{nm}.png'; bpy.ops.render.render(write_still=True)
else:
    out, kp, bodies = a[1], a[2], a[3:]
    sc.render.resolution_x, sc.render.resolution_y = 1600, 700
    ground(60, (.36, .42, .26)); xs = [(-len(bodies) / 2 + i + .5) * 2.6 for i in range(len(bodies))]
    for x, b in zip(xs, bodies): imp(b, x, 0, -.5)
    imp(kp, (xs[0] + xs[1]) / 2, -1.6, -.3)
    cam((0, -11.5, 5.0), (0, 0, .7), lens=26)
    sc.render.filepath = out; bpy.ops.render.render(write_still=True)
print('RENDERED')
