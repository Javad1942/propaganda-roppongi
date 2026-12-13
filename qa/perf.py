"""Frame times while scrolling the home page, and what it downloads. Start serve.py, then python -B qa/perf.py"""
from playwright.sync_api import sync_playwright
B='http://127.0.0.1:48188/propaganda-roppongi/counter/?lang=en'
WATCH="""window.lcp='';new PerformanceObserver(l=>{for(const e of l.getEntries())lcp=Math.round(e.startTime)+' '+(e.element?.tagName||'')}).observe({type:'largest-contentful-paint',buffered:true});
window.cls=0;new PerformanceObserver(l=>{for(const e of l.getEntries())if(!e.hadRecentInput)cls+=e.value}).observe({type:'layout-shift',buffered:true})"""
REPORT="""()=>{const a=d.slice(2).sort((x,y)=>x-y),q=k=>+a[Math.floor(a.length*k)].toFixed(1);
return {frames:a.length,median:q(.5),p95:q(.95),p99:q(.99),over33:a.filter(x=>x>33.4).length,lcp,cls:+cls.toFixed(4),scale:document.querySelector('.lanterns').width/innerWidth}}"""
with sync_playwright() as pw:
    b=pw.chromium.launch(channel='chrome',args=['--use-angle=d3d11','--enable-gpu','--ignore-gpu-blocklist'])
    for name,w,h,dpr,slow in (('desktop',1440,900,1,1),('desktop 2x',1440,900,2,1),('phone, CPU 4x slower',390,844,3,4)):
        c=b.new_context(viewport={'width':w,'height':h},device_scale_factor=dpr,is_mobile=w<600,has_touch=w<600)
        p=c.new_page(); p.set_default_timeout(20000); p.add_init_script(WATCH)
        if slow>1: c.new_cdp_session(p).send('Emulation.setCPUThrottlingRate',{'rate':slow})
        p.goto(B); p.wait_for_selector('.lanterns.on'); p.wait_for_timeout(4500)
        size=p.evaluate("performance.getEntriesByType('resource').reduce((n,e)=>n+e.decodedBodySize,0)")
        p.evaluate("()=>{window.d=[];let l=performance.now();const f=t=>{d.push(t-l);l=t;requestAnimationFrame(f)};requestAnimationFrame(f)}")
        if w<600: p.evaluate("()=>new Promise(r=>{let n=0;const f=()=>{scrollBy(0,14);++n<2000&&scrollY+innerHeight<document.documentElement.scrollHeight-2?requestAnimationFrame(f):r()};f()})")
        else:
            p.mouse.move(w/2,h/2)
            for _ in range(130): p.mouse.wheel(0,110); p.wait_for_timeout(50)
        print(name,p.evaluate(REPORT),f'{size/1e6:.2f} MB unzipped on first view',flush=True); c.close()
    b.close()
