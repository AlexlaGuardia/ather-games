"""M362 s2: the PACK panel kit off direction A ("Carved Hearth pushed all the way"), PRE-RENDERED to 2D (picaso approach):
headless Blender models -> light -> Cycles render -> PNG. Never live 3D in menus. Commercial-safe: Blender only, no image model.

  tools/coord.sh memgate 1200 900 'sculpt m362 kit' && /opt/blender/blender -b -P tools/art/m362/kit_render.py -- OUTDIR PART [STATE]
  PART = frame | plaque | slot (STATE empty|hover|selected) | icon (STATE shard|dinloid|glaze|note)

frame : 1024x1024, transparent outside; carved oak boards + chunky corner blocks with iron rivets around an aged parchment
        window. Sliced into a 9-slice by kit_compose.py (corners 144 px at 1024).
slot  : 160x160 shallow well pressed into the parchment with an inked rim; hover = warm rim, selected = ember-orange rim.
icon  : 256x256 small object with an ink (Freestyle) outline, crystals lit from within (the LIGHT LAW).
"""
import bpy, bmesh, sys, math, random
from mathutils import Vector

argv = sys.argv[sys.argv.index('--') + 1:]
OUT, PART = argv[0], argv[1]
STATE = argv[2] if len(argv) > 2 else ''
random.seed(362)

bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
sc.render.engine = 'CYCLES'
sc.cycles.device = 'CPU'
sc.cycles.samples = 48
sc.cycles.use_denoising = True
sc.render.film_transparent = True
sc.view_settings.view_transform = 'Standard'
sc.view_settings.look = 'None'
sc.render.image_settings.file_format = 'PNG'
sc.render.image_settings.color_mode = 'RGBA'
world = bpy.data.worlds.new('w'); sc.world = world
world.use_nodes = True
world.node_tree.nodes['Background'].inputs[0].default_value = (0.55, 0.5, 0.45, 1)
world.node_tree.nodes['Background'].inputs[1].default_value = 0.55


def hexc(h, a=1.0):
    h = h.lstrip('#'); r, g, b = (int(h[i:i + 2], 16) / 255 for i in (0, 2, 4))
    lin = lambda c: c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4
    return (lin(r), lin(g), lin(b), a)


def mat(name):
    m = bpy.data.materials.new(name); m.use_nodes = True
    nt = m.node_tree; return m, nt, nt.nodes, nt.links, nt.nodes['Principled BSDF']


def node(nodes, t, **kw):
    n = nodes.new(t)
    for k, v in kw.items():
        setattr(n, k, v)
    return n


def ramp(nodes, stops):
    r = nodes.new('ShaderNodeValToRGB'); el = r.color_ramp.elements
    el[0].position, el[0].color = stops[0][0], hexc(stops[0][1])
    el[1].position, el[1].color = stops[-1][0], hexc(stops[-1][1])
    for p, c in stops[1:-1]:
        e = el.new(p); e.color = hexc(c)
    return r


def wood_mat(name, light='#b47a42', dark='#5e3a1b', scale=(1.0, 7.0, 7.0), vertical=False):
    """oak: grain bands along local X, knife-gouge bump (voronoi) + fibre bump"""
    m, nt, N, L, bsdf = mat(name)
    if vertical:
        scale = (scale[1], scale[0], scale[2])
    tc = N.new('ShaderNodeTexCoord'); mp = N.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = scale
    L.new(tc.outputs['Object'], mp.inputs[0])
    wave = node(N, 'ShaderNodeTexWave', wave_type='BANDS', bands_direction='X' if vertical else 'Y')
    wave.inputs['Scale'].default_value = 3.0; wave.inputs['Distortion'].default_value = 7.0
    wave.inputs['Detail'].default_value = 4.0; wave.inputs['Detail Scale'].default_value = 1.6
    L.new(mp.outputs[0], wave.inputs[0])
    nz = N.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = 9.0; nz.inputs['Detail'].default_value = 8
    L.new(mp.outputs[0], nz.inputs[0])
    mix = N.new('ShaderNodeMath'); mix.operation = 'MULTIPLY_ADD'; mix.inputs[1].default_value = 0.75
    L.new(wave.outputs['Fac'], mix.inputs[0]); L.new(nz.outputs['Fac'], mix.inputs[2])
    mid = '#' + ''.join(f'{(int(light[i:i+2],16)+int(dark[i:i+2],16))//2:02x}' for i in (1, 3, 5))
    cr = ramp(N, [(0.15, dark), (0.55, mid), (0.95, light)])
    L.new(mix.outputs[0], cr.inputs[0]); L.new(cr.outputs[0], bsdf.inputs['Base Color'])
    bsdf.inputs['Roughness'].default_value = 0.72
    # gouges: stretched voronoi cells read as knife cuts
    vtc = N.new('ShaderNodeMapping'); vtc.inputs['Scale'].default_value = (0.5, 2.5, 2) if not vertical else (2.5, 0.5, 2)
    L.new(tc.outputs['Object'], vtc.inputs[0])
    vor = node(N, 'ShaderNodeTexVoronoi', feature='DISTANCE_TO_EDGE'); vor.inputs['Scale'].default_value = 1.6
    L.new(vtc.outputs[0], vor.inputs[0])
    gm = ramp(N, [(0.0, '#000000'), (0.018, '#ffffff')])
    L.new(vor.outputs['Distance'], gm.inputs[0])
    b1 = N.new('ShaderNodeBump'); b1.inputs['Strength'].default_value = 0.7; b1.inputs['Distance'].default_value = 0.02
    L.new(gm.outputs[0], b1.inputs['Height'])
    b2 = N.new('ShaderNodeBump'); b2.inputs['Strength'].default_value = 0.35
    L.new(wave.outputs['Fac'], b2.inputs['Height']); L.new(b1.outputs[0], b2.inputs['Normal'])
    L.new(b2.outputs[0], bsdf.inputs['Normal'])
    return m


def parchment_mat(name, vignette_box=None):
    """aged paper: two-tone mottling, faint stains, fibre bump; vignette_box=(half, width) burns the edge near the frame"""
    m, nt, N, L, bsdf = mat(name)
    tc = N.new('ShaderNodeTexCoord')
    nz = N.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = 3.0; nz.inputs['Detail'].default_value = 6
    nz.inputs['Roughness'].default_value = 0.6
    L.new(tc.outputs['Object'], nz.inputs[0])
    cr = ramp(N, [(0.35, '#e2c48e'), (0.5, '#ecd5a6'), (0.68, '#f3e2bd')])
    L.new(nz.outputs['Fac'], cr.inputs[0])
    st = N.new('ShaderNodeTexNoise'); st.inputs['Scale'].default_value = 1.4; st.inputs['Detail'].default_value = 3
    L.new(tc.outputs['Object'], st.inputs[0])
    sr = ramp(N, [(0.62, '#ffffff'), (0.7, '#e9cfa0')])
    L.new(st.outputs['Fac'], sr.inputs[0])
    mul = node(N, 'ShaderNodeMix', data_type='RGBA', blend_type='MULTIPLY'); mul.inputs['Factor'].default_value = 1.0
    L.new(cr.outputs[0], mul.inputs[6]); L.new(sr.outputs[0], mul.inputs[7])
    col = mul.outputs[2]
    if vignette_box:
        half, w = vignette_box
        sep = N.new('ShaderNodeSeparateXYZ'); L.new(tc.outputs['Object'], sep.inputs[0])
        ax = node(N, 'ShaderNodeMath', operation='ABSOLUTE'); L.new(sep.outputs[0], ax.inputs[0])
        ay = node(N, 'ShaderNodeMath', operation='ABSOLUTE'); L.new(sep.outputs[1], ay.inputs[0])
        mx = node(N, 'ShaderNodeMath', operation='MAXIMUM'); L.new(ax.outputs[0], mx.inputs[0]); L.new(ay.outputs[0], mx.inputs[1])
        mr = node(N, 'ShaderNodeMapRange'); mr.inputs['From Min'].default_value = half - w; mr.inputs['From Max'].default_value = half
        L.new(mx.outputs[0], mr.inputs['Value'])
        burn = node(N, 'ShaderNodeMix', data_type='RGBA', blend_type='MULTIPLY')
        burn.inputs[7].default_value = hexc('#b98a52')
        L.new(mr.outputs[0], burn.inputs['Factor']); L.new(col, burn.inputs[6]); col = burn.outputs[2]
    L.new(col, bsdf.inputs['Base Color'])
    bsdf.inputs['Roughness'].default_value = 0.9
    fib = N.new('ShaderNodeTexNoise'); fib.inputs['Scale'].default_value = 90; fib.inputs['Detail'].default_value = 4
    L.new(tc.outputs['Object'], fib.inputs[0])
    bp = N.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = 0.12
    L.new(fib.outputs['Fac'], bp.inputs['Height']); L.new(bp.outputs[0], bsdf.inputs['Normal'])
    return m, nt


def iron_mat():
    m, nt, N, L, bsdf = mat('iron')
    bsdf.inputs['Base Color'].default_value = hexc('#3a2e26'); bsdf.inputs['Metallic'].default_value = 0.8
    bsdf.inputs['Roughness'].default_value = 0.45
    return m


def box(name, size, loc, material, bevel=0.012, segs=3, wobble=0.0, subdiv=0):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc)
    o = bpy.context.object; o.name = name; o.scale = size
    bpy.ops.object.transform_apply(scale=True)
    if subdiv:
        bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.subdivide(number_cuts=subdiv); bpy.ops.object.mode_set(mode='OBJECT')
    if wobble:
        tex = bpy.data.textures.new(name + 'n', 'CLOUDS'); tex.noise_scale = 0.25
        d = o.modifiers.new('wob', 'DISPLACE'); d.texture = tex; d.strength = wobble; d.mid_level = 0.5
    bv = o.modifiers.new('bv', 'BEVEL'); bv.width = bevel; bv.segments = segs; bv.limit_method = 'ANGLE'
    o.data.materials.append(material)
    return o


def rivet(loc, r, iron):
    bpy.ops.mesh.primitive_uv_sphere_add(radius=r, location=loc, segments=24, ring_count=12)
    o = bpy.context.object; o.scale = (1, 1, 0.45); o.data.materials.append(iron)
    bpy.ops.object.shade_smooth()
    bpy.ops.mesh.primitive_torus_add(major_radius=r * 1.05, minor_radius=r * 0.22, location=(loc[0], loc[1], loc[2] - r * 0.1))
    t = bpy.context.object; t.data.materials.append(iron); bpy.ops.object.shade_smooth()


def ortho_cam(scale, loc=(0, 0, 5), rot=(0, 0, 0)):
    cd = bpy.data.cameras.new('cam'); cd.type = 'ORTHO'; cd.ortho_scale = scale
    c = bpy.data.objects.new('cam', cd); sc.collection.objects.link(c); c.location = loc; c.rotation_euler = rot
    sc.camera = c
    return c


def sun(rot, strength, color='#fff1dc', angle=8):
    ld = bpy.data.lights.new('sun', 'SUN'); ld.energy = strength; ld.color = hexc(color)[:3]; ld.angle = math.radians(angle)
    o = bpy.data.objects.new('sun', ld); sc.collection.objects.link(o); o.rotation_euler = [math.radians(a) for a in rot]


def render(path, w, h):
    sc.render.resolution_x, sc.render.resolution_y = w, h
    sc.render.resolution_percentage = 100
    sc.render.filepath = path
    bpy.ops.render.render(write_still=True)


if PART == 'frame':
    # canvas 2.0 BU = 1024 px. outer frame edge at +-0.96, boards 0.15 wide, corner blocks 0.24, parchment under all of it.
    O, W, C = 0.96, 0.15, 0.24
    oak = wood_mat('oak'); oakv = wood_mat('oakv', vertical=True)
    oakc = wood_mat('oakc', light='#8a552a', dark='#3c220f', scale=(4, 4, 4))
    iron = iron_mat()
    pm, _ = parchment_mat('parch', vignette_box=(O - W, 0.05))
    bpy.ops.mesh.primitive_plane_add(size=2 * (O - 0.02), location=(0, 0, 0)); bpy.context.object.data.materials.append(pm)
    L_ = 2 * O - 2 * C + 0.06
    box('top', (L_, W, 0.08), (0, O - W / 2, 0.04), oak, subdiv=12, wobble=0.012)
    box('bot', (L_, W, 0.08), (0, -O + W / 2, 0.04), oak, subdiv=12, wobble=0.012)
    for sx in (-1, 1):
        box('side', (W, L_, 0.08), (sx * (O - W / 2), 0, 0.04), oakv, subdiv=12, wobble=0.012)
    # inner bead: a thin dark lip where wood meets paper
    for (sz, loc) in [((L_, 0.018, 0.03), (0, O - W - 0.004, 0.015)), ((L_, 0.018, 0.03), (0, -O + W + 0.004, 0.015)),
                      ((0.018, L_, 0.03), (O - W - 0.004, 0, 0.015)), ((0.018, L_, 0.03), (-O + W + 0.004, 0, 0.015))]:
        box('bead', sz, loc, oakc, bevel=0.006, segs=2)
    for sx in (-1, 1):
        for sy in (-1, 1):
            cx, cy = sx * (O - C / 2), sy * (O - C / 2)
            box('corner', (C, C, 0.13), (cx, cy, 0.065), oakc, bevel=0.034, subdiv=6, wobble=0.016)
            # leaf notch: two small diagonal cuts toward the inner corner
            rivet((cx, cy, 0.135), 0.036, iron)
    ortho_cam(2.0)
    sun((38, -28, 0), 3.2)
    sun((60, 40, 180), 0.6, '#d8e0ff')
    render(f'{OUT}/frame.png', 1024, 1024)

elif PART == 'plaque':
    oak = wood_mat('oakp', light='#a8733d', dark='#5c3719', scale=(1.5, 9, 9)); iron = iron_mat()
    box('plaque', (1.0, 0.3, 0.08), (0, 0, 0.04), oak, bevel=0.03, subdiv=10, wobble=0.012)
    for sx in (-1, 1):
        rivet((sx * 0.42, 0, 0.085), 0.03, iron)
    ortho_cam(1.1)
    sun((38, -28, 0), 3.2); sun((60, 40, 180), 0.6, '#d8e0ff')
    sc.render.resolution_y = 1
    render(f'{OUT}/plaque.png', 560, 168)

elif PART == 'slot':
    # canvas 1.0 BU = 160 px. well 0.76 side, 0.05 deep, rounded, pressed into a paper slab.
    pm, pnt = parchment_mat('parch')
    # pressed well = a dense paper plane displaced by a rounded-square height map (soft cove walls, like a press into paper)
    import numpy as np
    RES, EXT = 512, 1.2
    u = (np.arange(RES) + 0.5) / RES * EXT - EXT / 2
    X, Y = np.meshgrid(u, u)
    half, rad, soft = 0.38, 0.1, 0.035
    qx, qy = np.maximum(np.abs(X) - (half - rad), 0), np.maximum(np.abs(Y) - (half - rad), 0)
    sd = np.sqrt(qx ** 2 + qy ** 2) - rad + np.minimum(np.maximum(np.abs(X) - (half - rad), np.abs(Y) - (half - rad)), 0)
    t = np.clip(0.5 - sd / soft, 0, 1); t = t * t * (3 - 2 * t)
    img = bpy.data.images.new('well', RES, RES, float_buffer=True)
    px = np.dstack([1 - t, 1 - t, 1 - t, np.ones_like(t)]).astype(np.float32)
    img.pixels.foreach_set(px.ravel())
    bpy.ops.mesh.primitive_plane_add(size=EXT, location=(0, 0, 0)); slab = bpy.context.object
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.subdivide(number_cuts=160); bpy.ops.object.mode_set(mode='OBJECT')
    tex = bpy.data.textures.new('wellt', 'IMAGE'); tex.image = img; tex.extension = 'EXTEND'
    dm = slab.modifiers.new('press', 'DISPLACE'); dm.texture = tex; dm.texture_coords = 'UV'; dm.strength = 0.05; dm.mid_level = 1.0
    bpy.ops.object.shade_smooth()
    slab.data.materials.append(pm)
    # ink rim + darker floor, driven by the surface normal; the rim colour is the STATE
    N, L = pnt.nodes, pnt.links
    bsdf = N['Principled BSDF']
    base = bsdf.inputs['Base Color'].links[0].from_socket
    geo = N.new('ShaderNodeNewGeometry'); sep = N.new('ShaderNodeSeparateXYZ'); L.new(geo.outputs['Normal'], sep.inputs[0])
    wall = node(N, 'ShaderNodeMapRange'); wall.inputs['From Min'].default_value = 0.97; wall.inputs['From Max'].default_value = 0.75
    L.new(sep.outputs[2], wall.inputs['Value'])
    rim_col = {'empty': '#6b4a2a', 'hover': '#b27a32', 'selected': '#e0661c'}[STATE or 'empty']
    ink = node(N, 'ShaderNodeMix', data_type='RGBA', blend_type='MULTIPLY')
    ink.inputs[7].default_value = hexc(rim_col)
    L.new(wall.outputs[0], ink.inputs['Factor']); L.new(base, ink.inputs[6])
    # the floor of the well sits a shade darker than the page (pressed in), lighter on hover
    pos = N.new('ShaderNodeTexCoord'); sp = N.new('ShaderNodeSeparateXYZ'); L.new(pos.outputs['Object'], sp.inputs[0])
    fl = node(N, 'ShaderNodeMapRange'); fl.inputs['From Min'].default_value = -0.01; fl.inputs['From Max'].default_value = -0.045
    L.new(sp.outputs[2], fl.inputs['Value'])
    floor = node(N, 'ShaderNodeMix', data_type='RGBA', blend_type='MULTIPLY')
    floor.inputs[7].default_value = hexc({'empty': '#e6d2b0', 'hover': '#fff3d8', 'selected': '#f6dcc0'}[STATE or 'empty'])
    L.new(fl.outputs[0], floor.inputs['Factor']); L.new(ink.outputs[2], floor.inputs[6])
    L.new(floor.outputs[2], bsdf.inputs['Base Color'])
    if STATE == 'selected':
        em = N.new('ShaderNodeMath'); em.operation = 'MULTIPLY'; em.inputs[1].default_value = 2.5
        L.new(wall.outputs[0], em.inputs[0])
        bsdf.inputs['Emission Color'].default_value = hexc('#ff7a22'); L.new(em.outputs[0], bsdf.inputs['Emission Strength'])
    ortho_cam(1.0)
    sun((32, -26, 0), 3.0); sun((60, 40, 180), 0.5, '#d8e0ff')
    sc.render.film_transparent = False
    render(f'{OUT}/slot-{STATE or "empty"}.png', 160, 160)

elif PART == 'icon':
    sc.render.use_freestyle = True
    sc.render.line_thickness_mode = 'ABSOLUTE'; sc.render.line_thickness = 1.0
    vl = sc.view_layers[0]; fs = vl.freestyle_settings
    ls = fs.linesets[0] if fs.linesets else fs.linesets.new('ink')
    ls.select_by_visibility = True; ls.visibility = 'VISIBLE'
    ls.select_silhouette = True; ls.select_border = True; ls.select_crease = True
    fs.crease_angle = math.radians(140)
    if ls.linestyle is None:
        ls.linestyle = bpy.data.linestyles.new('ink')
    ls.linestyle.color = hexc('#3b2614')[:3]; ls.linestyle.thickness = 3.5
    sc.cycles.samples = 64

    def glass(name, col, glow, glow_s=1.2):
        m, nt, N, L, b = mat(name)
        b.inputs['Base Color'].default_value = hexc(col); b.inputs['Roughness'].default_value = 0.35
        b.inputs['Emission Color'].default_value = hexc(glow); b.inputs['Emission Strength'].default_value = glow_s
        # facet shading: lighter toward the camera-facing normal
        return m

    def shard(loc, r, h, tilt, m, sides=6):
        bm = bmesh.new()
        ring0 = [bm.verts.new((r * math.cos(2 * math.pi * i / sides), r * math.sin(2 * math.pi * i / sides), 0)) for i in range(sides)]
        ring1 = [bm.verts.new((r * 0.92 * math.cos(2 * math.pi * i / sides), r * 0.92 * math.sin(2 * math.pi * i / sides), h)) for i in range(sides)]
        tip = bm.verts.new((r * 0.1, 0, h + r * 1.5))
        bm.faces.new(ring0[::-1])
        for i in range(sides):
            j = (i + 1) % sides
            bm.faces.new((ring0[i], ring0[j], ring1[j], ring1[i])); bm.faces.new((ring1[i], ring1[j], tip))
        me = bpy.data.meshes.new('shard'); bm.to_mesh(me); o = bpy.data.objects.new('shard', me); sc.collection.objects.link(o)
        o.location = loc; o.rotation_euler = [math.radians(a) for a in tilt]; me.materials.append(m)
        return o

    def stone_base(r, col='#8d7a62'):
        m, nt, N, L, b = mat('base'); b.inputs['Base Color'].default_value = hexc(col); b.inputs['Roughness'].default_value = 0.9
        bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2, radius=r, location=(0, 0, -r * 0.55))
        o = bpy.context.object; o.scale = (1.25, 1.0, 0.45); o.data.materials.append(m)
        return o

    I = STATE
    if I == 'shard':
        g = glass('raw', '#e9eef2', '#dfe8ff', 0.9)
        stone_base(0.42)
        shard((0.0, 0, -0.05), 0.17, 0.55, (0, 8, 0), g)
        shard((-0.24, 0.05, -0.1), 0.13, 0.32, (0, -24, 10), g)
        shard((0.25, -0.03, -0.1), 0.12, 0.26, (0, 26, 0), g)
    elif I == 'dinloid':
        g = glass('din', '#2f9a4e', '#4fe07a', 1.6)
        stone_base(0.42, '#7a6448')
        shard((0.02, 0, -0.06), 0.2, 0.5, (0, 6, 0), g)
        shard((-0.25, 0.04, -0.1), 0.14, 0.3, (0, -26, 15), g)
        shard((0.27, -0.02, -0.1), 0.13, 0.24, (0, 28, -5), g)
    elif I == 'glaze':
        clay, _, N, L, b = mat('clay'); b.inputs['Base Color'].default_value = hexc('#a5643a'); b.inputs['Roughness'].default_value = 0.8
        gold, _, N2, L2, b2 = mat('gold'); b2.inputs['Base Color'].default_value = hexc('#e9b13a'); b2.inputs['Roughness'].default_value = 0.25
        b2.inputs['Emission Color'].default_value = hexc('#f2b43a'); b2.inputs['Emission Strength'].default_value = 0.25
        # lathe a pot profile
        prof = [(0.0, -0.36), (0.26, -0.36), (0.36, -0.22), (0.4, -0.02), (0.34, 0.16), (0.27, 0.22), (0.31, 0.28), (0.28, 0.31), (0.22, 0.26)]
        bm = bmesh.new(); seg = 32; rings = []
        for (r, z) in prof:
            rings.append([bm.verts.new((r * math.cos(2 * math.pi * k / seg), r * math.sin(2 * math.pi * k / seg), z)) for k in range(seg)])
        for a, bb in zip(rings, rings[1:]):
            for k in range(seg):
                bm.faces.new((a[k], a[(k + 1) % seg], bb[(k + 1) % seg], bb[k]))
        me = bpy.data.meshes.new('pot'); bm.to_mesh(me); pot = bpy.data.objects.new('pot', me); sc.collection.objects.link(pot)
        me.materials.append(clay)
        for p in me.polygons: p.use_smooth = True
        bpy.ops.mesh.primitive_cylinder_add(radius=0.26, depth=0.03, location=(0, 0, 0.245), vertices=32)
        bpy.context.object.data.materials.append(gold)
        # glaze drips over the rim
        for k, ang in enumerate((20, 75, 140, 215, 300)):
            a = math.radians(ang); r = 0.335
            bpy.ops.mesh.primitive_uv_sphere_add(radius=0.045, location=(r * math.cos(a), r * math.sin(a), 0.2 - 0.05 * (k % 2)))
            d = bpy.context.object; d.scale = (0.8, 0.8, 1.9); d.data.materials.append(gold); bpy.ops.object.shade_smooth()
        bpy.ops.mesh.primitive_torus_add(major_radius=0.3, minor_radius=0.04, location=(0, 0, 0.28))
        bpy.context.object.data.materials.append(gold); bpy.ops.object.shade_smooth()
        # a wooden dipper stick
        wood = wood_mat('stick', scale=(6, 30, 30))
        bpy.ops.mesh.primitive_cylinder_add(radius=0.03, depth=0.6, location=(0.12, 0.0, 0.42), rotation=(0, math.radians(28), 0))
        bpy.context.object.data.materials.append(wood)
    elif I == 'note':
        pm, _ = parchment_mat('np')
        ink, _, N, L, b = mat('ink'); b.inputs['Base Color'].default_value = hexc('#4a3622'); b.inputs['Roughness'].default_value = 0.9
        wax, _, N3, L3, b3 = mat('wax'); b3.inputs['Base Color'].default_value = hexc('#a83a26'); b3.inputs['Roughness'].default_value = 0.3
        for sx in (-1, 1):
            bpy.ops.mesh.primitive_plane_add(size=1, location=(sx * 0.23, 0, 0))
            o = bpy.context.object; o.scale = (0.46, 0.66, 1); o.rotation_euler = (0, math.radians(-sx * 14), 0)
            o.data.materials.append(pm)
            sol = o.modifiers.new('s', 'SOLIDIFY'); sol.thickness = 0.012
            for i in range(4):
                ln = 0.3 if i < 3 else 0.18
                bpy.ops.mesh.primitive_cube_add(size=1, location=(sx * 0.23 - 0.03 * sx + (ln - 0.3) / 2, 0.2 - i * 0.11, 0.02 + sx * 0.0))
                l = bpy.context.object; l.scale = (ln, 0.014, 0.004); l.rotation_euler = (0, math.radians(-sx * 14), math.radians(-sx * 4))
                l.data.materials.append(ink)
        bpy.ops.mesh.primitive_cylinder_add(radius=0.075, depth=0.03, location=(0.27, -0.2, 0.06), vertices=24)
        w = bpy.context.object; w.rotation_euler = (0, math.radians(-14), 0); w.data.materials.append(wax)
        bv = w.modifiers.new('b', 'BEVEL'); bv.width = 0.012; bv.segments = 3
    # ── M362 s4: the rest of the pilot bag, off each item's own code-drawn icon (public/open/icons/<id>.svg): same
    #    shapes + colours, re-rendered in the kit style (ink outline, crystals and glows lit from within).
    elif I in ('aqual', 'fuli', 'rhyloid'):
        # the three element gems on their bases (svg: Aqual pearl on pale sandstone, Fuli ruby one big point, Rhyloid packed pale blue on dark rock)
        if I == 'aqual':
            g = glass('aq', '#f4eef6', '#ffd6ea', 0.9); stone_base(0.42, '#d2c2a4')
            g2 = glass('aq2', '#dceaff', '#bcd8ff', 1.0)
            shard((0.0, 0, -0.05), 0.15, 0.48, (0, 4, 0), g); shard((-0.2, 0.04, -0.08), 0.12, 0.36, (0, -30, 8), g2)
            shard((0.21, -0.02, -0.08), 0.12, 0.34, (0, 30, -6), g2); shard((-0.36, 0.0, -0.12), 0.08, 0.18, (0, -50, 0), g)
            shard((0.37, 0.0, -0.12), 0.08, 0.16, (0, 50, 0), g)
        elif I == 'fuli':
            g = glass('fu', '#b8142a', '#ff2236', 0.9); stone_base(0.42, '#7a6448')
            shard((0.02, 0, -0.06), 0.22, 0.62, (0, 4, 0), g)
            shard((-0.26, 0.04, -0.12), 0.1, 0.16, (0, -30, 10), g); shard((0.28, -0.02, -0.12), 0.09, 0.14, (0, 32, -5), g)
        else:
            g = glass('rh', '#7fb2ee', '#ffb54a', 0.3); stone_base(0.42, '#3e3a36')
            for (x, r, h, t) in ((-0.17, 0.11, 0.42, -12), (0.0, 0.13, 0.56, 2), (0.16, 0.11, 0.46, 14), (-0.29, 0.08, 0.24, -28), (0.29, 0.08, 0.22, 30)):
                shard((x, 0.0, -0.07), r, h, (0, t, 0), g)
    elif I in ('fulipowder', 'shardsalt'):
        # a heap in a shallow clay dish (svg: fuli-powder = ruby, glowing a little; shard-salt = cloudy white, only glints)
        clay, _, N, L, b = mat('dish'); b.inputs['Base Color'].default_value = hexc('#8a5432'); b.inputs['Roughness'].default_value = 0.8
        bpy.ops.mesh.primitive_cylinder_add(radius=0.44, depth=0.12, location=(0, 0, -0.18), vertices=48)
        d = bpy.context.object; d.data.materials.append(clay)
        bv = d.modifiers.new('b', 'BEVEL'); bv.width = 0.03; bv.segments = 3; bpy.ops.object.shade_smooth()
        if I == 'fulipowder':
            hm, _, N2, L2, b2 = mat('pow'); b2.inputs['Base Color'].default_value = hexc('#d42234'); b2.inputs['Roughness'].default_value = 0.95
            b2.inputs['Emission Color'].default_value = hexc('#ff2a3a'); b2.inputs['Emission Strength'].default_value = 0.25
        else:
            hm, _, N2, L2, b2 = mat('salt'); b2.inputs['Base Color'].default_value = hexc('#e4e6ee'); b2.inputs['Roughness'].default_value = 0.6
        bpy.ops.mesh.primitive_uv_sphere_add(radius=0.36, location=(0, 0, -0.12), segments=32, ring_count=16)
        h = bpy.context.object; h.scale = (1.0, 1.0, 0.62); h.data.materials.append(hm); bpy.ops.object.shade_smooth()
        tex = bpy.data.textures.new('heapn', 'CLOUDS'); tex.noise_scale = 0.08
        dm = h.modifiers.new('grain', 'DISPLACE'); dm.texture = tex; dm.strength = 0.07
        if I == 'shardsalt':
            g = glass('glint', '#f4f6ff', '#e6ecff', 0.8)
            for (x, y, z) in ((-0.14, -0.16, 0.0), (0.1, -0.2, -0.02), (0.02, -0.06, 0.08), (-0.2, 0.02, 0.02), (0.2, -0.04, 0.0)):
                bpy.ops.mesh.primitive_cube_add(size=0.045, location=(x, y, z), rotation=[math.radians(random.uniform(0, 90)) for _ in range(3)])
                bpy.context.object.data.materials.append(g)
    elif I in ('aqualsauce', 'stormbroth'):
        # a clay pot holding the infusion (svg: aqual-sauce = pearl-white blushed pink; storm-broth = pale-blue broth, a spark, steam)
        clay, _, N, L, b = mat('pot'); b.inputs['Base Color'].default_value = hexc('#b8794a'); b.inputs['Roughness'].default_value = 0.8
        prof = [(0.0, -0.34), (0.24, -0.34), (0.36, -0.2), (0.38, 0.0), (0.33, 0.14), (0.3, 0.18), (0.33, 0.22), (0.3, 0.24)]
        bm = bmesh.new(); seg = 32; rings = []
        for (r, z) in prof:
            rings.append([bm.verts.new((r * math.cos(2 * math.pi * k / seg), r * math.sin(2 * math.pi * k / seg), z)) for k in range(seg)])
        for a, bb in zip(rings, rings[1:]):
            for k in range(seg):
                bm.faces.new((a[k], a[(k + 1) % seg], bb[(k + 1) % seg], bb[k]))
        me = bpy.data.meshes.new('pot'); bm.to_mesh(me); pot = bpy.data.objects.new('pot', me); sc.collection.objects.link(pot)
        me.materials.append(clay)
        for p in me.polygons: p.use_smooth = True
        if I == 'aqualsauce':
            lm, _, N2, L2, b2 = mat('sauce'); b2.inputs['Base Color'].default_value = hexc('#f6eef4'); b2.inputs['Roughness'].default_value = 0.2
            b2.inputs['Emission Color'].default_value = hexc('#ffd6ea'); b2.inputs['Emission Strength'].default_value = 0.35
        else:
            lm, _, N2, L2, b2 = mat('broth'); b2.inputs['Base Color'].default_value = hexc('#5aa6ec'); b2.inputs['Roughness'].default_value = 0.6
            b2.inputs['Emission Color'].default_value = hexc('#6fb4f0'); b2.inputs['Emission Strength'].default_value = 0.5
        bpy.ops.mesh.primitive_cylinder_add(radius=0.3, depth=0.02, location=(0, 0, 0.2), vertices=32)
        bpy.context.object.data.materials.append(lm)
        if I == 'aqualsauce':
            # a thick sauce: a soft dome standing a little proud of the rim, with a blue drip down the pot
            bpy.ops.mesh.primitive_uv_sphere_add(radius=0.29, location=(0, 0, 0.2), segments=32, ring_count=16)
            dm_ = bpy.context.object; dm_.scale = (1, 1, 0.28); dm_.data.materials.append(lm); bpy.ops.object.shade_smooth()
            bl, _, N3, L3, b3 = mat('blush'); b3.inputs['Base Color'].default_value = hexc('#bcd8ff'); b3.inputs['Emission Color'].default_value = hexc('#bcd8ff'); b3.inputs['Emission Strength'].default_value = 0.4
            bpy.ops.mesh.primitive_uv_sphere_add(radius=0.04, location=(-0.1, -0.31, 0.15))
            t = bpy.context.object; t.scale = (0.9, 0.7, 2.0); t.data.materials.append(bl); bpy.ops.object.shade_smooth()
        else:
            # the spark over the broth (amber, lit from within) + two wisps of steam
            sp = glass('spark', '#ffd27a', '#ffb54a', 3.0)
            # a four-point spark standing over the broth, facing the camera
            for rz in (0, 90):
                bpy.ops.mesh.primitive_cone_add(vertices=4, radius1=0.05, depth=0.34, location=(0.0, -0.02, 0.46), rotation=(0, math.radians(rz), 0))
                c = bpy.context.object; c.scale = (1, 0.4, 1); c.data.materials.append(sp)
    elif I == 'waymark':
        # a small standing stone with a lit teal rune (svg waymark: the map's waymark teal)
        sm, _, N, L, b = mat('wstone'); b.inputs['Base Color'].default_value = hexc('#8f8a80'); b.inputs['Roughness'].default_value = 0.85
        bm = bmesh.new()
        prof = [(-0.2, -0.36), (0.2, -0.36), (0.22, 0.24), (0.11, 0.44), (-0.11, 0.44), (-0.22, 0.24)]
        front = [bm.verts.new((x, -0.09, z)) for (x, z) in prof]; back = [bm.verts.new((x, 0.09, z)) for (x, z) in prof]
        bm.faces.new(front[::-1]); bm.faces.new(back)
        for i in range(len(prof)):
            j = (i + 1) % len(prof); bm.faces.new((front[i], front[j], back[j], back[i]))
        me = bpy.data.meshes.new('wm'); bm.to_mesh(me); o = bpy.data.objects.new('wm', me); sc.collection.objects.link(o); me.materials.append(sm)
        bv = o.modifiers.new('b', 'BEVEL'); bv.width = 0.03; bv.segments = 2
        stone_base(0.34, '#6f6a60')
        rune, _, N2, L2, b2 = mat('rune'); b2.inputs['Base Color'].default_value = hexc('#bff3ea')
        b2.inputs['Emission Color'].default_value = hexc('#6fd3c4'); b2.inputs['Emission Strength'].default_value = 4.0
        for (loc, sz, rz) in (((0, -0.1, 0.06), (0.04, 0.01, 0.42), 0), ((-0.07, -0.1, 0.14), (0.18, 0.01, 0.034), 35), ((0.07, -0.1, 0.14), (0.18, 0.01, 0.034), -35),
                              ((-0.07, -0.1, -0.03), (0.17, 0.01, 0.034), -30), ((0.07, -0.1, -0.03), (0.17, 0.01, 0.034), 30)):
            bpy.ops.mesh.primitive_cube_add(size=1, location=loc); c = bpy.context.object; c.scale = sz; c.rotation_euler = (0, math.radians(rz), 0)
            c.data.materials.append(rune)
    # 3/4 view for objects, near top-down for the note
    if I == 'note':
        cam = ortho_cam(1.25, loc=(0, -2.4, 4.4), rot=(math.radians(28), 0, 0))
    else:
        cam = ortho_cam(1.25, loc=(0, -4.6, 2.2), rot=(math.radians(66), 0, 0))
        cam.location.z += 0.0
    sun((40, -30, -20), 3.6); sun((60, 40, 160), 0.8, '#cfe0ff')
    render(f'{OUT}/icon-{I}.png', 256, 256)
