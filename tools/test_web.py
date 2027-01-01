"""Run against index.html or a standalone export supplied as the first argument."""
from datetime import datetime
import os
from pathlib import Path
import sys
from playwright.sync_api import sync_playwright

source = Path(sys.argv[1]) if len(sys.argv)>1 else Path(__file__).resolve().parents[1]/"index.html"
def digits(page):
    return page.locator(".digits").evaluate_all("nodes => nodes.map(n=>n.dataset.value)")

def choose(page, name, zone):
    page.click("#zone")
    page.fill("#query",name)
    page.click(f'[data-zone="{zone}"]')

with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH"))
    page = browser.new_page(timezone_id="America/Argentina/Buenos_Aires",reduced_motion="reduce",offline=True)
    errors = []
    page.on("pageerror",lambda e: errors.append(str(e)))
    page.set_default_timeout(4000)
    page.clock.install(time=datetime.fromisoformat("2027-01-01T01:59:00+00:00"))
    page.clock.pause_at(datetime.fromisoformat("2027-01-01T02:00:00+00:00"))
    page.goto(source.resolve().as_uri(), wait_until="networkidle")
    assert page.evaluate("Array.from(document.images).every(img => img.naturalWidth > 0)")
    assert page.evaluate("document.fonts.check('16px Inter')")
    assert digits(page)==["00","01","00","00"]
    page.clock.run_for(1000)
    assert digits(page)==["00","00","59","59"]
    page.clock.fast_forward(3539000)
    assert digits(page)==["00","00","01","00"]
    page.clock.run_for(1000)
    assert digits(page)==["00","00","00","59"]
    page.clock.fast_forward(58999)
    assert digits(page)[-1]=="01" and page.is_visible("#countdown")
    page.clock.run_for(1)
    assert page.is_visible("#celebrate") and not page.is_visible("#countdown")
    page.click("#celebrate")
    assert digits(page)[-1]=="10"
    page.clock.run_for(1100)
    assert digits(page)[-1]=="09"
    page.click("#cancel")
    assert page.is_visible("#celebrate")
    page.click("#celebrate")
    page.clock.fast_forward(10050)
    assert page.is_visible("#celebrate") and not page.is_visible("#cancel")
    assert page.evaluate("document.getAnimations().length")==0
    choose(page,"los angeles","America/Los_Angeles")
    assert digits(page)==["00","04","59","49"],digits(page)
    assert page.inner_text("#offset")=="UTC−8"
    choose(page,"mexico","America/Mexico_City")
    assert digits(page)[1]=="02"
    choose(page,"madrid","Europe/Madrid")
    assert page.is_visible("#celebrate")
    choose(page,"local","")
    assert page.inner_text("#offset")=="UTC−3"
    page.clock.set_system_time(datetime.fromisoformat("2026-03-21T04:00:00+00:00"))
    choose(page,"lima","America/Lima")
    assert digits(page)[0]=="286" and digits(page)[1]=="01",digits(page)
    choose(page,"sydney","Australia/Sydney")
    assert digits(page)[1]=="09",digits(page)
    choose(page,"kat","Asia/Katmandu" if page.evaluate(
        "Intl.supportedValuesOf('timeZone').includes('Asia/Katmandu')") else "Asia/Kathmandu")
    assert page.inner_text("#offset")=="UTC+5:45"
    assert digits(page)[1:3]==["14","15"]
    page.click("#zone")
    page.fill("#query","xxxxyz")
    assert page.is_visible("#choices p")
    page.keyboard.press("Escape")
    assert not page.is_visible("#zones")
    for width,height in [(320,568),(360,780),(390,844),(844,390),(768,1024),(1440,900),(1920,1080)]:
        page.set_viewport_size({"width":width,"height":height})
        rects = [page.locator(sel).bounding_box() for sel in ["header",".figures",".island","#zone"]]
        for r in rects:
            assert r["x"]>=0 and r["x"]+r["width"]<=width
        assert all(a["y"]+a["height"]<b["y"] for a,b in zip(rects,rects[1:])),rects
        assert page.evaluate("""() => [...document.querySelectorAll('.unit')].every(u =>
          u.scrollWidth <= u.clientWidth + 1)""")
    page.click("#sound")
    page.wait_for_selector('#sound[aria-pressed="true"]')
    page.click("#sound")
    page.wait_for_selector('#sound[aria-pressed="false"]')
    page.click("#full")
    page.wait_for_selector('#full[aria-pressed="true"]')
    page.click("#full")
    page.wait_for_selector('#full[aria-pressed="false"]')
    assert not errors,errors
    browser.close()
    print(source.name, "OK: sin conexión, medianoche, repetición, zonas, controles y 7 tamaños")
