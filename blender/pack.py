"""Packs the Blender output for the page: python -B blender/pack.py  (after paint.py, lantern.py and props.py)"""
import json, shutil
from pathlib import Path
import numpy as np
from PIL import Image
src,dst=Path('design/lantern'),Path('preview/assets/lantern'); dst.mkdir(parents=True,exist_ok=True)
info={}
for name,lit,nor in (('tall',2048,1024),('round',2048,1024)):
    a=np.load(src/f'{name}-lit.npy'); a=np.clip(a/np.percentile(a,99.9),0,1)**.5        # square-rooted, so 8 bits are enough in the dark ink
    Image.fromarray((a*255+.5).astype('uint8')).resize((lit,lit),Image.LANCZOS).convert('RGB').save(dst/f'{name}-lit.webp',quality=80,method=6)
    Image.open(src/f'{name}-normal.png').resize((nor,nor),Image.LANCZOS).save(dst/f'{name}-normal.webp',quality=72,method=6)
    shutil.copy(src/f'{name}.bin',dst); info[name]=json.loads((src/f'{name}.json').read_text())['parts']
(dst/'lantern.json').write_text(json.dumps(info,separators=(',',':')))
for name,h in (('tall',900),('red',300),('gold',300)):
    im=Image.open(src/f'still-{name}.png'); im=im.crop(im.getbbox()); im.resize((round(im.width*h/im.height),h),Image.LANCZOS).save(dst/f'{name}.webp',quality=86,method=6)
# The print frame (props.py writes its geometry straight to the page). Colour is square-rooted like the paper.
f=np.load(src/'frame.npz'); col=np.clip(f['col']/.36,0,1)**.5
Image.fromarray((col*255+.5).astype('uint8')).resize((1024,1024),Image.LANCZOS).save(dst/'frame-wood.webp',quality=80,method=6)
Image.fromarray((np.clip(f['nor'],0,1)*255+.5).astype('uint8')).resize((1024,1024),Image.LANCZOS).save(dst/'frame-normal.webp',quality=70,method=6)
for f in sorted(dst.iterdir()): print(f.name,f.stat().st_size//1024,'KB')
