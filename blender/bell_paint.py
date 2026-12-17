"""The bell's hand lettering: SHAKE IT!.. in white paint marker, outlined block letters with the brass showing through.
Drawn wobbly on purpose: each letter tilts and sits a little off the line, the outline is uneven, the paint is chipped.
  python blender/bell_paint.py  ->  design/bell/paint.png (alpha = paint), mapped around the bell's skirt"""
import math, random
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont, ImageFilter, ImageChops

R = random.Random(5)
OUT = Path('design/bell'); OUT.mkdir(parents=True, exist_ok=True)
W, H = 4096, 1024                     # u: once around the bell; v: mouth (bottom) to the top of the dome
img = Image.new('L', (W, H), 0)
font = ImageFont.truetype('C:/Windows/Fonts/impact.ttf', 300)
text = 'SHAKE IT!'
x = int(W * .5 - 1050)                 # centred on u = .5, the side that faces the camera
base = int(H * .88)                     # letters stand low on the skirt, just above the lip
for i, ch in enumerate(text):
    if ch == ' ': x += 90; continue
    size = 300 + R.randint(-14, 22)
    f = ImageFont.truetype('C:/Windows/Fonts/impact.ttf', size)
    box = f.getbbox(ch); w, h = box[2] - box[0], box[3] - box[1]
    tile = Image.new('L', (w + 120, h + 160), 0); d = ImageDraw.Draw(tile)
    d.text((60 - box[0], 80 - box[1]), ch, font=f, fill=255, stroke_width=17, stroke_fill=255)
    inner = Image.new('L', tile.size, 0); ImageDraw.Draw(inner).text((60 - box[0], 80 - box[1]), ch, font=f, fill=255)
    inner = inner.filter(ImageFilter.MinFilter(9))          # the marker ran round the letter, the middle stays brass
    ring = ImageChops.subtract(tile, inner)
    ring = ring.rotate(R.uniform(-7, 7), resample=Image.BICUBIC, expand=True)
    y = base - ring.height + R.randint(-26, 18) + int(i * 6)   # the line drifts down to the right, as on the bell
    img.paste(ImageChops.lighter(img.crop((x, y, x + ring.width, y + ring.height)), ring), (x, y))
    x += w + R.randint(8, 30)
# the two dots after the !
for k in range(2):
    cx, cy, r = x + 30 + k * 70, base - 40 + k * 10, 20
    ImageDraw.Draw(img).ellipse([cx - r, cy - r, cx + r, cy + r], outline=255, width=13)
# marker texture: streaks along the stroke and a few chips where the paint has worn off
noise = Image.effect_noise((W, H), 90).filter(ImageFilter.GaussianBlur(1.2))
img = ImageChops.multiply(img, noise.point(lambda v: 255 if v > 70 else int(v * 2.6)))
chips = Image.new('L', (W, H), 255); dc = ImageDraw.Draw(chips)
for _ in range(140):
    cx, cy = R.uniform(W * .25, W * .75), R.uniform(H * .45, H); r = R.uniform(3, 14)
    dc.ellipse([cx - r, cy - r * .6, cx + r, cy + r * .6], fill=0)
img = ImageChops.multiply(img, chips).filter(ImageFilter.GaussianBlur(1.4))
box = img.getbbox(); img = ImageChops.offset(img, W // 2 - (box[0] + box[2]) // 2, 0)   # the middle of the words faces the camera
img.save(OUT / 'paint.png')
print('paint.png', img.size, img.getbbox())
