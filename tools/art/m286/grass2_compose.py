"""M286 s2: lay the Blender renders (grass2_render.py) on ONE shared base green and write the four ground2 tiles.
The base is a periodic (FFT-filtered) grain, so it wraps; each finished tile is then scaled to the SAME mean colour, today's
grass mean (sRGB 79,156,58 = paintFor(MAT.TOPSOIL) mean), so the four blend without a value or hue jump.
  python3 grass2_compose.py RENDERDIR OUTDIR
  -> OUTDIR/grass2-{clumps,empty,light,stones}.png (1024, for the sheet) + public/open/ground2/grass2.webp (the 4 stacked, ship)"""
import os, sys
import numpy as np
from PIL import Image

R, OUT = sys.argv[1], sys.argv[2]; os.makedirs(OUT, exist_ok=True)
N = 1024
VARIANTS = ['clumps', 'empty', 'light', 'stones']   # layer order in the shipped strip = weight-map channel order (R G B A)
TARGET = np.array([79, 156, 58], np.float32)
rng = np.random.default_rng(286)

def periodic_noise(scale_px, seed):
    """band-passed white noise via FFT: periodic over N by construction"""
    r = np.random.default_rng(seed).standard_normal((N, N))
    f = np.fft.fftfreq(N)[:, None] ** 2 + np.fft.fftfreq(N)[None, :] ** 2
    k = np.exp(-f * (scale_px ** 2) * 20)
    n = np.real(np.fft.ifft2(np.fft.fft2(r) * k)); return (n - n.mean()) / n.std()

# base: a soft mottle (~120 px = ~0.5 m) + fine grain (~6 px), luminance only, low amplitude
mott, grain = periodic_noise(120, 1), periodic_noise(6, 2)
lum = 1 + 0.06 * mott + 0.05 * grain
hue = periodic_noise(200, 3) * 0.025          # a whisper of yellow/blue drift
base = np.dstack([TARGET[0] * (lum + hue), TARGET[1] * lum, TARGET[2] * (lum - hue)])

def lin(a): a = a / 255; return np.where(a <= 0.04045, a / 12.92, ((a + 0.055) / 1.055) ** 2.4)
def srgb(a): return np.where(a <= 0.0031308, a * 12.92, 1.055 * np.power(np.maximum(a, 0), 1 / 2.4) - 0.055) * 255

out_tiles = []
for v in VARIANTS:
    a = lin(base)
    p = f'{R}/{v}.png'
    if os.path.exists(p):
        im = np.asarray(Image.open(p).convert('RGBA'), np.float32) / 255   # straight alpha from Blender's PNG
        rgb = lin(im[..., :3] * 255); al = im[..., 3:4]
        a = rgb * al + a * (1 - al)                                          # shadow-catcher shadows are black at low alpha
    t = srgb(a)
    t = t * (TARGET / t.reshape(-1, 3).mean(0))                            # the shared mean
    t = t.clip(0, 255).astype(np.uint8); out_tiles.append(t)
    Image.fromarray(t).save(f'{OUT}/grass2-{v}.png', optimize=True)
    print(v, 'mean', t.reshape(-1, 3).mean(0).round(1), 'lum sd', (t @ [0.2126, 0.7152, 0.0722]).std().round(1))
strip = np.concatenate(out_tiles, 0)
ship = '/root/ather-games/public/open/ground2'; os.makedirs(ship, exist_ok=True)
Image.fromarray(strip).save(f'{ship}/grass2.webp', quality=86, method=6)
print('strip', os.path.getsize(f'{ship}/grass2.webp') // 1024, 'KB')
