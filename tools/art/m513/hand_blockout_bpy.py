"""M513 s1: keeper HAND concept renders (headless Blender 4.2, Cycles CPU + Freestyle ink). Built to Alex's rig plan, so the
digit count is exact (flux-kontext-pro repaints kept turning the fused flipper back into two fingers, see hand_concepts.py):
thumb 2 joints, index + middle separate (2 joints each), ring + pinky fused as ONE 'flipper' (2 joints). Right hand, the
glove's seat (gem) on the back. Six cells, 3x2: rest/open, gun grip, point, peace, thumbs up, first-person (back of hand on a grip).
  /opt/blender/blender -b -P hand_blockout_bpy.py -- <out.png> <style>      style: grey (kontext input) | A | B | C | D
    A puffy toon glove · B stitched leather mitt (today's cuff + cord colours) · C carved wood toy · D chunky clay"""
import bpy, sys, math
from mathutils import Vector

ARGS = sys.argv[sys.argv.index('--') + 1:]; OUT = ARGS[0]; ST = ARGS[1] if len(ARGS) > 1 else 'grey'
bpy.ops.wm.read_factory_settings(use_empty=True)
S = bpy.context.scene
R = math.radians


def hexc(h):
    return tuple(((int(h[i:i + 2], 16) / 255) ** 2.2) for i in (1, 3, 5))


def mat(name, h, emit=0.0, rough=0.85, bump=0.0, sheen=0.0):
    m = bpy.data.materials.new(name); m.use_nodes = True
    nt = m.node_tree; b = nt.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*hexc(h), 1); b.inputs['Roughness'].default_value = rough
    if sheen:
        b.inputs['Sheen Weight'].default_value = sheen
    if emit:
        b.inputs['Emission Color'].default_value = (*hexc(h), 1); b.inputs['Emission Strength'].default_value = emit
    if bump:   # fingertip-smoothed clay / wood grain: a noise bump
        n = nt.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = 18 if ST == 'D' else 3
        if ST == 'C':
            n.inputs['Detail'].default_value = 8; mp = nt.nodes.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (1, 1, 14)
            tc = nt.nodes.new('ShaderNodeTexCoord'); nt.links.new(tc.outputs['Object'], mp.inputs['Vector']); nt.links.new(mp.outputs['Vector'], n.inputs['Vector'])
        bp = nt.nodes.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = bump
        nt.links.new(n.outputs['Fac'], bp.inputs['Height']); nt.links.new(bp.outputs['Normal'], b.inputs['Normal'])
    return m


# per-style knobs: finger radius x, joint/tip bulge x, length x, thumb x, palm (w, thick, h), bevel (width, segs), cylinder sides
K = dict(
    grey=dict(col='#a49d92', rough=0.85, r=1.0, knuckle=1.0, tip=1.0, L=1.0, th=1.0, palm=(1.0, 0.42, 0.95), bev=(0.17, 6), sides=20),
    A=dict(col='#6e4a2c', rough=0.95, sheen=0.6, r=1.18, knuckle=1.0, tip=1.22, L=0.95, th=1.1, palm=(1.05, 0.5, 0.95), bev=(0.42, 8), sides=24),
    B=dict(col='#6e4a2c', rough=0.5, r=1.08, knuckle=1.04, tip=1.05, L=1.0, th=1.05, palm=(1.02, 0.46, 0.98), bev=(0.3, 6), sides=20),
    C=dict(col='#8a5a32', rough=0.7, bump=0.25, r=1.1, knuckle=1.0, tip=1.0, L=1.0, th=1.05, palm=(1.0, 0.44, 0.95), bev=(0.09, 1), sides=6),
    D=dict(col='#6e4a2c', rough=1.0, bump=0.12, r=1.32, knuckle=0.96, tip=0.84, L=0.82, th=1.45, palm=(1.06, 0.58, 0.9), bev=(0.45, 8), sides=24),
)[ST]
GLOVE = mat('glove', K['col'], rough=K['rough'], bump=K.get('bump', 0), sheen=K.get('sheen', 0))
GEM = mat('gem', '#7fb6d9', emit=1.5, rough=0.2)
STEEL = mat('handle', '#8a8a86')
CUFF, CORD, STITCH = mat('cuff', '#b9a582'), mat('cord', '#7a5a35'), mat('stitch', '#e0cfa6', rough=0.6)   # today's C.cuff / C.cord
PEG = mat('peg', '#4a2e18')
FLAT = ST == 'C'


GROUP = []   # the glove parts of the digit being built: fused into one smooth piece (fuse) so a digit reads as one shape


def link(o, parent=None, m=None):
    if m:
        o.data.materials.append(m)
        if m is GLOVE:
            GROUP.append(o)
    if parent:
        o.parent = parent
    return o


def empty(name, parent, loc, rot=(0, 0, 0)):
    e = bpy.data.objects.new(name, None); S.collection.objects.link(e)
    e.parent = parent; e.location = loc; e.rotation_euler = tuple(R(a) for a in rot)
    return e


def sphere(parent, r, loc, sx=1.0, m=None):
    n = K['sides']
    bpy.ops.mesh.primitive_uv_sphere_add(radius=r, segments=n, ring_count=max(4, n // 2), location=loc)
    s = link(bpy.context.object, parent, m or GLOVE); s.scale.x = sx
    return s


def seg(parent, r, L, sx=1.0, tip=False):
    """a finger segment along the joint's local +Z: a capsule (cylinder + 2 spheres), x-scaled for the flipper"""
    bpy.ops.mesh.primitive_cylinder_add(radius=r, depth=L, vertices=K['sides'], location=(0, 0, L / 2))
    link(bpy.context.object, parent, GLOVE).scale.x = sx
    sphere(parent, r * K['knuckle'], (0, 0, 0), sx)
    sphere(parent, r * (K['tip'] if tip else K['knuckle']), (0, 0, L), sx)
    if ST == 'B':   # a stitched seam ring round each segment
        bpy.ops.mesh.primitive_torus_add(major_radius=r * 1.0, minor_radius=0.012, location=(0, 0, L * 0.5))
        link(bpy.context.object, parent, STITCH).scale.x = sx
    if ST == 'C':   # a carved peg through the joint
        bpy.ops.mesh.primitive_cylinder_add(radius=r * 0.35, depth=r * 2.3 * sx, vertices=6, location=(0, 0, 0), rotation=(0, R(90), 0))
        link(bpy.context.object, parent, PEG)


def fuse():
    """join the digit's capsules and voxel-remesh them into one sculpted piece (each digit stays its own piece, so index and
    middle never melt together); C is decimated to knife-cut facets, the rest smoothed"""
    if ST == 'grey' or not GROUP:
        GROUP.clear(); return
    bpy.ops.object.select_all(action='DESELECT')
    for o in GROUP:
        o.select_set(True)
    bpy.context.view_layer.objects.active = GROUP[0]
    bpy.ops.object.join()
    o = bpy.context.object
    rm = o.modifiers.new('rm', 'REMESH'); rm.mode = 'VOXEL'; rm.voxel_size = 0.045 if FLAT else 0.022
    if FLAT:
        d = o.modifiers.new('dc', 'DECIMATE'); d.ratio = 0.05
    else:
        sm = o.modifiers.new('sm', 'SMOOTH'); sm.factor = 0.9; sm.iterations = 8
    GROUP.clear()


def finger(root, x, z, r, L1, L2, curl1, curl2, spread=0, sx=1.0):
    GROUP.clear()
    r *= K['r']; L1 *= K['L']; L2 *= K['L']
    j1 = empty('j1', root, (x, 0, z), (curl1, spread, 0))
    seg(j1, r, L1, sx)
    j2 = empty('j2', j1, (0, 0, L1), (curl2, 0, 0))
    seg(j2, r * 0.95, L2, sx, tip=True)
    fuse()


def hand(origin, pose, show_rot, grip=False, outer=None):
    o = empty('view', None, origin, outer) if outer else None
    root = empty('hand', o, (0, 0, 0) if o else origin, show_rot)
    pw, pt, ph = K['palm']
    # palm: a rounded slab, palm faces -Y, fingers point +Z, thumb at +X
    bpy.ops.mesh.primitive_cube_add(size=1, location=(0, 0, 0))
    p = link(bpy.context.object, root, GLOVE); p.scale = (pw, pt, ph); GROUP.clear()
    bv = p.modifiers.new('bv', 'BEVEL'); bv.width = K['bev'][0]; bv.segments = K['bev'][1]
    # the glove's seat: the gem on the back of the hand (+Y)
    bpy.ops.mesh.primitive_ico_sphere_add(radius=0.12, subdivisions=1, location=(0, pt / 2 + 0.02, 0.05))
    link(bpy.context.object, root, GEM).scale.y = 0.6
    if ST == 'B':   # today's cord-whipped cuff, a short rolled band at the palm's base
        bpy.ops.mesh.primitive_cylinder_add(radius=0.5, depth=0.2, vertices=32, location=(0, 0, -ph / 2 - 0.02))
        cf = link(bpy.context.object, root, CUFF); cf.scale = (pw * 1.04, pt * 1.15, 1)
        for zz in (-0.05, 0.05):
            bpy.ops.mesh.primitive_torus_add(major_radius=0.5, minor_radius=0.03, location=(0, 0, -ph / 2 - 0.02 + zz))
            t = link(bpy.context.object, root, CORD); t.scale = (pw * 1.06, pt * 1.22, 1)
    c = pose
    finger(root, 0.27, 0.42, 0.13, 0.36, 0.30, *c['index'])
    finger(root, 0.0, 0.45, 0.135, 0.40, 0.32, *c['middle'])
    finger(root, -0.33, 0.40, 0.13, 0.30, 0.25, *c['flipper'], sx=1.75)
    th = K['th']; GROUP.clear()
    t1 = empty('t1', root, (0.42 * pw, -0.06, -0.12), c['thumb'][0])
    seg(t1, 0.13 * th, 0.30 * (1 if th < 1.3 else 0.85))
    t2 = empty('t2', t1, (0, 0, 0.30 * (1 if th < 1.3 else 0.85)), (c['thumb'][1], 0, 0))
    seg(t2, 0.12 * th, 0.26 * (1 if th < 1.3 else 0.85), tip=True)
    fuse()
    if grip:   # a plain handle inside the curled fingers
        bpy.ops.mesh.primitive_cylinder_add(radius=0.15, depth=1.4, vertices=24, location=(-0.05, -0.27 - 0.05 * (K['r'] - 1) * 3, 0.30), rotation=(0, R(90), 0))
        link(bpy.context.object, root, STEEL)
        # a plain blaster block off the handle's top (index side), along the fingers' line: only so the grip reads as a gun
        bpy.ops.mesh.primitive_cube_add(size=1, location=(0.68, -0.27, 0.62))
        b = link(bpy.context.object, root, STEEL); b.scale = (0.26, 0.3, 1.25)
        bb = b.modifiers.new('bv', 'BEVEL'); bb.width = 0.06; bb.segments = 3
    return root


#           index (c1,c2,spread)  middle            flipper          thumb ((root euler), tip curl)
POSES = {
    'rest':   dict(index=(8, 6, 7), middle=(6, 6, 0), flipper=(10, 8, -8), thumb=((5, 55, 0), 8)),
    'grip':   dict(index=(55, 50, 0), middle=(95, 100, 0), flipper=(95, 100, 0), thumb=((35, -35, 0), 25)),
    'point':  dict(index=(0, 0, 0), middle=(92, 105, 0), flipper=(92, 105, 0), thumb=((40, -60, 0), 20)),
    'peace':  dict(index=(0, 0, 13), middle=(0, 0, -13), flipper=(92, 105, 0), thumb=((45, -70, 0), 15)),
    'thumbs': dict(index=(92, 105, 0), middle=(92, 105, 0), flipper=(92, 105, 0), thumb=((0, 82, 0), 0)),
}
ONLY = ARGS[2] if len(ARGS) > 2 else None   # 'rest' = one big rest hand (the body-scale paste)
dx, dz = 3.0, 3.1
if ONLY == 'rest':
    hand((0, 0, 0), POSES['rest'], (0, 0, 18))
else:
    hand((-dx, 0, dz / 2), POSES['rest'], (0, 0, 18))
    hand((0, 0, dz / 2), POSES['grip'], (0, -90, 180), grip=True)
    hand((dx, 0, dz / 2), POSES['point'], (0, 80, -25))
    hand((-dx, 0, -dz / 2), POSES['peace'], (0, 0, -12))
    hand((0, 0, -dz / 2), POSES['thumbs'], (0, -90, 25))
    hand((dx, 0, -dz / 2), POSES['grip'], (0, -90, 180), grip=True, outer=(25, 0, 65))

for o in S.objects:
    if o.type == 'MESH':
        for f in o.data.polygons:
            f.use_smooth = not FLAT

# camera: orthographic, from -Y
bpy.ops.object.camera_add(location=(0, -20, 0.2), rotation=(R(90), 0, 0))
cam = bpy.context.object; cam.data.type = 'ORTHO'; cam.data.ortho_scale = 3.0 if ONLY else 8.2; S.camera = cam
bpy.ops.object.light_add(type='SUN', rotation=(R(50), R(-25), R(-35)))
bpy.context.object.data.energy = 3.2
w = bpy.data.worlds.new('w'); S.world = w; w.use_nodes = True
w.node_tree.nodes['Background'].inputs['Color'].default_value = (*hexc('#efe3cc'), 1)
w.node_tree.nodes['Background'].inputs['Strength'].default_value = 0.9
S.render.engine = 'CYCLES'; S.cycles.device = 'CPU'; S.cycles.samples = 32; S.cycles.use_denoising = False
S.render.resolution_x, S.render.resolution_y = (768, 768) if ONLY else (1536, 1024)
S.render.film_transparent = bool(ONLY)
S.view_settings.view_transform = 'Standard'
S.render.use_freestyle = True; S.render.line_thickness_mode = 'ABSOLUTE'; S.render.line_thickness = 2.6
ls = S.view_layers[0].freestyle_settings.linesets[0]
ls.select_by_visibility = True; ls.select_silhouette = True; ls.select_border = True; ls.select_crease = FLAT
ls.linestyle = ls.linestyle or bpy.data.linestyles.new('ink')
ls.linestyle.color = (0.08, 0.05, 0.03)
S.render.filepath = OUT
bpy.ops.render.render(write_still=True)
