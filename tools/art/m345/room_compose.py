"""M345/M359 card-room concept sheet: 3 room directions (room_gen.py, flux-1.1-pro) + the queue panel mock Alex described 12-02
(4 chairs, big round green JOIN that swaps to a red LEAVE, yellowish HOW TO PLAY lower-left, buy-in 50-50,000 Marks, winner
takes all). Panel = PIL mock of a code-built panel (the game draws it in CSS). Words on it are plain UI labels for @lark.
  python3 room_compose.py ROOMDIR OUTDIR"""
import sys, math
from PIL import Image, ImageDraw, ImageFont, ImageFilter, ImageEnhance
SANS = '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'
SANS_R = '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf'
F = lambda p, s: ImageFont.truetype(p, s)
VIO, GOLD, GREEN, RED, AMBER = (139, 92, 246), (212, 168, 67), (34, 197, 94), (220, 38, 38), (234, 179, 8)
PICK = {'A': 'A-345', 'B': 'B-345', 'C': 'C-345'}
LABEL = {
 'A': ('A  LANTERN WELL (hub idea)', ['small dark room lit only by the table', 'tabletop = violet mana under glass, cards = light',
       'a light rim per seat brightens when you sit', 'conduits run from the table into the walls', 'conduits + rim pulse on the beat']),
 'B': ('B  ORRERY', ['the table is a dark ring over a turning mana core', 'gold rings turn overhead in time with the music',
       'four seats on a raised dais, each with a light ring', 'most "machine", least tavern']),
 'C': ('C  TAVERN CIRCUIT', ['the Mug\'s own wood + stone room, candle-warm', 'only the TABLE is mana tech: a lit circuit inlay',
       'brass conduits from the legs into the floor', 'closest to canon\'s "one warm room"; futurism only in the table']),
}

def btn_round(d, cx, cy, r, col, text, f):
    for k in range(10, 0, -1): d.ellipse((cx - r - k * 2, cy - r - k * 2, cx + r + k * 2, cy + r + k * 2), fill=col + (int(10 + 6 * (10 - k)),))
    d.ellipse((cx - r, cy - r, cx + r, cy + r), fill=tuple(int(v * 0.8) for v in col) + (255,), outline=tuple(min(255, v + 80) for v in col) + (255,), width=5)
    d.ellipse((cx - r + 22, cy - r + 14, cx + r - 22, cy - r // 3), fill=tuple(min(255, int(v * 0.8) + 40) for v in col) + (255,))
    w = d.textlength(text, font=f); d.text((cx - w / 2, cy - f.size * 0.6), text, font=f, fill=(255, 255, 255, 255))

def chair(d, cx, cy, ang, state):
    """a chair seen from above at angle ang around the table: you = gold, taken = violet, empty = outline"""
    col = {'you': GOLD, 'taken': VIO, 'empty': (120, 115, 140)}[state]
    ca, sa = math.cos(ang), math.sin(ang)
    pts = [(-26, -22), (26, -22), (26, 22), (-26, 22)]
    rot = lambda x, y: (cx + x * ca - y * sa, cy + x * sa + y * ca)
    fill = col + ((235,) if state != 'empty' else (0,))
    d.polygon([rot(y, x) for x, y in pts], fill=fill, outline=col + (255,), width=4)
    d.line([rot(30, -26), rot(30, 26)], fill=col + (255,), width=9)  # chair back, away from the table

def panel(state):
    """the queue panel at 2x; state 'join' (2 regulars seated, 2 free) or 'leave' (you sat, countdown)"""
    Wp, Hp = 900, 760; im = Image.new('RGBA', (Wp, Hp), (0, 0, 0, 0)); d = ImageDraw.Draw(im, 'RGBA')
    d.rounded_rectangle((0, 0, Wp - 1, Hp - 1), 36, fill=(12, 10, 24, 236), outline=VIO + (255,), width=4)
    d.rounded_rectangle((14, 14, Wp - 15, Hp - 15), 28, outline=VIO + (90,), width=2)
    for x in (60, Wp - 60): d.line([(x, 14), (x, 50)], fill=GOLD + (200,), width=3)
    d.text((60, 52), 'Card table', font=F(SANS, 44), fill=(240, 228, 200, 255))
    d.text((60, 108), 'Magii  ·  4 seats', font=F(SANS_R, 26), fill=(170, 160, 190, 255))
    # the table seen from above, 4 chairs
    tx, ty, tr = 250, 370, 120
    for k in range(8, 0, -1): d.ellipse((tx - tr - k * 5, ty - tr - k * 5, tx + tr + k * 5, ty + tr + k * 5), fill=VIO + (int(4 + 3 * (8 - k)),))
    d.ellipse((tx - tr, ty - tr, tx + tr, ty + tr), fill=(60, 36, 120, 255), outline=(190, 160, 255, 255), width=4)
    d.ellipse((tx - tr + 30, ty - tr + 30, tx + tr - 30, ty + tr - 30), outline=(150, 120, 230, 160), width=2)
    seats = ['empty', 'taken', 'empty', 'taken'] if state == 'join' else ['you', 'taken', 'empty', 'taken']  # seat 0 = nearest you
    for i, s in enumerate(seats):
        a = math.pi / 2 + i * math.pi / 2; chair(d, tx + math.cos(a) * (tr + 48), ty + math.sin(a) * (tr + 48), a, s)
    # right column: buy-in + JOIN / LEAVE
    x0 = 470
    d.text((x0, 170), 'Buy-in', font=F(SANS, 28), fill=(220, 210, 235, 255))
    d.rounded_rectangle((x0, 210, x0 + 360, 278), 14, fill=(28, 24, 46, 255), outline=GOLD + (220,), width=3)
    d.text((x0 + 22, 222), '500', font=F(SANS, 38), fill=(255, 240, 200, 255)); d.text((x0 + 250, 230), 'Marks', font=F(SANS_R, 26), fill=GOLD + (255,))
    d.text((x0, 290), '50 - 50,000  ·  Winner takes all', font=F(SANS_R, 22), fill=(170, 160, 190, 255))
    if state == 'join': btn_round(d, x0 + 180, 470, 118, GREEN, 'JOIN', F(SANS, 52))
    else:
        btn_round(d, x0 + 180, 470, 118, RED, 'LEAVE', F(SANS, 46))
        d.text((x0 + 70, 604), 'Table fills in 4:32', font=F(SANS_R, 24), fill=(200, 190, 220, 255))
    # HOW TO PLAY lower-left, yellowish
    d.rounded_rectangle((44, Hp - 112, 330, Hp - 44), 34, fill=(120, 92, 10, 255), outline=AMBER + (255,), width=4)
    w = d.textlength('HOW TO PLAY', font=F(SANS, 28)); d.text((187 - w / 2, Hp - 94), 'HOW TO PLAY', font=F(SANS, 28), fill=(255, 236, 170, 255))
    return im

if __name__ == '__main__':
    rd, out = sys.argv[1:3]
    SW, PAD = 1680, 24; tw = (SW - 4 * PAD) // 3; th = tw * 9 // 16
    sheet = Image.new('RGB', (SW, 1400), (18, 16, 26)); d = ImageDraw.Draw(sheet)
    d.text((PAD, 20), 'M345 / M359  The Magii card room: 3 directions + the queue panel', font=F(SANS, 28), fill=(240, 225, 190))
    d.text((PAD, 58), "Alex 12-02: a 3D room, the table is the focus, every seated player visible from your seat; mana tech, matched to the "
           "futuristic music.  The TABLE IS THE DOOR (canon efd99d8).", font=F(SANS_R, 17), fill=(185, 175, 165))
    d.text((PAD, 80), 'Concept renders (flux-1.1-pro, commercial). Seated players are faceless stand-ins: who sits (regulars, chord mates) is '
           'the game\'s, not the art\'s. In-engine: first person from your chair.', font=F(SANS_R, 17), fill=(185, 175, 165))
    y = 118
    for i, k in enumerate('ABC'):
        x = PAD + i * (tw + PAD); im = Image.open(f'{rd}/{PICK[k]}.png').convert('RGB').resize((tw, th), Image.LANCZOS)
        sheet.paste(im, (x, y)); t, bl = LABEL[k]
        d.text((x, y + th + 10), t, font=F(SANS, 22), fill=(230, 200, 140))
        for j, b in enumerate(bl): d.text((x, y + th + 42 + j * 24), '·  ' + b, font=F(SANS_R, 17), fill=(195, 185, 175))
    y += th + 42 + 5 * 24 + 26
    d.text((PAD, y), 'The queue panel (click the table in the world): JOIN state over the room backdrop, then the same panel after you sit.',
           font=F(SANS, 20), fill=(230, 200, 140)); y += 36
    bw = 1000; bh = bw * 9 // 16
    bg = Image.open(f'{rd}/A-3451.png').convert('RGB').resize((bw, bh), Image.LANCZOS)
    bg = ImageEnhance.Brightness(bg.filter(ImageFilter.GaussianBlur(5))).enhance(0.45).convert('RGBA')
    pj = panel('join').resize((450, 380), Image.LANCZOS); bg.alpha_composite(pj, ((bw - 450) // 2, (bh - 380) // 2))
    sheet.paste(bg.convert('RGB'), (PAD, y))
    pl = panel('leave').resize((450, 380), Image.LANCZOS); lx = PAD + bw + 40
    sheet.paste(pl, (lx, y), pl)
    notes = ['JOIN (green, round) swaps to LEAVE (red) once you sit.', 'Chairs: violet = seated, outline = free, gold = you.',
             'When you sit, a ~5 min countdown fills the table;', '  a private table = PLAY and NPCs fill it (M359 12-02).',
             'Buy-in field: 50 to 50,000 Marks, winner takes all.', 'HOW TO PLAY (amber, lower-left) opens the rules slides.',
             'Mock text + numbers are placeholders; labels for @lark:', '  Card table, Buy-in, Marks, Winner takes all, JOIN,',
             '  LEAVE, HOW TO PLAY, Table fills in m:ss.']
    for j, n in enumerate(notes): d.text((lx, y + 396 + j * 22), n, font=F(SANS_R, 16), fill=(195, 185, 175))
    sheet = sheet.crop((0, 0, SW, max(y + bh, y + 396 + len(notes) * 22) + 24))
    sheet.save(f'{out}/room.jpg', quality=88); print(sheet.size)
