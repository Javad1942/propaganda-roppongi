"""Local release gate. From checkout root run python -B qa/check.py after starting serve.py."""
import hashlib, json, os, sys
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

BASE = 'http://127.0.0.1:48188/propaganda-roppongi/'
SQUARE = 'https://square.link/u/VU3TXRG4'   # the bar's own Square link, for now (see DOORWAY.md)
OUT = Path("design/doorway/after")
OUT.mkdir(exist_ok=True,parents=True)
AXE = Path('node_modules/axe-core/axe.min.js').resolve()
MAP = 'https://www.google.com/maps?cid=4595415016639323247'
TMP = {'runs':[], 'failures':[], 'bundles':{}}
def save():
    (OUT/'checks.json').write_text(json.dumps(TMP,ensure_ascii=False,indent=2),encoding='utf8')
def assert_clean(page):
    assert page.evaluate('document.documentElement.scrollWidth<=innerWidth'), 'horizontal overflow'
    assert page.locator('h1').count()==1
    assert not page.locator('form,input,textarea,[contenteditable],select').count(), 'data input'
    if page.locator('#tickets').count():
        assert '¥' not in page.locator('.print').inner_text()
        # no prices here: the price and ticket types are shown on Square, before paying
        assert '¥' not in page.locator('#tickets').inner_text()
        note=page.locator('.selection-title p').inner_text()
        assert 'Square' in note, note
    elif '¥' in page.locator('body').inner_text():
        # Prices republished from the venue site must carry the confirmation label.
        assert page.locator('.verify').count(), 'price without venue-confirmation label'
    for locator in ('.access .primary', '.hero .primary'):
        a=page.locator(locator)
        if a.count():
            assert a.get_attribute('href')==MAP
            assert a.get_attribute('target')=='_blank'
    assert '2F' in page.locator('address').inner_text()
    assert page.locator('a[href="tel:+81334230988"]').count()
    assert page.locator('a[href="mailto:propaganda@propaganda6.tokyo"]').count()
def axe(page,stage,result):
    if not page.evaluate('!!window.axe'):
        page.add_script_tag(path=AXE)
    report=page.evaluate("""async () => {
        const {violations,incomplete}=await axe.run();
        return {violations:violations.map(v=>[v.id,v.nodes.map(n=>[n.target,n.failureSummary])]),
                incomplete:incomplete.map(i=>i.id)};
    }""")
    result['axe'][stage]=report
    if report['violations']:
        print('AXE',stage,report['violations'],flush=True)
        TMP['failures'].append([result['id'],stage,report['violations']])
def matrix(browser,engine,w,h,lang):
    result={'id':f'{engine}-{w}-{lang}','axe':{},'errors':[],'checks':[]}
    TMP['runs'].append(result)
    ja=lang=='ja'
    notice='サンプルイベントです。チケットはお店のSquareページで販売しています。' if ja else 'Sample event. Tickets are sold on the bar’s Square page.'
    entry='チケット' if ja else 'Tickets'
    preview='デザインプレビュー' if ja else 'Design preview'
    ctx=browser.new_context(viewport={'width':w,'height':h},is_mobile=w<600,has_touch=w<=768,reduced_motion='no-preference')
    def intercept(route):
        req=route.request
        if req.url.startswith(BASE) and req.method=='GET':
            route.continue_()
        else:
            result['errors'].append('external or non-GET '+req.url)
            route.abort()
    ctx.route('**/*',intercept)
    p=ctx.new_page()
    p.set_default_timeout(4000)
    p.on('console',lambda x: result['errors'].append(x.text) if x.type=='error' else None)
    p.on('pageerror',lambda e: result['errors'].append(str(e)))
    p.on('response',lambda r:result['errors'].append(f'{r.status} {r.url}') if r.status>=400 else None)
    p.on('requestfailed',lambda r:result['errors'].append(str(r.failure)+' '+r.url) if not any(w in str(r.failure).upper() for w in ('ABORT','CANCELLED')) else None)
    step='root'
    try:
        def settle():
            # Allow visible lazy images and fonts to finish before leaving the document.
            p.evaluate("""async () => {
              await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
              await document.fonts.ready;
              // A lazy image WebKit has not requested yet never decodes, so the wait is capped.
              await Promise.race([new Promise(r=>setTimeout(r,1500)),Promise.all(Array.from(document.images).filter(el=>{
                const r=el.getBoundingClientRect();
                return r.top<innerHeight+800 && r.bottom>-800 && !el.complete;
              }).map(el=>el.decode().catch(()=>{})))]);
            }""")
        def ready():
            p.wait_for_selector('h1')
            p.evaluate('document.fonts.ready')
            expect(p.locator('html')).to_have_attribute('lang',lang)
            assert preview in p.title()
            assert_clean(p)
        def check_event():
            assert notice in p.title(),p.title()
            assert notice in p.locator('main').inner_text()
        settle()
        p.goto(BASE+f'?lang={lang}&review=1#home')
        p.wait_for_url('**/counter/**')
        ready()
        assert p.url.endswith(f'/counter/?lang={lang}&review=1#home')
        expect(p.locator('.hero .primary')).to_be_in_viewport(ratio=.99)
        assert p.locator('#bar a').get_attribute('href')==f'../menu/?lang={lang}'
        assert p.locator('#party .line-link').inner_text().strip()==entry
        assert notice in p.locator('#party').inner_text()
        assert '2F' in p.locator('.place').inner_text()
        p.locator('.hero .primary').focus()
        assert p.locator('.hero .primary').evaluate('el=>el.matches(":focus-visible") && getComputedStyle(el).outlineStyle!=="none"')
        if engine=='chrome' and w==390:
            p.screenshot(path=OUT/f"focus-{lang}.jpg")
        result['checks'].append('root, hash, CTA, access, labels, origin')
        step='directions click'
        ctx.route(MAP,lambda route:route.fulfill(status=200,content_type='text/html',body='<title>Local interception</title>'))
        with ctx.expect_page() as opened:
            p.locator('.hero .primary').click()
        target=opened.value
        target.wait_for_load_state()
        assert target.url==MAP and target.title()=='Local interception'
        target.close()
        ctx.unroute(MAP)
        result['checks'].append('CTA click intercepted locally at exact published map URL')
        step='landing axe'
        axe(p,'counter',result)
        step='language'
        p.locator('.language:not([inert])').click()
        other='en' if ja else 'ja'
        expect(p.locator('html')).to_have_attribute('lang',other)
        assert 'lang='+other in p.url
        settle()
        p.reload()
        expect(p.locator('html')).to_have_attribute('lang',other)
        p.locator('.language:not([inert])').click()
        ready()
        result['checks'].append('switch & reload')
        step='menu'
        if w<=800:
            button=p.locator('.menu-toggle:not([inert])')
            button.focus()
            button.press('Enter')
            expect(p.locator('dialog')).to_be_visible()
            expect(p.locator('dialog button').first).to_be_focused()
            if w==390: axe(p,'menu',result)
            p.keyboard.press('Escape')
            expect(button).to_be_focused()
            button.click()
            p.locator('.menu-list [href="#visit"]').click()
            expect(p.locator('dialog')).to_have_count(0)
        else:
            p.locator('.mast [href="#visit"]').click()
        expect(p.locator('address')).to_be_in_viewport()
        p.locator('.copy:not([inert])').click()
        expect(p.locator('.copy-status')).not_to_be_empty()
        result['checks'].append('nav, address, copy or selection fallback')
        step='gallery keyboard'
        settle()
        p.goto(BASE+f'counter/?lang={lang}#gallery')
        p.wait_for_selector('.album-slide img')
        track=p.locator('#roll-track')
        track.focus()
        last=p.locator('.album-slide').count()-1
        assert last==10, f'{last+1} photos in the gallery, expected 11'
        for key,index in [('ArrowRight',1),('End',last),('ArrowLeft',last-1),('Home',0)]:
            p.keyboard.press(key)
            expect(p.locator('.album-slide').nth(index)).to_have_attribute('aria-hidden','false')
        assert_clean(p)
        result['checks'].append('gallery keyboard')
        step='counter party'
        settle()
        p.goto(BASE+f'?lang={lang}#party')
        p.wait_for_url('**/counter/**')
        ready()
        check_event()
        expect(p.locator('#party .line-link')).to_be_in_viewport()
        settle()
        p.locator('#party .line-link').click()
        p.wait_for_url('**/studio/**#party')
        ready()
        check_event()
        step='studio party'
        axe(p,'party',result)
        expect(p.locator('#tickets h2')).to_have_text(entry)
        # tickets are sold on the bar's Square link: it opens in a new tab, intercepted here, never reached
        buy=p.locator('#tickets a[href="'+SQUARE+'"]')
        expect(buy).to_have_count(1)
        assert buy.get_attribute('target')=='_blank' and 'noreferrer' in (buy.get_attribute('rel') or '')
        ctx.route(SQUARE,lambda route:route.fulfill(status=200,content_type='text/html',body='<title>Local interception</title>'))
        with ctx.expect_page() as opened:
            buy.click()
        target=opened.value
        target.wait_for_load_state()
        assert target.url==SQUARE and target.title()=='Local interception'
        target.close()
        ctx.unroute(SQUARE)
        assert p.locator('#tickets input, #tickets form').count()==0, 'no card or name fields on this site'
        if w==390: p.screenshot(path=OUT/f'{engine}-tickets-{lang}.jpg')
        result['checks'].append('tickets: Square link opens in a new tab, no payment fields here')
        step='history'
        settle()
        p.go_back()
        p.wait_for_url('**/counter/**#party')
        ready()
        check_event()
        settle()
        p.go_forward()
        p.wait_for_url('**/studio/**#party')
        ready()
        settle()
        p.locator('.back').click()
        p.wait_for_selector('#schedule')
        check_event()
        expect(p.locator('#schedule .line-link')).to_be_in_viewport()
        assert_clean(p)
        axe(p,'schedule',result)
        settle()
        p.locator('#schedule .line-link').click()
        expect(p.locator('#tickets')).to_be_visible()
        settle()
        p.go_back()
        expect(p.locator('#schedule')).to_be_in_viewport()
        result['checks'].append('Back and Forward, schedule')
        step='language across documents'
        settle()
        p.goto(BASE+f'counter/?lang={lang}#party')
        settle()
        p.locator('#party .line-link').click()
        p.wait_for_url('**/studio/**#party')
        p.locator('.language:not([inert])').click()
        expect(p.locator('html')).to_have_attribute('lang',other)
        settle()
        p.go_back()
        p.wait_for_url('**/counter/**#party')
        expect(p.locator('html')).to_have_attribute('lang',other)
        result['checks'].append('language changed on Studio retained on Back')
        step='Studio photos'
        settle()
        p.goto(BASE+f'studio/?lang={lang}#home')
        ready()
        p.locator('.roll-controls button').last.click()
        expect(p.locator('.roll-controls output')).to_contain_text('02')
        settle()
        p.locator('.roll-controls button').first.click()
        expect(p.locator('.roll-controls output')).to_contain_text('01')
        settle()
        p.goto(BASE+f'studio/?lang={lang}#access')
        expect(p.locator('address')).to_be_in_viewport()
        settle()
        p.goto(BASE+f'studio/?lang={lang}#tickets')
        expect(p.locator('#tickets')).to_be_in_viewport()
        check_event()
        result['checks'].append('Studio photo controls and deep links')
        step='reduced motion'
        p.emulate_media(reduced_motion='reduce')
        settle()
        p.goto(BASE+f'counter/?lang={lang}#gallery')
        first=p.locator('.album-slide img').first
        expect(first).to_be_visible()
        assert first.evaluate("img=>getComputedStyle(img).transform==='none' && getComputedStyle(img).opacity==='1' && getComputedStyle(img).transitionDuration==='0s'")
        p.locator('#gallery .circle:not([inert])').last.click()
        second=p.locator('.album-slide').nth(1)
        expect(second).to_have_attribute('aria-hidden','false')
        assert abs(second.bounding_box()['x']-p.locator('#roll-track').bounding_box()['x'])<1, 'slide did not settle instantly'
        result['checks'].append('static reduced motion')
        if result['errors']: raise AssertionError(result['errors'])
        print(result['id'],'OK',flush=True)
    except Exception as exc:
        print(result['id'],step,str(exc)[:360],flush=True)
        TMP['failures'].append([result['id'],step,str(exc)[:500]])
        p.screenshot(path=OUT/f"failure-{engine}-{w}-{lang}.jpg")
    finally:
        ctx.close()
        save()

def failure_tests(browser,engine):
    ctx=browser.new_context(viewport={'width':390,'height':844})
    p=ctx.new_page()
    p.set_default_timeout(4500)
    p.route('**/song-request.webp',lambda route:route.abort())
    p.goto(BASE+'counter/?lang=ja')
    expect(p.locator('.panorama img')).to_have_attribute('src','../assets/store_photo4.jpg')
    p.route('**/assets/*.jpg',lambda route:route.abort())
    p.reload()
    expect(p.locator('.panorama img')).to_have_count(0)
    expect(p.locator('.hero .primary')).to_be_in_viewport()
    p.goto(BASE+'counter/?lang=en#gallery')
    expect(p.locator('.album-slide').first).to_contain_text('Photo unavailable')
    p.locator('.roll-controls button').last.click()
    expect(p.locator('.album-slide').nth(1)).to_have_attribute('aria-hidden','false')
    assert_clean(p)
    p.goto(BASE+'studio/?lang=ja#party')
    expect(p.locator('#tickets a[href="'+SQUARE+'"]')).to_be_visible()
    assert_clean(p)
    TMP[engine+' image faults']='primary, secondary, gallery and event fallback OK'
    p.unroute_all()
    p.add_init_script("window.IntersectionObserver=undefined")
    p.goto(BASE+'counter/?lang=en#gallery')
    expect(p.locator('.album-slide img').first).to_be_visible()
    p.locator('.roll-controls button').last.click()
    expect(p.locator('.album-slide').nth(1)).to_be_visible()
    assert_clean(p)
    TMP[engine+' observer absent']='static gallery and controls OK'
    ctx.close()

with sync_playwright() as pw:
    for route,filename,needle in [('counter','bundle.js',b'Meet me'),('studio','studio.js',SQUARE.encode())]:
        request=pw.request.new_context()
        remote=request.get(BASE+route+'/'+filename).body()
        local=Path('preview',route,filename).read_bytes()
        assert remote==local and needle in remote and b'Tickets are sold on the bar\\u2019s Square page.' in remote
        TMP['bundles'][route]=hashlib.sha256(remote).hexdigest()
        request.dispose()
    for engine in sys.argv[1:] or ['chrome','webkit']:
        if engine=='chrome': browser=pw.chromium.launch(channel='chrome',args=['--use-angle=d3d11','--enable-gpu','--ignore-gpu-blocklist'])
        else:
            wk=Path(pw.webkit.executable_path)
            if not wk.exists(): wk=Path(os.environ['LOCALAPPDATA'])/'ms-playwright/webkit-2395/Playwright.exe'
            browser=pw.webkit.launch(executable_path=wk)
        TMP[engine]=browser.version
        for w,h in [(390,844),(1440,900),(320,568),(768,1024)]:
            for lang in ['en','ja']:
                matrix(browser,engine,w,h,lang)
        failure_tests(browser,engine)
        browser.close()
    save()
    print('Failures',len(TMP['failures']))
    raise SystemExit(1 if TMP['failures'] else 0)
