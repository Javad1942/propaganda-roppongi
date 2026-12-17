"""Packs Shot of the Day for the page: python -B blender/pack_shot.py  (after shot_of_day.py; BLENDER points to blender.exe)
Linear light goes into 8 bits as a cube root, which keeps the dark gradients clean; shot.js undoes it.
  empty.webp   the glass with nothing in it, the whole picture
  drink.webp   the box round the glass four times: black and white opaque drinks, black and clear spirits
  depth.webp   lossless: how high the drink is where each pixel first meets it (R), how much of the pixel it covers (G),
               and how high the same ray leaves it at the back (B)
  poster.webp  the empty glass as it looks, for the first paint
  frame.json   where the box sits on the picture, the scales, the glass's axis and rim"""
import json, os, subprocess
from pathlib import Path
import numpy as np
from PIL import Image
L, D = Path('design/shot'), Path('preview/assets/shot'); D.mkdir(parents=True, exist_ok=True)
WEB = 1200
subprocess.run([os.environ.get('BLENDER', 'D:/blender/blender.exe'), '-b', '--factory-startup', '--python-expr', f"""
import bpy,numpy as np,glob
for f in glob.glob(r'{L.resolve()}/*.exr'):
    i=bpy.data.images.load(f); i.colorspace_settings.name='Non-Color'; w,h=i.size; a=np.empty(w*h*4,'f4'); i.pixels.foreach_get(a); np.save(f[:-4]+'.npy',a.reshape(h,w,4)[::-1,:,:3].astype('f4'))
"""], check=True, stdout=subprocess.DEVNULL)
read = lambda n: np.clip(np.nan_to_num(np.load(L / f'{n}.npy')), 0, None)
info = json.loads((L / 'shot.json').read_text())
empty = read('empty'); H, W = empty.shape[:2]
passes = {k: read(k) for k in ('l0', 'l1', 'c0', 'c1')}; front, back = read('front'), read('back')
h, w = passes['l0'].shape[:2]

# Blender rounds the border to whole pixels: find the crop's corner by matching the plain background round it
x0, y0 = round(info['box'][0] * W), round(info['box'][1] * H)
def miss(dx, dy):
    a = passes['l0'][:40, :40]; b = empty[y0 + dy:y0 + dy + 40, x0 + dx:x0 + dx + 40]
    return float(np.abs(a - b).mean())
x0, y0 = min(((x0 + dx, y0 + dy) for dx in range(-2, 3) for dy in range(-2, 3)), key=lambda p: miss(p[0] - x0, p[1] - y0))
print('box at', x0, y0, w, h, 'miss', round(miss(0, 0), 5))

def small(a, size):
    """Linear light shrinks by plain averaging; Pillow's float mode does it channel by channel."""
    return np.stack([np.asarray(Image.fromarray(a[..., c].astype('f4'), 'F').resize(size, Image.BOX)) for c in range(a.shape[2])], -1)
def save(a, name, scale, q=88):
    v = np.clip(a / scale, 0, 1) ** (1 / 3); v = v + (np.random.default_rng(1).random(v.shape[:2])[..., None] - .5) / 255
    Image.fromarray((np.clip(v, 0, 1) * 255 + .5).astype('uint8')).save(D / name, quality=q, method=6)

k = WEB / W; bw, bh = round(w * k), round(h * k); bx, by = round(x0 * k), round(y0 * k)
se = float(np.percentile(empty, 99.98)); save(small(empty, (WEB, WEB)), 'empty.webp', se)
sd = float(np.percentile(np.stack(list(passes.values())), 99.95))
quad = {k_: small(v, (bw, bh)) for k_, v in passes.items()}
atlas = np.concatenate([np.concatenate([quad['l0'], quad['l1']], 1), np.concatenate([quad['c0'], quad['c1']], 1)], 0)
save(atlas, 'drink.webp', sd)

# what shows before WebGL starts: the empty glass, in the same view as shot.js
def agx(x, exposure, power=1.28, sat=1.16):
    x = x * 2 ** exposure; M = np.array([[.842479062253094, .0784335999999992, .0792237451477643], [.0423282422610123, .878468636469772, .0791661274605434], [.0423756549057051, .0784336, .879142973793104]])
    v = x @ M.T; v = np.clip((np.log2(np.clip(v, 1e-10, None)) + 12.47393) / 16.5, 0, 1); a = v * v; b = a * a
    v = 15.5 * b * a - 40.14 * b * v + 31.96 * b - 6.868 * a * v + .4298 * a + .1191 * v - .00232; v = np.clip(v, 0, 1) ** power; g = (v @ [.2126, .7152, .0722])[..., None]; v = g + sat * (v - g)
    return np.clip(v @ np.linalg.inv(M).T, 0, 1)
Image.fromarray((agx(small(empty, (WEB, WEB)), info['exposure']) * 255 + .5).astype('uint8')).save(D / 'poster.webp', quality=80, method=6)

# heights: the passes hold height times coverage, so divide it out again
def height(a):
    m = a[..., 1]; return np.where(m > .02, a[..., 0] / np.maximum(m, 1e-4), 0), m
hf, m = height(front); hb, _ = height(back)
dep = np.stack([hf, np.clip(m, 0, 1), hb], -1); dep = small(dep, (bw, bh))
Image.fromarray((np.clip(dep, 0, 1) * 255 + .5).astype('uint8')).save(D / 'depth.webp', lossless=True, method=6)

# the light on a white drink and through a clear one, for the stream poured from above
inside = m > .97
white = [round(float(np.median(passes['l1'][..., c][inside])), 4) for c in range(3)]
clear = [round(float(np.median(passes['c1'][..., c][inside])), 4) for c in range(3)]
frame = dict(size=WEB, box=[bx / WEB, by / WEB, bw / WEB, bh / WEB], empty=round(se, 4), drink=round(sd, 4), white=white, clear=clear,
             axis=info['axis'], rim=info['rim'], rimBack=info['rimBack'], exposure=info['exposure'], power=1.28, sat=1.16)
(D / 'frame.json').write_text(json.dumps(frame))
for f in sorted(D.iterdir()): print(f.name, f.stat().st_size // 1024, 'KB')
