"""Paints the fish tank's front for the room model: warm backlit water, plant fronds, stones, a few fish and bubbles.
  python blender/aquarium_tex.py   ->  design/room/tex/aquarium.png (2048 x 1024: left 3/4 the long front, right 1/4 the short sides)"""
import math, random
from PIL import Image, ImageDraw, ImageFilter

R = random.Random(11)
W, H = 2048, 1024
im = Image.new('RGB', (W, H))
px = im.load()
# water: brighter under the lamp at the top, darker and greener toward the gravel
for y in range(H):
    t = y / H
    top, mid, low = (255, 214, 140), (214, 140, 58), (70, 52, 22)
    c = [top[i] + (mid[i] - top[i]) * min(1, t / .55) if t < .55 else mid[i] + (low[i] - mid[i]) * (t - .55) / .45 for i in range(3)]
    for x in range(W): px[x, y] = tuple(int(v) for v in c)
d = ImageDraw.Draw(im, 'RGBA')
# light falling from the lamp: soft rays
for _ in range(14):
    x = R.uniform(0, W); w = R.uniform(30, 120); a = R.randint(14, 34)
    d.polygon([(x, 0), (x + w, 0), (x + w * 2.2 + R.uniform(-60, 60), H * .8), (x + w * .4, H * .8)], fill=(255, 236, 190, a))
im = im.filter(ImageFilter.GaussianBlur(18)); d = ImageDraw.Draw(im, 'RGBA')
# stones and gravel along the bottom
for _ in range(260):
    x = R.uniform(0, W); y = R.uniform(H * .86, H); r = R.uniform(6, 22); g = R.randint(60, 140)
    d.ellipse([x - r, y - r * .7, x + r, y + r * .7], fill=(g, int(g * .78), int(g * .55), 255))
for _ in range(9):
    x = R.uniform(0, W); r = R.uniform(50, 110); g = R.randint(48, 80)
    d.ellipse([x - r, H * .8 - r * .5, x + r, H * .8 + r * .9], fill=(g, int(g * .85), int(g * .7), 255))
# plants: fronds that sway as they rise, two greens
def frond(x0, h, col, width):
    pts = []; x = x0; ph = R.uniform(0, 6)
    for i in range(40):
        y = H * .9 - h * i / 39; x = x0 + math.sin(ph + i * .18) * 26 * i / 39; pts.append((x, y))
    for i in range(len(pts) - 1):
        w = width * (1 - i / len(pts)) + 2
        d.line([pts[i], pts[i + 1]], fill=col, width=int(w))
    for i in range(4, len(pts), 3):     # leaves
        x, y = pts[i]; s = R.choice((-1, 1)); L = R.uniform(24, 60) * (1 - i / len(pts) * .6)
        d.line([(x, y), (x + s * L, y - L * .5)], fill=col, width=max(3, int(width * .5)))
for _ in range(16):
    frond(R.uniform(0, W), R.uniform(H * .35, H * .75), R.choice([(52, 92, 30, 235), (78, 118, 36, 225), (36, 70, 26, 240)]), R.uniform(8, 16))
# fish: small bodies with a tail, darker on top, catching the light
for _ in range(11):
    x = R.uniform(80, W - 80); y = R.uniform(H * .18, H * .7); s = R.uniform(24, 46); dirn = R.choice((-1, 1))
    body = R.choice([(235, 92, 30), (250, 170, 40), (210, 50, 30), (240, 230, 210)])
    d.ellipse([x - s, y - s * .42, x + s, y + s * .42], fill=(*body, 255))
    d.polygon([(x - dirn * s * .85, y), (x - dirn * s * 1.6, y - s * .45), (x - dirn * s * 1.45, y), (x - dirn * s * 1.6, y + s * .45)], fill=(*[int(c * .85) for c in body], 255))
    d.ellipse([x + dirn * s * .45 - 4, y - s * .12 - 4, x + dirn * s * .45 + 4, y - s * .12 + 4], fill=(20, 15, 10, 255))
    d.line([(x - s * .5, y - s * .3), (x + s * .5, y - s * .3)], fill=(255, 250, 230, 90), width=3)
# bubbles from the filter on the left
for _ in range(70):
    x = 120 + R.gauss(0, 14); y = R.uniform(0, H * .85); r = R.uniform(2, 7)
    d.ellipse([x - r, y - r, x + r, y + r], outline=(255, 250, 235, 170), width=2)
# glass edges catch a little light; the top waterline is bright
d.rectangle([0, 0, W, 10], fill=(255, 244, 210, 200))
im = im.filter(ImageFilter.GaussianBlur(1.2))
# the short sides: the same water seen end on (right quarter), squeezed from the middle of the front
side = im.crop((W * .3, 0, W * .55, H)).resize((W // 4, H))
im.paste(side, (W * 3 // 4, 0))
im.save('design/room/tex/aquarium.png')
print('aquarium.png', im.size)
