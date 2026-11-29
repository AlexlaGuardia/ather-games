# M272 gems look sheet: per gem a row: FULL (two turns) | DEPLETED (two turns) | locked art. Painter's algorithm, lit like the game
# (Lambert from the scene light + the kind's emissive on the crystal only, dimmed to 0.4 when depleted).
import json, sys, math
import numpy as np
from PIL import Image, ImageDraw, ImageFont
d = json.load(open(sys.argv[1])); out = sys.argv[2]
L = np.array([-0.35, 0.85, 0.4]); L /= np.linalg.norm(L)
def srgb(c): return np.where(c <= 0.0031308, c * 12.92, 1.055 * np.power(np.clip(c, 0, 1), 1 / 2.4) - 0.055)
def lin(h): c = np.array([int(h[i:i+2], 16) / 255 for i in (1, 3, 5)]); return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)
GLOW = {'water': ('#fff1f6', 0.28), 'earth': ('#2ad07a', 0.32), 'violet': ('#ff3a3a', 0.4), 'storm': ('#a8d4ff', 0.3)}
NAME = {'water': 'Aqual (pearl)', 'earth': 'Dinloid (emerald)', 'violet': 'Fuli (ruby)', 'storm': 'Rhyloid (diamond)'}
ART = {'water': 'gem-aqual', 'earth': 'gem-dinloid', 'violet': 'gem-fuli', 'storm': 'gem-rhyloid'}
def render(T, K, G, glow, dim, yaw, W=420, H=420, scale=150):
    cy, sy = math.cos(yaw), math.sin(yaw)
    R = np.array([[cy, 0, sy], [0, 1, 0], [-sy, 0, cy]])
    pitch = math.radians(-24); cp, sp = math.cos(pitch), math.sin(pitch)
    Rx = np.array([[1, 0, 0], [0, cp, -sp], [0, sp, cp]])
    V = T @ R.T @ Rx.T
    img = Image.new('RGB', (W, H), (246, 238, 220)); dr = ImageDraw.Draw(img)
    gy = H - 110
    dr.ellipse([W/2 - 170, gy - 45, W/2 + 170, gy + 45], fill=(168, 176, 108))
    n = np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0]); nl = np.linalg.norm(n, axis=1); ok = nl > 1e-9
    n[ok] /= nl[ok, None]
    order = np.argsort(V[:, :, 2].mean(1))
    gc, gk = lin(glow[0]), glow[1]
    for i in order:
        if not ok[i]: continue
        nv = n[i] @ R.T @ Rx.T
        if nv[2] <= 0: continue
        lam = max(0.0, float(n[i] @ L))
        c = K[i] * (0.45 + 0.75 * lam) + gc * gk * G[i] * dim
        rgb = tuple(int(x * 255) for x in srgb(np.clip(c, 0, 1)))
        pts = [(W / 2 + v[0] * scale, gy - v[1] * scale) for v in V[i]]
        dr.polygon(pts, fill=rgb)
    return img
try: f = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', 22)
except Exception: f = None
kinds = ['water', 'earth', 'violet', 'storm']
sheet = Image.new('RGB', (420 * 5, 420 * 4 + 50), (255, 255, 255)); dr = ImageDraw.Draw(sheet)
for x, t in [(10, 'FULL'), (430, 'FULL (turned)'), (850, 'DEPLETED (stubs, dim glow)'), (1270, 'DEPLETED (turned)'), (1690, 'locked art')]: dr.text((x, 12), t, fill=(30, 30, 30), font=f)
for row, k in enumerate(kinds):
    o = d[k]; P = np.array(o['P']).reshape(-1, 3, 3); C = np.array(o['C']).reshape(-1, 3, 3); K = np.array(o['K']).reshape(-1, 3, 3)[:, 0]; G = np.array(o['L']).reshape(-1, 3)[:, 0]
    y = 50 + row * 420
    for col, (T, dim, yaw) in enumerate([(P, 1, 0.6), (P, 1, 2.6), (C, 0.4, 0.6), (C, 0.4, 2.6)]):
        im = render(T, K, G, GLOW[k], dim, yaw); ImageDraw.Draw(im).text((10, 10), NAME[k], fill=(30, 30, 30), font=f); sheet.paste(im, (col * 420, y))
    art = Image.open('/root/athernyx/assets/nodes/locked/%s.png' % ART[k]).convert('RGB').resize((420, 420)); sheet.paste(art, (1680, y))
sheet.save(out, quality=86)
print('saved', out)
