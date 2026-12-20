"""unmark + 4x upscale for the second-act assets"""
import os, sys
sys.path.insert(0, os.path.dirname(__file__))
import numpy as np
from PIL import Image
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RAW = os.path.join(ROOT, 'assets-raw', 'portal'); TMP = os.path.join(RAW, 'up')
BIN = '/Applications/Upscayl.app/Contents/Resources/bin/upscayl-bin'
MODELS = '/Applications/Upscayl.app/Contents/Resources/models'
import subprocess
def unmark(path, out):
    a = np.asarray(Image.open(path).convert('RGB')).astype(np.float32)
    h, w, _ = a.shape; s = int(min(w, h) * .08); y0, x0 = h - s, w - s
    src = a[y0:, x0 - s:w - s].copy(); yy, xx = np.mgrid[0:s, 0:s]
    m = np.clip(np.minimum(xx, yy) / (s * .3), 0, 1)[..., None]
    a[y0:, x0:] = a[y0:, x0:] * (1 - m) + src * m
    Image.fromarray(a.astype(np.uint8)).save(out)
for n in sys.argv[1:]:
    c = os.path.join(TMP, f'{n}-clean.png'); unmark(os.path.join(RAW, f'{n}.png'), c)
    d = os.path.join(TMP, f'{n}-4x.png')
    if not os.path.exists(d):
        subprocess.run([BIN, '-i', c, '-o', d, '-s', '4', '-m', MODELS, '-n', 'high-fidelity-4x', '-f', 'png'], check=True, capture_output=True)
    print('done', n, flush=True)
