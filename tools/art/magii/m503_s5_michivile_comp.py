"""M503 s5 (12-09): the Michivile hero's floating ship had a mast + sail; canon (CANON/world/transportation.md, skyships:
"No sails, no balloon") says none. Run in the work dir, after:
  m503_tavern_heroes.py fix <dir> michivile 62 key-michivile-7.png        (the s2 key take -> mast + sail removed)
  m503_tavern_heroes.py fix <dir> michivile-glow 71 fix-michivile-62.png  (the lift-rune glow back under the keel)
then this composite (only a feathered box round the ship changes; kontext re-renders the whole frame, so the rest stays the
shipped s2 pixels), then: m503_tavern_heroes.py cut <dir> michivile final4-key.png michivile-2"""
# M503 s5 final: the ORIGINAL s2 key take everywhere, except a feathered box around the floating ship, taken from the
# fixed take 71 (mast + sail gone, rune glow under its keel); that glow is recoloured from pink to the shipped pale cyan-white
# (R<->G swap weighted to the bright pink core only). Everything outside the box stays byte-identical.
from PIL import Image, ImageFilter
import numpy as np
o=np.asarray(Image.open('key-michivile-7.png').convert('RGB')).astype(float)
f=np.roll(np.roll(np.asarray(Image.open('fix-michivile-glow-71.png').convert('RGB')).astype(float),-3,0),17,1)   # kontext drifted the take ~17px left / 3px down here: align on the lamp
R,G,B=f[...,0],f[...,1],f[...,2]
w=np.clip((R-G+10)/50,0,1)*np.clip((R+B-250)/120,0,1); w[:300]=0   # pink+bright, below the deck only
sw=f.copy(); sw[...,0]=G*0.9+R*0.1; sw[...,1]=np.maximum(R,G); sw[...,2]=np.maximum(B,R)
f=f*(1-w[...,None])+sw*w[...,None]
m=np.zeros(o.shape[:2]); m[170:428,672:890]=1
m=np.asarray(Image.fromarray((m*255).astype('uint8')).filter(ImageFilter.GaussianBlur(5))).astype(float)/255
out=o*(1-m[...,None])+f*m[...,None]
Image.fromarray(out.round().astype('uint8')).save('final4-key.png')
d=np.abs(out-o).sum(2); print('changed px', (d>3).sum(), 'bbox', np.argwhere(d>3).min(0), np.argwhere(d>3).max(0))
a=Image.fromarray(o[0:450,560:920].astype('uint8')); b=Image.fromarray(out[0:450,560:920].astype('uint8'))
g=Image.new('RGB',(720,450)); g.paste(a,(0,0)); g.paste(b,(360,0)); g.resize((1080,675)).save('zoom-final4.jpg')
