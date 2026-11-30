"""IDLE-PROPS s1 sheet + loop.  python3 sheet.py <frames dir>   (frames: render_owl.py of voltowrak-idle-bolts.glb, see README)
-> ../voltowrak-idle-bolts-sheet.jpg (12 key frames, three-quarter, + 4 front) and ../voltowrak-idle-bolts.gif (+ .mp4 if ffmpeg) of the loop."""
import os, sys, json, glob, shutil, subprocess
from PIL import Image, ImageDraw
HERE = os.path.dirname(os.path.abspath(__file__)); D = os.path.join(HERE, '..'); FR = sys.argv[1]
M = json.load(open(os.path.join(D, 'voltowrak-idle-bolts.json'))); T = M['dur_s']
KEYS = (0.10, 0.3333, 0.3444, 0.3556, 0.40, 0.473, 0.53, 0.6444, 0.6556, 0.6667, 0.6889, 0.90); FRONT = (0.10, 0.40, 0.473, 0.53)
LAB = {0: 'rest', 1: 'strike', 2: '', 3: '', 4: 'crackle', 5: 're-strike', 6: '', 7: 'put away', 8: '', 9: '', 10: 'gone', 11: 'rest'}
def crop(p, w): a = Image.open(p).convert('RGB').crop((40, 90, 480, 500)); return a.resize((w, int(a.height * w / a.width)), Image.LANCZOS)
W = 220; keys = [crop(f'{FR}/key-{i}.png', W) for i in range(len(KEYS))]; fr = [crop(f'{FR}/side-{i}.png', W) for i in range(len(FRONT))]
h = keys[0].height; out = Image.new('RGB', (W * 6, 46 + 2 * (h + 22) + h + 22), (238, 234, 226)); d = ImageDraw.Draw(out)
d.text((8, 6), f"VOLTOWRAK (#127) idle_bolts PROOF (not wired): her stripped ground lightning summoned, crackling, put away. {T} s loop = her idle's length, body pose = live idle.", fill=(40, 30, 20))
d.text((8, 24), f"body {10080} + eyes 1174 + aura 530 tris unchanged; prop +{M['prop_tris']} tris on {M['bolts']} new bones ({M['bones_before']} -> {M['bones_after']}). Out {M['visible_frac'] * 100:.0f}% of the loop; tips land ~3 mm over the ground.", fill=(40, 30, 20))
for i, k in enumerate(keys):
    x, y = (i % 6) * W, 46 + (i // 6) * (h + 22); out.paste(k, (x, y + 18)); d.text((x + 6, y + 2), f"t {KEYS[i] * T:.2f} s  {LAB[i]}", fill=(40, 30, 20))
y = 46 + 2 * (h + 22)
for i, k in enumerate(fr): out.paste(k, (i * W, y + 18)); d.text((i * W + 6, y + 2), f"front t {FRONT[i] * T:.2f} s", fill=(40, 30, 20))
out.save(os.path.join(D, 'voltowrak-idle-bolts-sheet.jpg'), quality=86); print('sheet', out.size)
loop = [crop(p, 300) for p in sorted(glob.glob(f'{FR}/loop-*.png'), key=lambda p: int(p.rsplit('-', 1)[1][:-4]))]
loop[0].save(os.path.join(D, 'voltowrak-idle-bolts.gif'), save_all=True, append_images=loop[1:], duration=int(1000 * T / len(loop)), loop=0, optimize=True); print('gif', len(loop))
if shutil.which('ffmpeg'):
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-framerate', f'{len(loop) / T}', '-i', f'{FR}/loop-%d.png', '-vf', 'crop=440:410:40:90,scale=440:-2', '-pix_fmt', 'yuv420p', '-c:v', 'libx264', '-crf', '24', os.path.join(D, 'voltowrak-idle-bolts.mp4')], check=True); print('mp4')
