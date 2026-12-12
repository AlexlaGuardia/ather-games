# M560 s1: render the Magi spirit-emote poses (existing base-form rigs, pose only). Headless Blender, gated:
#   tools/coord.sh memgate 1200 900 m560 && /opt/blender/blender -b -P tools/art/magii/m560_pose_render.py -- tools/art/magii/m560_emote_poses.json OUTDIR
# Run from the repo root (glb paths in the spec are repo-relative). Sheet: python3 tools/art/magii/m560_sheet.py OUTDIR out.jpg set.json
# Headless Blender: render posed spirit rigs to transparent PNGs.
# blender -b -P pose_render.py -- spec.json outdir
# spec: [{"out":"name","glb":path,"clip":"idle","t":0.3,"az":20,"el":0.25,"res":256,
#         "rot":[[bone,"X",deg],...], "loc":[[bone,x,y,z]...]}]
import bpy, sys, json, math, os
from mathutils import Vector, Quaternion
argv = sys.argv[sys.argv.index("--")+1:]
specs = json.load(open(argv[0])); OUT = argv[1]; os.makedirs(OUT, exist_ok=True)
AX = {"X": Vector((1,0,0)), "Y": Vector((0,1,0)), "Z": Vector((0,0,1))}
def bounds(dg):
    lo = Vector((1e9,)*3); hi = Vector((-1e9,)*3)
    for o in bpy.context.scene.objects:
        if o.type != "MESH" or o.parent is None or o.hide_render: continue
        e = o.evaluated_get(dg); m = e.to_mesh()
        for v in m.vertices:
            w = e.matrix_world @ v.co
            for i in range(3): lo[i] = min(lo[i], w[i]); hi[i] = max(hi[i], w[i])
        e.to_mesh_clear()
    return lo, hi
cache = {}
for sp in specs:
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=sp["glb"])
    arm = next(o for o in bpy.context.scene.objects if o.type == "ARMATURE")
    for o in bpy.context.scene.objects:
        if o.type == "MESH" and o.parent is None: o.hide_render = True
    acts = [a for a in bpy.data.actions]
    clip = sp.get("clip", "idle")
    act = next((a for a in acts if a.name == clip), None) or next((a for a in acts if a.name.startswith(clip)), None) or next((a for a in acts if clip in a.name), None)
    if arm.animation_data is None: arm.animation_data_create()
    sc = bpy.context.scene
    if act:
        arm.animation_data.action = act
        f0, f1 = act.frame_range
        sc.frame_set(int(round(f0 + (f1 - f0) * sp.get("t", 0.0))))
    else:
        print("[pose] NO CLIP", clip, [a.name for a in acts])
    # freeze the evaluated pose, then add offsets
    for pb in arm.pose.bones:
        pb.rotation_mode = "QUATERNION"
    snap = {pb.name: (pb.location.copy(), pb.rotation_quaternion.copy(), pb.scale.copy()) for pb in arm.pose.bones}
    arm.animation_data.action = None
    for pb in arm.pose.bones:
        l, r, s = snap[pb.name]; pb.location = l; pb.rotation_quaternion = r; pb.scale = s
    for b, ax, deg in sp.get("rot", []):
        pb = arm.pose.bones.get(b)
        if pb is None: print("[pose] no bone", b); continue
        pb.rotation_quaternion = pb.rotation_quaternion @ Quaternion(AX[ax], math.radians(deg))
    for b, x, y, z in sp.get("loc", []):
        pb = arm.pose.bones.get(b)
        if pb: pb.location = pb.location + Vector((x, y, z))
    for b, s in sp.get("scale", []):
        pb = arm.pose.bones.get(b)
        if pb: pb.scale = pb.scale * s
    # rigs carry COLOR_0 and no material: paint the vertex colours (+ a soft self-glow, the game's spirit read)
    for o in bpy.context.scene.objects:
        if o.type != "MESH" or not o.data.color_attributes: continue
        m = bpy.data.materials.new("vc"); m.use_nodes = True; nt = m.node_tree; bsdf = nt.nodes["Principled BSDF"]
        ca = nt.nodes.new("ShaderNodeVertexColor"); ca.layer_name = o.data.color_attributes[0].name
        nt.links.new(ca.outputs["Color"], bsdf.inputs["Base Color"]); nt.links.new(ca.outputs["Color"], bsdf.inputs["Emission Color"])
        bsdf.inputs["Emission Strength"].default_value = sp.get("glow", 0.25); bsdf.inputs["Roughness"].default_value = 0.65
        o.data.materials.clear(); o.data.materials.append(m)
    bpy.context.view_layer.update()
    dg = bpy.context.evaluated_depsgraph_get()
    lo, hi = bounds(dg); ctr = (lo + hi) / 2; span = max(hi - lo) or 1
    d = span * sp.get("dist", 2.0)   # M564 s3: per-spirit camera distance (croakormyr's legs met the frame at 2.0)
    cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam")); sc.collection.objects.link(cam)
    cam.data.lens = 50
    th = math.radians(sp.get("az", 20)); el = sp.get("el", 0.25)
    cam.location = ctr + Vector((d*math.sin(th), -d*math.cos(th), d*el))
    cam.rotation_euler = (ctr - cam.location).normalized().to_track_quat("-Z", "Y").to_euler()
    sc.camera = cam
    for nm, en, col, pos, size in [("key", 260, (1.0, .9, .72), Vector((d*.8, -d, d)), 2), ("fill", 120, (.75, .85, 1.0), Vector((-d, -d*.6, d*.3)), 3), ("rim", 200, (1, .85, .6), Vector((0, d, d*.8)), 2)]:
        L = bpy.data.objects.new(nm, bpy.data.lights.new(nm, "AREA")); L.data.energy = span*span*en; L.data.size = span*size; L.data.color = col
        L.location = ctr + pos; L.rotation_euler = (ctr - L.location).normalized().to_track_quat("-Z", "Y").to_euler(); sc.collection.objects.link(L)
    w = bpy.data.worlds.new("w"); w.use_nodes = True; w.node_tree.nodes["Background"].inputs[0].default_value = (0.35, 0.32, 0.3, 1); w.node_tree.nodes["Background"].inputs[1].default_value = 0.35; sc.world = w
    sc.render.engine = "BLENDER_EEVEE_NEXT"; sc.eevee.taa_render_samples = sp.get("samples", 4); sc.eevee.use_shadows = True; sc.render.resolution_x = sc.render.resolution_y = sp.get("res", 256)
    if sp.get("view"): sc.view_settings.view_transform = sp["view"]; sc.view_settings.exposure = sp.get("exposure", 0.0)   # M564: "Standard" keeps the vertex colours (AgX default washes them)
    sc.render.film_transparent = True; sc.render.image_settings.file_format = "PNG"; sc.render.image_settings.color_mode = "RGBA"
    sc.render.filepath = os.path.join(OUT, sp["out"] + ".png")
    bpy.ops.render.render(write_still=True)
    print("[pose] wrote", sp["out"], "clip", act.name if act else None)
