"""Turn the raw Gemini images in assets-raw/ into web layers in layers/.
- removes the small Gemini sparkle mark in the bottom-right corner
- keyed layers: green screen -> alpha, cropped to content
- plates: upscaled, with soft feathered edges so no rectangle ever shows
run: python3 -I tools/build_layers.py
"""
import os
import numpy as np
from PIL import Image, ImageFilter

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RAW, OUT = os.path.join(ROOT, 'assets-raw'), os.path.join(ROOT, 'layers')
os.makedirs(OUT, exist_ok=True)


def load(name):
    return np.asarray(Image.open(os.path.join(RAW, name + '.png')).convert('RGB')).astype(np.float32) / 255


def unmark(a, green=False):
    """Paint over the sparkle in the bottom-right corner."""
    h, w, _ = a.shape
    s = int(min(w, h) * .075)
    y0, x0 = h - s, w - s
    if green:
        a[y0:, x0:] = [0, 1, 0]
    else:
        # clone the patch just to the left, blended in with a soft mask
        src = a[y0:, x0 - s:w - s].copy()
        yy, xx = np.mgrid[0:s, 0:s]
        m = np.clip(np.minimum(xx, yy) / (s * .35), 0, 1)[..., None]
        a[y0:, x0:] = a[y0:, x0:] * (1 - m) + src * m
    return a


def upscale(img, k=2.0):
    w, h = img.size
    img = img.resize((int(w * k), int(h * k)), Image.LANCZOS)
    return img.filter(ImageFilter.UnsharpMask(radius=1.6, percent=55, threshold=2))


def key(name, out, k=2.0, crop=True):
    a = unmark(load(name), green=True)
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    gr = g - np.maximum(r, b)
    alpha = 1 - np.clip((gr - .08) / .22, 0, 1)
    spill = np.clip(gr, 0, None)
    g = np.where(gr > 0, np.minimum(g - spill * (1 - alpha * .15), np.maximum(r, b) + .02), g)
    rgb = np.clip(np.stack([r, g, b], -1), 0, 1)
    im = Image.fromarray((rgb * 255).astype(np.uint8))
    al = Image.fromarray((alpha * 255).astype(np.uint8)).filter(ImageFilter.MinFilter(3)).filter(ImageFilter.GaussianBlur(.7))
    im = upscale(im, k).convert('RGBA')
    al = al.resize(im.size, Image.LANCZOS)
    im.putalpha(al)
    if crop:
        bb = al.point(lambda v: 255 if v > 12 else 0).getbbox()
        im = im.crop(bb)
    im.save(os.path.join(OUT, out + '.webp'), 'WEBP', quality=88, method=6)
    return im.size


def plate(name, out, k=2.0, feather=(.04, .04, .04, .04)):
    """feather = (top, right, bottom, left) as fractions of the size; 0 keeps the edge hard."""
    a = unmark(load(name))
    im = upscale(Image.fromarray((np.clip(a, 0, 1) * 255).astype(np.uint8)), k)
    if any(feather):
        w, h = im.size
        yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
        t, rgt, bot, lft = feather
        m = np.ones((h, w), np.float32)
        def ramp(d, f):
            return np.clip(d / (f * (h if f in (t, bot) else w) + 1e-6), 0, 1) if f > 0 else 1
        if t: m *= np.clip(yy / (t * h), 0, 1)
        if bot: m *= np.clip((h - 1 - yy) / (bot * h), 0, 1)
        if lft: m *= np.clip(xx / (lft * w), 0, 1)
        if rgt: m *= np.clip((w - 1 - xx) / (rgt * w), 0, 1)
        m = m * m * (3 - 2 * m)
        im = im.convert('RGBA'); im.putalpha(Image.fromarray((m * 255).astype(np.uint8)))
    im.save(os.path.join(OUT, out + '.webp'), 'WEBP', quality=84, method=6)
    return im.size


def additive(name, out, k=1.0):
    a = load(name); h, w, _ = a.shape; s = int(min(w, h) * .075); a[h - s:, w - s:] = 0
    im = Image.fromarray((np.clip(a, 0, 1) * 255).astype(np.uint8))
    bb = Image.fromarray((a.max(-1) > .04).astype(np.uint8) * 255).getbbox()
    im = im.crop(bb)
    im.thumbnail((512, 512), Image.LANCZOS)
    im.save(os.path.join(OUT, out + '.webp'), 'WEBP', quality=86, method=6)
    return im.size


sizes = {
    'gate-wall': key('gate-wall', 'gate-wall', crop=False),
    'door': key('door', 'door'),
    'arch': key('arch', 'arch'),
    'strands': key('strands', 'strands'),
    'fg-flowers': key('fg-flowers', 'fg-flowers'),
    'petals': key('petals', 'petals', k=1, crop=False),
    'lantern': additive('lantern', 'lantern'),
    'sky-dawn': plate('sky-dawn', 'sky-dawn', feather=(0, 0, 0, 0)),
    'aisle': plate('aisle', 'aisle', feather=(.06, .05, 0, .05)),
    'mandap-morning': plate('mandap-morning', 'mandap-morning', feather=(.2, .05, .04, .05)),
    'mandap-night': plate('mandap-night', 'mandap-night', feather=(.2, .05, .04, .05)),
    'lantern-sky': plate('lantern-sky', 'lantern-sky', feather=(0, 0, 0, 0)),
    'aerial-dawn': plate('aerial-dawn', 'aerial-dawn', feather=(0, 0, 0, 0)),
}
for k, v in sizes.items():
    print(f"{k:16s} {v[0]}x{v[1]}")
