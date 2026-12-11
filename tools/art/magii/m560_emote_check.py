# M560 s3: verify the emote exports + strips (no Blender needed).
#   python3 tools/art/magii/m560_emote_check.py
# Per emote in m560_emote_loops.json:
#   1. public/open/spirits/emotes/<spirit>-emotes.glb holds exactly one animation, emote_<slot>, and every joint name it
#      animates exists in the live <spirit>-rigged.glb (so M561 binds the clip by bone name)
#   2. frame 0 == the base pose: the rigged glb's own clip `clip` sampled at t (rotation, per bone, max quaternion diff)
#   3. frame 0 == the last frame (a clean loop)
#   4. the 40 px strip: N frames of 40x40 and no opaque pixel on the tile's outer 2 px (nothing touches the edge)
import json, struct, sys
import numpy as np
from PIL import Image

CT = {5126: np.float32, 5123: np.uint16, 5125: np.uint32, 5121: np.uint8}
NC = {"SCALAR": 1, "VEC3": 3, "VEC4": 4}

def load(p):
    b = open(p, "rb").read(); n = struct.unpack("<I", b[12:16])[0]; j = json.loads(b[20:20 + n])
    o = 20 + n; bin_ = b[o + 8:o + 8 + struct.unpack("<I", b[o:o + 4])[0]] if o < len(b) else b""
    return j, bin_

def acc(j, bin_, i):
    a = j["accessors"][i]; v = j["bufferViews"][a["bufferView"]]; k = NC[a["type"]]
    off = v.get("byteOffset", 0) + a.get("byteOffset", 0); dt = CT[a["componentType"]]
    return np.frombuffer(bin_, dt, a["count"] * k, off).reshape(a["count"], k).astype(np.float64)

def rots(j, bin_, anim, at):
    # {joint name: quaternion at time `at`} for every rotation channel (linear lerp + normalise, glTF LINEAR)
    out = {}
    for ch in anim["channels"]:
        if ch["target"]["path"] != "rotation": continue
        s = anim["samplers"][ch["sampler"]]; t = acc(j, bin_, s["input"])[:, 0]; q = acc(j, bin_, s["output"])
        if s.get("interpolation") == "CUBICSPLINE": q = q[1::3]
        i = int(np.clip(np.searchsorted(t, at), 1, len(t) - 1)); a = (at - t[i - 1]) / max(1e-9, t[i] - t[i - 1])
        q0, q1 = q[i - 1], q[i]
        if np.dot(q0, q1) < 0: q1 = -q1
        r = q0 + np.clip(a, 0, 1) * (q1 - q0); out[j["nodes"][ch["target"]["node"]]["name"]] = r / np.linalg.norm(r)
    return out

def qd(a, b): return 1 - abs(float(np.dot(a, b)))

bad = 0
for sp in json.load(open("tools/art/magii/m560_emote_loops.json")):
    slot = sp["slot"]; name = "emote_" + slot
    ej, eb = load(f"public/open/spirits/emotes/{sp['spirit'].lower()}-emotes.glb"); rj, rb = load(sp["glb"])
    anims = [a["name"] for a in ej.get("animations", [])]
    rnames = {rj["nodes"][i]["name"] for i in rj["skins"][0]["joints"]}
    ea = ej["animations"][0]; tnames = {ej["nodes"][c["target"]["node"]]["name"] for c in ea["channels"]}
    missing = sorted(tnames - rnames)
    tmax = max(acc(ej, eb, s["input"])[-1, 0] for s in ea["samplers"])
    f0 = rots(ej, eb, ea, 0.0); fN = rots(ej, eb, ea, tmax)
    clip = next(a for a in rj["animations"] if a["name"] == sp["clip"] or a["name"].startswith(sp["clip"]))
    cmax = max(acc(rj, rb, s["input"])[-1, 0] for s in clip["samplers"]); base = rots(rj, rb, clip, cmax * sp.get("t", 0.3))
    d_base = max(qd(f0[k], base[k]) for k in f0 if k in base); d_loop = max(qd(f0[k], fN[k]) for k in f0)
    st = Image.open(f"public/open/spirits/emotes/{slot}-40.png").convert("RGBA"); a = np.array(st)[:, :, 3]
    nf = st.width // 40; edge = 0
    for i in range(nf):
        t = a[:, i * 40:(i + 1) * 40]; ring = np.concatenate([t[:2].ravel(), t[-2:].ravel(), t[:, :2].ravel(), t[:, -2:].ravel()])
        edge = max(edge, int(ring.max()))
    ok = anims == [name] and not missing and d_base < 0.02 and d_loop < 1e-4 and st.height == 40 and st.width % 40 == 0 and edge < 32
    bad += not ok
    print(f"{'ok ' if ok else 'BAD'} {slot:7s} {sp['spirit']:10s} anims={anims} bones={len(tnames)} missing={missing} "
          f"base1-|q.q|={d_base:.5f} loop={d_loop:.1e} strip={nf}x40 edgeA={edge}")
sys.exit(1 if bad else 0)
