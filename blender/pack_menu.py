"""Packs the menu scenes for the page: python -B blender/pack_menu.py  (after glasses.py and table.py; BLENDER points to blender.exe)
Linear light goes into 8 bits as a cube root, which keeps the dark gradients clean; pour.js undoes it."""
import json, os, subprocess
from pathlib import Path
import numpy as np
from PIL import Image
L,D=Path('design/menu/layers'),Path('preview/assets/counter'); D.mkdir(parents=True,exist_ok=True)
# Blender reads its own EXR files, so nothing else has to be installed.
subprocess.run([os.environ.get('BLENDER','D:/blender/blender.exe'),'-b','--factory-startup','--python-expr',f"""
import bpy,numpy as np,glob
for f in glob.glob(r'{L.resolve()}/*.exr'):
    i=bpy.data.images.load(f); i.colorspace_settings.name='Non-Color'; w,h=i.size; a=np.empty(w*h*4,'f4'); i.pixels.foreach_get(a); np.save(f[:-4]+'.npy',a.reshape(h,w,4)[::-1,:,:3].astype('f2'))
"""],check=True,stdout=subprocess.DEVNULL)
read=lambda n: np.clip(np.nan_to_num(np.load(L/n.replace('.exr','.npy')).astype('f4')),0,None)
def agx(x):
    """The same view as pour.js: AgX with a punchy look."""
    x=x*2**INFO['exposure']; M=np.array([[.842479062253094,.0784335999999992,.0792237451477643],[.0423282422610123,.878468636469772,.0791661274605434],[.0423756549057051,.0784336,.879142973793104]])
    v=x@M.T; v=np.clip((np.log2(np.clip(v,1e-10,None))+12.47393)/16.5,0,1); a=v*v; b=a*a
    v=15.5*b*a-40.14*b*v+31.96*b-6.868*a*v+.4298*a+.1191*v-.00232; v=np.clip(v,0,1)**INFO['power']; g=(v@[.2126,.7152,.0722])[...,None]; v=g+INFO['sat']*(v-g); return np.clip(v@np.linalg.inv(M).T,0,1)
def save(a,name,scale,q=84):
    v=np.clip(a/scale,0,1)**(1/3); v=v+(np.random.default_rng(1).random(v.shape[:2])[...,None]-.5)/255
    Image.fromarray((np.clip(v,0,1)*255+.5).astype('uint8')).save(D/name,quality=q,method=6)
INFO=dict(json.loads((L/'counter.json').read_text()),exposure=-.15,power=1.28,sat=1.16)
room=[read(f'room-{f}.exr') for f in (0,1)]; H,W=room[0].shape[:2]; scale=float(np.percentile(np.stack(room),99.97)); INFO['room']=round(scale,4)
for f in (0,1): save(room[f],f'room-{f}.webp',scale)
half=round(.17*W); INFO['half']=half/W; INFO['own']=[]; total=room[1].copy()
for i,x in enumerate(INFO['glasses']):
    c=round(x*W); pair=[]
    for f in (0,1):
        a=read(f'g{i}-{f}.exr'); pad=np.pad(a,((0,0),(half,half),(0,0))); pair.append(pad[:,c:c+2*half])
        if f: u=np.abs(np.arange(W)/W-x)/INFO['half']; q=np.clip((1-u)/.44,0,1); total+=a*(q*q*(3-2*q))[None,:,None]      # the soft edge pour.js uses
    s=float(np.percentile(np.stack(pair),99.95)); INFO['own'].append(round(s,4)); save(np.concatenate(pair,1),f'g{i}.webp',s,82)
Image.fromarray((agx(total)*255+.5).astype('uint8')).save(D/'full.webp',quality=82,method=6); Image.fromarray((agx(room[0])*255+.5).astype('uint8')).resize((1200,504),Image.LANCZOS).save(D/'poster.webp',quality=74,method=6)
if (L/'table-1.exr').exists():
    t=[read(f'table-{n}.exr') for n in ('room','0','1')]; INFO['table']=[]
    for n,a in zip(('room','bottles','shisha'),t): s=float(np.percentile(a,99.97)); INFO['table'].append(round(s,4)); save(a,f'table-{n}.webp',s)
    Image.fromarray((agx(sum(t))*255+.5).astype('uint8')).save(D/'table-full.webp',quality=82,method=6)
Path('counter-info.js').write_text('// Written by blender/pack_menu.py: where the glasses stand on the picture and how the light was packed.\nexport default '+json.dumps(INFO)+';\n',encoding='utf8')
for f in sorted(D.iterdir()): print(f.name,f.stat().st_size//1024,'KB')
