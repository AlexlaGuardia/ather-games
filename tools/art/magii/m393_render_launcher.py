"""M393 s4: render the launcher views (adaptive circle/squircle, legacy round, themed) from res/ unzipped out of a built APK.
Usage: python3 tools/art/magii/m393_render_launcher.py <dir holding res/> <out.png>"""
import sys
from PIL import Image, ImageDraw
r = sys.argv[1] + '/res/mipmap-xxxhdpi-v4/'
bg = Image.open(r+'ic_launcher_background.png').convert('RGBA'); fg = Image.open(r+'ic_launcher_foreground.png').convert('RGBA')
mono = Image.open(r+'ic_launcher_monochrome.png').convert('RGBA')
view = Image.alpha_composite(bg, fg).crop((72, 72, 360, 360))   # 72dp viewport
def mask(im, shape):
    s = im.size[0]*4; m = Image.new('L', (s, s), 0); d = ImageDraw.Draw(m)
    if shape == 'circle': d.ellipse((0,0,s-1,s-1), fill=255)
    elif shape == 'squircle': d.rounded_rectangle((0,0,s-1,s-1), radius=int(s*0.3), fill=255)
    else: d.rounded_rectangle((0,0,s-1,s-1), radius=int(s*0.12), fill=255)
    out = im.copy(); out.putalpha(m.resize(im.size, Image.LANCZOS)); return out
# themed: monochrome tinted on a pale material tone
th = Image.new('RGBA', mono.size, (214, 228, 255, 255)); tint = Image.new('RGBA', mono.size, (30, 50, 100, 255)); tint.putalpha(mono.getchannel('A'))
themed = Image.alpha_composite(th, tint).crop((72,72,360,360))
W = 4*300+60; out = Image.new('RGB', (W, 520), (40, 44, 52)); d = ImageDraw.Draw(out)
tiles = [('adaptive circle', mask(view,'circle')), ('adaptive squircle', mask(view,'squircle')), ('legacy round 192', Image.open(r+'ic_launcher_round.png').convert('RGBA').resize((288,288))), ('themed (A13+)', mask(themed,'circle'))]
for i,(n,im) in enumerate(tiles):
    x = 30+i*300; out.paste(im, (x, 40), im); d.text((x, 340), n, fill=(230,230,230))
    sm = im.resize((48,48), Image.LANCZOS); out.paste(sm, (x+120, 380), sm); d.text((x+110, 440), '48 px', fill=(200,200,200))
d.text((30, 10), 'Magi launcher icon A, rendered from res/ extracted from app-debug.apk (edesk, 2183abda)', fill=(255,255,255))
out.save(sys.argv[2]); print('wrote', sys.argv[2], out.size)
