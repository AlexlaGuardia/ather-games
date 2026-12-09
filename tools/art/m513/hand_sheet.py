"""M513 s1: the keeper-hands concept SHEET. Per option A-D: the 6-pose render (hand_blockout_bpy.py <style>) + the option's own
rest hand pasted over the oval hands of the live keeper body crop (docs/looks/keeper-heads-2026-11-23, body scale) + the
first-person cell at reduced size. Writes OUT/sheet.jpg and OUT/<X>-poses.jpg, OUT/<X>-body.jpg.
  python3 hand_sheet.py RENDERS_DIR BODY_CROP.png OUT_DIR"""
import sys, os
from PIL import Image, ImageDraw, ImageFont, ImageOps

RD, BODY, OUT = sys.argv[1:4]
os.makedirs(OUT, exist_ok=True)
NAMES = {'A': 'Puffy toon glove', 'B': 'Stitched leather mitt', 'C': 'Carved wood toy', 'D': 'Chunky clay'}
POSES = ['rest / open', 'gun grip', 'point', 'peace', 'thumbs up', 'first-person (back, on a grip)']
BG = (239, 228, 204)
FB = '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'
F = lambda n: ImageFont.truetype(FB, n)
# the body crop's oval hands (x, y, w, h), found by a dark-blob label pass; 'erase' = the next keeper's hand peeking in
OVALS = [(48, 373, 55, 73, False), (292, 373, 55, 73, True), (365, 430, 49, 62, False), (584, 430, 47, 62, True)]
ERASE = [(609, 348, 54, 70)]


def poses_img(x):
    im = Image.open(f'{RD}/{x}.png').convert('RGB')
    d = ImageDraw.Draw(im)
    for i, n in enumerate(POSES):
        cx, cy = (i % 3) * 512 + 256, (i // 3) * 512 + 492
        d.text((cx, cy), n, font=F(30), fill=(60, 40, 25), anchor='ms')
    return im


def body_img(x):
    im = Image.open(BODY).convert('RGB'); d = ImageDraw.Draw(im)
    for (bx, by, w, h, *_ ) in OVALS + [(*e, False) for e in ERASE]:
        d.ellipse((bx - 4, by - 4, bx + w + 4, by + h + 4), fill=BG)
    hand = Image.open(f'{RD}/{x}-rest.png').convert('RGBA')
    hand = hand.crop(hand.getbbox())
    for (bx, by, w, h, mirror) in OVALS:
        H = int(h * 1.45); W = int(hand.width * H / hand.height)
        hd = hand.resize((W, H), Image.LANCZOS)
        if mirror:
            hd = ImageOps.mirror(hd)
        im.paste(hd, (bx + w // 2 - W // 2, by + h - H + 6), hd)
    return im


rows = []
for x in 'ABCD':
    p = poses_img(x); b = body_img(x)
    p.save(f'{OUT}/{x}-poses.jpg', quality=88); b.save(f'{OUT}/{x}-body.jpg', quality=88)
    ph = 760; p2 = p.resize((int(p.width * ph / p.height), ph), Image.LANCZOS)
    b2 = b.resize((int(b.width * ph / b.height), ph), Image.LANCZOS)
    row = Image.new('RGB', (p2.width + b2.width + 30, ph + 90), (28, 20, 14))
    d = ImageDraw.Draw(row)
    d.text((14, 12), f'{x}  {NAMES[x]}', font=F(58), fill=(245, 232, 205))
    row.paste(p2, (0, 90)); row.paste(b2, (p2.width + 30, 90))
    d.text((p2.width + 44, 100), 'on a keeper, body scale', font=F(26), fill=(90, 70, 50))
    rows.append(row)
W = max(r.width for r in rows)
head = 190
sheet = Image.new('RGB', (W, head + sum(r.height + 24 for r in rows)), (28, 20, 14))
d = ImageDraw.Draw(sheet)
d.text((14, 14), 'M513 s1 keeper hands: pick A / B / C / D (or mix)', font=F(64), fill=(245, 232, 205))
d.text((14, 92), 'Rig as Alex set it: thumb (2 joints), index + middle separate, ring + pinky = ONE flipper.', font=F(30), fill=(200, 180, 150))
d.text((14, 130), 'Right hand, the glove seat gem on the back. Colour follows the keeper hand colour.', font=F(30), fill=(200, 180, 150))
y = head
for r in rows:
    sheet.paste(r, (0, y)); y += r.height + 24
sheet.save(f'{OUT}/sheet.jpg', quality=86)
print(sheet.size)
