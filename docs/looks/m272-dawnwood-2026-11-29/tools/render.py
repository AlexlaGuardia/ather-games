import json, sys, math
import numpy as np
from PIL import Image, ImageDraw, ImageFont
d = json.load(open(sys.argv[1])); out = sys.argv[2]
P = np.array(d['P']).reshape(-1, 3, 3); C = np.array(d['C']).reshape(-1, 3, 3); K = np.array(d['K']).reshape(-1, 3, 3)[:, 0]
def tri(o): return np.array(o['P']).reshape(-1, 3, 3), np.array(o['K']).reshape(-1, 3, 3)[:, 0]
L = np.array([-0.35, 0.85, 0.4]); L /= np.linalg.norm(L)
def srgb(c): return np.where(c <= 0.0031308, c * 12.92, 1.055 * np.power(np.clip(c, 0, 1), 1 / 2.4) - 0.055)
def lin(h): c = np.array([int(h[i:i+2], 16) / 255 for i in (1, 3, 5)]); return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)
def render(T, yaw, W=520, H=600, scale=52, K=K):
    cy, sy = math.cos(yaw), math.sin(yaw)
    R = np.array([[cy, 0, sy], [0, 1, 0], [-sy, 0, cy]])
    pitch = math.radians(-14); cp, sp = math.cos(pitch), math.sin(pitch)
    Rx = np.array([[1, 0, 0], [0, cp, -sp], [0, sp, cp]])
    V = T @ R.T @ Rx.T
    img = Image.new('RGB', (W, H), (246, 238, 220)); dr = ImageDraw.Draw(img)
    # ground disc
    dr.ellipse([W/2 - 190, H - 95 - 40, W/2 + 190, H - 95 + 40], fill=(196, 190, 120))
    n = np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0]); nl = np.linalg.norm(n, axis=1); ok = nl > 1e-9
    n[ok] /= nl[ok, None]
    order = np.argsort(V[:, :, 2].mean(1))  # far (neg z towards camera?) camera looks -z: larger z = nearer
    for i in order:
        if not ok[i]: continue
        nv = n[i] @ R.T @ Rx.T
        if nv[2] <= 0: continue
        lam = max(0.0, float(n[i] @ L))
        c = K[i] * (0.45 + 0.75 * lam)
        rgb = tuple(int(x * 255) for x in srgb(np.clip(c, 0, 1)))
        pts = [(W / 2 + v[0] * scale, H - 95 - v[1] * scale) for v in V[i]]
        dr.polygon(pts, fill=rgb)
    return img
GP = np.array(d['GP']).reshape(-1, 3, 3); GK = np.array(d['GK']).reshape(-1, 3, 3)[:, 0]
S = 38
full = render(P, 0.5, scale=S); cut = render(C, 0.5, scale=S); full2 = render(P, 2.3, scale=S); cut2 = render(C, 2.3, scale=S)
# FAR: dawnwood has no far LOD (<= ~72 inside the draw ring): the same model, small, as at ~60 m; beside it a goldwood at the same scale
far = render(P, 0.5, scale=11); farc = render(C, 0.5, scale=11)
both = render(np.concatenate([P + np.array([-3.2, 0, 0]), GP * 1.0 + np.array([6.2, 0, 0])]), 0.0, scale=S * 0.62, K=np.concatenate([K, GK]))
art = Image.open('/root/athernyx/assets/nodes/locked/dawnwood.png').convert('RGB').resize((600, 600))
ref = Image.open('/root/athernyx/assets/nodes/locked/ref-dawnwood-pruned.png').convert('RGB').resize((600, 600))
sheet = Image.new('RGB', (520 * 3 + 600, 600 * 2 + 50), (255, 255, 255))
for im, xy in [(full, (0, 50)), (cut, (520, 50)), (far, (1040, 50)), (art, (1560, 50)), (full2, (0, 650)), (cut2, (520, 650)), (both, (1040, 650)), (ref, (1560, 650))]: sheet.paste(im, xy)
dr = ImageDraw.Draw(sheet)
try: f = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', 22)
except Exception: f = None
for x, t in [(10, 'FULL (one model, no LOD)'), (530, 'PRUNED (depleted)'), (1050, 'FAR: same model, small'), (1570, 'locked art / ref pruned (rough)')]: dr.text((x, 10), t, fill=(30, 30, 30), font=f)
dr.text((1050, 660), 'vs goldwood (right), same scale', fill=(30, 30, 30), font=f)
sheet.save(out, quality=88)
print('saved', out)
