"""M286 ground s1: make each raw FLUX ground texture SEAMLESS (half-offset copy cross-faded in at the borders, so every
edge wraps onto itself) and derive a cheap normal map from its luminance (blurred height, wrapped Sobel).
  python3 ground_tile.py RAWDIR OUTDIR   -> OUTDIR/<dir>-<surf>.png (1024 colour) + <dir>-<surf>-normal.png + tiles-<dir>.png (2x2 check)"""
import os, sys, glob
import numpy as np
from PIL import Image, ImageFilter
raw, out = sys.argv[1], sys.argv[2]; os.makedirs(out, exist_ok=True)
N = 1024
def seamless(a):
    h, w = a.shape[:2]
    s = np.roll(np.roll(a, h // 2, 0), w // 2, 1)
    y = np.minimum(np.arange(h), h - 1 - np.arange(h)) / (h / 2)   # 0 at edge, 1 at centre
    x = np.minimum(np.arange(w), w - 1 - np.arange(w)) / (w / 2)
    k = lambda t: np.clip((t - 0.06) / 0.5, 0, 1) ** 1.2              # band ~ 0.06..0.56 of the half-width
    m = np.minimum(k(y)[:, None], k(x)[None, :])
    m = m * m * (3 - 2 * m)
    return a * m[..., None] + s * (1 - m[..., None])
CROP = 0.62
def flatten(a, sigma=90, keep=0.25):
    """divide out the low-frequency light/colour blotches (what makes a repeat read as a grid); keep `keep` of them + the mean"""
    lo = np.asarray(Image.fromarray(a.clip(0, 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(sigma)), np.float32)
    return a / np.maximum(lo, 1) * (keep * lo + (1 - keep) * a.mean((0, 1)))
def normal(a, strength=3.0):
    lum = Image.fromarray((a @ [0.2126, 0.7152, 0.0722]).clip(0, 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(1.5))
    h = np.asarray(lum, np.float32) / 255
    dx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * strength
    dy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * strength
    n = np.dstack([-dx, dy, np.ones_like(h)]); n /= np.linalg.norm(n, axis=2, keepdims=True)
    return ((n * 0.5 + 0.5) * 255).astype(np.uint8)
for f in sorted(glob.glob(f"{raw}/*.png")):
    name = os.path.basename(f)[:-4]
    im = Image.open(f).convert('RGB'); w, h = im.size; c = CROP
    # FLUX frames a "texture" like a picture (dense rim, empty middle, a vignette): keep the even centre only
    im = im.crop((int(w * (1 - c) / 2), int(h * (1 - c) / 2), int(w * (1 + c) / 2), int(h * (1 + c) / 2)))
    a = np.asarray(im.resize((N, N), Image.LANCZOS), np.float32)
    a = flatten(a)
    t = seamless(a).clip(0, 255).astype(np.uint8)
    Image.fromarray(t).save(f"{out}/{name}.png", optimize=True)
    Image.fromarray(normal(t.astype(np.float32))).save(f"{out}/{name}-normal.png", optimize=True)
    print('tile', name)
