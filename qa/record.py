"""Record a silent mobile scroll through the first gallery frame using real time."""
from pathlib import Path
from playwright.sync_api import sync_playwright

OUT=Path('design/doorway/after')
OUT.mkdir(exist_ok=True,parents=True)
with sync_playwright() as pw:
    b=pw.chromium.launch(channel='chrome',args=['--use-angle=d3d11','--enable-gpu','--ignore-gpu-blocklist'])
    size={'width':390,'height':844}
    ctx=b.new_context(viewport=size,record_video_dir=OUT/'raw',record_video_size=size,is_mobile=True,has_touch=True)
    p=ctx.new_page()
    p.goto('http://127.0.0.1:48188/propaganda-roppongi/counter/?lang=en')
    p.evaluate("document.fonts.ready")
    p.locator('.panorama img').evaluate('el=>el.decode()')
    p.wait_for_timeout(2100)
    p.evaluate("""async () => {
      window.framesObserved = [];
      document.addEventListener('transitionrun', e => {
        if(e.propertyName==='transform' && e.target.closest('.album-slide')) {
          const img=e.target;
          const start=performance.now();
          function sample(t){
            const style=getComputedStyle(img);
            framesObserved.push({ms:t-start, transform:style.transform, opacity:style.opacity});
            if(t-start<650) requestAnimationFrame(sample);
          }
          requestAnimationFrame(sample);
        }
      });
      await new Promise(done=>{
        const start=performance.now();
        const target=document.querySelector('#gallery').offsetTop - document.querySelector('.mast').offsetHeight;
        function scroll(t) {
          const ratio=Math.min((t-start)/1960,1);
          window.scrollTo(0, target*(1-Math.cos(ratio*Math.PI))/2);
          if (ratio<1) requestAnimationFrame(scroll); else done();
        }
        requestAnimationFrame(scroll);
      });
    }""")
    p.wait_for_timeout(1200)
    frames=p.evaluate('framesObserved')
    print(len(frames),frames[:1],frames[len(frames)//3:len(frames)//3+1],frames[-1:],flush=True)
    assert len(frames)>2 and float(frames[0]['opacity'])<.95 and float(frames[-1]['opacity'])==1
    (OUT/'transition.json').write_text(p.evaluate('JSON.stringify(framesObserved,null,2)'))
    p.locator('#gallery .circle:not([inert])').last.click()
    p.wait_for_timeout(1500)
    video=p.video
    ctx.close()
    video.save_as(OUT/'doorway.webm')
    video.delete()
    b.close()
