"""old (glb at the icon's commit) + new (HEAD glb) renders at candidate orthos; pick the ortho whose OLD crop best matches the shipped icon."""
import subprocess, sys, os, json
from PIL import Image, ImageChops, ImageStat
R = '/root/ather-games'; H = os.path.dirname(os.path.abspath(__file__)); W = f'{H}/work'; os.makedirs(W, exist_ok=True)
# name: (icon sha, clip:t, cy, cz)
F = dict(vulnarceth=('7279943b','idle:0',.25,'.62'), vulnitar=('c85f89f9','idle:0',.25,'.62'), vulnixeth=('c85f89f9','idle:0',.25,'.62'),
 cragkor=('079f1879','idle:0',0,'.62'), craglaya=('079f1879','idle:0',0,'.62'), craglix=('079f1879','idle:0',0,'.62'),
 marlothar=('fbb85663','idle:0',0,'.62'), marnami=('fbb85663','idle:0',0,'.62'),
 obsidaya=('2791e26c','idle:0',0,'2.2'), noctithar=('9fb5825f','idle:0.1',0,'.62'), undelle=('07f47fda','idle:0.1',0,'.62'), noctivex=('9fb5825f','idle:0.1',0,'.62'),
 aurlok=('9ab8acb7','idle:0',0,'.75'), lumixok=('21e1e26c','idle:0',0,'.52'), marisse=('21e1e26c','idle:0',0,'.52'), lumixis=('21e1e26c','idle:0',0,'.52'),
 arcvik=('136ff290','idle:0',0,'.62'), oregrak=('adfa67fd','idle:0',0,'.62'), croakorelle=('f9d714ec','idle:0',0,'.62'),
 tidarok=('309ec8e2','idle:0',0,'2.2'), nimbelle=('309ec8e2','idle:0',0,'2.2'), tidareth=('309ec8e2','idle:0',0,'2.2'))
ORTHO = [round(0.8 + 0.1 * i, 2) for i in range(63)]   # 0.8 .. 7.0
def crop(p):
    a = Image.open(p).convert('RGB'); bg = Image.new('RGB', a.size, a.getpixel((2, 2))); bb = ImageChops.difference(a, bg).point(lambda v: 255 if v > 12 else 0).getbbox()
    if bb is None: return None, (0, 0, a.width, a.height)
    x0, y0, x1, y1 = bb
    cx, cy, r = (x0 + x1) // 2, (y0 + y1) // 2, max(x1 - x0, y1 - y0) // 2 + 8; return a.crop((cx - r, cy - r, cx + r, cy + r)).resize((160, 160), Image.LANCZOS), (x0, y0, x1, y1)
def diff(a, b): return sum(ImageStat.Stat(ImageChops.difference(a, b)).mean) / 3
def render(glb, pre, clip, cy, cz, orthos):
    subprocess.run(['/opt/blender/blender', '-b', '-P', f'{H}/render_multi.py', '--', glb, pre, clip, 'three', str(cy), cz, ','.join(map(str, orthos))], check=True, capture_output=True)
res = {}
names = sys.argv[1:] or list(F)
for n in names:
    sha, clip, cy, cz = F[n]
    old = f'{W}/{n}-old.glb'; open(old, 'wb').write(subprocess.run(['git', '-C', R, 'show', f'{sha}:public/open/spirits/{n}-rigged.glb'], capture_output=True, check=True).stdout)
    icon = Image.open(f'{R}/public/open/spirits/{n}-icon.png').convert('RGB'); icon.save(f'{W}/{n}-icon-before.png')
    render(old, f'{W}/{n}-old', clip, cy, cz, ORTHO)
    best = None
    for s in ORTHO:
        p = f'{W}/{n}-old-{s:.3f}.png'; a = Image.open(p).convert('RGB')
        c, bb = crop(p)
        if bb[0] <= 1 or bb[1] <= 1 or bb[2] >= a.width - 1 or bb[3] >= a.height - 1: continue   # clipped at the frame
        dd = diff(c, icon)
        if best is None or dd < best[0]: best = (dd, s)
    render(f'{R}/public/open/spirits/{n}-rigged.glb', f'{W}/{n}-new', clip, cy, cz, [best[1]])
    c, _ = crop(f'{W}/{n}-new-{best[1]:.3f}.png'); c.save(f'{W}/{n}-icon-after.png')
    res[n] = dict(ortho=best[1], old_vs_icon=round(best[0], 2), new_vs_icon=round(diff(c, icon), 2)); print(n, res[n], flush=True)
json.dump(res, open(f'{W}/res-{"-".join(names) if sys.argv[1:] else "all"}.json', 'w'), indent=1)
