"""Packs the bell for the page: python -B blender/pack_bell.py  (after blender/bell.py)
Writes preview/assets/bell/{body,clapper}-{1024,512}.webp, still-512.webp and frame.json (pivots as fractions of the frame)."""
import json
from pathlib import Path
from PIL import Image
src, dst = Path('design/bell'), Path('preview/assets/bell'); dst.mkdir(parents=True, exist_ok=True)
info = json.loads((src / 'bell.json').read_text())
for layer, q in (('body', 90), ('clapper', 85)):
    im = Image.open(src / f'{layer}.png').convert('RGBA')
    for h in (1024, 512): im.resize((h // 2, h), Image.LANCZOS).save(dst / f'{layer}-{h}.webp', quality=q, method=6)
Image.open(src / 'still.png').convert('RGBA').resize((256, 512), Image.LANCZOS).save(dst / 'still-512.webp', quality=88, method=6)
frac = {k: [round(v[0] / info['w'], 4), round(v[1] / info['h'], 4)] for k, v in info.items() if isinstance(v, list)}
(dst / 'frame.json').write_text(json.dumps(frac) + '\n'); print(frac)
for f in sorted(dst.iterdir()): print(f.name, f.stat().st_size // 1024, 'KB')
