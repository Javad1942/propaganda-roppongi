"""Contact sheet of the home page while scrolling: python -B qa/scene_shots.py [width height lang step]. Start serve.py first."""
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright
from PIL import Image
from io import BytesIO
w,h,lang,step=(sys.argv[1:]+['1440','900','en','0.5'][len(sys.argv)-1:]); w,h,step=int(w),int(h),float(step)
OUT=Path('design/house/scene'); OUT.mkdir(parents=True,exist_ok=True)
with sync_playwright() as pw:
    b=pw.chromium.launch(channel='chrome',args=['--use-angle=d3d11','--enable-gpu','--ignore-gpu-blocklist'])
    p=b.new_page(viewport={'width':w,'height':h},is_mobile=False,has_touch=w<800)
    p.on('console',lambda m:m.type in('error','warning') and print(m.type,m.text[:600])); p.on('pageerror',lambda e:print('PAGEERROR',e))
    p.goto(f'http://127.0.0.1:48188/propaganda-roppongi/counter/?lang={lang}'); p.wait_for_selector('.lanterns.on',timeout=15000); p.wait_for_timeout(2600)
    total=p.evaluate('document.documentElement.scrollHeight'); shots=[]; y=0
    while y < total-h+1:
        p.mouse.wheel(0,0); p.evaluate(f'scrollTo(0,{y})'); p.wait_for_timeout(650)
        im=Image.open(BytesIO(p.screenshot())).convert('RGB'); im.save(OUT/f'{w}-{lang}-{len(shots):02}.jpg',quality=88); shots.append(im); y+=int(h*step)
    cols=3 if w>h else 6; s=900//2*2 if w>h else 330; rows=-(-len(shots)//cols); hh=round(s*h/w)
    for part in range(0,rows,3):
        sheet=Image.new('RGB',(cols*s,min(3,rows-part)*hh))
        for i,im in enumerate(shots[part*cols:(part+3)*cols]): sheet.paste(im.resize((s,hh),Image.LANCZOS),(i%cols*s,i//cols*hh))
        sheet.save(OUT/f'sheet-{w}-{lang}-{part//3}.jpg',quality=86)
    print(len(shots),'shots',total,p.evaluate('[document.documentElement.scrollWidth,innerWidth]'))
    b.close()
