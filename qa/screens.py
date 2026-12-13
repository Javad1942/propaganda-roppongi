"""Capture review frames from the served bundles. Run from the checkout root."""
from pathlib import Path
from playwright.sync_api import sync_playwright
out = Path('design/doorway/after')
out.mkdir(parents=True,exist_ok=True)
base='http://127.0.0.1:48188/propaganda-roppongi/'
with sync_playwright() as pw:
 b=pw.chromium.launch(channel='chrome',args=['--use-angle=d3d11','--enable-gpu','--ignore-gpu-blocklist'])
 for w,h in [(390,844),(1440,900),(320,568),(768,1024)]:
  ctx=b.new_context(viewport={'width':w,'height':h},is_mobile=w<600,has_touch=w<800)
  p=ctx.new_page()
  for lang in ('en','ja'):
   for route,slug,hash in [('counter','counter',''),('studio','party','#party'),('studio','studio','')]:
    p.goto(f'{base}{route}/?lang={lang}{hash}')
    p.evaluate('document.fonts.ready')
    p.wait_for_timeout(150)
    def shot(what):
     p.screenshot(path=out/f'{what}-{lang}-{w}.jpg',quality=91)
    shot(slug)
    if slug=='counter':
     p.locator('#gallery').scroll_into_view_if_needed()
     p.evaluate('document.getElementById("gallery").scrollIntoView()')
     p.wait_for_timeout(750)
     shot('gallery')
     p.evaluate('document.getElementById("private").scrollIntoView()')
     shot('private')
     p.evaluate('document.getElementById("visit").scrollIntoView()')
     p.wait_for_timeout(120)
     shot('access')
    print(w,lang,slug,flush=True)
  ctx.close()
 b.close()
