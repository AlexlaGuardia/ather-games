"""Compose the M396 cloud-mill concept sheet from cloud_mill.py renders.
python3 tools/art/cloud-mill/make_sheet.py <render_dir> <out.jpg>
"""
import json, sys
from PIL import Image, ImageDraw, ImageFont

src, out = sys.argv[1], sys.argv[2]
stats = json.load(open(f'{src}/stats.json'))
PW, PH = 640, 480
LAB = 260
TOP = 100
W = LAB + 3 * PW
H = TOP + 3 * PH + 150


def font(sz, bold=False):
    for p in ([f'/usr/share/fonts/truetype/dejavu/DejaVuSans{"-Bold" if bold else ""}.ttf']):
        try:
            return ImageFont.truetype(p, sz)
        except OSError:
            pass
    return ImageFont.load_default()


TITLE = {
    'A': ('A  Timber trestle', ['4-leg braced timber tower', 'cap house + 4 cloth sails', 'net FUNNEL on a hoop above:', 'cloud drawn down into', 'a plank chute to the shed', 'shed: plank, lever press,', 'slab stacks, drying rack']),
    'B': ('B  Athercret spire', ['round athercret tower in', 'drums, wood bands, glass', 'lantern cap + 6 sails', 'net CROWN: 3 booms, 3', 'triangle nets between them', 'shed: athercret walls,', 'glass drying roof, press']),
    'C': ('C  Rigged net mast', ['one mast, 3 yards, guyed', 'with cord (ship-rigged)', 'small sails at the head,', 'top sail furled', 'big NETS slung yard to yard', 'a net sock to a hopper', 'shed: open pressing barn']),
}
img = Image.new('RGB', (W, H), (24, 20, 17))
d = ImageDraw.Draw(img)
d.text((16, 12), 'M396 CLOUD MILL concept (glossary.md:212 + CANON_GAPS M396): tall tower, sails + nets pull cloud down; shed below presses + dries athercret slabs. Idle, nets torn.', fill=(240, 232, 214), font=font(20, True))
d.text((16, 40), 'Wood, cord, cloth, glass, athercret only (moglins.md: no metal on a structure). Purple figure = keeper 1.713 m. Headless Blender Workbench, flat studio + ink outline. Colours/marks = concept, not the game shader.', fill=(200, 190, 170), font=font(16))
for r, D in enumerate('ABC'):
    y = TOP + r * PH
    for c, k in enumerate(('hero', 'shed', 'district')):
        im = Image.open(f'{src}/{D}-{k}.png').convert('RGB').resize((PW, PH))
        img.paste(im, (LAB + c * PW, y))
        d.rectangle((LAB + c * PW, y, LAB + (c + 1) * PW - 1, y + PH - 1), outline=(20, 16, 12), width=3)
    t, lines = TITLE[D]
    d.text((14, y + 14), t, fill=(250, 220, 150), font=font(21, True))
    for i, ln in enumerate(lines):
        d.text((14, y + 56 + i * 22), ln, fill=(225, 215, 195), font=font(16))
    s = stats[D]
    solid = s['mill_tris'] - s['mill_net_tris_wireframe']
    st = [f"top {s['tower_top_m']} m", f"mill {s['mill_tris']} tris", f"  (nets as cord mesh {s['mill_net_tris_wireframe']})",
          f"  solid part {solid}", f"shed {s['shed_tris']} tris", f"{len(s['materials'])} materials"]
    for i, ln in enumerate(st):
        d.text((14, y + 230 + i * 22), ln, fill=(170, 210, 170), font=font(16))
by = TOP + 3 * PH + 12
notes = [
    'Budget (UHD 630): nets as cord mesh are most of the tris. In game a net = a few alpha-cut quads with a torn net texture (~40-120 tris), so a mill + shed lands near the "solid part" + shed numbers.',
    'Draw calls: merge each mill into one mesh per material (vertex colours could fold it to 1-2), instance it: 5 mills = the material count in draw calls, not 5x. Full per-mill numbers in stats.json beside this sheet.',
    'Pick: A, B or C (or mix: e.g. A tower + B shed). Open canon questions are listed in notes.md (athercret colour, what the sails drive, mills built of athercret?, no-metal for city builds?).',
]
for i, ln in enumerate(notes):
    d.text((16, by + i * 26), ln, fill=(225, 215, 195), font=font(17))
for c, head in enumerate(['tower + shed (3/4 view)', 'press shed, keeper at the door', 'Works mock: 5 mills on athercret paving (not a layout)']):
    d.text((LAB + c * PW + 10, TOP - 26), head, fill=(250, 220, 150), font=font(16, True))
img.save(out, quality=88)
print('wrote', out, img.size)
