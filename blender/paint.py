"""Paints the washi paper for the lanterns: fibres, creases, seams and the hand-lettered name.
Run with system Python (Pillow, numpy, scipy optional): python -B blender/paint.py
The letters are drawn here stroke by stroke after the real lantern over the counter, so no font is used."""
from pathlib import Path
import math, random
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

OUT = Path('design/lantern'); OUT.mkdir(parents=True, exist_ok=True)
S = 4096
rng = np.random.default_rng(6); random.seed(6)

# Each stroke is (points, width factors) in a unit box, y down.
STROKES = {
 'プ': [([(.08,.24),(.45,.20),(.76,.17),(.73,.42),(.58,.70),(.26,.97)],[1.1,.8,1.25,1,.8,.25])],
 'ロ': [([(.17,.22),(.19,.5),(.24,.88)],[1.15,.9,1.0]),([(.15,.25),(.5,.21),(.84,.18),(.82,.5),(.75,.88)],[.9,.8,1.3,1,.8]),([(.24,.78),(.5,.76),(.78,.74)],[.9,.75,.95])],
 'パ': [([(.34,.30),(.30,.55),(.05,.90)],[1.1,1,.25]),([(.56,.24),(.70,.50),(.96,.90)],[.5,1,1.35])],
 'ガ': [([(.06,.36),(.40,.32),(.74,.27),(.72,.60),(.60,.92),(.46,.80)],[1,.8,1.25,1,1.05,.2]),([(.42,.05),(.39,.45),(.08,.93)],[1.1,.95,.25])],
 'ン': [([(.10,.18),(.24,.26),(.40,.40)],[.5,1,1.2]),([(.10,.90),(.50,.76),(.95,.22)],[1.35,1,.25])],
 'ダ': [([(.40,.04),(.30,.32),(.05,.56)],[1.1,.95,.25]),([(.34,.22),(.56,.19),(.76,.17),(.66,.52),(.14,.97)],[.8,.75,1.25,1,.25]),([(.28,.42),(.44,.50),(.64,.64)],[.5,.95,1.15])],
}
DOTS = {'プ':(.93,.07), 'パ':(.88,.10)}
TICKS = {'ガ':[(.82,.02,.90,.17),(.95,-.04,1.02,.11)], 'ダ':[(.83,.0,.91,.15),(.96,-.05,1.03,.10)]}

def spline(pts, n=90):
    p = np.array([pts[0],*pts,pts[-1]],float); out=[]
    for i in range(1,len(p)-2):
        t=np.linspace(0,1,n)[:,None]; a,b,c,d=p[i-1],p[i],p[i+1],p[i+2]
        k=.55  # tighter than Catmull-Rom so corners keep their brush turn
        m1,m2=(c-a)*k*.5,(d-b)*k*.5
        out.append((2*t**3-3*t**2+1)*b+(t**3-2*t**2+t)*m1+(-2*t**3+3*t**2)*c+(t**3-t**2)*m2)
    return np.concatenate(out)

def glyph(ch, w, h):
    img=Image.new('L',(int(w*1.3),int(h*1.3)),0); d=ImageDraw.Draw(img); ox,oy=w*.12,h*.15; base=w*.082
    def stamp(x,y,r):
        pts=[]
        for a in np.linspace(0,2*math.pi,18,endpoint=False):
            ex,ey=r*1.18*math.cos(a),r*.80*math.sin(a); c,s=math.cos(-.7),math.sin(-.7)
            pts.append((x+ex*c-ey*s,y+ex*s+ey*c))
        d.polygon(pts,fill=255)
    for pts,ws in STROKES[ch]:
        line=spline(pts); width=np.interp(np.linspace(0,len(ws)-1,len(line)),range(len(ws)),ws)
        for (x,y),k in zip(line,width): stamp(ox+x*w,oy+y*h,base*k*(1+.05*random.random()))
    if ch in DOTS:
        x,y=DOTS[ch]; r=w*.085; d.ellipse((ox+x*w-r,oy+y*h-r,ox+x*w+r,oy+y*h+r),outline=255,width=int(w*.045))
    for x0,y0,x1,y1 in TICKS.get(ch,[]):
        for t in np.linspace(0,1,40): stamp(ox+(x0+(x1-x0)*t)*w,oy+(y0+(y1-y0)*t)*h,base*(.28+.42*t))
    return img

def noise(shape, cells):
    g=rng.random((cells[0]+1,cells[1])); g=np.concatenate([g,g[:,:1]],1)  # wraps around the lantern
    return np.asarray(Image.fromarray((g*255).astype('uint8')).resize((shape[1],shape[0]),Image.BICUBIC),float)/255

def paper(name, ribs, panels, letters):
    ink=Image.new('L',(S,S),0)
    if letters:
        # u covers about 1.95 units of circumference, v about 1.25 of height
        w,h=int(.215/1.95*S),int(.150/1.25*S); top=int(.135*S); step=int(.124*S)
        for k in range(3):
            cx=int((k+.5)/3*S)
            for i,ch in enumerate('プロパガンダ'):
                g=glyph(ch,w,h); ink.paste(255,(cx-int(w*.62),top+i*step),g)
    ink=np.asarray(ink.filter(ImageFilter.GaussianBlur(1.6)),float)/255
    # dry brush: ink thins where the bristles ran out
    dry=noise((S,S),(420,90)); ink*=np.clip(1.25-.55*(dry>.78)*noise((S,S),(60,60)),.55,1)

    fib=Image.new('L',(S,S),0); d=ImageDraw.Draw(fib)
    for _ in range(9000):
        x,y=random.random()*S,random.random()*S; a=random.random()*math.pi; L=random.uniform(30,230); b=random.uniform(-.9,.9)
        pts=[(x+L*t*math.cos(a+b*t),y+L*t*math.sin(a+b*t)) for t in np.linspace(0,1,9)]
        d.line(pts,fill=random.randint(40,200),width=random.choice([1,1,1,2,3]))
    fib=np.asarray(fib.filter(ImageFilter.GaussianBlur(1.1)),float)/255
    cloud=.55*noise((S,S),(9,9))+.3*noise((S,S),(34,34))+.15*noise((S,S),(150,150))

    v=np.linspace(0,1,S)[:,None]; u=np.linspace(0,1,S,endpoint=False)[None,:]
    phase=(v*ribs)%1; between=np.sin(np.pi*phase)                          # 0 on a rib, 1 half way
    crease=np.zeros((S,S))
    for cells,amp in (((ribs*2,150),.6),((ribs*3,330),.4)): crease+=amp*(noise((S,S),cells)-.5)
    crease*=between**.8
    p=(u*panels)%1; dist=np.minimum(p,1-p)/panels
    wob=.0006*(noise((S,S),(60,8))-.5)
    seam=1/(1+np.exp((np.abs(dist+wob)-.0036)/.00035))                     # overlapped paper strips

    height=.55*crease+.10*fib+.20*seam+.06*(cloud-.5)
    thick=np.clip(1-.17*(cloud-.5)*2-.16*fib-.46*seam-.05*np.abs(crease),.2,1.1)
    rgb=np.stack([thick/1.1,1-ink,np.clip(height*.8+.4,0,1)],-1)
    Image.fromarray((np.clip(rgb,0,1)*255).astype('uint8')).resize((2048,2048),Image.LANCZOS).save(OUT/f'{name}-paint.png')

    # Tangent-space normal map straight from the height field.
    hh=np.asarray(Image.fromarray(height.astype('float32')).resize((2048,2048),Image.LANCZOS),float)
    gx=(np.roll(hh,-1,1)-np.roll(hh,1,1))*5.0; gy=np.gradient(hh,axis=0)*2*5.0
    n=np.stack([-gx,gy,np.ones_like(hh)],-1); n/=np.linalg.norm(n,axis=-1,keepdims=True)
    Image.fromarray(((n*.5+.5)*255).astype('uint8')).save(OUT/f'{name}-normal.png')
    print(name,'painted')

paper('tall',30,8,True)
paper('round',20,8,False)
