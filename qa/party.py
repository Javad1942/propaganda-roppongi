"""Local selection-to-pass regression. From the checkout root run python -B qa/party.py."""
import argparse
import json
import os
import re
from pathlib import Path

from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'design/doorway/party'
AXE = ROOT / 'node_modules/axe-core/axe.min.js'
BASE = 'http://127.0.0.1:48188/propaganda-roppongi/'
SIZES = [(320, 568), (390, 844), (768, 1024), (1440, 900)]
NOTICE = {'en': 'Sample event. No tickets are sold.', 'ja': 'サンプルイベントです。チケット販売はありません。'}


def money(value):
    return re.compile(r'[¥￥]\s*' + format(value, ',') + r'(?![\d,])')


def audit(page, container, step, record):
    """Screenshot the actual frame and keep all axe findings, including manual checks."""
    page.evaluate("""async () => {
        await document.fonts.ready;
        await Promise.all(document.getAnimations().filter(a=>a.timeline===document.timeline && a.effect.getTiming().iterations!==Infinity)
                          .map(a=>a.finished.catch(()=>{})));
    }""")
    name = f"{record['id']}-{step}.jpg"
    page.screenshot(path=OUT/name, quality=94)
    record['images'].append(name)
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth'), 'Page overflows horizontally'
    assert container.evaluate('el => el.scrollWidth <= el.clientWidth + 1'), 'Panel overflows horizontally'
    assert page.locator('form, input, textarea, select, [contenteditable=true]').count() == 0, 'Customer input present'
    assert NOTICE[record['lang']] in page.title(), 'Missing sample disclosure in the title'
    expect(container).to_contain_text(NOTICE[record['lang']])
    if not page.evaluate('!!window.axe'):
        page.add_script_tag(path=AXE)
    record['axe'][step] = page.evaluate("""async () => {
        const {violations, incomplete} = await axe.run();
        return {
            violations: violations.map(v=>[v.id,v.nodes.map(n=>[n.target,n.failureSummary])]),
            incomplete: incomplete.map(i=>i.id)
        };
    }""")
    if record['axe'][step]['violations']:
        record['errors'].append('axe violations in ' + step)


def exercise(browser, engine, size, lang):
    width, height = size
    touch = width <= 768
    record = dict(id=f'{engine}-{lang}-{width}', lang=lang, axe={}, errors=[], images=[], checks=[])
    context = browser.new_context(viewport={'width': width, 'height': height},
                                  is_mobile=width < 600, has_touch=touch,
                                  service_workers='block', reduced_motion='no-preference')
    errors = record['errors']

    def local_only(route):
        req = route.request
        if req.url.startswith(BASE) and req.method == 'GET':
            route.continue_()
        else:
            errors.append('Blocked external or non-GET request ' + req.method + ' ' + req.url)
            route.abort()

    def activate(control):
        # Real touch events at phone/tablet widths and keyboard-only activation on desktop.
        if touch:
            control.tap()
        else:
            control.press('Enter')

    context.route('**/*', local_only)
    page = context.new_page()
    page.set_default_timeout(5000)
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('console', lambda message: errors.append(message.text) if message.type == 'error' else None)
    page.on('response', lambda r: errors.append(f'{r.status} {r.url}') if r.status >= 400 else None)
    page.on('requestfailed', lambda r: errors.append(f'{r.failure} {r.url}'))
    page.on('download', lambda d: errors.append('Unexpected download'))
    page.on('popup', lambda p: errors.append('Unexpected popup'))

    tickets = page.locator('#tickets')
    rows = tickets.locator('.people')
    review = tickets.locator('.review:not([inert])')
    dialog = page.locator('dialog.checkout[open]')
    first = rows.nth(0).locator('button')
    second = rows.nth(1).locator('button')

    def check_counts(a, b):
        expect(rows.locator('output')).to_have_text([str(a), str(b)])
        expect(tickets.locator('.order-total')).to_contain_text(money(a*2500 + b*3200))
        for button, disabled in ((first.first, a == 0), (second.first, b == 0),
                                 (first.last, a+b == 8), (second.last, a+b == 8),
                                 (review, a+b == 0)):
            if disabled:
                expect(button).to_be_disabled()
            else:
                expect(button).to_be_enabled()

    def at_step(name):
        expect(dialog).to_be_visible()
        expect(page.locator(f'[data-step="{name}"]:visible')).to_be_visible()
        expect(dialog).to_contain_text(NOTICE[lang])
        assert dialog.evaluate('el=>el.contains(document.activeElement)'), 'Focus escaped checkout'

    def dismissed():
        expect(dialog).to_have_count(0)
        if not touch:
            expect(review).to_be_focused()
        check_counts(2, 1)

    stage = 'selection'
    try:
        page.goto(f'{BASE}studio/?lang={lang}#party')
        expect(page.locator('html')).to_have_attribute('lang', lang)
        expect(rows).to_have_count(2)
        expect(rows.nth(0)).to_contain_text(money(2500))
        expect(rows.nth(1)).to_contain_text(money(3200))
        check_counts(1, 0)
        audit(page, page.locator('#party'), stage, record)

        stage = 'quantity limits'
        activate(first.first)
        check_counts(0, 0)
        for _ in range(2):
            activate(first.last)
        for _ in range(6):
            activate(second.last)
        check_counts(2, 6)
        for _ in range(5):
            activate(second.first)
        check_counts(2, 1)
        record['checks'].append('Default, zero, eight combined, two regular plus one upgrade, ¥8,200')

        stage = 'dismiss and edit'
        activate(review)
        at_step('review')
        page.keyboard.press('Escape')
        dismissed()
        activate(review)
        at_step('review')
        activate(dialog.locator('button[aria-label]').filter(has=page.locator('svg.lucide-x')))
        dismissed()
        activate(review)
        at_step('review')
        activate(dialog.locator('.edit:not([inert])'))
        dismissed()
        record['checks'].append('Escape, close and edit preserve quantities and total')

        stage = 'review'
        activate(review)
        at_step(stage)
        expect(dialog).to_contain_text(money(8200))
        audit(page, dialog, stage, record)
        stage = 'payment'
        activate(dialog.locator('.next:not([inert])'))
        at_step(stage)
        expect(dialog).to_contain_text(money(8200))
        audit(page, dialog, stage, record)
        wallet=dialog.locator('.methods button').last
        activate(wallet)
        expect(wallet).to_have_attribute('aria-pressed','true')
        activate(dialog.locator('.previous:not([inert])'))
        at_step('review')
        expect(dialog).to_contain_text(money(8200))
        activate(dialog.locator('.next:not([inert])'))
        at_step('payment')
        record['checks'].append('Review and simulated payment preserve total in both directions')

        stage = 'pass'
        activate(dialog.locator('.next:not([inert])'))
        at_step(stage)
        audit(page, dialog, stage, record)
        expect(dialog).to_contain_text('Velvet Hours')
        # No QR service, generated bitmap, data URI, barcode canvas, export or check-in link.
        assert not dialog.locator('canvas,iframe,object,embed,img[src^="data:"],img[src^="blob:"],a[href]').count()
        assert not dialog.evaluate("""el=>Array.from(el.querySelectorAll('svg')).some(svg=>
            svg.querySelectorAll('rect,path').length>100 ||
            Array.from(svg.querySelectorAll('path')).some(p=>(p.getAttribute('d')||'').length>2000))"""), 'Dense encoded SVG'
        controls=dialog.locator('.pass-controls button')
        expect(controls.first).to_be_disabled()
        activate(controls.last)
        activate(controls.last)
        expect(controls.last).to_be_disabled()
        expect(dialog.locator('.pass-stub b')).to_have_text('Entry + one drink' if lang=='en' else '1ドリンク付き入場券')
        activate(controls.first)
        expect(dialog.locator('.pass-stub b')).to_have_text('General admission' if lang=='en' else '入場券')
        activate(dialog.locator('.finish:not([inert])'))
        expect(dialog).to_have_count(0)
        expect(review).to_be_visible()
        record['checks'].append('Sample pass, no export, submission or encoded QR surface, return to party')
        if width == 390:
            stage = 'browser history and refresh'
            activate(review)
            at_step('review')
            activate(dialog.locator('.next:not([inert])'))
            at_step('payment')
            activate(dialog.locator('.methods button').last)
            page.reload()
            at_step('payment')
            expect(dialog.locator('.methods button').last).to_have_attribute('aria-pressed','true')
            page.go_back()
            at_step('review')
            page.go_forward()
            at_step('payment')
            page.keyboard.press('Escape')
            dismissed()
            record['checks'].append('Reload, Back, Forward and demo payment choice')
            stage = 'reduced motion'
            page.emulate_media(reduced_motion='reduce')
            if review.is_disabled():
                activate(first.last)
            activate(review)
            at_step('review')
            activate(dialog.locator('.next:not([inert])'))
            at_step('payment')
            assert dialog.evaluate('el=>el.getAnimations({subtree:true}).length === 0')
            page.keyboard.press('Escape')
            expect(dialog).to_have_count(0)
            record['checks'].append('Reduced motion through payment and Escape')
    except Exception as exc:
        errors.append(f'{stage} — {str(exc)[:900]}')
        page.screenshot(path=OUT/f"{record['id']}-failure.jpg", quality=94)
    finally:
        context.close()
    return record


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--engines', nargs='+', choices=['chrome', 'webkit'], default=['chrome', 'webkit'])
    parser.add_argument('--width', type=int, choices=[s[0] for s in SIZES])
    parser.add_argument('--lang', choices=['en', 'ja'])
    args = parser.parse_args()
    OUT.mkdir(parents=True, exist_ok=True)
    results = {'versions': {}, 'runs': []}
    filename = 'party-checks.json' if not (args.width or args.lang or len(args.engines) != 2) else 'partial.json'
    with sync_playwright() as pw:
        for engine in args.engines:
            if engine == 'chrome':
                browser = pw.chromium.launch(channel='chrome',args=['--use-angle=d3d11','--enable-gpu','--ignore-gpu-blocklist'])
            else:
                executable = Path(pw.webkit.executable_path)
                if not executable.exists():
                    executable = Path(os.environ['LOCALAPPDATA'])/'ms-playwright/webkit-2395/Playwright.exe'
                browser = pw.webkit.launch(executable_path=executable)
            results['versions'][engine] = browser.version
            for size in SIZES:
                if args.width and size[0] != args.width:
                    continue
                for lang in ([args.lang] if args.lang else ['en', 'ja']):
                    record = exercise(browser, engine, size, lang)
                    results['runs'].append(record)
                    print(record['id'], record['errors'] or 'OK', flush=True)
                    (OUT/filename).write_text(json.dumps(results, ensure_ascii=False, indent=2), encoding='utf8')
            browser.close()
    runs = results['runs']
    print(len(runs), 'runs,', sum(len(r['axe']) for r in runs), 'axe scans,',
          sum(bool(r['errors']) for r in runs), 'failed runs')
    raise SystemExit(int(any(r['errors'] for r in runs)))


if __name__ == '__main__':
    main()
