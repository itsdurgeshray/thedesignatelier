"""Earth layers for the broadcast pull-up, from NASA Blue Marble Next Generation (public domain).
equirectangular crops: near (120 px/deg), mid (60), far (30). Writes media/earth/*.webp + earth.json"""
import json, os, sys
import numpy as np
from PIL import Image, ImageEnhance
Image.MAX_IMAGE_PIXELS = None
SRC = sys.argv[1]
OUT = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'media', 'earth'); os.makedirs(OUT, exist_ok=True)
C1 = Image.open(os.path.join(SRC, 'C1.jpg')); D1 = Image.open(os.path.join(SRC, 'D1.jpg')); BM = Image.open(os.path.join(SRC, 'bm2.jpg'))
def tile_crop(lon0, lon1, lat0, lat1, ppd):
    """crop from the 21600 tiles (lat >= 0 only), resampled to ppd"""
    out = Image.new('RGB', (round((lon1 - lon0) * ppd), round((lat1 - lat0) * ppd)))
    for T, base in ((C1, 0), (D1, 90)):
        a, b = max(lon0, base), min(lon1, base + 90)
        if a >= b: continue
        la, lb = max(lat0, 0), lat1
        if la >= lb: continue
        box = (round((a - base) * 240), round((90 - lb) * 240), round((b - base) * 240), round((90 - la) * 240))
        part = T.crop(box).resize((round((b - a) * ppd), round((lb - la) * ppd)), Image.LANCZOS)
        out.paste(part, (round((a - lon0) * ppd), round((lat1 - lb) * ppd)))
    return out
def grade(im):
    im = ImageEnhance.Color(im).enhance(.82)
    a = np.asarray(im).astype(np.float32) / 255
    a = a * .94 + .035                                   # lift the blacks a touch
    warm = np.array([1.04, 1.0, .93]); a = np.clip(a * warm, 0, 1)
    return Image.fromarray((a * 255).astype(np.uint8))
meta = {}
def save(name, im, lon0, lon1, lat0, lat1):
    grade(im).save(os.path.join(OUT, f'{name}.webp'), 'WEBP', quality=84, method=6)
    meta[name] = [lon0, lon1, lat0, lat1]; print(name, im.size, flush=True)
# far: the 15 ppd world for the south, the tiles for the north, at 30 ppd
lon0, lon1, lat0, lat1 = 38, 126, -14, 46
far = BM.crop((round((lon0 + 180) * 15), round((90 - lat1) * 15), round((lon1 + 180) * 15), round((90 - lat0) * 15))).resize((round((lon1 - lon0) * 30), round((lat1 - lat0) * 30)), Image.LANCZOS)
far.paste(tile_crop(lon0, lon1, 0, lat1, 30), (0, 0))
save('far', far, lon0, lon1, lat0, lat1)
save('mid', tile_crop(60, 100, 6, 40, 60), 60, 100, 6, 40)
save('near', tile_crop(68, 88, 19, 34, 120), 68, 88, 19, 34)
save('lake', tile_crop(71.2, 76.2, 22.4, 26.8, 240), 71.2, 76.2, 22.4, 26.8)
json.dump(meta, open(os.path.join(OUT, 'earth.json'), 'w'))
