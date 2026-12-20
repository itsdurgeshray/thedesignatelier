"""Remove Gemini's sparkle watermark by inpainting only its star shape.
The star sits ~120px in from the bottom-right corner of a 1344x756 render (radius ~28px);
positions scale with the image. Harmonic fill + borrowed fine texture, so nothing is cloned."""
import numpy as np
from PIL import Image, ImageFilter

def star_mask(h, w, cx, cy, r, grow):
    yy, xx = np.mgrid[0:h, 0:w]
    dx, dy = np.abs(xx - cx) / r, np.abs(yy - cy) / r
    m = (dx ** (2 / 3) + dy ** (2 / 3)) <= 1.0
    return np.asarray(Image.fromarray((m * 255).astype(np.uint8)).filter(ImageFilter.MaxFilter(grow | 1))) > 0

def inpaint(img, frac=(1 - 120 / 1344, 1 - 120 / 756), rfrac=29 / 1344):
    mode = img.mode
    a = np.asarray(img.convert('RGBA')).astype(np.float32)
    H, W = a.shape[:2]
    cx, cy, r = frac[0] * W, frac[1] * H, rfrac * W
    pad = int(r * 3)
    x0, y0, x1, y1 = int(cx - pad), int(cy - pad), int(cx + pad), int(cy + pad)
    sub = a[y0:y1, x0:x1, :3].copy()
    m = star_mask(y1 - y0, x1 - x0, cx - x0, cy - y0, r, max(3, int(r * .12)))
    f = sub.copy(); f[m] = sub[~m].mean(0)
    for _ in range(int(r * 9)):                       # harmonic fill from the edges inward
        nb = (np.roll(f, 1, 0) + np.roll(f, -1, 0) + np.roll(f, 1, 1) + np.roll(f, -1, 1)) / 4
        f[m] = nb[m]
    # grain matched to the surroundings, so the fill isn't smooth (nothing is copied)
    bl = np.asarray(Image.fromarray(np.clip(sub, 0, 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(2))).astype(np.float32)
    ring = (~m) & star_mask(m.shape[0], m.shape[1], cx - x0, cy - y0, r * 1.8, 1)
    sd = (sub - bl)[ring].std(0)
    rng = np.random.default_rng(7)
    g = rng.normal(0, 1, f.shape[:2])[..., None] * sd * .8
    f[m] += np.asarray(Image.fromarray(np.clip(g[..., 0] * 8 + 128, 0, 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(.7))).astype(np.float32)[..., None][m] / 8 - 16 * 0 if False else g[m]
    soft = np.asarray(Image.fromarray((m * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(max(1, r * .06)))).astype(np.float32)[..., None] / 255
    a[y0:y1, x0:x1, :3] = sub * (1 - soft) + f * soft
    out = Image.fromarray(np.clip(a, 0, 255).astype(np.uint8), 'RGBA')
    return out if mode == 'RGBA' else out.convert('RGB')
