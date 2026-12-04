# BETA M421: compose Veyra's look sheet from the cells scripts/m421-veyra-sheet.mts shot -> docs/looks/m421-veyra-2026-12-04/sheet.png
from PIL import Image, ImageDraw, ImageFont
D = 'docs/looks/m421-veyra-2026-12-04'
COLS = [('current', 'NOW (reads as a boy)', "id-drawn colours: short hair, cap, apron"),
        ('a', 'A  Hunter kit kept', 'Year-600 kit: charcoal, crimson cloak, steel plates + bracers'),
        ('b', "B  Harbor-master's coat", 'charcoal coat to the ankle, crimson vest, bracers, no plates'),
        ('c', 'C  Station working kit', 'leather vest over charcoal, leather plates + bracers')]
f = lambda n: ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', n)
g = lambda n: ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf', n)
CROP = (40, 40, 700, 790); cw, ch = CROP[2] - CROP[0], CROP[3] - CROP[1]; s = 0.6; w, h = int(cw * s), int(ch * s)
TOP, LAB, PAD = 150, 70, 12
out = Image.new('RGB', (PAD + 4 * (w + PAD), TOP + 2 * (h + LAB) + 90), '#14131a'); d = ImageDraw.Draw(out)
d.text((PAD, 14), 'M421  VEYRA, the Travelers Station harbor-master: pick A / B / C', font=f(30), fill='#e8e3d8')
d.text((PAD, 58), 'Canon in every option (CANON/characters/veyra.md, LOCKED): golden blonde hair, silver streaks, past the shoulders; glacial blue eyes;', font=g(17), fill='#b8b2c6')
d.text((PAD, 82), 'deep crimson scarf; charcoal + weathered leather; runed bracers; blue mana marks. Varies (not settled for 1672): her everyday kit.', font=g(17), fill='#b8b2c6')
d.text((PAD, 106), 'Same folk rig + poses as every NPC (folk-figure.ts). Beside each: a keeper at true scale. Not wired: the game still shows NOW.', font=g(17), fill='#b8b2c6')
for c, (id, t, note) in enumerate(COLS):
    x = PAD + c * (w + PAD)
    for r, view in enumerate(['front', '34']):
        y = TOP + r * (h + LAB)
        out.paste(Image.open(f'{D}/{id}-{view}.png').convert('RGB').crop(CROP).resize((w, h)), (x, y + LAB))
        d.text((x, y + 8), t if r == 0 else t.split('  ')[0] + ('  3/4' if True else ''), font=f(20 if r == 0 else 18), fill='#f0c060' if id != 'current' else '#e07070')
        d.text((x, y + 38), (note if r == 0 else 'three-quarter view'), font=g(13), fill='#9a94a8')
d.text((PAD, out.height - 50), 'Unsettled, flagged for Magii: the Citadel Hunter badge in 1672 (left off all three); skin tone taken from the locked reference art.', font=g(16), fill='#9a94a8')
out.save(f'{D}/sheet.png'); print(out.size)
