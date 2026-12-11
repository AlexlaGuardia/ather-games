# M560 look sheet: current emoji row vs spirit emotes, at real chip size (1x CSS px) and 2x.
import sys, json
from PIL import Image, ImageDraw, ImageFont
R, OUT = sys.argv[1], sys.argv[2]
SET = json.load(open(sys.argv[3]))   # [{id, emo, spirit, pose}]
EMOJI = ['👋','🙂','😄','😮','😅','👏','✨','🕯️']
TRAY = (0x13,0x11,0x1d); PARCH = (0xf3,0xe6,0xc8); EDGE = (0xd4,0xa8,0x43); BG = (0x0c,0x0b,0x12)
F = lambda s, b=False: ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans%s.ttf' % ('-Bold' if b else ''), s)
EF = ImageFont.truetype('/usr/share/fonts/truetype/noto/NotoColorEmoji.ttf', 109)
def emoji(ch, px):
    im = Image.new('RGBA', (160, 160)); ImageDraw.Draw(im).text((10, 10), ch, font=EF, embedded_color=True)
    im = im.crop(im.split()[3].getbbox()); im.thumbnail((px, px), Image.LANCZOS); return im
def art(id_, px):
    im = Image.open(f'{R}/{id_}.png').convert('RGBA'); im = im.crop(im.split()[3].getbbox())
    s = px / max(im.size); im = im.resize((max(1, round(im.width*s)), max(1, round(im.height*s))), Image.LANCZOS); return im
def paste_c(S, im, cx, cy): S.alpha_composite(im, (int(cx - im.width/2), int(cy - im.height/2)))
def chip(S, x, y, im, k):  # tray chip: 28px square, white/4% on tray, rounded 4
    d = ImageDraw.Draw(S); d.rounded_rectangle([x, y, x+28*k-1, y+28*k-1], 4*k, fill=(0x1d,0x1b,0x26)); paste_c(S, im, x+14*k, y+14*k)
def bubble(S, x, y, im, k):  # bubble: parchment, px-2.5 py-1, rounded-xl, gold edge, tail
    w, h = im.width + 20*k, im.height + 8*k; d = ImageDraw.Draw(S)
    d.rounded_rectangle([x, y, x+w, y+h], 12*k, fill=PARCH, outline=EDGE, width=k)
    d.polygon([(x+w/2-6*k, y+h-1), (x+w/2+6*k, y+h-1), (x+w/2, y+h+6*k)], fill=PARCH)
    paste_c(S, im, x+w/2, y+h/2); return w
W = 1500; S = Image.new('RGBA', (W, 1080), BG); d = ImageDraw.Draw(S)
d.text((24, 16), 'M560 Magi spirit emotes: brief look (current emoji row vs proposed spirit set). Chip sizes are the live CSS px.', font=F(18, True), fill=(240,225,190))
d.text((24, 42), 'tray chip = 28x28 (w-7 h-7), glyph 16 px   ·   bubble glyph = 22 px (text-[22px]).  Spirit art proposed at 24 px in the chip, 28 px in the bubble.  2x = how a phone (DPR 2-3) draws it.', font=F(13), fill=(190,180,160))
def row(y, label, items, kind):
    d.text((24, y), label, font=F(15, True), fill=(230,210,160))
    # tray panel 1x
    y += 26; d.rounded_rectangle([24, y, 24+260, y+48], 8, fill=TRAY, outline=(60,56,70)); d.text((30, y-1), 'tray 1x', font=F(10), fill=(140,130,150))
    for i, it in enumerate(items):
        chip(S, 32 + i*31, y+12, (emoji(it, 16) if kind == 'e' else art(it, 24)), 1)
    # tray 2x
    d.rounded_rectangle([300, y, 300+520, y+80], 10, fill=TRAY, outline=(60,56,70)); d.text((306, y-1), 'tray 2x', font=F(10), fill=(140,130,150))
    for i, it in enumerate(items):
        chip(S, 310 + i*63, y+12, (emoji(it, 32) if kind == 'e' else art(it, 48)), 2)
    # bubbles 1x on a felt strip
    d.rectangle([840, y, 1476, y+80], fill=(0x23,0x3a,0x2c)); d.text((846, y-1), 'bubble 1x', font=F(10), fill=(170,200,170))
    x = 850
    for it in items:
        x += bubble(S, x, y+16, (emoji(it, 22) if kind == 'e' else art(it, 28)), 1) + 10
    return y + 96
y = 80
y = row(y, 'NOW (live, M543 s2): 8 phone emoji', EMOJI, 'e')
ids = [s['id'] for s in SET]
y = row(y, 'PROPOSED: 8 spirit emotes (existing base-form rigs, pose only, no props)', ids, 's')
# bubble 2x for the proposed set
d.text((24, y), 'PROPOSED bubble 2x', font=F(15, True), fill=(230,210,160)); y += 26
d.rectangle([24, y, 1476, y+110], fill=(0x23,0x3a,0x2c)); x = 36
for it in ids: x += bubble(S, x, y+20, art(it, 56), 2) + 22
y += 130
d.text((24, y), 'OPTION: emote bubble grows to 40 px art at 1x (the pose reads; 28 px names the spirit, not the feeling)', font=F(15, True), fill=(230,210,160)); y += 26
d.rectangle([24, y, 1476, y+80], fill=(0x23,0x3a,0x2c)); x = 36
for it in ids: x += bubble(S, x, y+12, art(it, 40), 1) + 18
y += 100
# reference cards
d.text((24, y), 'Each emote, large (for judging the pose), with its slot / spirit / pose', font=F(15, True), fill=(230,210,160)); y += 28
cw = 176
for i, s in enumerate(SET):
    x = 24 + i*(cw+8)
    d.rounded_rectangle([x, y, x+cw, y+330], 10, fill=TRAY, outline=(70,64,84))
    paste_c(S, art(s['id'], 150), x+cw/2, y+90)
    d.text((x+10, y+178), s['emo'], font=F(15, True), fill=(240,215,150))
    d.text((x+10, y+198), s['spirit'], font=F(13, True), fill=(200,190,220))
    ty = y+218
    for line in s['pose']:
        d.text((x+10, ty), line, font=F(11), fill=(185,178,170)); ty += 15
    d.text((x+10, y+292), 'at 24-28 px:', font=F(11), fill=(150,145,160)); d.text((x+10, y+308), s['read'], font=F(11, True), fill=(150,210,150) if s['read'].startswith('reads') else (230,170,110))
S.convert('RGB').save(OUT, quality=92)
print('sheet', OUT, S.size)
