"""BETA M384: one look sheet. Left: the layout plan on the real ground (plan.py). Right: directions A/B/C (concept.py),
game camera + top-down each.   python3 tools/art/m384/sheet.py <work_dir> <out.jpg>"""
import sys, os
from PIL import Image, ImageDraw, ImageFont
W, OUT = sys.argv[1:3]
F = '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf'; FB = '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'
f13, f17, f22 = ImageFont.truetype(F, 13), ImageFont.truetype(FB, 17), ImageFont.truetype(FB, 22)
plan = Image.open(f'{W}/plan.png').convert('RGB'); PS = 900; plan = plan.resize((PS, PS))
RH = 268; GW = int(760 * RH / 420); TW = RH; CW = GW + TW + 4
S = Image.new('RGB', (PS + 16 + CW, 52 + 3 * (RH + 30) + 40), (246, 242, 232)); D = ImageDraw.Draw(S)
D.text((12, 12), "M384 · the Thistledown Fair settled as a carnival inside Lingston (look only) · pick A/B/C + rides + schedule", font=f22, fill=(40, 30, 20))
S.paste(plan, (0, 52))
T = {'a': 'A  BIG TOP STRIPES (troupe canvas, pennants)', 'b': "B  GARDEN FAIR (stalls = planters, hedged grounds)", 'c': 'C  LANTERN FAIR (Co. gold + ink, mana lanterns)'}
for i, k in enumerate('abc'):
    x0, y0 = PS + 16, 52 + i * (RH + 30)
    D.text((x0, y0 + 4), T[k], font=f17, fill=(40, 30, 20))
    S.paste(Image.open(f'{W}/{k}-game.png').convert('RGB').resize((GW, RH)), (x0, y0 + 28))
    S.paste(Image.open(f'{W}/{k}-top.png').convert('RGB').transpose(Image.FLIP_TOP_BOTTOM).resize((TW, TW)), (x0 + GW + 4, y0 + 28))
D.text((10, S.height - 30), "Plan: ATC frame, Green's front = down (toward spawn); blue = stream; brown = the baked road; gold = the 300 m kept square. Renders: the same layout compressed, keeper at the carnival gate.", font=f13, fill=(40, 30, 20))
S.save(OUT, quality=78, optimize=True); print(OUT, S.size, os.path.getsize(OUT))
