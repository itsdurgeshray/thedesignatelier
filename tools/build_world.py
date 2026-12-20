"""Second-act assets: build sequence, ink, loggia bays, letter paper, satellite, clouds.
run after tools/up_world.py: python3 -I tools/build_world.py"""
import json, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from PIL import Image, ImageFilter, ImageOps
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
U = os.path.join(ROOT, 'assets-raw', 'portal', 'up'); OUT = os.path.join(ROOT, 'media', 'portal')
# key() lives in build_portal, which runs its own pipeline on import: copy the function source instead
src = open(os.path.join(ROOT, 'tools', 'build_portal.py')).read()
ns = {}; exec(src[src.index('def key('):src.index('def export(')], {'np': np, 'Image': Image, 'ImageFilter': ImageFilter, 'os': os}, ns)
key, hole_box = ns['key'], ns['hole_box']
def export(img, name, q=86):
    for w, suf in ((3840, ''), (1920, '-m')):
        im = img.copy(); im.thumbnail((w, w)); im.save(os.path.join(OUT, f'{name}{suf}.webp'), 'WEBP', quality=q, method=6)
up = lambda n: Image.open(os.path.join(U, f'{n}-4x.png'))
meta = json.load(open(os.path.join(OUT, 'portal.json')))

# build sequence (16:9, already aligned by Gemini's edits)
for n in ('build-frame', 'build-half', 'build-done'):
    export(up(n).convert('RGB'), n); print(n)
# ink: pull the pen lines out of the drawing (colour dodge), white lines on black
g = np.asarray(up('build-sketch').convert('L')).astype(np.float32)
b = np.asarray(Image.fromarray(g.astype(np.uint8)).filter(ImageFilter.GaussianBlur(14))).astype(np.float32)
dodge = np.clip(g / np.maximum(b, 1), 0, 1)
ink = np.clip((1 - dodge) * 5.5 - .08, 0, 1) ** .8
export(Image.fromarray((ink * 255).astype(np.uint8)), 'build-ink', 90); print('ink')

# loggia bays: same crop as the arcade bays
def crop(im):
    w, h = im.size; im = im.crop((int(w * .12), 0, int(w * .88), h)); w, h = im.size
    # the Gemini sparkle sits on the right pilaster's base: mirror the clean left base over it
    box = (0, int(h * .86), int(w * .14), h)
    im.paste(im.crop(box).transpose(Image.FLIP_LEFT_RIGHT), (w - (box[2] - box[0]), box[1]))
    return im
open_rgba, al = key(crop(up('bay-open')))
hb = hole_box(al, (.2, .1, .8, .95)); meta['bay-open'] = hb; print('open hole', hb)
export(open_rgba, 'bay-open', 88)
# arches looking out: the courtyard by day (lead bays) and by night (after the letter)
def through(view, name, sx, blur):
    W, H = open_rgba.size
    x0, y0, x1, y1 = hb[0] * W, hb[1] * H, hb[2] * W, hb[3] * H
    hw, hh = x1 - x0, y1 - y0
    v = view.convert('RGB'); s = max(hw * 1.7 / v.width, hh * 1.25 / v.height); v = v.resize((int(v.width * s), int(v.height * s)), Image.LANCZOS).filter(ImageFilter.GaussianBlur(blur))
    bg = Image.new('RGB', (W, H), (40, 32, 26))
    bg.paste(v, (int((x0 + x1) / 2 - v.width * sx), int((y0 + y1) / 2 - v.height * .5)))
    bg.paste(open_rgba, (0, 0), open_rgba); export(bg, name); print(name)
through(up('build-done'), 'bay-plain', .3, 3)
through(Image.open(os.path.join(U, 'night-4x.png')), 'bay-night', .5, 3)

# the letter bay, and the sheet of paper on its easel
let = crop(up('bay-letter')).convert('RGB'); export(let, 'bay-letter')
pb = [.368, .41, .631, .6]   # measured: the deckle-edged sheet on the easel
meta['paper'] = [float(v) for v in pb]; print('paper', meta['paper'])

# sky
export(up('sat-palace').convert('RGB'), 'sat-palace')
c = up('clouds').convert('RGB'); c.thumbnail((2400, 2400)); c.save(os.path.join(OUT, 'clouds.webp'), 'WEBP', quality=82, method=6)
c.thumbnail((1400, 1400)); c.save(os.path.join(OUT, 'clouds-m.webp'), 'WEBP', quality=80, method=6)
json.dump(meta, open(os.path.join(OUT, 'portal.json'), 'w'), indent=1)
