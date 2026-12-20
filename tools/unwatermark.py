"""Undo Gemini's sparkle exactly: it is white blended over the render with a known star-shaped alpha
(concave 4-point star, r=26px, softness .15, peak .30, centred 121px in from the bottom-right corner
of a 1344x756 render). Reversing the blend restores the pixels underneath; nothing is painted in.
Then: corner unmark, 4x upscale, key where the scene has a doorway, export.
run: python3 -I tools/unwatermark.py"""
import os, subprocess, sys
import numpy as np
from PIL import Image, ImageFilter
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RAW = os.path.join(ROOT, 'assets-raw', 'portal'); UP = os.path.join(RAW, 'up'); OUT = os.path.join(ROOT, 'media', 'portal')
BIN = '/Applications/Upscayl.app/Contents/Resources/bin/upscayl-bin'; MODELS = '/Applications/Upscayl.app/Contents/Resources/models'
src = open(os.path.join(ROOT, 'tools', 'build_portal.py')).read(); ns = {}
exec(src[src.index('def unmark('):src.index('def upscale(')] + src[src.index('def key('):src.index('def export(')], {'np': np, 'Image': Image, 'ImageFilter': ImageFilter, 'os': os}, ns)

TPL = np.load(os.path.join(ROOT, 'tools', 'sparkle_alpha.npy'))      # measured on plain water (81x81, centre 121px in)
TPL = np.where(TPL < .035, 0, TPL)
TPL = np.asarray(Image.fromarray((TPL * 255 / .4).astype(np.uint8)).filter(ImageFilter.GaussianBlur(.45))).astype(np.float32) * .4 / 255

def alpha_map(H, W, dx=0, dy=0):
    """the template placed at its corner position (renders are 1344x756)"""
    al = np.zeros((H, W), np.float32); R = TPL.shape[0] // 2
    cx, cy = W - 121 + dx, H - 121 + dy
    al[cy - R:cy + R + 1, cx - R:cx + R + 1] = TPL
    return al

def best_shift(a):
    """the offset at which un-blending leaves the least star-shaped edge behind"""
    H, W = a.shape[:2]; best = None
    for dy in (-2, -1, 0, 1, 2):
        for dx in (-2, -1, 0, 1, 2):
            al = alpha_map(H, W, dx, dy)[..., None]
            u = ((a - 255 * al) / np.maximum(1 - al, 1e-3)).mean(-1)
            sub = u[H - 170:H - 72, W - 170:W - 72]
            e = np.abs(np.diff(sub, axis=0)).sum() + np.abs(np.diff(sub, axis=1)).sum()
            if best is None or e < best[0]: best = (e, dx, dy)
    return best[1], best[2]

def unblend(path, out):
    a = np.asarray(Image.open(path).convert('RGB')).astype(np.float32)
    dx, dy = best_shift(a)
    al = alpha_map(*a.shape[:2], dx, dy)[..., None]
    print('  shift', dx, dy, flush=True)
    a = (a - 255 * al) / np.maximum(1 - al, 1e-3)
    Image.fromarray(np.clip(a, 0, 255).astype(np.uint8)).save(out)

def export(img, name, q=86):
    for w, suf in ((3840, ''), (1920, '-m')):
        im = img.copy(); im.thumbnail((w, w)); im.save(os.path.join(OUT, f'{name}{suf}.webp'), 'WEBP', quality=q, method=6)

KEYED = {'facade', 'court', 'mandap'}
for n in sys.argv[1:]:
    clean = os.path.join(UP, f'{n}-clean.png'); big = os.path.join(UP, f'{n}-4x.png')
    unblend(os.path.join(RAW, f'{n}.png'), clean)
    ns['unmark'](clean, clean)
    if os.path.exists(big): os.remove(big)
    subprocess.run([BIN, '-i', clean, '-o', big, '-s', '4', '-m', MODELS, '-n', 'high-fidelity-4x', '-f', 'png'], check=True, capture_output=True)
    im = Image.open(big)
    if n in KEYED: im, _ = ns['key'](im)
    else: im = im.convert('RGB')
    export(im, n, 84 if n == 'invite-table' else 86)
    print('done', n, flush=True)
