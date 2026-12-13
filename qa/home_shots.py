"""Full-page captures of the home page at a fixed Tokyo time. Start serve.py, then python -B qa/home_shots.py."""
from datetime import datetime, timezone
from pathlib import Path
from playwright.sync_api import sync_playwright
OUT=Path('design/house/home'); OUT.mkdir(parents=True,exist_ok=True)
WED=datetime(2026,12,16,13,20,tzinfo=timezone.utc)  # Wednesday 22:20 in Tokyo
with sync_playwright() as pw:
    b=pw.chromium.launch(channel='chrome',args=['--use-angle=d3d11','--enable-gpu','--ignore-gpu-blocklist'])
    for w,h in [(1440,900),(390,844),(768,1024),(320,568)]:
        for lang in ('en','ja'):
            p=b.new_page(viewport={'width':w,'height':h})
            p.clock.set_fixed_time(WED)
            p.goto(f'http://127.0.0.1:48188/propaganda-roppongi/counter/?lang={lang}'); p.wait_for_selector('h1')
            p.add_style_tag(content='.quick{display:none!important}')
            y=0
            while y < p.evaluate('document.documentElement.scrollHeight'):
                p.evaluate(f'scrollTo(0,{y})'); p.wait_for_timeout(120); y+=h//2
            p.wait_for_timeout(900); p.evaluate('scrollTo(0,0)'); p.wait_for_timeout(200)
            p.screenshot(path=str(OUT/f'{w}-{lang}.jpg'),full_page=True,quality=82,type='jpeg')
            print(w,lang,p.evaluate('[document.documentElement.scrollWidth,innerWidth,document.documentElement.scrollHeight]'))
    b.close()
