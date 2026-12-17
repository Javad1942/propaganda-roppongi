"""Paints the room's flat surfaces for blender/room.py: signed plaster, the stag-free mural, the street outside, CD spines, chalkboards,
TV screens, fridge shelves and bottle labels. Nothing in them is a real name, face or brand: the signatures are invented scribbles.
  python blender/room_tex.py        -> design/room/tex/*.png"""
import math, random
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

OUT = Path('design/room/tex'); OUT.mkdir(parents=True, exist_ok=True)
R = random.Random(1997)
FONTS = 'C:/Windows/Fonts/'
def font(name, size):
    try: return ImageFont.truetype(FONTS + name, size)
    except OSError: return ImageFont.load_default()

def noise(w, h, cells, seed, octaves=4):
    """Smooth value noise in 0..1, tileable in x."""
    rng = np.random.default_rng(seed); out = np.zeros((h, w)); amp = 1; tot = 0
    for o in range(octaves):
        cx, cy = cells * 2 ** o, max(2, int(cells * 2 ** o * h / w))
        g = rng.random((cy + 1, cx)); g = np.concatenate([g, g[:, :1]], 1)
        im = Image.fromarray((g * 255).astype('uint8')).resize((w, h), Image.BICUBIC)
        out += np.asarray(im) / 255 * amp; tot += amp; amp *= .5
    return out / tot

def scrawl(d, x, y, size, col, width, kind=None):
    """One invented signature: a looping cursive line, sometimes underlined, sometimes with a heart, a star or a date-like dash row."""
    kind = kind or R.choice(['cursive'] * 6 + ['caps'] * 3 + ['heart', 'star', 'dashes'])
    ang = R.uniform(-.35, .25); ca, sa = math.cos(ang), math.sin(ang)
    P = lambda u, v: (x + u * ca - v * sa, y + u * sa + v * ca)
    if kind == 'cursive':
        n = R.randint(4, 11); pts = []; f1, f2, ph = R.uniform(.7, 1.3), R.uniform(2, 3.4), R.uniform(0, 6)
        for i in range(n * 14):
            t = i / 14; loop = math.sin(t * math.pi * 2 * f1 + ph)
            pts.append(P(t * size * .55 + math.cos(t * math.pi * 2 * f2) * size * .12, -abs(loop) * size * .55 + math.sin(t * 9.1) * size * .1))
        d.line(pts, fill=col, width=width, joint='curve')
        if R.random() < .4: d.line([P(-size * .1, size * .18), P(n * size * .58, size * .12)], fill=col, width=width)
    elif kind == 'caps':
        u = 0
        for _ in range(R.randint(3, 7)):
            h = size * R.uniform(.6, .9); w = h * R.uniform(.4, .7); g = R.choice(['N', 'A', 'O', 'V', 'L', 'I', 'E'])
            shapes = {'N': [(0, 0), (0, -h), (w, 0), (w, -h)], 'A': [(0, 0), (w / 2, -h), (w, 0)], 'V': [(0, -h), (w / 2, 0), (w, -h)],
                      'L': [(0, -h), (0, 0), (w, 0)], 'I': [(w / 2, 0), (w / 2, -h)], 'E': [(w, -h), (0, -h), (0, 0), (w, 0)],
                      'O': [(w / 2 + w / 2 * math.cos(a / 8 * math.pi), -h / 2 + h / 2 * math.sin(a / 8 * math.pi)) for a in range(17)]}[g]
            d.line([P(u + a + R.uniform(-1, 1) * size * .03, b + R.uniform(-1, 1) * size * .03) for a, b in shapes], fill=col, width=width, joint='curve'); u += w + size * .18
    elif kind == 'heart':
        s = size * .45; d.line([P(s * 16 * math.sin(t) ** 3 / 16, -s * (13 * math.cos(t) - 5 * math.cos(2 * t) - 2 * math.cos(3 * t) - math.cos(4 * t)) / 16) for t in np.linspace(0, 6.3, 60)], fill=col, width=width)
    elif kind == 'star':
        s = size * .4; d.line([P(s * (1 if k % 2 == 0 else .42) * math.cos(k * math.pi / 5 - math.pi / 2), s * (1 if k % 2 == 0 else .42) * math.sin(k * math.pi / 5 - math.pi / 2)) for k in range(11)], fill=col, width=width)
    else:
        for k in range(R.randint(3, 5)): d.line([P(k * size * .45, 0), P(k * size * .45 + size * .3, 0)], fill=col, width=width)

def plaster(w=4096, h=1536, seed=3):
    """Beige-grey plaster, densely signed: the upper half of the graffiti wall."""
    base = np.array([.76, .70, .58]); n = noise(w, h, 24, seed); m = noise(w, h, 4, seed + 1)
    rgb = base[None, None] * (.82 + .22 * n[..., None]) * (.9 + .12 * m[..., None]); rgb[..., 2] *= .95
    im = Image.fromarray((np.clip(rgb, 0, 1) * 255).astype('uint8')).resize((w * 2, h * 2), Image.BICUBIC); d = ImageDraw.Draw(im)
    inks = [(24, 22, 26)] * 10 + [(30, 50, 140)] * 3 + [(150, 30, 30)] * 2 + [(30, 100, 60), (120, 120, 125), (90, 40, 120)]
    for _ in range(int(w * h / 2600)):
        x, y = R.uniform(-100, w * 2), R.uniform(0, h * 2); s = R.uniform(26, 90)
        scrawl(d, x, y, s, R.choice(inks), R.choice([2, 3, 3, 4, 5]))
    im = im.resize((w, h), Image.LANCZOS)
    im.save(OUT / 'plaster.png'); return im

def wood_marks(w=4096, h=1024, seed=5):
    """Light marker on transparent, for the dark bar front and the wall panelling."""
    im = Image.new('RGBA', (w * 2, h * 2), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    inks = [(235, 232, 220, 230)] * 6 + [(250, 220, 90, 220), (120, 200, 255, 220), (255, 140, 160, 220), (190, 190, 200, 200)]
    for _ in range(int(w * h / 5200)):
        scrawl(d, R.uniform(-100, w * 2), R.uniform(0, h * 2), R.uniform(30, 110), R.choice(inks), R.choice([2, 3, 4]))
    im.resize((w, h), Image.LANCZOS).save(OUT / 'marks.png')

def mural(w=4096, h=1280):
    """Orange, black and bottle-green brush bands with the bar's own name, signed over. No logo, no stag."""
    im = Image.new('RGB', (w, h), (14, 16, 14)); d = ImageDraw.Draw(im)
    for i in range(34):
        x0 = R.uniform(-w * .2, w); y0 = R.uniform(-h * .2, h); L = R.uniform(.25, .8) * w; ang = R.uniform(-.55, -.25); wd = R.uniform(.05, .16) * h
        col = R.choice([(226, 92, 24), (240, 118, 30), (205, 70, 20), (20, 60, 34), (30, 84, 44), (10, 10, 10)])
        pts = [(x0 + t * L * math.cos(ang), y0 + t * L * math.sin(ang) + math.sin(t * 6 + i) * wd * .3) for t in np.linspace(0, 1, 40)]
        d.line(pts, fill=col, width=int(wd), joint='curve')
    big = font('impact.ttf', int(h * .2))
    for txt, x, y, a in (('PROPAGANDA', .05, .42, 12), ('ROPPONGI', .52, .22, 10), ('SINCE 1997', .58, .62, 8)):
        lay = Image.new('RGBA', (w, h), (0, 0, 0, 0)); ImageDraw.Draw(lay).text((x * w, y * h), txt, font=big, fill=(18, 18, 16, 255), stroke_width=int(h * .012), stroke_fill=(240, 230, 210, 255))
        im.paste(lay.rotate(a, center=(x * w, y * h), resample=Image.BICUBIC), (0, 0), lay.rotate(a, center=(x * w, y * h), resample=Image.BICUBIC))
    im = im.filter(ImageFilter.GaussianBlur(1.2)).resize((w * 2, h * 2)); d = ImageDraw.Draw(im)
    for _ in range(1400): scrawl(d, R.uniform(0, w * 2), R.uniform(0, h * 2), R.uniform(30, 80), R.choice([(245, 240, 230), (20, 20, 20), (250, 200, 80)]), R.choice([2, 3, 4]))
    im.resize((w, h), Image.LANCZOS).save(OUT / 'mural.png')

def collage(w=2048, h=1024):
    """Snapshots pinned edge to edge: colour and light only, nobody recognisable."""
    im = Image.new('RGB', (w, h), (20, 18, 16)); d = ImageDraw.Draw(im); y = 0
    while y < h:
        x = 0; ph = R.randint(70, 110)
        while x < w:
            pw = R.randint(80, 140); card = Image.new('RGB', (pw, ph), (236, 232, 222)); c = ImageDraw.Draw(card)
            bg = tuple(R.randint(20, 140) for _ in range(3)); c.rectangle((5, 5, pw - 5, ph - 16), fill=bg)
            for _ in range(R.randint(2, 6)):
                cx, cy, r = R.randint(5, pw), R.randint(5, ph - 16), R.randint(8, 26); c.ellipse((cx - r, cy - r, cx + r, cy + r), fill=tuple(min(255, v + R.randint(40, 140)) for v in bg))
            card = card.filter(ImageFilter.GaussianBlur(2.5)); im.paste(card.rotate(R.uniform(-4, 4), expand=0, fillcolor=(20, 18, 16)), (x, y)); x += pw + 4
        y += ph + 4
    im.save(OUT / 'collage.png')

def city(w=2048, h=1024):
    """Roppongi crossing through the window glass, out of focus: facades, signs and headlights."""
    a = np.zeros((h, w, 3)); yy = np.linspace(0, 1, h)[:, None]
    a[:] = (np.array([.03, .035, .07]) * (1 - yy) + np.array([.10, .07, .09]) * yy)[..., None].transpose(0, 2, 1) if False else 0
    a += np.stack([.02 + .05 * yy, .025 + .03 * yy, .07 + .03 * yy], -1) * np.ones((1, w, 1))
    im = Image.fromarray((np.clip(a, 0, 1) * 255).astype('uint8')); d = ImageDraw.Draw(im, 'RGBA')
    for i in range(14):   # building faces
        x = R.uniform(0, w); bw = R.uniform(.06, .2) * w; top = R.uniform(.05, .5) * h
        d.rectangle((x, top, x + bw, h), fill=(R.randint(18, 40), R.randint(18, 36), R.randint(30, 52), 255))
        for wy in np.arange(top + 10, h * .8, R.uniform(26, 40)):
            for wx in np.arange(x + 8, x + bw - 8, R.uniform(18, 30)):
                if R.random() < .45: d.rectangle((wx, wy, wx + 10, wy + 14), fill=(255, R.randint(170, 230), R.randint(90, 160), R.randint(60, 160)))
    for _ in range(26):   # signs
        x, y = R.uniform(0, w), R.uniform(.15, .7) * h; col = R.choice([(255, 60, 90), (60, 220, 255), (255, 170, 40), (120, 255, 140), (255, 255, 255), (200, 80, 255)])
        d.rectangle((x, y, x + R.uniform(30, 120), y + R.uniform(14, 60)), fill=(*col, 230))
    im = im.filter(ImageFilter.GaussianBlur(9)); d = ImageDraw.Draw(im, 'RGBA')
    for _ in range(260):  # bokeh
        x, y, r = R.uniform(0, w), R.uniform(.3, 1) * h, R.uniform(6, 30); col = R.choice([(255, 220, 160), (255, 120, 80), (140, 200, 255), (255, 80, 120), (255, 255, 230)])
        d.ellipse((x - r, y - r, x + r, y + r), fill=(*col, R.randint(40, 120)))
    im.filter(ImageFilter.GaussianBlur(2)).save(OUT / 'city.png')

def cds(w=4096, h=256):
    """CD cases on a shelf: thin spines, every colour, a few lighter jewel cases."""
    im = Image.new('RGB', (w, h), (10, 10, 10)); d = ImageDraw.Draw(im); x = 0
    while x < w:
        t = R.choice([10, 10, 10, 10, 5, 14]) * 1.6; c = tuple(R.randint(25, 235) for _ in range(3))
        if R.random() < .25: c = (220, 220, 215)
        d.rectangle((x, R.randint(0, 10), x + t - 1.5, h), fill=c)
        for _ in range(R.randint(1, 3)): yy = R.randint(20, h - 20); d.line((x + t / 2, yy, x + t / 2, yy + R.randint(10, 60)), fill=tuple(255 - v for v in c), width=2)
        x += t
    im.save(OUT / 'cds.png')

def chalk(w=1024, h=1400, title='SHOT KING', rows=11):
    """A chalkboard in the bar's style, with the rows scribbled unreadably."""
    im = Image.new('RGB', (w, h), (16, 18, 17)); d = ImageDraw.Draw(im)
    d.text((w * .5, h * .08), title, font=font('segoesc.ttf', 96), fill=(240, 240, 235), anchor='mm')
    for i in range(rows):
        y = h * (.2 + i * .068); col = R.choice([(240, 240, 235), (250, 210, 90), (140, 220, 255), (255, 130, 150)])
        d.rectangle((w * .08, y - 30, w * .92, y + 30), outline=(200, 200, 195), width=2)
        scrawl(d, w * .14, y + 12, 52, col, 5, 'cursive'); scrawl(d, w * .72, y + 12, 44, col, 5, 'dashes')
    im.filter(ImageFilter.GaussianBlur(.8)).save(OUT / f"chalk-{title.split()[0].lower()}.png")

def screen(name, hue):
    """A music player on the TVs: a cover block and a playlist of soft bars. No titles."""
    w, h = 1024, 576; a = np.zeros((h, w, 3)); a[:] = np.array(hue) * .9
    im = Image.fromarray((a * 255).astype('uint8')); d = ImageDraw.Draw(im)
    d.rectangle((w * .74, 0, w, h), fill=(18, 18, 22)); d.rectangle((w * .18, h * .14, w * .52, h * .74), fill=(235, 225, 205))
    d.ellipse((w * .22, h * .4, w * .34, h * .68), fill=(40, 40, 40)); d.ellipse((w * .37, h * .4, w * .49, h * .68), fill=(220, 50, 30))
    for i in range(14): d.rectangle((w * .77, h * (.06 + i * .064), w * (.80 + R.uniform(.06, .17)), h * (.06 + i * .064) + 10), fill=(170, 170, 178))
    d.rectangle((0, h * .9, w * .74, h), fill=(18, 18, 22)); d.rectangle((w * .05, h * .945, w * .45, h * .955), fill=(200, 200, 200))
    im.save(OUT / f'tv-{name}.png')

def fridge(w=512, h=1024):
    """Behind the fridge glass: rows of bottles and cans in amber light."""
    im = Image.new('RGB', (w, h), (60, 30, 12)); d = ImageDraw.Draw(im)
    for r in range(5):
        y0 = h * (.04 + r * .19); d.rectangle((0, y0 + h * .16, w, y0 + h * .17), fill=(200, 190, 170)); x = 10
        while x < w - 30:
            bw = R.uniform(26, 44); bh = R.uniform(.09, .15) * h; col = R.choice([(30, 90, 40), (120, 60, 20), (200, 200, 190), (190, 40, 30), (40, 60, 140), (230, 200, 80)])
            d.rounded_rectangle((x, y0 + h * .16 - bh, x + bw, y0 + h * .16), radius=8, fill=col); d.rectangle((x + bw * .3, y0 + h * .16 - bh - 12, x + bw * .7, y0 + h * .16 - bh), fill=col)
            d.rectangle((x + 3, y0 + h * .16 - bh * .6, x + bw - 3, y0 + h * .16 - bh * .25), fill=tuple(min(255, v + 80) for v in col)); x += bw + 6
    a = np.asarray(im).astype(float); a *= np.linspace(1.15, .75, h)[:, None, None]
    Image.fromarray(np.clip(a, 0, 255).astype('uint8')).filter(ImageFilter.GaussianBlur(1)).save(OUT / 'fridge.png')

def labels(n=8):
    """An 8x8 sheet of invented bottle labels: paper colours, a band, a crest and lines of unreadable type."""
    s = 128; im = Image.new('RGB', (s * n, s * n)); d = ImageDraw.Draw(im)
    for i in range(n * n):
        x, y = i % n * s, i // n * s; bg = R.choice([(236, 228, 206), (20, 20, 22), (180, 30, 30), (230, 200, 120), (30, 60, 110), (240, 240, 240), (40, 80, 50), (200, 160, 60)])
        d.rectangle((x, y, x + s, y + s), fill=bg); ink = (20, 20, 20) if sum(bg) > 380 else (235, 225, 200)
        d.rectangle((x, y + s * .62, x + s, y + s * .72), fill=R.choice([(170, 30, 30), (200, 160, 60), ink])); d.ellipse((x + s * .38, y + s * .18, x + s * .62, y + s * .42), outline=ink, width=3)
        for k in range(3): d.line((x + s * .2, y + s * (.5 + k * .03 + (.3 if k == 2 else 0)), x + s * (.8 - k * .1), y + s * (.5 + k * .03 + (.3 if k == 2 else 0))), fill=ink, width=3)
    im.save(OUT / 'labels.png')

if __name__ == '__main__':
    plaster(); wood_marks(); mural(); collage(); city(); cds(); fridge(); labels()
    chalk(title='SHOT KING'); chalk(title='RANKING', rows=12)
    screen('red', (.86, .16, .14)); screen('violet', (.62, .18, .62)); screen('blue', (.12, .22, .55))
    print('textures:', sorted(p.name for p in OUT.iterdir()))
