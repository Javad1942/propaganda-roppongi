"""Screen image-backed text at the real glyph positions. Use local Chrome, Pillow and numpy."""
import argparse
from io import BytesIO
import json
from pathlib import Path
from urllib.parse import urlsplit

import numpy as np
from PIL import Image
from playwright.sync_api import sync_playwright


VIEWPORTS = [(320, 568), (390, 844), (768, 1024), (1440, 900)]
COMMON = [".mast nav a", ".language:not([inert])", ".menu-toggle:not([inert])"]
TARGETS = {
    "menu": [".counter-title h1", ".counter-title p", ".glass-track span", ".to-table", ".table-copy h2"],
    "counter": [".place", ".hero h1", ".deck", ".hero .primary", ".hero .line-link",
                ".hero-foot a", ".hero-foot small"],
    "studio": [".studio-body small", ".studio-body h1", ".studio-body .note",
               ".studio-body .primary", ".studio-body .line-link", ".studio-body output",
               ".studio-body .circle:not([inert])"],
    "party": [".poster-meta a", ".poster-meta small", ".print-copy small", ".print-copy h1", ".event-location", ".print-copy p"],
}


def luminance(rgb):
    channels = rgb / 255.0
    linear = np.where(channels <= 0.04045, channels / 12.92, ((channels + 0.055) / 1.055) ** 2.4)
    return linear @ [0.2126, 0.7152, 0.0722]


def measure(page, route):
    # Keep layout, antialiasing and the scrim intact. Two solid ink colors separate
    # actual glyphs from blank areas inside large, multi-line element boxes.
    selectors = COMMON + TARGETS[route]
    regions = page.evaluate(r"""selectors => selectors.flatMap(selector =>
      Array.from(document.querySelectorAll(selector), (el, i) => {
        const {left,top,right,bottom} = el.getBoundingClientRect();
        if (right <= 0 || left >= innerWidth || top >= innerHeight) return {right:0, left:0};
        const style = getComputedStyle(el);
        const color = style.color.match(/\d+/g).slice(0,3).map(Number);
        const large = parseFloat(style.fontSize) >= 24;
        const icon = !el.innerText.trim();
        return {selector, i, left:Math.floor(left), top:Math.floor(top),
                right:Math.ceil(right), bottom:Math.ceil(bottom), color,
                threshold:large || icon ? 3 : 4.5};
      }).filter(r => r.right > r.left && r.bottom > r.top))""", selectors)
    selector = ":is(" + ",".join(selectors) + ")"
    style = page.add_style_tag(content=f"""
        {selector}, {selector} * {{ -webkit-text-fill-color:var(--ink-test)!important }}
        {selector} svg {{ stroke:var(--ink-test)!important }}
    """)

    def frame(ink):
        page.evaluate("ink => document.documentElement.style.setProperty('--ink-test', ink)", ink)
        return np.asarray(Image.open(BytesIO(page.screenshot())).convert("RGB"))

    background = frame("transparent")
    white = frame("white")
    black = frame("black")
    style.evaluate("el => el.remove()")
    mask = (white.astype(np.int16) - black).max(axis=2) > 80
    results = []
    for r in regions:
        x, y = max(0, r["left"]), max(0, r["top"])
        region = np.s_[y:r["bottom"], x:r["right"]]
        rows, cols = np.nonzero(mask[region])
        if not len(rows):
            continue
        fg = luminance(np.array(r["color"]))
        bg = luminance(background[region][rows, cols])
        ratio = (np.maximum(fg, bg) + 0.05) / (np.minimum(fg, bg) + 0.05)
        worst = np.argmin(ratio)
        results.append({
            "target": r["selector"] + f'[{r["i"]}]', "threshold": r["threshold"],
            "minimum": round(float(ratio[worst]), 3), "samples": len(rows),
            "below": int(np.count_nonzero(ratio < r["threshold"])),
            "point": [int(x + cols[worst]), int(y + rows[worst])],
        })
    return results


def run(browser, url, width, height, lang):
    page = browser.new_page(viewport={"width": width, "height": height},
                            is_mobile=width < 600, has_touch=width < 800, reduced_motion="reduce")
    for route in TARGETS:
        path = route if route in ("counter", "menu") else "studio"
        suffix = "#party" if route == "party" else ""
        page.goto(f"{url}/{path}/?lang={lang}{suffix}")
        page.evaluate("document.fonts.ready")
        for slide in range(3 if route == "studio" else 1):
            if slide:
                page.locator(".studio-body .circle:not([inert])").last.click()
            page.locator(".panorama img, .studio-intro > img, .print > img").evaluate("img => img.decode()") if route != "menu" else page.wait_for_selector(".scene-lit") and page.wait_for_timeout(1500)
            page.evaluate("window.scrollTo(0, 0)")
            key = f"{width}-{lang}-{route}-{slide + 1}"
            yield key, measure(page, route)
        if route == "counter":
            page.route("**/song-request.webp", lambda route: route.abort())
            page.reload()
            page.locator(".panorama img[src$='store_photo4.jpg']").evaluate("img => img.decode()")
            page.evaluate("document.fonts.ready")
            yield f"{width}-{lang}-counter-fallback", measure(page, route)
    page.close()


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("base", nargs="?", default="http://127.0.0.1:48188/propaganda-roppongi/")
    base = parser.parse_args().base.rstrip("/")
    if urlsplit(base).hostname not in ("localhost", "127.0.0.1", "::1"):
        parser.error("Provide a loopback preview root")
    output = Path("design/doorway/after/contrast.json")
    output.parent.mkdir(exist_ok=True, parents=True)
    screens = {}
    with sync_playwright() as pw:
        chrome = pw.chromium.launch(channel="chrome",args=["--use-angle=d3d11","--enable-gpu","--ignore-gpu-blocklist"])
        for w, h in VIEWPORTS:
            for language in ("en", "ja"):
                for state, readings in run(chrome, base, w, h, language):
                    screens[state] = readings
                    for reading in readings:
                        if reading["below"]:
                            print(state, reading, flush=True)
        chrome.close()
    output.write_text(json.dumps(screens, indent=2), encoding="utf-8")
    failures = sum(bool(r["below"]) for rows in screens.values() for r in rows)
    print(len(screens), "states", sum(map(len, screens.values())), "regions", failures, "flagged")
    raise SystemExit(1 if failures else 0)
