"""Portal scenes: unmark -> AI upscale 4x (Upscayl / Real-ESRGAN) -> key green -> export.
Writes media/portal/<name>.webp (3840w) and <name>-m.webp (1920w), plus portal.json with
each scene's doorway (portal) box in normalised image coordinates.
run: python3 -I tools/build_portal.py
"""
import json, os, subprocess
import numpy as np
from PIL import Image, ImageFilter

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RAW = os.path.join(ROOT, 'assets-raw', 'portal')
TMP = os.path.join(ROOT, 'assets-raw', 'portal', 'up')
OUT = os.path.join(ROOT, 'media', 'portal')
os.makedirs(TMP, exist_ok=True); os.makedirs(OUT, exist_ok=True)
BIN = '/Applications/Upscayl.app/Contents/Resources/bin/upscayl-bin'
MODELS = '/Applications/Upscayl.app/Contents/Resources/models'


def unmark(path, out):
    a = np.asarray(Image.open(path).convert('RGB')).astype(np.float32)
    h, w, _ = a.shape
    s = int(min(w, h) * .08)
    y0, x0 = h - s, w - s
    src = a[y0:, x0 - s:w - s].copy()
    yy, xx = np.mgrid[0:s, 0:s]
    m = np.clip(np.minimum(xx, yy) / (s * .3), 0, 1)[..., None]
    a[y0:, x0:] = a[y0:, x0:] * (1 - m) + src * m
    Image.fromarray(a.astype(np.uint8)).save(out)


def upscale(src, dst):
    if os.path.exists(dst):
        return
    subprocess.run([BIN, '-i', src, '-o', dst, '-s', '4', '-m', MODELS, '-n', 'high-fidelity-4x', '-f', 'png'], check=True, capture_output=True)


def key(img):
    """green screen -> alpha, with a clean edge: no green halo, no green tint near edges"""
    a = np.asarray(img.convert('RGB')).astype(np.float32) / 255
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    gr = g - np.maximum(r, b)
    alpha = 1 - np.clip((gr - .06) / .16, 0, 1)
    al = Image.fromarray((alpha * 255).astype(np.uint8))
    # choke the matte by a few pixels (images are 4x, so this is sub-pixel at display size)
    al = al.filter(ImageFilter.MinFilter(9)).filter(ImageFilter.GaussianBlur(2.2))
    A = np.asarray(al).astype(np.float32) / 255
    # despill everywhere green leads, hardest in the edge band
    edge = np.clip(1 - A, 0, 1) + (A < .999) * .5
    lim = np.maximum(r, b)
    g2 = np.where(gr > 0, lim + np.clip(gr, 0, None) * (1 - np.clip(edge * 2, 0, 1)) * .25, g)
    # inside the edge band, also pull colour toward neutral warm to kill the green rim
    band = (A > .02) & (A < .98)
    g2 = np.where(band, np.minimum(g2, (r + b) / 2 + .01), g2)
    rgb = Image.fromarray((np.clip(np.stack([r, g2, b], -1), 0, 1) * 255).astype(np.uint8))
    out = rgb.convert('RGBA'); out.putalpha(Image.fromarray((A * 255).astype(np.uint8)))
    return out, (A * 255).astype(np.uint8)


def hole_box(al, region):
    """bounding box of the transparent doorway inside a search region (fractions)."""
    h, w = al.shape
    x0, y0, x1, y1 = (int(region[0] * w), int(region[1] * h), int(region[2] * w), int(region[3] * h))
    sub = al[y0:y1, x0:x1] < 128
    ys, xs = np.where(sub)
    return [float((xs.min() + x0) / w), float((ys.min() + y0) / h), float((xs.max() + x0) / w), float((ys.max() + y0) / h)]


def export(img, name):
    for w, suf, q in ((3840, '', 86), (1920, '-m', 84)):
        im = img.copy(); im.thumbnail((w, w))
        im.save(os.path.join(OUT, f'{name}{suf}.webp'), 'WEBP', quality=q, method=6)


meta = {}
for name in ['facade', 'facade-closed', 'court', 'mandap', 'night']:
    clean = os.path.join(TMP, f'{name}-clean.png')
    unmark(os.path.join(RAW, f'{name}.png'), clean)
    big = os.path.join(TMP, f'{name}-4x.png')
    upscale(clean, big)
    print('upscaled', name, Image.open(big).size)

# facade: sky + doorway transparent
fac, al = key(Image.open(os.path.join(TMP, 'facade-4x.png')))
meta['facade'] = hole_box(al, (.40, .45, .60, .95))
export(fac, 'facade')
# doors: the closed doorway, cropped a little beyond the hole so the facade frames it
closed = Image.open(os.path.join(TMP, 'facade-closed-4x.png')).convert('RGB')
W, H = closed.size
x0, y0, x1, y1 = meta['facade']
pad = .004
box = (int((x0 - pad) * W), int((y0 - pad) * H), int((x1 + pad) * W), int((y1 + pad) * H))
doors = closed.crop(box)
meta['doorsBox'] = [box[0] / W, box[1] / H, box[2] / W, box[3] / H]
doors.save(os.path.join(OUT, 'doors.webp'), 'WEBP', quality=88, method=6)
# court and mandap: only their doorway is transparent
for n, region in (('court', (.40, .35, .60, .75)), ('mandap', (.40, .30, .60, .75))):
    im, al = key(Image.open(os.path.join(TMP, f'{n}-4x.png')))
    meta[n] = hole_box(al, region)
    export(im, n)
night = Image.open(os.path.join(TMP, 'night-4x.png')).convert('RGB')
export(night, 'night')
# sky behind the facade, from the earlier dawn sky plate
sky = Image.open(os.path.join(ROOT, 'assets-raw', 'sky-dawn.png')).convert('RGB')
sw, sh = sky.size
sky = sky.crop((0, 0, sw, int(sh * .72))).resize((2400, int(2400 * .72 * sh / sw)), Image.LANCZOS).filter(ImageFilter.GaussianBlur(1.2))
sky.save(os.path.join(OUT, 'sky.webp'), 'WEBP', quality=82, method=6)

json.dump(meta, open(os.path.join(OUT, 'portal.json'), 'w'), indent=1)
print(json.dumps(meta, indent=1))
