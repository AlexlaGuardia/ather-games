"""
M357 crawler LOOK SHEET: three crawler candidates, modelled the house way, rendered for Alex to pick.

CANON (hollow-champion.md, Rulings 12-01): a crawler is a shred knocked off a champion that took; "a low shred
of champion grey that drags itself along the ground toward the brightest thing. Not an animal shape, nothing with
legs to count." Every Hollow law holds (hollows.md): one substance (near-black wet grey), a NUCLEUS (densest at
the core), no face, no kit, no glow, always losing itself. So every variant below is ONE gathered lump with a
nucleus and a trailing smear, and none of them has a countable limb, a face or a finger.

HOUSE WAY (hollow-mesh.ts): a body is LOFTED from cross-section stations (centre, radius, ellipse) stitched into
quad strips and capped, then given per-vertex sag so it never holds a crisp shape. This file uses the same
station idea with a forward (x) spine instead of the eleven-bone rig: a crawler has no skeleton to ride.
Colour = HOLLOW_LOOK.colour.warden (0x3f423d): a shred of the most gathered grey there is.

  A  smear drag   flat wide slab, nucleus up front, a rim of runnels smeared out behind (uncountable, not legs)
  B  slug pull    a humped pull, the hump IS the nucleus, front lifted toward the light, tail thinning out
  C  reach drag   a lump that throws one thick lobe forward and drags itself after it (no fingers, one pad)

Not wired into the game (world-M357fight uses a placeholder). Pure numpy + PIL, no Blender.
Run: python3 tools/render/crawler_look.py <out_dir>
"""
import json, math, os, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFont

GREY = np.array([0x3f, 0x42, 0x3d]) / 255.0
KEEPER_H = 1.70          # blocks; a Hollow walker's crown sits at 1.646 (hollow-mesh TRUNK), "almost a person"
RNG = np.random.default_rng(357)


# ── loft ─────────────────────────────────────────────────────────────────────────────────────────
def loft(stations, radial, flat_floor=True, wobble=0.0, seed=0, smooth=True):
    """stations: list of (x, y, z, rw, rh[, yaw_dir]) along the spine. Ring i is an ellipse rw x rh in the
    plane normal to the spine. Returns verts (n,3), faces (m,3). Both ends capped (a fan to a centre vert)."""
    rng = np.random.default_rng(seed)
    S = np.array([s[:5] for s in stations], dtype=float)
    if smooth and len(S) > 2:  # Catmull-Rom resample, 2 rings per span: a soft body, not a cut gem
        P = np.vstack([S[0], S, S[-1]]); out = []
        for i in range(1, len(P) - 2):
            for u in (0.0, 0.5):
                p0, p1, p2, p3 = P[i - 1], P[i], P[i + 1], P[i + 2]
                out.append(0.5 * (2 * p1 + (-p0 + p2) * u + (2 * p0 - 5 * p1 + 4 * p2 - p3) * u * u
                                  + (-p0 + 3 * p1 - 3 * p2 + p3) * u ** 3))
        out.append(S[-1]); S = np.array(out); S[:, 3:] = S[:, 3:].clip(0.004)
    n = len(S)
    V, F = [], []
    for i in range(n):
        a = S[min(i + 1, n - 1), :3] - S[max(i - 1, 0), :3]
        t = a / (np.linalg.norm(a) + 1e-9)
        up = np.array([0, 1.0, 0]) if abs(t[1]) < 0.9 else np.array([0, 0, 1.0])
        side = np.cross(up, t); side /= np.linalg.norm(side) + 1e-9
        nup = np.cross(t, side)
        for k in range(radial):
            th = 2 * math.pi * k / radial
            c, s_ = math.cos(th), math.sin(th)
            rw, rh = S[i, 3], S[i, 4]
            # losing itself: low-frequency lumps per ring, never crisp
            j = 1 + wobble * (0.6 * math.sin(3 * th + i * 1.7 + seed) + 0.4 * rng.uniform(-1, 1))
            p = S[i, :3] + side * c * rw * j + nup * s_ * rh * j
            V.append(p)
    for i in range(n - 1):
        for k in range(radial):
            a, b = i * radial + k, i * radial + (k + 1) % radial
            c_, d = a + radial, b + radial
            F += [[a, c_, b], [b, c_, d]]
    for end, i in (("s", 0), ("e", n - 1)):
        ci = len(V); V.append(S[i, :3].copy())
        for k in range(radial):
            a, b = i * radial + k, i * radial + (k + 1) % radial
            F.append([ci, b, a] if end == "s" else [ci, a, b])
    V = np.array(V); F = np.array(F)
    if flat_floor:
        # it drags: whatever sits below the ground is pressed flat onto it and spreads a little
        lo = V[:, 1] < 0.012
        V[lo, 1] = 0.004 + 0.008 * V[lo, 1].clip(-1, 0.012) / 0.012
    return V, F


def merge(*meshes):
    V, F, o = [], [], 0
    for v, f in meshes:
        V.append(v); F.append(f + o); o += len(v)
    return np.vstack(V), np.vstack(F)


def runnel(x0, z0, ang, length, w0, seed):
    """A smear dragged out behind the body: flat, tapering, slightly wandering. Not a leg: it trails."""
    st = []
    for i in range(5):
        u = i / 4
        wander = 0.05 * math.sin(u * 3 + seed)
        x = x0 - math.cos(ang) * length * u
        z = z0 + math.sin(ang) * length * u + wander * u
        st.append((x, 0.018 * (1 - u) + 0.004, z, w0 * (1 - 0.75 * u), 0.020 * (1 - 0.7 * u)))
    return loft(st, 6, wobble=0.12, seed=seed)


def variant_a():
    # smear drag: wide, flat, nucleus forward
    sp = [(-0.40, 0.03, 0, 0.10, 0.03), (-0.30, 0.06, 0, 0.20, 0.06), (-0.17, 0.085, 0, 0.27, 0.085),
          (-0.03, 0.105, 0, 0.30, 0.105), (0.10, 0.12, 0, 0.29, 0.12), (0.20, 0.11, 0, 0.25, 0.11),
          (0.28, 0.08, 0, 0.18, 0.08), (0.33, 0.045, 0, 0.09, 0.045), (0.35, 0.02, 0, 0.02, 0.02)]
    body = loft(sp, 14, wobble=0.10, seed=1)
    runs = []
    for k, (z, ang, ln) in enumerate([(-0.17, -0.35, 0.30), (-0.06, -0.10, 0.44), (0.07, 0.12, 0.36),
                                      (0.16, 0.38, 0.24)]):
        runs.append(runnel(-0.05, z, ang, ln, 0.11, seed=10 + k))
    return merge(body, *runs)


def variant_b():
    # slug pull: humped, the hump is the nucleus; the front lifts toward the light
    sp = [(-0.42, 0.015, 0, 0.03, 0.015), (-0.34, 0.03, 0, 0.08, 0.03), (-0.24, 0.06, 0, 0.13, 0.06),
          (-0.12, 0.11, 0, 0.18, 0.11), (0.00, 0.16, 0, 0.20, 0.16), (0.11, 0.17, 0, 0.19, 0.16),
          (0.20, 0.15, 0, 0.16, 0.13), (0.27, 0.13, 0, 0.12, 0.10), (0.32, 0.12, 0, 0.07, 0.07),
          (0.34, 0.12, 0, 0.02, 0.02)]
    body = loft(sp, 14, wobble=0.07, seed=2)
    # a drip sliding off the hump (losing itself), and a skid of smear under the tail
    drip = loft([(0.02, 0.20, 0.12, 0.04, 0.035), (0.03, 0.15, 0.17, 0.035, 0.03), (0.035, 0.10, 0.185, 0.03, 0.028),
                 (0.04, 0.075, 0.19, 0.012, 0.012)], 6, wobble=0.05, seed=3)
    skid = runnel(-0.36, 0.0, 0.0, 0.32, 0.07, seed=4)
    # ⚠ the drip bead is BUILT but not merged: on the 12-01 render it read as an EYE on the flank (no-face law)
    return merge(body, skid)


def variant_c():
    # reach drag: the lump stays back, one thick lobe is thrown forward and pressed flat at its end
    body = loft([(-0.36, 0.02, 0, 0.05, 0.02), (-0.28, 0.07, 0, 0.16, 0.07), (-0.16, 0.13, 0, 0.22, 0.13),
                 (-0.04, 0.15, 0, 0.22, 0.15), (0.06, 0.12, 0, 0.18, 0.12), (0.12, 0.08, 0, 0.12, 0.08)],
                12, wobble=0.09, seed=5)
    reach = loft([(0.02, 0.10, 0.0, 0.10, 0.09), (0.14, 0.11, 0.02, 0.085, 0.075), (0.26, 0.09, 0.04, 0.07, 0.06),
                  (0.38, 0.05, 0.05, 0.075, 0.045), (0.47, 0.025, 0.05, 0.10, 0.025), (0.53, 0.015, 0.05, 0.08, 0.015),
                  (0.56, 0.01, 0.05, 0.02, 0.01)], 10, wobble=0.10, seed=6)
    skid = runnel(-0.30, 0.0, 0.08, 0.34, 0.08, seed=7)
    return merge(body, reach, skid)


def keeper():
    """A plain warm mannequin for SCALE only (not the keeper model). Lofted the same way."""
    trunk = loft([(0, 0.70, 0, 0.13, 0.09), (0, 0.85, 0, 0.14, 0.09), (0, 1.05, 0, 0.16, 0.10),
                  (0, 1.30, 0, 0.19, 0.10), (0, 1.40, 0, 0.10, 0.07), (0, 1.46, 0, 0.05, 0.05),
                  (0, 1.52, 0, 0.10, 0.11), (0, 1.62, 0, 0.11, 0.115), (0, 1.70, 0, 0.03, 0.03)], 12, False)
    # vertical lofts: the spine helper builds along any direction
    legs = [loft([(x, 0.0, 0.02, 0.07, 0.05), (x, 0.38, 0, 0.065, 0.065), (x, 0.74, 0, 0.08, 0.08)], 8, False)
            for x in (-0.08, 0.08)]
    arms = [loft([(x, 1.33, 0, 0.05, 0.05), (x * 1.15, 1.0, 0, 0.045, 0.045), (x * 1.2, 0.72, 0.02, 0.04, 0.04)],
                 8, False) for x in (-0.24, 0.24)]
    return merge(trunk, *legs, *arms)


# ── render ───────────────────────────────────────────────────────────────────────────────────────
def view(yaw, pitch):
    a, b = math.radians(yaw), math.radians(pitch)
    Ry = np.array([[math.cos(a), 0, math.sin(a)], [0, 1, 0], [-math.sin(a), 0, math.cos(a)]])
    Rx = np.array([[1, 0, 0], [0, math.cos(b), -math.sin(b)], [0, math.sin(b), math.cos(b)]])
    return Rx @ Ry


def render(objs, W, H, yaw, pitch, span, centre, ground=True):
    """objs: list of (V, F, colour, spec). Orthographic; `span` world units across W; `centre` = world xyz at
    the image centre. Lambert + a wet Blinn highlight (the brief: low roughness, borrowed sheen, no glow)."""
    R = view(yaw, pitch)
    s = W / span
    img = np.zeros((H, W, 3))
    # ground: a pale earth so near-black reads, darkening with distance
    yy = np.linspace(0, 1, H)[:, None]
    img[:] = (np.array([0.60, 0.58, 0.52])[None, :] * (0.86 + 0.14 * yy))[:, None, :] if ground else 0.15
    zbuf = np.full((H, W), -1e9)
    shadow = np.zeros((H, W), bool)
    L = np.array([-0.45, 0.80, 0.40]); L /= np.linalg.norm(L)
    Vdir = R.T @ np.array([0, 0, 1.0])
    Hh = (L + Vdir); Hh /= np.linalg.norm(Hh)
    C = np.array(centre)

    def proj(P):
        Q = (P - C) @ R.T
        return Q[:, 0] * s + W / 2, H / 2 - Q[:, 1] * s, Q[:, 2]

    def raster(V, F, fn):
        px, py, pz = proj(V)
        for f in F:
            x, y = px[f], py[f]
            x0, x1 = int(max(0, math.floor(x.min()))), int(min(W - 1, math.ceil(x.max())))
            y0, y1 = int(max(0, math.floor(y.min()))), int(min(H - 1, math.ceil(y.max())))
            if x1 < x0 or y1 < y0:
                continue
            xs, ys = np.meshgrid(np.arange(x0, x1 + 1) + 0.5, np.arange(y0, y1 + 1) + 0.5)
            d0 = (x[1] - x[0]) * (ys - y[0]) - (y[1] - y[0]) * (xs - x[0])
            d1 = (x[2] - x[1]) * (ys - y[1]) - (y[2] - y[1]) * (xs - x[1])
            d2 = (x[0] - x[2]) * (ys - y[2]) - (y[0] - y[2]) * (xs - x[2])
            inside = ((d0 >= 0) & (d1 >= 0) & (d2 >= 0)) | ((d0 <= 0) & (d1 <= 0) & (d2 <= 0))
            if inside.any():
                fn(f, xs.astype(int)[inside], ys.astype(int)[inside], d0[inside], d1[inside], d2[inside], pz)

    if ground:  # contact shadow: each mesh squashed onto the ground along the light
        for V, F, _, _ in objs:
            Sv = V.copy(); Sv[:, 0] -= Sv[:, 1] * L[0] / L[1]; Sv[:, 2] -= Sv[:, 1] * L[2] / L[1]; Sv[:, 1] = 0
            raster(Sv, F, lambda f, xs, ys, *_: shadow.__setitem__((ys, xs), True))
        img[shadow] *= 0.62

    for V, F, col, spec in objs:
        fnr = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]])
        VN = np.zeros_like(V)
        for k in range(3):
            np.add.at(VN, F[:, k], fnr)
        VN /= np.linalg.norm(VN, axis=1, keepdims=True).clip(1e-12)

        def shade(f, xs, ys, d0, d1, d2, pz):
            area = d0 + d1 + d2; area[np.abs(area) < 1e-9] = 1e-9
            b0, b1, b2 = d1 / area, d2 / area, d0 / area
            z = pz[f[0]] * b0 + pz[f[1]] * b1 + pz[f[2]] * b2
            sel = z > zbuf[ys, xs]
            if not sel.any():
                return
            xs, ys, z = xs[sel], ys[sel], z[sel]
            nn = VN[f[0]] * b0[sel, None] + VN[f[1]] * b1[sel, None] + VN[f[2]] * b2[sel, None]
            nn /= np.linalg.norm(nn, axis=1, keepdims=True).clip(1e-12)
            lam = np.clip(nn @ L, 0, 1)
            sky = 0.5 + 0.5 * nn[:, 1]
            sp = (np.clip(nn @ Hh, 0, 1) ** 40 + 0.12 * (1 - abs(nn[:, 2])) ** 3) * spec
            c = col[None, :] * (0.55 + 0.5 * sky[:, None] + 1.25 * lam[:, None]) + sp[:, None]
            zbuf[ys, xs] = z
            img[ys, xs] = c
        raster(V, F, shade)
    return np.clip(img, 0, 1)


def to_im(a):
    return Image.fromarray((a * 255).astype(np.uint8))


def main(out):
    os.makedirs(out, exist_ok=True)
    vars_ = {"A": ("smear drag", variant_a()), "B": ("slug pull", variant_b()), "C": ("reach drag", variant_c())}
    kv, kf = keeper()
    KEEP = np.array([0.80, 0.68, 0.52])
    stats = {}
    PW, PH = 520, 360
    rows = []
    for key, (name, (V, F)) in vars_.items():
        stats[key] = {"name": name, "tris": int(len(F)), "verts": int(len(V)),
                      "length": round(float(V[:, 0].max() - V[:, 0].min()), 2),
                      "width": round(float(V[:, 2].max() - V[:, 2].min()), 2),
                      "height": round(float(V[:, 1].max()), 2)}
        obj = [(V, F, GREY, 0.55)]
        close = render(obj, PW, PH, yaw=-35, pitch=28, span=1.25, centre=(0.0, 0.08, 0.0))
        side = render(obj, PW, PH, yaw=0, pitch=6, span=1.25, centre=(0.0, 0.10, 0.0))
        # keeper for scale: crawler at the keeper's feet, facing the keeper (toward the brightest thing)
        Vs = V.copy(); Vs[:, 0] += -0.55
        scale = render([(kv + [0.35, 0, 0], kf, KEEP, 0.15), (Vs, F, GREY, 0.55)], PW, PH, yaw=-20, pitch=12,
                       span=2.7, centre=(0.0, 0.88, 0.0))
        # many on screen: eight of them at game-camera distance, swarming one way
        many = []
        for i in range(8):
            a = RNG.uniform(-0.5, 0.5); sc = RNG.uniform(0.8, 1.1)
            R2 = np.array([[math.cos(a), 0, math.sin(a)], [0, 1, 0], [-math.sin(a), 0, math.cos(a)]])
            off = np.array([RNG.uniform(-2.2, 1.6), 0, RNG.uniform(-1.6, 1.6)])
            many.append(((V * sc) @ R2.T + off, F, GREY, 0.55))
        many.append((kv + [2.6, 0, 0.2], kf, KEEP, 0.15))
        crowd = render(many, PW, PH, yaw=-30, pitch=48, span=6.5, centre=(0.3, 0.3, 0.0))
        for nm, im in (("close", close), ("side", side), ("scale", scale), ("many", crowd)):
            to_im(im).save(f"{out}/{key.lower()}-{nm}.png")
        rows.append((key, name, [close, side, scale, crowd]))

    # the sheet
    pad, head = 14, 34
    Wt = 4 * PW + 5 * pad
    Ht = head + 3 * (PH + pad + 26) + pad + 30
    sheet = Image.new("RGB", (Wt, Ht), (22, 22, 26))
    d = ImageDraw.Draw(sheet)
    try:
        f1 = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", 20)
        f2 = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf", 15)
    except OSError:
        f1 = f2 = ImageFont.load_default()
    d.text((pad, 8), "M357 crawler look sheet  (pick A / B / C)   cols: 3/4 close · side · keeper for scale · eight at game distance",
           fill=(230, 230, 230), font=f1)
    y = head
    for key, name, ims in rows:
        st = stats[key]
        d.text((pad, y + 2), f"{key}  {name}   {st['tris']} tris · {st['length']} long · {st['height']} tall "
               f"(keeper {KEEPER_H})", fill=(220, 215, 200), font=f2)
        y += 24
        for i, im in enumerate(ims):
            sheet.paste(to_im(im), (pad + i * (PW + pad), y))
        y += PH + pad
    d.text((pad, y + 2), "Hollow law: one wet near-black grey (warden 0x3f423d), a nucleus, no face, no kit, no glow, "
           "no legs or fingers to count. Keeper = a plain scale mannequin, not the model.", fill=(170, 170, 170), font=f2)
    sheet.save(f"{out}/sheet.png")
    sheet.convert("RGB").save(f"{out}/sheet.jpg", quality=88)
    json.dump(stats, open(f"{out}/stats.json", "w"), indent=1)
    print(json.dumps(stats))


if __name__ == "__main__":
    main(sys.argv[1] if len(sys.argv) > 1 else "docs/looks/m357-crawler-2026-12-01")
