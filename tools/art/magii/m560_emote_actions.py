# M560 s2: key the Magi spirit-emote LOOPS as real rig actions (emote_<slot>) and render each as a frame sequence.
# One source (Alex 12-11): the same action is exported to public/open/spirits/emotes/<spirit>-emotes.glb for the game (M561)
# and rendered here for the Magi chat sprite strips (m560_emote_strips.py turns the frames into 40/80 px strips + previews).
# Headless Blender, gated, from the repo root:
#   tools/coord.sh memgate 1200 900 'blender m560' && /opt/blender/blender -b -P tools/art/magii/m560_emote_actions.py -- \
#     tools/art/magii/m560_emote_loops.json FRAMES_DIR [slot ...]
# spec (m560_emote_loops.json): per emote {slot, spirit, glb, clip, t, az, frames, env:[in,out] | "arc", tracks:[...]}
#   track: [bone, "rot", axis, deg, oscDeg, oscCycles]  |  [bone, "scale", delta, oscDelta, oscCycles]
#   value(u) = env(u) * (amp + osc * sin(2 pi cycles u)), u = frame / frames, so frame 0 == frame N == the base pose (a clean loop).
# s3 (big silhouette moves; local-axis yaws did not read at 40 px) adds, all optional, all zero at u=0 and u=1:
#   [bone, "wrot", worldAxis, deg, oscDeg, oscCycles, opts?]  rotate about a WORLD axis (X = screen right, Z = up; the rigs face -Y,
#                                                             so +X pitches the bone toward the camera = a bow)
#   [bone, "wloc", worldAxis, amp, osc, cycles, opts?]        ROOT bone only: move in world space, amp/osc in fractions of the base size (largest extent)
#   [clip, "blend", t, weight, opts?]                         lerp every bone toward the rig's own clip `clip` frozen at t (e.g. Dewbear tun)
#   opts {"env": [in,out] | "arc" | "one" | ["win", u0, u1], "abs": true}: per-track envelope (default: the emote's env);
#   "win" = a sin arc only inside u0..u1; "abs" = |sin| (hops: 2*cycles bounces that always land on the base pose).
# The base pose = the rig's glb clip `clip` frozen at `t` (as s1); the action keys EVERY bone every frame (self-contained:
# playing emote_<slot> alone gives base -> emotion -> base). The rig's own clips are not in the emotes glb.
import bpy, sys, json, math, os
from mathutils import Vector, Quaternion
argv = sys.argv[sys.argv.index("--") + 1:]
specs = json.load(open(argv[0])); OUT = argv[1]; only = set(argv[2:]); os.makedirs(OUT, exist_ok=True)
GLB_OUT = "public/open/spirits/emotes"; os.makedirs(GLB_OUT, exist_ok=True)
AX = {"X": Vector((1, 0, 0)), "Y": Vector((0, 1, 0)), "Z": Vector((0, 0, 1))}
STEP = 2   # render every 2nd frame: 24-frame loop -> 12-frame strip

def smooth(x): x = min(1, max(0, x)); return x * x * (3 - 2 * x)
def env(e, u):
    if e == "arc": return math.sin(math.pi * u)
    if e == "one": return 1.0
    if e[0] == "win":
        _, u0, u1 = e; return math.sin(math.pi * (u - u0) / (u1 - u0)) if u0 < u < u1 else 0.0
    a, b = e; return smooth(u / a) * smooth((1 - u) / b)

def wave(osc, cyc, u, o):
    w = math.sin(2 * math.pi * cyc * u); return osc * (abs(w) if o.get("abs") else w)

def bounds(dg, lo, hi):
    for o in bpy.context.scene.objects:
        if o.type != "MESH" or o.parent is None or o.hide_render: continue
        e = o.evaluated_get(dg); m = e.to_mesh()
        for v in m.vertices:
            w = e.matrix_world @ v.co
            for i in range(3): lo[i] = min(lo[i], w[i]); hi[i] = max(hi[i], w[i])
        e.to_mesh_clear()

for sp in specs:
    if only and sp["slot"] not in only: continue
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=sp["glb"])
    sc = bpy.context.scene
    arm = next(o for o in sc.objects if o.type == "ARMATURE")
    for o in sc.objects:
        if o.type == "MESH" and o.parent is None: o.hide_render = True
    clip = sp["clip"]; acts = list(bpy.data.actions)
    act = next((a for a in acts if a.name == clip), None) or next((a for a in acts if a.name.startswith(clip)), None)
    if arm.animation_data is None: arm.animation_data_create()
    arm.animation_data.action = act
    f0, f1 = act.frame_range; sc.frame_set(int(round(f0 + (f1 - f0) * sp.get("t", 0.3))))
    for pb in arm.pose.bones: pb.rotation_mode = "QUATERNION"
    base = {pb.name: (pb.location.copy(), pb.rotation_quaternion.copy(), pb.scale.copy()) for pb in arm.pose.bones}
    bpy.context.view_layer.update()
    W3 = arm.matrix_world.to_3x3(); W3i = W3.inverted()
    bmat = {pb.name: pb.matrix.to_3x3().normalized() for pb in arm.pose.bones}   # base pose, armature space (wrot axes)
    blo = Vector((1e9,) * 3); bhi = Vector((-1e9,) * 3); bounds(bpy.context.evaluated_depsgraph_get(), blo, bhi)
    H = max(bhi - blo) or 1.0   # base size (largest extent), world units: wloc amounts are fractions of it
    clips = {}
    for tr in sp["tracks"]:
        if tr[1] != "blend": continue
        ca = next((a for a in acts if a.name == tr[0]), None) or next((a for a in acts if a.name.startswith(tr[0])), None)
        if ca is None: raise SystemExit(f"[emote] {sp['slot']}: no clip {tr[0]}")
        arm.animation_data.action = ca; g0, g1 = ca.frame_range; sc.frame_set(int(round(g0 + (g1 - g0) * tr[2])))
        clips[tr[0]] = {pb.name: (pb.location.copy(), pb.rotation_quaternion.copy(), pb.scale.copy()) for pb in arm.pose.bones}
    arm.animation_data.action = None
    for a in list(bpy.data.actions): bpy.data.actions.remove(a)   # the emotes glb carries only emote_<slot>
    N = sp.get("frames", 24)
    name = "emote_" + sp["slot"]
    em = bpy.data.actions.new(name); em.use_fake_user = True; arm.animation_data.action = em
    prev = {}
    for f in range(N + 1):
        u = f / N; k = env(sp["env"], u)
        for pb in arm.pose.bones:
            l, r, s = base[pb.name]; pb.location = l; pb.rotation_quaternion = r; pb.scale = s
        for tr in sp["tracks"]:
            o = tr[-1] if isinstance(tr[-1], dict) else {}
            kk = env(o["env"], u) if "env" in o else k
            if tr[1] == "blend":
                w = kk * tr[3]
                for pb in arm.pose.bones:
                    cl, cr, cs = clips[tr[0]][pb.name]
                    pb.location = pb.location.lerp(cl, w); pb.rotation_quaternion = pb.rotation_quaternion.slerp(cr, w)
                    pb.scale = pb.scale.lerp(cs, w)
                continue
            pb = arm.pose.bones.get(tr[0])
            if pb is None: raise SystemExit(f"[emote] {sp['slot']}: no bone {tr[0]}")
            if tr[1] == "wrot":
                ax, deg, osc, cyc = tr[2:6]
                v = kk * (deg + wave(osc, cyc, u, o))
                al = (bmat[pb.name].inverted() @ (W3i @ AX[ax])).normalized()
                pb.rotation_quaternion = pb.rotation_quaternion @ Quaternion(al, math.radians(v))
            elif tr[1] == "wloc":
                if pb.parent is not None: raise SystemExit(f"[emote] {sp['slot']}: wloc on non-root {tr[0]}")
                ax, amp, osc, cyc = tr[2:6]
                v = kk * (amp + wave(osc, cyc, u, o)) * H
                pb.location = pb.location + pb.bone.matrix_local.to_3x3().inverted() @ (W3i @ (AX[ax] * v))
            elif tr[1] == "rot":
                ax, deg, osc, cyc = tr[2:6]
                v = kk * (deg + wave(osc, cyc, u, o))
                pb.rotation_quaternion = pb.rotation_quaternion @ Quaternion(AX[ax], math.radians(v))
            elif tr[1] == "scale":
                d, osc, cyc = tr[2:5]
                pb.scale = pb.scale * (1 + kk * (d + wave(osc, cyc, u, o)))
        for pb in arm.pose.bones:
            q = pb.rotation_quaternion.copy()
            if pb.name in prev: q.make_compatible(prev[pb.name])
            prev[pb.name] = q; pb.rotation_quaternion = q
            for path in ("location", "rotation_quaternion", "scale"): pb.keyframe_insert(path, frame=f, group=pb.name)
    sc.frame_start, sc.frame_end = 0, N; sc.render.fps = 24
    # fixed camera over the union of the loop's frames (no jitter between frames)
    lo = Vector((1e9,) * 3); hi = Vector((-1e9,) * 3)
    for f in range(0, N + 1, 4):
        sc.frame_set(f); bpy.context.view_layer.update(); bounds(bpy.context.evaluated_depsgraph_get(), lo, hi)
    ctr = (lo + hi) / 2; span = max(hi - lo) or 1; d = span * 2.0
    for o in sc.objects:
        if o.type != "MESH" or not o.data.color_attributes: continue
        m = bpy.data.materials.new("vc"); m.use_nodes = True; nt = m.node_tree; bsdf = nt.nodes["Principled BSDF"]
        ca = nt.nodes.new("ShaderNodeVertexColor"); ca.layer_name = o.data.color_attributes[0].name
        nt.links.new(ca.outputs["Color"], bsdf.inputs["Base Color"]); nt.links.new(ca.outputs["Color"], bsdf.inputs["Emission Color"])
        bsdf.inputs["Emission Strength"].default_value = sp.get("glow", 0.15); bsdf.inputs["Roughness"].default_value = 0.65
        o.data.materials.clear(); o.data.materials.append(m)
    cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam")); sc.collection.objects.link(cam); cam.data.lens = 50
    th = math.radians(sp.get("az", 20)); el = sp.get("el", 0.25)
    cam.location = ctr + Vector((d * math.sin(th), -d * math.cos(th), d * el))
    cam.rotation_euler = (ctr - cam.location).normalized().to_track_quat("-Z", "Y").to_euler(); sc.camera = cam
    for nm, en, col, pos, size in [("key", 260, (1.0, .9, .72), Vector((d*.8, -d, d)), 2), ("fill", 120, (.75, .85, 1.0), Vector((-d, -d*.6, d*.3)), 3), ("rim", 200, (1, .85, .6), Vector((0, d, d*.8)), 2)]:
        L = bpy.data.objects.new(nm, bpy.data.lights.new(nm, "AREA")); L.data.energy = span*span*en; L.data.size = span*size; L.data.color = col
        L.location = ctr + pos; L.rotation_euler = (ctr - L.location).normalized().to_track_quat("-Z", "Y").to_euler(); sc.collection.objects.link(L)
    w = bpy.data.worlds.new("w"); w.use_nodes = True; w.node_tree.nodes["Background"].inputs[0].default_value = (0.35, 0.32, 0.3, 1); w.node_tree.nodes["Background"].inputs[1].default_value = 0.35; sc.world = w
    sc.render.engine = "BLENDER_EEVEE_NEXT"; sc.eevee.taa_render_samples = 4; sc.eevee.use_shadows = True
    sc.render.resolution_x = sc.render.resolution_y = sp.get("res", 320)
    sc.view_settings.view_transform = "Standard"; sc.view_settings.exposure = sp.get("exposure", -0.5)   # M564: AgX washes the vertex colours
    sc.render.film_transparent = True; sc.render.image_settings.file_format = "PNG"; sc.render.image_settings.color_mode = "RGBA"
    for i, f in enumerate(range(0, N, STEP)):
        sc.frame_set(f); sc.render.filepath = os.path.join(OUT, f"{sp['slot']}_{i:02d}.png"); bpy.ops.render.render(write_still=True)
    # export: armature + emote action only (no meshes; bone names = the live rigged.glb's, so M561 binds it by name)
    for o in list(sc.objects):
        if o != arm: bpy.data.objects.remove(o, do_unlink=True)
    out = os.path.join(GLB_OUT, sp["spirit"].lower() + "-emotes.glb")
    bpy.ops.export_scene.gltf(filepath=out, export_format="GLB", export_animations=True, export_animation_mode="ACTIONS",
                              export_force_sampling=True, export_skins=True, export_morph=False, export_apply=False)
    print("[emote] wrote", name, out, "frames", N + 1)
