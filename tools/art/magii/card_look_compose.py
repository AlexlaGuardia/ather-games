"""M359 s1: composes docs/looks/m359-2026-12-01/sheet.png from ./gen (card_look_gen.py) + the base refs + the canon letter
glyphs (public/open/icons/letter-*.svg). Frames are code (PIL here; CSS/SVG in the game). Run from this folder."""
import io, re, xml.etree.ElementTree as ET
import cairosvg
from PIL import Image, ImageDraw, ImageFont, ImageFilter, ImageOps, ImageChops
ET.register_namespace('', 'http://www.w3.org/2000/svg')
NS='{http://www.w3.org/2000/svg}'
REPO='/root/ather-games'
CARDS=[('Mana','Barrier','turtle'),('Storm','Lightning','fox'),('Earth','Stone','axolotl'),('Water','Mist','owl')]
# canon/game/magii.md element colours (Mana violet, Storm blue, Earth brown, Water teal)
EC={'Mana':(139,92,246),'Storm':(70,130,235),'Earth':(150,100,58),'Water':(32,168,160)}
B='/root/athernyx/assets/baseforms/'
BASE={'turtle':B+'shellmere_03.png','fox':'/root/athernyx/assets/glim-reference-test/glim_lumin_01.png','axolotl':B+'manalotl_01.png','owl':B+'athowl_01.png'}
SERIF='/usr/share/fonts/truetype/dejavu/DejaVuSerif-Bold.ttf'
SERIF_R='/usr/share/fonts/truetype/liberation/LiberationSerif-Regular.ttf'
SANS='/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'
F=lambda p,s: ImageFont.truetype(p,s)
W,H=500,700

def glyph(rune, mode, px, color=None):
    """the canon letter glyph (public/open/icons/letter-<rune>.svg). mode 'tablet' = the whole in-game letter item;
    'ink' = only the circuit trace in one flat colour; 'lit' = the lit trace layers, tablet dropped"""
    svg=open(f'{REPO}/public/open/icons/letter-{rune.lower()}.svg').read()
    if mode!='tablet':
        root=ET.fromstring(svg)
        for ch in list(root):
            tag=ch.tag.replace(NS,'')
            if tag in ('ellipse','path'): root.remove(ch)
            if tag=='g':
                sw=ch.get('stroke-width')
                if mode=='ink':
                    if sw!='1.25': root.remove(ch); continue
                    c='#%02x%02x%02x'%color
                    ch.set('stroke',c); ch.set('fill','none'); ch.set('stroke-width','1.6')
                    for sub in ch.iter():
                        if sub is not ch and sub.tag.replace(NS,'')=='g': sub.set('fill',c)
                elif mode=='lit' and ch.get('stroke')=='#2a2622': root.remove(ch)
        svg=ET.tostring(root,encoding='unicode')
    png=cairosvg.svg2png(bytestring=svg.encode(),output_width=px,output_height=px)
    return Image.open(io.BytesIO(png)).convert('RGBA')

def rr(d,box,r,**k): d.rounded_rectangle(box,r,**k)
def mask_round(img,r):
    m=Image.new('L',img.size,0); ImageDraw.Draw(m).rounded_rectangle((0,0,img.size[0]-1,img.size[1]-1),r,fill=255)
    out=Image.new('RGBA',img.size,(0,0,0,0)); out.paste(img,(0,0),m); return out
def ctext(d,cx,y,t,font,fill,**k):
    w=d.textlength(t,font=font); d.text((cx-w/2,y),t,font=font,fill=fill,**k)
def noise(img,amt=10,seed=1):
    import random; random.seed(seed)
    n=Image.effect_noise(img.size,amt).convert('L')
    return Image.blend(img.convert('RGB'),Image.merge('RGB',(n,n,n)),0.06)
def dark(c,f=0.45): return tuple(int(v*f) for v in c)
def light(c,f=0.55): return tuple(int(v+(255-v)*f) for v in c)

def card_today(el,rune,sp):
    """today's card face (game-board.tsx Card): dark gradient, radial-masked spirit_element art, flux-2-dev stone rune in 2 corners"""
    c=EC_today[el]; img=Image.new('RGBA',(W,H),(12,10,22,255)); d=ImageDraw.Draw(img)
    for y in range(H):
        t=max(0,1-y/(H*0.4)); d.line([(0,y),(W,y)],fill=tuple(int(12+(cc-12)*0.07*t) for cc in c)+(255,))
    art=Image.open(f'{REPO}/public/magii/spirits/{sp}_{el.lower()}.png').convert('RGBA').resize((416,416))
    m=Image.new('L',(416,416),0); ImageDraw.Draw(m).ellipse((20,30,396,386),fill=255); m=m.filter(ImageFilter.GaussianBlur(40))
    a=art.copy(); a.putalpha(ImageChops.multiply(m,Image.new('L',m.size,230))); img.alpha_composite(a,(42,142))
    rn=Image.open(f'{REPO}/public/magii/runes-sm/{rune.lower()}.png').convert('RGBA')
    img.alpha_composite(rn.resize((156,156)),(8,8)); img.alpha_composite(rn.resize((130,130)).rotate(180),(W-138,H-138))
    rr(d,(1,1,W-2,H-2),26,outline=c+(90,),width=6); d.line([(60,4),(W-60,4)],fill=c+(255,),width=8)
    return mask_round(img,26)
EC_today={'Mana':(139,92,246),'Storm':(251,191,36),'Earth':(16,185,129),'Water':(59,130,246)}

def card_A(el,rune,sp):
    """A TAVERN DECK: walnut border, parchment face, the painted base-form art in an arched window, the canon letter tablet
    in two corners, the rune name on an element ribbon"""
    c=EC[el]; img=Image.new('RGBA',(W,H),(0,0,0,0)); d=ImageDraw.Draw(img)
    rr(d,(0,0,W-1,H-1),28,fill=(74,46,28))
    face=noise(Image.new('RGB',(W-36,H-36),(240,226,196)),seed=hash(rune)%99).convert('RGBA')
    img.paste(mask_round(face,18),(18,18),mask_round(face,18))
    rr(d,(26,26,W-27,H-27),14,outline=(176,138,72),width=3)
    # arched window
    win=(70,96,W-70,500); ww,wh=win[2]-win[0],win[3]-win[1]
    art=Image.open(BASE[sp]).convert('RGBA'); art=ImageOps.fit(art,(ww,wh),centering=(0.5,0.55))
    m=Image.new('L',(ww,wh),0); md=ImageDraw.Draw(m); md.ellipse((0,0,ww,ww),fill=255); md.rectangle((0,ww//2,ww,wh),fill=255)
    img.paste(art,(win[0],win[1]),m)
    od=ImageDraw.Draw(img); od.arc((win[0]-4,win[1]-4,win[2]+4,win[1]+ww+4),180,360,fill=(176,138,72),width=6)
    od.line([(win[0]-1,win[1]+ww//2),(win[0]-1,win[3])],fill=(176,138,72),width=6); od.line([(win[2]+1,win[1]+ww//2),(win[2]+1,win[3])],fill=(176,138,72),width=6)
    od.line([(win[0]-4,win[3]+2),(win[2]+4,win[3]+2)],fill=(176,138,72),width=6)
    # ribbon
    ry=520; od.polygon([(48,ry),(W-48,ry),(W-62,ry+34),(W-48,ry+68),(48,ry+68),(62,ry+34)],fill=c)
    od.line([(60,ry+6),(W-60,ry+6)],fill=light(c,0.4),width=2)
    ctext(od,W/2,ry+12,rune.upper(),F(SERIF,38),(250,244,230))
    ctext(od,W/2,612,el,F(SERIF_R,30),dark(c,0.7))
    g=glyph(rune,'tablet',96); img.alpha_composite(g,(30,24)); img.alpha_composite(g.rotate(180),(W-126,H-120))
    return mask_round(img,28)

def card_B(el,rune,sp):
    """B HOUSE PRINT: cream stock, the woodcut engraving printed in the element's ink, the glyph as an ink stamp, ruled frame"""
    c=EC[el]; ink=dark(c,0.55); img=noise(Image.new('RGB',(W,H),(238,228,206)),seed=7).convert('RGBA'); d=ImageDraw.Draw(img)
    rr(d,(14,14,W-15,H-15),18,outline=ink,width=5); rr(d,(26,26,W-27,H-27),12,outline=ink,width=2)
    art=Image.open(f'gen/B_{sp}.png').convert('L'); s=art.size[0]; art=art.crop((int(s*.1),int(s*.1),int(s*.9),int(s*.9))).resize((380,380))
    art=ImageOps.autocontrast(art,cutoff=2)
    a=Image.new('RGBA',art.size,ink+(255,)); a.putalpha(ImageOps.invert(art).point(lambda v:min(255,int(v*1.35))))
    img.alpha_composite(a,(60,130))
    g=glyph(rune,'ink',110,ink); img.alpha_composite(g,(28,22)); img.alpha_composite(g.rotate(180),(W-138,H-132))
    d.line([(150,540),(W-150,540)],fill=ink,width=2)
    ctext(d,W/2,552,rune.upper(),F(SERIF,44),ink)
    ctext(d,W/2,604,'·  '+el+'  ·',F(SERIF_R,30),ink)
    return mask_round(img,24)

def card_C(el,rune,sp):
    """C LIVING LIGHT: full-bleed glowing spirit on night, slim gilt frame, the lit glyph (tablet dropped), name on a dark sash"""
    c=EC[el]; art=Image.open(f'gen/C_{sp}.png').convert('RGBA'); img=ImageOps.fit(art,(W,H),centering=(0.5,0.5))
    shade=Image.new('RGBA',(W,H),(0,0,0,0)); sd=ImageDraw.Draw(shade)
    for y in range(H-220,H): sd.line([(0,y),(W,y)],fill=(6,6,14,int(235*((y-(H-220))/220)**1.2)))
    for y in range(0,150): sd.line([(0,y),(W,y)],fill=(6,6,14,int(170*(1-y/150))))
    img.alpha_composite(shade); d=ImageDraw.Draw(img)
    rr(d,(10,10,W-11,H-11),22,outline=(212,168,67),width=3); rr(d,(18,18,W-19,H-19),16,outline=c+(160,),width=2)
    g=glyph(rune,'lit',120); glow=g.filter(ImageFilter.GaussianBlur(6)); img.alpha_composite(glow,(22,16)); img.alpha_composite(g,(22,16))
    img.alpha_composite(g.rotate(180),(W-142,H-136))
    ctext(d,W/2,H-150,rune.upper(),F(SERIF,42),(244,232,200))
    ctext(d,W/2,H-100,el,F(SERIF_R,28),light(c,0.45))
    return mask_round(img,22)

ROWS=[('TODAY  (live art made with flux-2-dev = non-commercial licence)',card_today),('A  TAVERN DECK  (painted base forms, parchment, walnut)',card_A),
      ('B  HOUSE PRINT  (woodcut engraving in element ink)',card_B),('C  LIVING LIGHT  (full-art glow on night, gilt)',card_C)]
CW,CH=250,350; SMW=96; SMH=132; PAD=24; LBL=44
SW=PAD+4*(CW+PAD)+40+4*(SMW+12)+PAD; SH=90+len(ROWS)*(LBL+CH+PAD)+40
sheet=Image.new('RGB',(SW,SH),(24,20,30)); sd=ImageDraw.Draw(sheet)
sd.text((PAD,22),'M359 Magii card art: look sheet  (same 4 cards: Mana Barrier, Storm Lightning, Earth Stone, Water Mist)',font=F(SANS,24),fill=(240,225,190))
sd.text((PAD,56),'left: card at 250 px  |  right: the same card at the table\'s real size (96 x 132)',font=F(SANS,16),fill=(170,160,150))
y=90
for label,fn in ROWS:
    sd.text((PAD,y+8),label,font=F(SANS,22),fill=(230,200,140)); y+=LBL
    for i,(el,rune,sp) in enumerate(CARDS):
        cimg=fn(el,rune,sp); cimg.save(f'out/{fn.__name__}_{rune.lower()}.png')
        sheet.paste(cimg.resize((CW,CH),Image.LANCZOS),(PAD+i*(CW+PAD),y),cimg.resize((CW,CH),Image.LANCZOS))
        sm=cimg.resize((SMW,SMH),Image.LANCZOS); sheet.paste(sm,(PAD+4*(CW+PAD)+40+i*(SMW+12),y+CH-SMH),sm)
    y+=CH+PAD
sheet.save('out/sheet.png')  # copy to docs/looks/m359-2026-12-01/; print(sheet.size)
