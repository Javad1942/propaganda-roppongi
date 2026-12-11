import json,sys,statistics,importlib.metadata
from pathlib import Path
from playwright.sync_api import sync_playwright
base=sys.argv[1] if len(sys.argv)>1 else "http://127.0.0.1:48188/propaganda-roppongi/"
out=Path(sys.argv[2] if len(sys.argv)>2 else "design/doorway/after")
out.mkdir(parents=True,exist_ok=True)
data={}
with sync_playwright() as pw:
 b=pw.chromium.launch(channel="chrome",headless=True)
 for route in ["counter","studio"]:
  for w,h in [(390,844),(1440,900)]:
   results=[]
   for run in range(3):
    ctx=b.new_context(viewport={"width":w,"height":h},device_scale_factor=1,is_mobile=w<600,has_touch=w<600,locale="en-US",reduced_motion="no-preference")
    page=ctx.new_page()
    errs=[]
    page.on("pageerror",lambda e: errs.append(str(e)))
    page.on("response", lambda r: errs.append(str(r.status)+":"+r.url) if r.status>=400 else None)
    page.on("requestfailed",lambda r: errs.append(r.url+" "+str(r.failure)))
    page.add_init_script("""window.lab={lcp:0,cls:0};new PerformanceObserver(l=>{for(let e of l.getEntries())window.lab.lcp=e.startTime}).observe({type:'largest-contentful-paint',buffered:true});new PerformanceObserver(l=>{for(let e of l.getEntries())if(!e.hadRecentInput)window.lab.cls+=e.value}).observe({type:'layout-shift',buffered:true})""")
    page.goto(base+route+"/?lang=en",wait_until="load")
    page.evaluate("document.fonts.ready")
    page.wait_for_timeout(1700)
    stats=page.evaluate("""()=>{let entries=[...performance.getEntriesByType('navigation'),...performance.getEntriesByType('resource')];let sum=entries=>entries.reduce((s,e)=>s+e.encodedBodySize,0);let vals={fcp:performance.getEntriesByName('first-contentful-paint')[0]?.startTime,lcp:window.lab.lcp,cls:window.lab.cls,bytes:sum(entries),js:sum(entries.filter(e=>e.name.endsWith('.js'))),images:sum(entries.filter(e=>e.initiatorType==='img')),resources:entries.length,overflow:document.documentElement.scrollWidth-innerWidth,title:document.title,pageH:document.documentElement.scrollHeight};return vals}""")
    stats['errors']=errs
    if run==0:
     page.screenshot(path=out/f"{route}-{w}.jpg",type="jpeg",quality=91)
     print(route,w,stats,page.locator("body").inner_text()[:460],flush=True)
    results.append(stats)
    ctx.close()
   data[f"{route}-{w}"]={"median":{k:statistics.median(s[k] for s in results) for k in ['fcp','lcp','cls','bytes','js','images','resources','overflow']},"runs":results}
   (out/"lab.json").write_text(json.dumps({"chrome":b.version,"playwright":importlib.metadata.version("playwright"),"method":"Headless Google Chrome, localhost, no throttling, English, DPR 1, fresh context for each of three navigations. Touch/mobile emulation at 390x844, desktop at 1440x900. Sampled 1.7s after load and font readiness, before interaction. Encoded body bytes include navigation and completed resources, no headers. FCP and LCP in ms; LCP and CLS are initial-window observations, not field data.","measurements":data},indent=2),encoding="utf-8")
 b.close()
