"""Packs the baked atlases for the page: WebP at full size for large screens and at 2048 for phones.
  python blender/pack_room.py      (after room_web.py)"""
from pathlib import Path
from PIL import Image, ImageEnhance
WEB = Path('design/room/web'); OUT = Path('preview/assets/room'); OUT.mkdir(parents=True, exist_ok=True)
for name in ('shell', 'fix'):
    im = Image.open(WEB / f'{name}.png').convert('RGB')
    for size in (4096, 2048):
        im.resize((size, size), Image.LANCZOS).save(OUT / f'{name}-{size}.webp', quality=88 if size == 4096 else 86, method=6)
seat = Image.open(WEB / 'seat.png').convert('RGB')
for size in (4096, 2048):
    seat.resize((size, size), Image.LANCZOS).save(OUT / f'seat-{size}.webp', quality=88 if size == 4096 else 86, method=6)
Image.open(WEB / 'bottles.png').convert('RGB').save(OUT / 'bottles.webp', quality=86, method=6)
# the street through the glass: the same picture Cycles saw, a little dimmer than the raw paint
st = Image.open('design/room/tex/city.png').convert('RGB'); ImageEnhance.Brightness(st).enhance(.85).resize((1024, 512), Image.LANCZOS).save(OUT / 'street.webp', quality=80)
for p in sorted(OUT.iterdir()): print(f'{p.name:22s} {p.stat().st_size / 1024:8.0f} KB')
if (WEB / 'poster.png').exists():
    im = Image.open(WEB / 'poster.png').convert('RGB'); im.save(OUT / 'poster.webp', quality=84, method=6); print('poster.webp')
