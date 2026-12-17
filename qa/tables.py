"""The tables page: the 3D room, the sample availability, picking a table and the mailto it builds.
Start serve.py, then run python -B qa/tables.py [chrome|webkit]. Screens go to design/room/qa/."""
import json, os, sys, re
from datetime import datetime, timedelta, timezone
from pathlib import Path
from urllib.parse import unquote
from playwright.sync_api import sync_playwright

BASE = 'http://127.0.0.1:48188/propaganda-roppongi/'
AXE = Path('node_modules/axe-core/axe.min.js').resolve()
OUT = Path('design/room/qa'); OUT.mkdir(parents=True, exist_ok=True)
SIZES = [(320, 568), (390, 844), (768, 1024), (1440, 900)]
LOG = {'runs': [], 'failures': []}
JST = timezone(timedelta(hours=9))

def run(browser, engine, w, h, lang, reduced=False):
    rid = f'{engine}-{w}-{lang}' + ('-reduced' if reduced else ''); errors = []
    ctx = browser.new_context(viewport={'width': w, 'height': h}, is_mobile=w < 600 and engine == 'chrome', has_touch=w <= 768,
                              reduced_motion='reduce' if reduced else 'no-preference')
    ctx.route('**/*', lambda r: r.continue_() if r.request.url.startswith(BASE) else (errors.append('external ' + r.request.url), r.abort()))
    p = ctx.new_page(); p.set_default_timeout(20000)
    p.on('console', lambda m: errors.append(m.text) if m.type == 'error' or 'room3d' in m.text else None)
    p.on('pageerror', lambda e: errors.append(str(e)))
    p.on('response', lambda r: errors.append(f'{r.status} {r.url}') if r.status >= 400 else None)
    p.clock.install(time=datetime(2026, 12, 17, 20, 0, tzinfo=JST))
    p.clock.resume()
    def check(name, ok, extra=None):
        if not ok: LOG['failures'].append([rid, name] + ([extra] if extra is not None else []))
    p.goto(f'{BASE}tables/?lang={lang}'); p.wait_for_selector('h1'); p.evaluate('document.fonts.ready')
    check('overflow', p.evaluate('document.documentElement.scrollWidth<=innerWidth'))
    check('one h1', p.locator('h1').count() == 1)
    check('current nav', p.locator('a[aria-current="page"]').count() >= 1 or w <= 800)
    p.locator('.room-stage').scroll_into_view_if_needed()
    p.wait_for_selector('.room-intro, .room-live, .room-flat', timeout=30000)
    state = p.evaluate("document.querySelector('.room-stage').className")
    check('3d runs', 'room-flat' not in state, state)
    if reduced: check('no intro when reduced', 'room-live' in state, state)
    if 'room-intro' in state:
        p.wait_for_timeout(1500); p.locator('.room-skip').click()
    p.wait_for_selector('.room-live'); p.wait_for_timeout(1800)
    dbg = p.evaluate("document.querySelector('.room-stage canvas').room.debug()")
    check('parts loaded', dbg['parts'] >= 40, dbg['parts'])
    p.screenshot(path=str(OUT / f'{rid}-room.png'))

    # the legend and the list agree, and lit halos are the free places
    free = p.locator('.unit.free').count()
    legend = p.locator('.room-legend .free').inner_text()
    check('legend counts the list', str(free) in legend, [free, legend])
    lit = [k for k, v in dbg['halos'].items() if v > .5]
    ids = p.evaluate("[...document.querySelectorAll('.unit.free')].length")
    check('halos lit for free places', len(lit) == ids, [lit, ids])

    # tap a lit table in the room itself
    target = lit[0] if lit else None
    if target:
        x, y = p.evaluate(f"document.querySelector('.room-stage canvas').room.where('{target}')")
        if engine == 'chrome' and w <= 768: p.touchscreen.tap(x, y)
        else: p.mouse.click(x, y)
        p.wait_for_timeout(600)
        check('tap picks a table', p.locator('.room-panel').count() == 1)
        if p.locator('.room-panel').count():
            href = p.locator('.room-panel a.primary').get_attribute('href') or ''
            body = unquote(href)
            check('mailto names the table', 'mailto:propaganda@propaganda6.tokyo' in href and re.search(r'[(（]' + target + r'[)）]', body), body[:200])
            check('mailto has the time', '21:00' in body)
            p.wait_for_timeout(2600); p.screenshot(path=str(OUT / f'{rid}-picked.png'))
            panel = p.locator('.room-panel').bounding_box(); stage = p.locator('.room-stage').bounding_box()
            check('panel inside the stage', panel['y'] >= stage['y'] - 1 and panel['y'] + panel['height'] <= stage['y'] + stage['height'] + 1)
            p.keyboard.press('Escape'); p.wait_for_timeout(300)
            check('escape closes', p.locator('.room-panel').count() == 0)

    # eleven guests: only the VIP booth can fit
    for _ in range(12):
        plus = p.locator('.room-controls .stepper button').nth(1)
        if plus.is_disabled(): break
        plus.click()
    big = p.evaluate("[...document.querySelectorAll('.unit.free')].map(b=>b.textContent)")
    check('eleven fits the VIP booth only', all('VIP' in b for b in big), big)
    # a different night changes the sample, the same night gives it back
    before = p.evaluate("[...document.querySelectorAll('.unit')].map(b=>b.className).join()")
    p.locator('.night').nth(2).click(); p.wait_for_timeout(100)
    p.locator('.night').nth(0).click(); p.wait_for_timeout(100)
    check('sample is stable', before == p.evaluate("[...document.querySelectorAll('.unit')].map(b=>b.className).join()"))
    # keyboard: a list button picks the table
    p.locator('.unit').first.focus(); p.keyboard.press('Enter'); p.wait_for_timeout(400)
    check('list button picks', p.locator('.room-panel').count() == 1)
    p.keyboard.press('Escape')

    if not p.evaluate('!!window.axe'): p.add_script_tag(path=AXE)
    v = p.evaluate("async()=>(await axe.run()).violations.map(v=>[v.id,v.nodes.map(n=>n.target).slice(0,3)])")
    if v: LOG['failures'].append([rid, 'axe', v])
    check('no errors', not errors, errors[:5])
    LOG['runs'].append([rid, state, dbg['ratio'], len(lit)])
    ctx.close()

def flat(pw):
    b = pw.chromium.launch(channel='chrome', args=['--disable-webgl', '--disable-3d-apis'])
    ctx = b.new_context(viewport={'width': 1280, 'height': 800}); p = ctx.new_page()
    p.goto(f'{BASE}tables/?lang=en'); p.locator('.room-stage').scroll_into_view_if_needed()
    p.wait_for_selector('.room-flat', timeout=20000)
    ok = p.evaluate("(()=>{const i=document.querySelector('.room-poster');return !!i&&i.complete&&i.naturalWidth>0})()")
    if not ok: LOG['failures'].append(['no-webgl', 'poster shows'])
    p.screenshot(path=str(OUT / 'no-webgl.png')); LOG['runs'].append(['no-webgl', 'flat']); b.close()

engines = sys.argv[1:] or ['chrome', 'webkit']
with sync_playwright() as pw:
    for engine in engines:
        if engine == 'chrome': b = pw.chromium.launch(channel='chrome', args=['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'])
        else:
            wk = Path(pw.webkit.executable_path)
            if not wk.exists(): wk = Path(os.environ['LOCALAPPDATA']) / 'ms-playwright/webkit-2395/Playwright.exe'
            b = pw.webkit.launch(executable_path=wk)
        for w, h in SIZES:
            for lang in ('en', 'ja'):
                try: run(b, engine, w, h, lang)
                except Exception as e: LOG['failures'].append([f'{engine}-{w}-{lang}', 'crashed', str(e)[:300]])
        try: run(b, engine, 390, 844, 'en', reduced=True)
        except Exception as e: LOG['failures'].append([f'{engine}-reduced', 'crashed', str(e)[:300]])
        b.close()
    if 'chrome' in engines:
        try: flat(pw)
        except Exception as e: LOG['failures'].append(['no-webgl', 'crashed', str(e)[:300]])
(OUT / 'log.json').write_text(json.dumps(LOG, ensure_ascii=False, indent=1), encoding='utf8')
print(json.dumps(LOG, ensure_ascii=False, indent=1))
sys.exit(1 if LOG['failures'] else 0)
