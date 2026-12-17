"""The features added in December 2026: the hand bell, Shot of the Day, sport on the big screens, the three Shot Kings
boards and the party contact. Start serve.py, then python -B qa/features.py [chrome|webkit]. Screens go to design/qa/."""
import json, os, re, sys
from datetime import datetime, timedelta, timezone
from pathlib import Path
from playwright.sync_api import sync_playwright

BASE = 'http://127.0.0.1:48188/propaganda-roppongi/'
AXE = Path('node_modules/axe-core/axe.min.js').resolve()
OUT = Path('design/qa'); OUT.mkdir(parents=True, exist_ok=True)
JST = timezone(timedelta(hours=9))
SATURDAY = datetime(2026, 12, 19, 21, 30, tzinfo=JST)      # a night with football on, and the sample shot shown
SHOT = json.loads(Path('preview/assets/data/shot-of-the-day.json').read_text(encoding='utf8'))
LOG = {'runs': [], 'failures': []}

def context(browser, engine, w, h, reduced=False, shot=None):
    errors = []
    ctx = browser.new_context(viewport={'width': w, 'height': h}, is_mobile=w < 600 and engine == 'chrome', has_touch=w < 600,
                              reduced_motion='reduce' if reduced else 'no-preference')
    def route(r):
        if not r.request.url.startswith(BASE): errors.append('external ' + r.request.url); return r.abort()
        if shot is not None and r.request.url.endswith('shot-of-the-day.json'):
            return r.fulfill(status=200, content_type='application/json', body=json.dumps(shot))
        r.continue_()
    ctx.route('**/*', route)
    p = ctx.new_page(); p.set_default_timeout(20000)
    p.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
    p.on('pageerror', lambda e: errors.append(str(e)))
    p.on('response', lambda r: errors.append(f'{r.status} {r.url}') if r.status >= 400 else None)
    p.clock.install(time=SATURDAY); p.clock.resume()
    return ctx, p, errors

def home(browser, engine, w, h, lang, reduced=False):
    rid = f'home-{engine}-{w}-{lang}' + ('-reduced' if reduced else '')
    ctx, p, errors = context(browser, engine, w, h, reduced)
    def check(name, ok, extra=None):
        if not ok: LOG['failures'].append([rid, name] + ([extra] if extra is not None else []))
    p.goto(f'{BASE}counter/?lang={lang}'); p.wait_for_selector('h1'); p.evaluate('document.fonts.ready')
    check('overflow', p.evaluate('document.documentElement.scrollWidth<=innerWidth'))

    # sport: Saturday has matches, the tab says so, the list and the week both show them
    p.locator('.night').scroll_into_view_if_needed(); p.wait_for_timeout(400)
    check('saturday tab marked', p.locator('.day.has-sport').count() >= 1)
    check('matches tonight', p.locator('.screens li').count() >= 1, p.locator('.screens li').count())
    check('week of sport', p.locator('.sports-week li').count() >= 3)
    check('providers named', re.search(r'U-NEXT|DAZN', p.locator('.screens').inner_text()) is not None)

    # the bell: a tap, or Enter, rings it and the room raises its shots
    bell = p.locator('.bell-body')
    check('bell labelled', bool(bell.get_attribute('aria-label')))
    p.locator('.bell').scroll_into_view_if_needed(); p.wait_for_timeout(300)
    if w < 600 and engine == 'chrome': bell.tap()
    else: bell.click()
    try: p.wait_for_selector('.night.cheers', timeout=2500); rang = True
    except Exception: rang = False
    check('tap rings', rang)
    p.wait_for_timeout(2400)
    check('cheers ends', p.locator('.night.cheers').count() == 0)
    bell.focus(); p.keyboard.press('Enter'); p.keyboard.press('Enter')
    try: p.wait_for_selector('.night.cheers', timeout=3000); keyed = True
    except Exception: keyed = False
    check('enter rings', keyed)
    sound = p.locator('.bell-sound')
    before = sound.get_attribute('aria-pressed'); sound.click()
    check('sound toggles', sound.get_attribute('aria-pressed') != before)

    # Shot of the Day: the sample, its layers top first, poured when seen
    sec = p.locator('#special')
    check('shot shown', sec.count() == 1)
    if sec.count():
        check('shot name', p.locator('.special-name').inner_text().strip() == SHOT['name'][0 if lang == 'en' else 1])
        names = p.locator('.special-layers li').all_inner_texts()
        check('layers top first', [n.strip() for n in names] == [l['name'][0 if lang == 'en' else 1] for l in reversed(SHOT['layers'])], names)
        p.locator('.special-art').scroll_into_view_if_needed(); p.wait_for_timeout(4200)
        mode = p.evaluate("document.querySelector('.special-art').className")
        check('glass drawn', ' pour' in mode or ' still' in mode, mode)
        fills = p.evaluate("[...document.querySelectorAll('.special-layers i')].map(i=>+(i.style.getPropertyValue('--fill')||1))")
        check('layers filled', all(f > .99 for f in fills), fills)
        if ' pour' in mode: check('pour again offered', p.locator('.special-again.on').count() == 1)
        p.locator('#special').screenshot(path=str(OUT / f'{rid}-shot.png'))

    if not p.evaluate('!!window.axe'): p.add_script_tag(path=AXE)
    v = p.evaluate("async()=>(await axe.run()).violations.map(v=>[v.id,v.nodes.map(n=>n.target).slice(0,3)])")
    if v: LOG['failures'].append([rid, 'axe', v])
    check('no errors', not errors, errors[:5]); LOG['runs'].append(rid); ctx.close()

def hidden_shot(browser, engine):
    """A real special for another night, or one with broken layers, keeps the section away."""
    for name, shot in (('old night', dict(SHOT, sample=False, date='2026-12-01')),
                       ('broken layers', dict(SHOT, sample=False, date='2026-12-19', layers=[{'color': 'red', 'share': 1, 'name': ['x', 'x']}]))):
        ctx, p, errors = context(browser, engine, 1280, 800, shot=shot)
        p.goto(f'{BASE}counter/?lang=en'); p.wait_for_selector('h1'); p.wait_for_timeout(1500)
        if p.locator('#special').count(): LOG['failures'].append([f'shot-{engine}', name + ' hidden'])
        ctx.close()
    ctx, p, errors = context(browser, engine, 1280, 800, shot=dict(SHOT, sample=False, date='2026-12-19'))
    p.goto(f'{BASE}counter/?lang=en'); p.wait_for_selector('h1'); p.wait_for_timeout(1500)
    if not p.locator('#special').count(): LOG['failures'].append([f'shot-{engine}', 'tonight shown'])
    if p.locator('.special-note').count(): LOG['failures'].append([f'shot-{engine}', 'no sample note on a real one'])
    ctx.close(); LOG['runs'].append(f'shot-{engine}')

def kings(browser, engine, w, h, lang):
    rid = f'kings-{engine}-{w}-{lang}'
    ctx, p, errors = context(browser, engine, w, h)
    def check(name, ok, extra=None):
        if not ok: LOG['failures'].append([rid, name] + ([extra] if extra is not None else []))
    p.goto(f'{BASE}ranking/?lang={lang}'); p.wait_for_selector('h1')
    check('overflow', p.evaluate('document.documentElement.scrollWidth<=innerWidth'))
    tabs = p.get_by_role('radio')
    check('three boards', tabs.count() == 3, tabs.count())
    seen = []
    for i in range(tabs.count()):
        tabs.nth(i).click(); p.wait_for_timeout(500)
        board = p.locator('.board'); seen.append(board.get_attribute('data-board'))
        check(f'board {i} has rows', len(board.inner_text().strip()) > 20)
    check('boards change', seen == ['month', 'year', 'all'], seen)
    check('champions listed', p.locator('.champions li').count() >= 3, p.locator('.champions li').count())
    if not p.evaluate('!!window.axe'): p.add_script_tag(path=AXE)
    v = p.evaluate("async()=>(await axe.run()).violations.map(v=>[v.id,v.nodes.map(n=>n.target).slice(0,3)])")
    if v: LOG['failures'].append([rid, 'axe', v])
    check('no errors', not errors, errors[:5]); LOG['runs'].append(rid); ctx.close()

def parties(browser, engine, w, h, lang):
    rid = f'parties-{engine}-{w}-{lang}'
    ctx, p, errors = context(browser, engine, w, h)
    def check(name, ok, extra=None):
        if not ok: LOG['failures'].append([rid, name] + ([extra] if extra is not None else []))
    p.goto(f'{BASE}parties/?lang={lang}'); p.wait_for_selector('h1'); p.wait_for_timeout(600)
    check('overflow', p.evaluate('document.documentElement.scrollWidth<=innerWidth'))
    text = p.locator('main').inner_text()
    check('no party prices', re.search(r'[¥￥]\s?\d|\d[\d,]*\s?円', text) is None, re.findall(r'.{20}[¥￥]\d[\d,]*.{0,10}', text)[:3])
    check('email the bar', p.locator('a[href^="mailto:propaganda@propaganda6.tokyo"]').count() >= 1)
    check('call the bar', p.locator('a[href="tel:+81334230988"]').count() >= 1)
    check('no made-up LINE', p.locator('a[href*="line.me"]').count() == 0)
    if not p.evaluate('!!window.axe'): p.add_script_tag(path=AXE)
    v = p.evaluate("async()=>(await axe.run()).violations.map(v=>[v.id,v.nodes.map(n=>n.target).slice(0,3)])")
    if v: LOG['failures'].append([rid, 'axe', v])
    check('no errors', not errors, errors[:5]); LOG['runs'].append(rid); ctx.close()

engines = sys.argv[1:] or ['chrome', 'webkit']
with sync_playwright() as pw:
    for engine in engines:
        if engine == 'chrome': b = pw.chromium.launch(channel='chrome', args=['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'])
        else:
            wk = Path(pw.webkit.executable_path)
            if not wk.exists(): wk = Path(os.environ['LOCALAPPDATA']) / 'ms-playwright/webkit-2395/Playwright.exe'
            b = pw.webkit.launch(executable_path=wk)
        jobs = [(home, 390, 844, 'en'), (home, 1440, 900, 'ja'), (kings, 390, 844, 'ja'), (kings, 1440, 900, 'en'),
                (parties, 390, 844, 'en'), (parties, 1440, 900, 'ja')]
        for fn, w, h, lang in jobs:
            try: fn(b, engine, w, h, lang)
            except Exception as e: LOG['failures'].append([f'{fn.__name__}-{engine}-{w}-{lang}', 'crashed', str(e)[:300]])
        try: home(b, engine, 390, 844, 'en', reduced=True)
        except Exception as e: LOG['failures'].append([f'home-{engine}-reduced', 'crashed', str(e)[:300]])
        try: hidden_shot(b, engine)
        except Exception as e: LOG['failures'].append([f'shot-{engine}', 'crashed', str(e)[:300]])
        b.close()
(OUT / 'features.json').write_text(json.dumps(LOG, ensure_ascii=False, indent=1), encoding='utf8')
print(json.dumps(LOG, ensure_ascii=False, indent=1))
sys.exit(1 if LOG['failures'] else 0)
