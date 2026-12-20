"""Chroma-key Gemini layers shot on pure green, upscale, and save as WebP with alpha.
usage: python3 tools/key.py <src.png> <out.webp> [--plate] [--scale 2] [--flip]
--plate  : no keying (full background plate)
"""
import sys
import numpy as np
from PIL import Image, ImageFilter

args = sys.argv[1:]
src, out = args[0], args[1]
plate = '--plate' in args
flip = '--flip' in args
scale = float(args[args.index('--scale') + 1]) if '--scale' in args else 2.0

im = Image.open(src).convert('RGB')
if flip:
    im = im.transpose(Image.FLIP_LEFT_RIGHT)
W, H = im.size
im = im.resize((int(W * scale), int(H * scale)), Image.LANCZOS)
im = im.filter(ImageFilter.UnsharpMask(radius=1.6, percent=60, threshold=2))

if plate:
    im.save(out, 'WEBP', quality=86, method=6)
    sys.exit()

a = np.asarray(im).astype(np.float32) / 255.0
r, g, b = a[..., 0], a[..., 1], a[..., 2]
green = g - np.maximum(r, b)                   # how much greener than anything else
alpha = 1.0 - np.clip((green - 0.08) / (0.30 - 0.08), 0, 1)
# despill: pull green down to the other channels where it leaks
spill = np.clip(green, 0, None)
g2 = g - spill * (1 - alpha * 0.15)
g2 = np.minimum(g2, np.maximum(r, b) + 0.02)
g = np.where(green > 0, g2, g)
rgb = np.stack([r, g, b], -1)
# soften the edge a touch and erode a pixel to kill green fringes
al = Image.fromarray((alpha * 255).astype(np.uint8)).filter(ImageFilter.MinFilter(3)).filter(ImageFilter.GaussianBlur(0.8))
outim = Image.fromarray((np.clip(rgb, 0, 1) * 255).astype(np.uint8)).convert('RGBA')
outim.putalpha(al)
bbox = al.getbbox()
outim.save(out, 'WEBP', quality=88, method=6, exact=False)
print(out, outim.size, 'bbox', bbox)
