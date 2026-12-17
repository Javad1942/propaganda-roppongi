"""Verify Embla touch gestures on a loopback Pages build using Chrome and Playwright."""
import argparse
import json
from urllib.parse import urlsplit

from playwright.sync_api import expect, sync_playwright


def swipe(page, session, start, end):
    """Send a single finger through Chrome's input pipeline, including native panning."""
    for step in range(15):
        x, y = [round(a + (b - a) * step / 14) for a, b in zip(start, end)]
        session.send("Input.dispatchTouchEvent", {
            "type": "touchMove" if step else "touchStart",
            "touchPoints": [{"x": x, "y": y, "id": 1}],
        })
        page.wait_for_timeout(16)
    session.send("Input.dispatchTouchEvent", {"type": "touchEnd", "touchPoints": []})


def check(browser, base, lang, motion):
    context = browser.new_context(
        viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True,
        device_scale_factor=1, reduced_motion=motion, service_workers="block",
    )
    page = context.new_page()
    errors = []

    def allow_local_get(route):
        request = route.request
        url = urlsplit(request.url)
        if (url.scheme, url.netloc) != (base.scheme, base.netloc) or request.method != "GET":
            errors.append(f"Unexpected request {request.method} {request.url}")
            route.abort()
            return
        route.continue_()

    context.route("**/*", allow_local_get)
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.on("console", lambda msg: errors.append(msg.text) if msg.type == "error" else None)
    page.on("response", lambda r: errors.append(f"{r.status} {r.url}") if r.status >= 400 else None)
    page.on("requestfailed", lambda r: errors.append(f"{r.failure} {r.url}"))
    try:
        page.goto(f"{base.geturl().rstrip('/')}/counter/?lang={lang}#gallery")
        expect(page.locator("html")).to_have_attribute("lang", lang)
        viewport = page.locator("#gallery #roll-track")
        expect(viewport).to_be_visible()
        page.evaluate("document.fonts.ready")
        viewport.evaluate("el => el.scrollIntoView({block: 'center', behavior: 'instant'})")
        expect(viewport).to_be_in_viewport(ratio=0.9)
        slides = viewport.locator(".album-slide")
        expect(slides.nth(0)).to_have_attribute("aria-hidden", "false")
        label = page.locator("#gallery .album-label")
        before = label.inner_text()
        box = viewport.bounding_box()
        x, y = box["x"] + box["width"] / 2, box["y"] + box["height"] / 2
        dx = 0.32 * box["width"]
        session = context.new_cdp_session(page)
        top = page.evaluate("scrollY")
        swipe(page, session, (x + dx, y), (x - dx, y))
        expect(slides.nth(0)).to_have_attribute("aria-hidden", "true")
        expect(slides.nth(1)).to_have_attribute("aria-hidden", "false")
        expect(label).not_to_have_text(before)
        expect(slides.nth(1)).to_be_in_viewport(ratio=0.90)
        walk = page.locator("#gallery.walk").count() == 1
        page.wait_for_timeout(1300)
        moved = page.evaluate("scrollY") - top
        if walk:  # the photo walk is tied to the scroll, so a swipe glides the page by exactly one print
            step = page.evaluate("(() => { const s = document.querySelector('#gallery'); return (s.offsetHeight - s.firstElementChild.offsetHeight) / (s.querySelectorAll('.album-slide').length - 1); })()")
            top = page.evaluate("document.querySelector('#gallery').getBoundingClientRect().top + scrollY") + step
            assert abs(page.evaluate("scrollY") - top) < 4, f"Swipe did not land on the next print: {moved}"
        else:
            assert abs(moved) < 8, "Horizontal swipe moved the page"
        # Begin the vertical drag inside the same photo and let the browser scroll.
        start = y + box["height"] * 0.25
        swipe(page, session, (x, start), (x, max(40, start - 210)))
        page.wait_for_function("topY => scrollY > topY + 80", arg=top, timeout=3000)
        if not walk:
            expect(slides.nth(1)).to_have_attribute("aria-hidden", "false")
        assert not errors, errors
        return {"language": lang, "motion": motion, "slide": "1 → 2",
                "verticalScrollPx": round(page.evaluate("scrollY") - top), "errors": errors}
    finally:
        context.close()


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("base", type=urlsplit, help="http://127.0.0.1:48188/propaganda-roppongi/")
    base = parser.parse_args().base
    if base.hostname not in ("localhost", "127.0.0.1", "::1") or base.scheme not in ("http", "https"):
        parser.error("Provide a loopback HTTP(S) preview root")
    with sync_playwright() as pw:
        chrome = pw.chromium.launch(channel="chrome",args=["--use-angle=d3d11","--enable-gpu","--ignore-gpu-blocklist"])
        for language in ("en", "ja"):
            for preference in ("no-preference", "reduce"):
                print(json.dumps(check(chrome, base, language, preference)), flush=True)
        chrome.close()
