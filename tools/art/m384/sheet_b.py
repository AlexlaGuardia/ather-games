"""BETA M384 re-plan B: one look sheet. Left: the plots-round-a-centre plan on the real ground (plan_b.py). Right: the
blockout (concept_b.py): the gate view onto the hub, event plot 1 dressed for the example week, event plot 2 'coming'.
  python3 tools/art/m384/sheet_b.py <work_dir> <out.jpg>"""
import sys, os
from PIL import Image, ImageDraw, ImageFont
W, OUT = sys.argv[1:3]
F = '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf'; FB = '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'
f13, f16, f21 = ImageFont.truetype(F, 13), ImageFont.truetype(FB, 16), ImageFont.truetype(FB, 21)
PS = 860; plan = Image.open(f'{W}/plan_b.png').convert('RGB').resize((PS, PS))
GW = 800; GH = int(GW * 500 / 960); SW = (GW - 8) // 2; SH = int(SW * 400 / 640)
S = Image.new('RGB', (PS + 16 + GW + 10, 50 + PS + 36), (246, 242, 232)); D = ImageDraw.Draw(S); INK = (40, 30, 20)
D.text((12, 12), "M384 re-plan (Alex 12-03): Fair = PLOTS joined to a CENTRE with the 3 default tents · 3 reserved plots for WEEKLY special events", font=f21, fill=INK)
S.paste(plan, (0, 50)); x0 = PS + 16; y = 50
D.text((x0, y), 'From the gate: the centre hub · CLASH blue · DASH orange · SMASH purple (+ bell)', font=f16, fill=INK)
S.paste(Image.open(f'{W}/b2-game.png').convert('RGB').resize((GW, GH)), (x0, y + 24)); y += 24 + GH + 14
D.text((x0, y), 'Event plot 1 (this week: a tougher Dash)', font=f16, fill=INK); D.text((x0 + SW + 8, y), "Event plots 2 + 3: fenced 'coming'", font=f16, fill=INK)
S.paste(Image.open(f'{W}/b2-event.png').convert('RGB').resize((SW, SH)), (x0, y + 24))
S.paste(Image.open(f'{W}/b2-coming.png').convert('RGB').resize((SW, SH)), (x0 + SW + 8, y + 24)); y += 24 + SH + 14
for line in ("Event plot: gold + ink event canvas and pennants, its own banner arch; the plot's dressing swaps each week,",
             "the kerb, lamps and spoke path stay. A fenced plot = pickets, a blank board, covered crates.",
             "Rides (plots 1-2) are OPTIONAL pending the Magii ruling; their plots fall back to more event or stall plots.",
             "Dressing shown in look B (Garden Fair, the earlier lean). The look is still open; the layout is the call here."):
    D.text((x0, y), line, font=f13, fill=INK); y += 19
D.text((10, S.height - 28), "Plan: ATC frame, Green's front = down (toward spawn); blue = stream; brown = the baked road; gold = the 300 m kept square. Blockout = procedural, owned art.", font=f13, fill=INK)
S.save(OUT, quality=78, optimize=True); print(OUT, S.size, os.path.getsize(OUT))
