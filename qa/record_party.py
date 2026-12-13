"""Silent mobile demo of the local, fictional order flow. Run after serve.py."""
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

OUT = Path('design/doorway/party')
OUT.mkdir(exist_ok=True,parents=True)
BASE = 'http://127.0.0.1:48188/propaganda-roppongi/'
size = {'width':390,'height':844}

with sync_playwright() as pw:
    browser=pw.chromium.launch(channel='chrome',args=['--use-angle=d3d11','--enable-gpu','--ignore-gpu-blocklist'])
    ctx=browser.new_context(viewport=size,record_video_size=size,record_video_dir=OUT/'raw',
                            is_mobile=True,has_touch=True,device_scale_factor=1)
    ctx.route('**/*',lambda r: r.continue_() if r.request.method=='GET' and r.request.url.startswith(BASE) else r.abort())
    p=ctx.new_page()
    p.goto(BASE+'studio/?lang=en#party')
    p.evaluate('document.fonts.ready')
    p.locator('.print>img').evaluate('img=>img.decode()')
    p.wait_for_timeout(2000)
    p.locator('.people').last.locator('button').last.tap()
    expect(p.locator('.order-total')).to_have_text('¥5,700')
    p.wait_for_timeout(1050)
    p.locator('.review:not([inert])').tap()
    p.wait_for_timeout(1550)
    p.locator('.next:not([inert])').tap()
    p.wait_for_timeout(1250)
    p.locator('.methods button').last.tap()
    p.wait_for_timeout(900)
    p.locator('.next:not([inert])').tap()
    p.wait_for_timeout(1750)
    p.locator('.pass-controls button').last.tap()
    p.wait_for_timeout(1550)
    p.locator('.finish:not([inert])').tap()
    expect(p.locator('dialog')).to_have_count(0)
    p.wait_for_timeout(850)
    video=p.video
    ctx.close()
    video.save_as(OUT/'velvet-hours.webm')
    video.delete()
    browser.close()
