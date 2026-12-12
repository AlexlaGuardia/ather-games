"""M560 s5: ONE contact sheet = the tray chip row + all 8 emote bubbles at their peak frame, with the signed words.
Inputs are the m543-magi-chat-check shots: <dir>/<leg>-chips.png + <leg>-bubble-<slot>.png.
usage: python3 tools/art/magii/m560_s5_contact.py <dir> [leg ...]   -> <dir>/contact.png (+ contact.jpg)"""
import sys
from PIL import Image, ImageDraw, ImageFont
SLOTS = ['happy', 'laugh', 'sad', 'angry', 'wow', 'gg', 'thanks', 'oops']
# lark 12-11n, signed by Alex (Magii e4a8bc0): MAIN / ALT
WORDS = {'happy': ('happy', 'Manalotl is happy'), 'laugh': ('haha', 'Croakling laughs'), 'sad': ('aw', 'Lepara is sad'),
         'angry': ('hmph', 'Noctyx is cross'), 'wow': ('wow', 'Athowl is amazed'), 'gg': ('good game', 'Vulnyx says well played'),
         'thanks': ('thank you', 'Shellmere says thanks'), 'oops': ('oops', 'Dewbear says oops')}
d = sys.argv[1]; legs = sys.argv[2:] or ['phone', 'desktop']
def font(n):
    for f in ['/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf']:
        try: return ImageFont.truetype(f, n)
        except OSError: pass
    return ImageFont.load_default()
F, FS = font(18), font(13)
BG = (24, 21, 34); CREAM = (243, 230, 200)
blocks = []
for leg in legs:
    chips = Image.open(f'{d}/{leg}-chips.png').convert('RGB')
    k = 2 if leg == 'desktop' else 1   # desktop shots are 1x: show them 2x so both legs read at the same size
    chips = chips.resize((chips.width * k, chips.height * k), Image.NEAREST)
    bubs = [Image.open(f'{d}/{leg}-bubble-{s}.png').convert('RGB') for s in SLOTS]
    bubs = [b.resize((b.width * k, b.height * k), Image.NEAREST) for b in bubs]
    blocks.append((leg, k, chips, bubs))
cellw = max(max(b.width for b in bb) for _, _, _, bb in blocks) + 64
W = max(40 + 8 * cellw, max(c.width for _, _, c, _ in blocks) + 80)
H = sum(60 + c.height + 40 + max(b.height for b in bb) + 70 for _, _, c, bb in blocks) + 50
out = Image.new('RGB', (W, H), BG); dr = ImageDraw.Draw(out)
dr.text((20, 14), 'M560 spirit emotes: tray chips (peak frame + word) and all 8 bubbles at peak (art only since s6), on prod; captions = slot + aria, not in-game', fill=CREAM, font=F)
y = 50
for leg, k, chips, bubs in blocks:
    dr.text((20, y), f'{leg} ({"390 px, 2x DPR" if leg == "phone" else "1280 px, shown 2x"}): tray chips, hover/press plays the loop', fill=(200, 190, 170), font=FS)
    out.paste(chips, (20, y + 22)); y += 22 + chips.height + 18
    dr.text((20, y), 'bubbles (frozen at the peak frame for this still; live they loop 3x)', fill=(200, 190, 170), font=FS)
    y += 22; bh = max(b.height for b in bubs)
    for i, (s, b) in enumerate(zip(SLOTS, bubs)):
        x = 20 + i * cellw
        out.paste(b, (x + (cellw - 64 - b.width) // 2, y + bh - b.height))
        dr.text((x, y + bh + 8), f'{s}', fill=(150, 140, 125), font=FS)
        dr.text((x, y + bh + 26), WORDS[s][1], fill=CREAM, font=FS)
    y += bh + 60
out.save(f'{d}/contact.png'); out.save(f'{d}/contact.jpg', quality=90)
print(f'{d}/contact.png', out.size)
