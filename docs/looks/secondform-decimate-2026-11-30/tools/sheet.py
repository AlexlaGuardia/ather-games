import json,sys
from PIL import Image,ImageDraw,ImageChops
names=sys.argv[2:]; OUT=sys.argv[1]; C=300
def crop(p):
    im=Image.open(p).convert('RGB'); bg=Image.new('RGB',im.size,im.getpixel((0,0))); bb=ImageChops.difference(im,bg).convert('L').point(lambda v:255 if v>14 else 0).getbbox() or (0,0)+im.size
    return im,bb
rows=[]
for n in names:
    ims=[crop(f'r/{n}-{t}-{v}.png') for t in 'ba' for v in ('front','side','three')]
    # common box per view so before/after are at the same scale
    out=[]
    for k in range(6):
        im,_=ims[k]; bb=ims[k%3][1]; bb2=ims[k%3+3][1]; box=(min(bb[0],bb2[0])-4,min(bb[1],bb2[1])-4,max(bb[2],bb2[2])+4,max(bb[3],bb2[3])+4)
        w,h=box[2]-box[0],box[3]-box[1]; s=max(w,h); cx,cy=(box[0]+box[2])//2,(box[1]+box[3])//2
        out.append(im.crop((cx-s//2,cy-s//2,cx+s//2,cy+s//2)).resize((C,C)))
    rows.append((n,out,json.load(open(f'out/{n}.json'))))
W=C*6; H=len(rows)*(C+28)+40; s=Image.new('RGB',(W,H),(30,30,34)); d=ImageDraw.Draw(s)
d.text((8,10),'second-form decimate 2026-11-30  |  BEFORE front / side / 3-4  ||  AFTER front / side / 3-4  (eyeballs untouched, rest extents exact)',fill=(230,230,230))
for i,(n,out,r) in enumerate(rows):
    y=40+i*(C+28); d.text((8,y+4),f"{n}: {r['tris_before']} -> {r['tris_after']} tris   {r['bytes_before']//1024} -> {r['bytes_after']//1024} KB   (body ratio {r['r']:.2f})",fill=(255,220,150))
    for k,im in enumerate(out): s.paste(im,(k*C,y+24))
    d.line((3*C,y+24,3*C,y+24+C),fill=(255,220,150),width=3)
s.save(OUT,quality=88)
