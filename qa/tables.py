"""The tables page: choose a night, guests and a table (in the 3D room or the list), review, and the email it writes.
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
SQUARE = 'https://square.link/u/VU3TXRG4'

def run(browser, engine, w, h, lang, reduced=False):
    rid = f'{engine}-{w}-{lang}' + ('-reduced' if reduced else ''); errors = []
    phone = w < 600
    ctx = browser.new_context(viewport={'width': w, 'height': h}, is_mobile=phone and engine == 'chrome', has_touch=w <= 768,
                              reduced_motion='reduce' if reduced else 'no-preference')
    # nothing leaves the preview, except that the Square link may be named (never followed)
    ctx.route('**/*', lambda r: r.continue_() if r.request.url.startswith(BASE) else (errors.append('external ' + r.request.url), r.abort()))
    p = ctx.new_page(); p.set_default_timeout(20000)
    p.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
    p.on('pageerror', lambda e: errors.append(str(e)))
    p.on('response', lambda r: errors.append(f'{r.status} {r.url}') if r.status >= 400 else None)
    p.clock.install(time=datetime(2026, 12, 17, 20, 10, tzinfo=JST)); p.clock.resume()
    def check(name, ok, extra=None):
        if not ok: LOG['failures'].append([rid, name] + ([extra] if extra is not None else []))
    def axe(stage):
        if not p.evaluate('!!window.axe'): p.add_script_tag(path=AXE)
        v = p.evaluate("async()=>(await axe.run()).violations.map(v=>[v.id,v.nodes.map(n=>n.target).slice(0,3)])")
        if v: LOG['failures'].append([rid, 'axe ' + stage, v])
    def press(loc):
        if engine == 'chrome' and w <= 768: loc.tap()
        else: loc.click()

    p.goto(f'{BASE}tables/?lang={lang}'); p.wait_for_selector('h1'); p.evaluate('document.fonts.ready')
    check('overflow', p.evaluate('document.documentElement.scrollWidth<=innerWidth'))
    check('one h1', p.locator('h1').count() == 1)
    check('step one is current', p.locator('.book-steps li[aria-current="step"]').inner_text().strip().startswith('1'))
    check('tonight is first', p.locator('.night').first.get_attribute('aria-pressed') == 'true')
    # tonight at 20:10: the arrivals already gone can't be chosen
    gone = p.evaluate("[...document.querySelectorAll('.arrival option')].filter(o=>o.disabled).map(o=>o.textContent)")
    check('passed arrivals disabled', len(gone) >= 1 and gone[0].startswith('19'), gone)

    p.locator('.room-stage').scroll_into_view_if_needed()
    p.wait_for_selector('.room-live, .room-flat', timeout=30000)
    state = p.evaluate("document.querySelector('.room-stage').className")
    check('3d runs', 'room-flat' not in state, state)
    p.wait_for_timeout(1200)
    dbg = p.evaluate("document.querySelector('.room-stage canvas').room.debug()")
    check('parts loaded', dbg['parts'] >= 40, dbg['parts'])
    p.screenshot(path=str(OUT / f'{rid}-room.png'))
    axe('choose')

    # tap a table in the room itself
    target = next(iter(dbg['halos']), None)
    x, y = p.evaluate(f"document.querySelector('.room-stage canvas').room.where('{target}')")
    if engine == 'chrome' and w <= 768: p.touchscreen.tap(x, y)
    else: p.mouse.click(x, y)
    p.wait_for_timeout(900)
    title = p.locator('.side-choose .side-title')
    check('tap picks a table', title.count() == 1 and 'muted' not in (title.get_attribute('class') or ''), title.inner_text() if title.count() else None)
    check('step two is current', p.locator('.book-steps li[aria-current="step"]').inner_text().strip().startswith('2'))
    if phone: check('dock shows the pick', p.locator('.book-dock').is_visible())
    p.wait_for_timeout(1600); p.screenshot(path=str(OUT / f'{rid}-picked.png'))

    # a group too big for the table is warned, not refused
    for _ in range(9):
        p.locator('.stepper button').nth(1).click()
    check('big group warned', p.locator('.side-warn').count() == 1)
    for _ in range(9):
        p.locator('.stepper button').nth(0).click()
    check('warning goes', p.locator('.side-warn').count() == 0)

    # review: the email names the night, the arrival, the guests and the table
    press(p.locator('.book-dock .pill') if phone else p.locator('.side-actions .pill'))
    p.wait_for_selector('.side-review'); p.wait_for_timeout(500)
    check('step three is current', p.locator('.book-steps li[aria-current="step"]').inner_text().strip().startswith('3'))
    check('focus on the review', p.evaluate("document.activeElement?.classList.contains('side-title')"))
    href = p.locator('.side-review a[href^="mailto:"]').first.get_attribute('href') or ''
    body = unquote(href)
    check('mailto to the bar', href.startswith('mailto:propaganda@propaganda6.tokyo'), href[:80])
    check('mailto names the table', re.search(r'[(（]' + re.escape(target) + r'[)）]', body) is not None, body[:300])
    check('mailto has the night', ('Thu 17 Dec' if lang == 'en' else '12月17日') in body, body[:300])
    check('mailto has the arrival', re.search(r'2[0-3]:00', body) is not None, body[:300])
    check('phone link', p.locator('.side-review a[href="tel:+81334230988"]').count() >= 1)
    check('square deposit link', p.locator(f'.side-review a[href="{SQUARE}"]').count() == 1)
    p.screenshot(path=str(OUT / f'{rid}-review.png'))
    axe('review')

    # back: the pick stays, the camera pulls back to the room
    press(p.locator('.side-back')); p.wait_for_selector('.side-choose')
    check('pick kept', 'muted' not in (p.locator('.side-choose .side-title').get_attribute('class') or ''))
    p.keyboard.press('Escape'); p.wait_for_timeout(200)
    check('escape clears the pick', 'muted' in (p.locator('.side-choose .side-title').get_attribute('class') or ''))

    # the list: every table, and the keyboard picks
    p.get_by_role('radio', name=re.compile('List|リスト')).click(); p.wait_for_selector('.unit')
    check('list has every table', p.locator('.unit').count() == 11, p.locator('.unit').count())   # the eleven places in tables.jsx
    p.locator('.unit').nth(1).focus(); p.keyboard.press('Enter'); p.wait_for_timeout(300)
    check('list button picks', p.locator('.unit[aria-pressed="true"]').count() == 1)
    press(p.locator('.side-actions .line-link'))
    check('no preference', p.locator('.side-choose .side-title').inner_text().strip() in ('No preference', 'おまかせ'))

    # a later night, from the date field
    later = (datetime(2026, 12, 17) + timedelta(days=30)).strftime('%Y-%m-%d')
    p.locator('.night.later input').fill(later); p.wait_for_timeout(200)
    check('later night chosen', 'on' in (p.locator('.night.later').get_attribute('class') or ''))
    check('later night shown', ('16 Jan' if lang == 'en' else '1月16日') in p.locator('.side-when').inner_text(), p.locator('.side-when').inner_text())

    check('no errors', not errors, errors[:5])
    LOG['runs'].append([rid, state, dbg['ratio']])
    ctx.close()

def flat(pw):
    b = pw.chromium.launch(channel='chrome', args=['--disable-webgl', '--disable-3d-apis'])
    ctx = b.new_context(viewport={'width': 1280, 'height': 800}); p = ctx.new_page()
    p.goto(f'{BASE}tables/?lang=en'); p.locator('.room-stage').scroll_into_view_if_needed()
    p.wait_for_selector('.room-flat', timeout=20000)
    ok = p.evaluate("(()=>{const i=document.querySelector('.room-poster');return !!i&&i.complete&&i.naturalWidth>0})()")
    if not ok: LOG['failures'].append(['no-webgl', 'poster shows'])
    if p.locator('.unit').count() != 11: LOG['failures'].append(['no-webgl', 'list shows'])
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
