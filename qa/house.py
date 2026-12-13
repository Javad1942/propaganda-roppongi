"""Menu, private parties and Shot Kings. Start serve.py, then run python -B qa/house.py [chrome|webkit]."""
import json, os, sys
from datetime import datetime, timedelta, timezone
from pathlib import Path
from playwright.sync_api import sync_playwright

BASE = 'http://127.0.0.1:48188/propaganda-roppongi/'
AXE = Path('node_modules/axe-core/axe.min.js').resolve()
OUT = Path('design/house'); OUT.mkdir(parents=True, exist_ok=True)
SIZES = [(320,568),(390,844),(768,1024),(1440,900)]
LOG = {'runs':[], 'failures':[]}

def axe(p, rid, stage):
    if not p.evaluate('!!window.axe'): p.add_script_tag(path=AXE)
    v = p.evaluate("async()=>(await axe.run()).violations.map(v=>[v.id,v.nodes.map(n=>n.target)])")
    if v: LOG['failures'].append([rid, stage, 'axe', v])

def run(browser, engine, w, h, lang):
    rid = f'{engine}-{w}-{lang}'; ja = lang == 'ja'; errors = []
    ctx = browser.new_context(viewport={'width':w,'height':h}, is_mobile=w<600 and engine=='chrome', has_touch=w<=768)
    ctx.route('**/*', lambda r: r.continue_() if r.request.url.startswith(BASE) else (errors.append('external '+r.request.url), r.abort()))
    p = ctx.new_page(); p.set_default_timeout(5000)
    p.on('console', lambda m: errors.append(m.text) if m.type=='error' else None)
    p.on('pageerror', lambda e: errors.append(str(e)))
    p.on('response', lambda r: errors.append(f'{r.status} {r.url}') if r.status>=400 else None)
    p.clock.set_fixed_time(datetime(2026,12,16,17,0,tzinfo=timezone(timedelta(hours=9))))  # a week with events
    def check(name, ok):
        if not ok: LOG['failures'].append([rid, name])
    def page(route, hash=''):
        p.goto(f'{BASE}{route}/?lang={lang}{hash}'); p.wait_for_selector('h1'); p.evaluate('document.fonts.ready')
        check(route+' overflow', p.evaluate('document.documentElement.scrollWidth<=innerWidth'))
        check(route+' one h1', p.locator('h1').count()==1)
        check(route+' lang', p.evaluate('document.documentElement.lang')==lang)
        check(route+' verify label', p.locator('.verify').count()>=1)
        check(route+' current nav', p.locator('a[aria-current="page"]').count()>=1 or w<=800)
        check(route+' address', '2F' in p.locator('address').inner_text())
        axe(p, rid, route)

    # Menu: one glass per section, pouring, swiping, search, bottles and shisha, deep links
    page('menu')
    stage = p.locator('.counter-stage'); link = p.locator('.glass-track a'); chip = p.locator('.chips a'); rows = p.locator('.menu-section li')
    p.wait_for_selector('.counter-stage:not(.scene-waiting)', timeout=20000)  # the still picture where WebGL is too slow
    lit = p.locator('.counter-stage.scene-lit').count()==1; check('lit in Chrome', lit or engine!='chrome')
    check('seven glasses', link.count()==7 and chip.count()==8)
    count = 0
    for i in range(7):
        if w <= 960: chip.nth(i).click()
        else: link.nth(i).click()
        check(f'glass {i} chosen', link.nth(i).get_attribute('aria-current')=='true' and p.locator('.glass-track [aria-current]').count()==1 and p.locator('.menu-section').count()==1)
        count += rows.count()
    check(f'all drinks are there ({count})', count==187)
    p.wait_for_timeout(1500); p.evaluate('scrollTo(0,0)'); p.wait_for_timeout(900)
    if w < 700 and p.locator('.counter-stage.scene-lit').count():
        box = stage.bounding_box(); y = box['y']+box['height']*.6
        p.mouse.move(90,y); p.mouse.down(); p.mouse.move(120,y,steps=3); p.mouse.move(w-90 if w<360 else 240,y,steps=8); p.wait_for_timeout(120); p.mouse.move(w-89 if w<360 else 241,y); p.mouse.up(); p.wait_for_timeout(900)
        check('swipe back one glass '+p.evaluate('location.hash'), link.nth(5).get_attribute('aria-current')=='true' and p.evaluate("location.hash")=='#wine')
        r = link.nth(5).bounding_box(); check('chosen glass rests in the middle', abs(r['x']+r['width']/2-w/2) < 12)
    link.nth(0).focus(); p.keyboard.press('Enter'); check('keyboard picks a glass', link.nth(0).get_attribute('aria-current')=='true' and p.evaluate("document.activeElement.getAttribute('href')")=='#shots')
    box = p.locator('.search input')
    box.fill('モヒート' if ja else 'mojito'); p.wait_for_timeout(100)
    check('search hit', rows.count()==1)
    check('search status', ('1件' if ja else '1 found') in p.locator('[role=status]').first.inner_text())
    box.fill('グレープミント' if ja else 'grape mint'); check('search reaches the shisha', rows.count()==1 and '3,000' in rows.first.inner_text())
    box.fill('zzzz'); check('search empty', p.locator('.empty').is_visible())
    axe(p, rid, 'menu-empty')
    p.locator('.empty button').click(); check('search reset', rows.count()==31)
    chip_at = p.locator('.chips a[href="#whisky"]')
    if w > 960: p.evaluate("scrollTo(0,document.querySelector('.menu-body').offsetTop)"); p.wait_for_timeout(400)
    chip_at.click(); p.wait_for_timeout(1600)
    top = p.evaluate("document.querySelector('.menu-section').getBoundingClientRect().top"); bar = p.evaluate("document.querySelector('.menu-bar').getBoundingClientRect().bottom")
    check(f'chip brings the list under the bar ({top:.0f}, {bar:.0f})', top >= bar - 4 and top < bar + 60)
    p.evaluate("document.getElementById('table').scrollIntoView()"); p.wait_for_selector('.table-stage:not(.scene-waiting)', timeout=20000)
    check('bottles', p.locator('.table-body .menu-group').count()==5 and '20%' in p.locator('.table-note').inner_text())
    p.locator('.table-pick').get_by_text('シーシャ' if ja else 'Shisha', exact=True).first.click(); check('shisha', p.locator('.flavours li').count()==12 and '3,000' in p.locator('.table-note').inner_text())
    p.wait_for_timeout(600); axe(p, rid, 'menu-shisha')
    page('menu', '#whisky'); check('deep link', link.nth(3).get_attribute('aria-current')=='true' and ('ウイスキー' if ja else 'Whisky') in p.locator('#section-title').inner_text())
    if w == 390: p.wait_for_timeout(3000); p.screenshot(path=str(OUT/f'menu-{engine}-{lang}.png'))

    # Parties: estimate arithmetic, warnings, mailto
    page('parties')
    total = lambda: p.locator('.estimate-total strong').inner_text()
    check('default estimate', total()=='¥36,000')  # 6×3,500 + 6×2,500
    more = p.locator('.stepper').nth(2).locator('button').nth(1)
    more.click()
    check('extension estimate', total()=='¥48,000')  # + 12 guests × ¥1,000
    for _ in range(3): p.locator('.stepper').nth(0).locator('button').nth(0).click()
    check('minimum warning', p.locator('.estimate-warn').count()==1)
    mail = p.locator('.estimate .primary').get_attribute('href')
    check('mailto', mail.startswith('mailto:propaganda@propaganda6.tokyo?subject=') and '3' in mail)
    axe(p, rid, 'parties-after-input')
    if w == 390: p.screenshot(path=str(OUT/f'parties-{engine}-{lang}.png'), full_page=True)

    # Shot Kings
    page('ranking')
    check('kings', p.locator('.kings-list li').count()==8)
    check('record', p.locator('.kings-list li.top').count()==1 and '1,113' in p.locator('.record-number').inner_text())
    check('three-time', p.locator('.king-name small').count()==3)
    if w == 390: p.screenshot(path=str(OUT/f'ranking-{engine}-{lang}.png'), full_page=True)

    # Home links into the new pages and keeps the language
    p.goto(f'{BASE}counter/?lang={lang}'); p.wait_for_selector('h1')
    check('lantern per hour', p.locator('.string li').count()==11)
    for day, offers, hot in ((2,1,5),(5,1,2),(0,0,0)):  # Wed, Sat, Mon
        p.locator('.days [role=radio]').nth(day).click()
        check(f'offers on day {day}', p.locator('.offers li').count()==offers and p.locator('.string .warm').count()==hot)
    check('tally adds up to the record', p.locator('.tally-wall').inner_text().count('正')*5+3==1113)
    p.wait_for_timeout(250); axe(p, rid, 'home')
    if not ja:
        p.locator('.taxi:not([inert])').focus(); p.keyboard.press('Enter'); p.wait_for_timeout(250)
        check('taxi card', '六本木3-14-9' in p.locator('dialog').inner_text())
        axe(p, rid, 'taxi')
        if w == 390: p.wait_for_timeout(300); p.screenshot(path=str(OUT/f'taxi-{engine}.png'))
        p.keyboard.press('Escape')
        check('taxi focus restored', p.evaluate("document.activeElement.classList.contains('taxi')"))
    else: check('no taxi card in Japanese', p.locator('.taxi:not([inert])').count()==0)
    if w <= 800:
        p.locator('#kings').scroll_into_view_if_needed(); p.wait_for_timeout(500)
        check('quick bar shows mid-page', p.locator('.quick.on').count()==1)
        if w == 390: p.screenshot(path=str(OUT/f'quick-{engine}-{lang}.png'))
        p.locator('address').scroll_into_view_if_needed(); p.wait_for_timeout(500)
        check('quick bar leaves at the address', p.locator('.quick.on').count()==0)
    p.locator('#bar .line-link').click(); p.wait_for_selector('.menu-bar')
    check('counter → menu keeps language', p.evaluate('document.documentElement.lang')==lang)
    p.go_back(); p.wait_for_selector('#kings')
    axe(p, rid, 'counter')
    if errors: LOG['failures'].append([rid, 'errors', errors])
    LOG['runs'].append(rid)
    ctx.close()

with sync_playwright() as pw:
    for engine in sys.argv[1:] or ['chrome','webkit']:
        if engine == 'chrome': browser = pw.chromium.launch(channel='chrome',args=['--use-angle=d3d11','--enable-gpu','--ignore-gpu-blocklist'])
        else:
            wk = Path(pw.webkit.executable_path)
            if not wk.exists(): wk = Path(os.environ['LOCALAPPDATA'])/'ms-playwright/webkit-2395/Playwright.exe'
            browser = pw.webkit.launch(executable_path=wk)
        for w,h in SIZES:
            for lang in ('en','ja'):
                try: run(browser, engine, w, h, lang)
                except Exception as e: LOG['failures'].append([f'{engine}-{w}-{lang}', 'exception', str(e)[:400]])
        browser.close()
(OUT/'checks.json').write_text(json.dumps(LOG, ensure_ascii=False, indent=2), encoding='utf8')
print(len(LOG['runs']), 'runs,', len(LOG['failures']), 'failures')
for f in LOG['failures']: print(json.dumps(f, ensure_ascii=False)[:600])
