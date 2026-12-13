"""Tokyo night logic at its boundaries, read from a browser in another time zone. Needs serve.py."""
from datetime import datetime, timedelta, timezone
from playwright.sync_api import sync_playwright
JST=timezone(timedelta(hours=9))
CASES=[ # Tokyo time, open?, night, lantern marked now
 ((2026,12,16,18,59),False,'Wed',None),((2026,12,16,19,0),True,'Wed','19'),((2026,12,16,23,59),True,'Wed','23'),
 ((2026,12,17,0,0),True,'Wed','0'),((2026,12,17,4,59),True,'Wed','4'),((2026,12,17,5,0),False,'Thu',None),
 ((2026,12,20,2,0),True,'Sat','2')]
bad=0
with sync_playwright() as pw:
    b=pw.chromium.launch(channel='chrome',args=['--use-angle=d3d11','--enable-gpu','--ignore-gpu-blocklist'])
    for when,is_open,day,hour in CASES:
        c=b.new_context(timezone_id='America/New_York'); p=c.new_page()
        p.clock.set_fixed_time(datetime(*when,tzinfo=JST))
        p.goto('http://127.0.0.1:48188/propaganda-roppongi/counter/?lang=en'); p.wait_for_selector('.days')
        mark=p.locator('.string .now span')
        got=(p.locator('.hero .is-open').count()==1,p.locator('.days [aria-checked=true]').inner_text().split()[0],mark.inner_text() if mark.count() else None)
        ok=got==(is_open,day,hour); bad+=not ok; print('OK ' if ok else 'BAD',when,got); c.close()
    # The events repeat every week, also long after the printed schedule.
    c=b.new_context(); p=c.new_page(); p.clock.set_fixed_time(datetime(2027,2,10,20,0,tzinfo=JST)); p.goto('http://127.0.0.1:48188/propaganda-roppongi/counter/?lang=en'); p.wait_for_selector('.days')
    got=(p.locator('.programme').count(),p.locator('.offers li').count(),p.locator('.days [role=radio]:has(.has-event)').count()); ok=got==(1,1,4); bad+=not ok; print('OK ' if ok else 'BAD','another year',got)
    b.close()
raise SystemExit(bad)
