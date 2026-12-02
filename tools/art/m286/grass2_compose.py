"""M286 s2: lay the Blender renders (grass2_render.py) on ONE shared base green and write the four ground2 tiles.
The base is a periodic (FFT-filtered) grain, so it wraps; each finished tile is then scaled to the SAME mean colour, today's
grass mean (sRGB 79,156,58 = paintFor(MAT.TOPSOIL) mean), so the four blend without a value or hue jump.
  python3 grass2_compose.py RENDERDIR OUTDIR
  -> OUTDIR/grass2-{clumps,empty,light,stones}.png (1024, for the sheet) + public/open/ground2/grass2.webp (the 4 stacked, ship)
M286 s3: python3 grass2_compose.py RENDERDIR OUTDIR A|B|C  -> public/open/ground2/grass2-{a,b,c}.webp: the clumps + light tiles
re-composed from that shape's renders; empty + stones are the s2 layers, copied out of grass2.webp unchanged.
M286 s3b (bold): for A|B|C the ground under each tuft gets a soft dark halo (blurred alpha, ~6 cm) and the tile's deviation from
its mean is stretched x CONTRAST, so tufts survive the mips at game distance; the mean is still pinned to 79,156,58.
Prints `mip3 sd` = luminance sd at 128 px (the tile as the game camera samples it): s2 clumps 27.6, s3 A/B/C ~12."""
import os, sys
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter
HALO, CONTRAST = float(os.environ.get('HALO', '0.55')), float(os.environ.get('CONTRAST', '1.5'))

R, OUT = sys.argv[1], sys.argv[2]; os.makedirs(OUT, exist_ok=True)
SHAPE = sys.argv[3] if len(sys.argv) > 3 else None
ship = '/root/ather-games/public/open/ground2'
s2 = np.asarray(Image.open(f'{ship}/grass2.webp').convert('RGB')) if SHAPE else None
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
for li, v in enumerate(VARIANTS):
    if SHAPE and v in ('empty', 'stones'):   # s3: unchanged from s2
        t = s2[li * N:(li + 1) * N].copy(); out_tiles.append(t)
        Image.fromarray(t).save(f'{OUT}/grass2-{v}.png', optimize=True); print(v, 'from s2'); continue
    a = lin(base)
    p = f'{R}/{v}.png'
    if os.path.exists(p):
        im = np.asarray(Image.open(p).convert('RGBA'), np.float32) / 255   # straight alpha from Blender's PNG
        rgb = lin(im[..., :3] * 255); al = im[..., 3:4]
        if SHAPE:   # s3b: a soft dark halo round every tuft (wraps: the tile is periodic)
            a = a * (1 - HALO * np.clip(gaussian_filter(al[..., 0], 14, mode='wrap') * 1.6, 0, 1))[..., None]
        a = rgb * al + a * (1 - al)                                          # shadow-catcher shadows are black at low alpha
    t = srgb(a)
    t = t * (TARGET / t.reshape(-1, 3).mean(0))                            # the shared mean
    if SHAPE: t = TARGET + (t - TARGET) * CONTRAST; t = t.clip(0, 255); t = t * (TARGET / t.reshape(-1, 3).mean(0))
    t = t.clip(0, 255).astype(np.uint8); out_tiles.append(t)
    Image.fromarray(t).save(f'{OUT}/grass2-{v}.png', optimize=True)
    L = (t @ [0.2126, 0.7152, 0.0722]).astype(np.float32); m3 = L.reshape(128, 8, 128, 8).mean((1, 3)).std()
    print(v, 'mean', t.reshape(-1, 3).mean(0).round(1), 'lum sd', L.std().round(1), 'mip3 sd', m3.round(1))
strip = np.concatenate(out_tiles, 0)
os.makedirs(ship, exist_ok=True)
dst = f'{ship}/grass2-{SHAPE.lower()}.webp' if SHAPE else f'{ship}/grass2.webp'
Q = int(os.environ.get('Q', '86'))
Image.fromarray(strip).save(dst, quality=Q, method=6)
print('strip', dst, os.path.getsize(dst) // 1024, 'KB', 'q', Q)
