"""Browser smoke test for docs/index.html (Playwright, Chromium).

    pip install playwright && playwright install chromium
    python tests/smoke.py [--shots DIR]

Opens the page, then: selects every node, opens every sidebar button and clicks
inside each overlay, runs search, Relate ideas, the timeline and a #n= link, and
repeats the basics on a phone-sized screen. Fails on any page error.
Set LOCAL_D3=/path/to/d3.min.js to serve d3 locally (offline runs)."""
import os, sys, pathlib
from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parents[1]
URL = (ROOT / 'docs' / 'index.html').as_uri()
SHOTS = sys.argv[sys.argv.index('--shots') + 1] if '--shots' in sys.argv else None
LOCAL_D3 = os.environ.get('LOCAL_D3')
problems = []

def route(page):
    if LOCAL_D3:
        page.route('**/d3.min.js', lambda r: r.fulfill(path=LOCAL_D3, content_type='application/javascript'))
    page.route('**/fonts.googleapis.com/**', lambda r: r.abort())
    page.route('**/fonts.gstatic.com/**', lambda r: r.abort())

def watch(page, tag):
    page.on('pageerror', lambda e: problems.append(f'[{tag}] page error: {e}'))
    page.on('console', lambda m: m.type == 'error' and 'net::ERR_FAILED' not in m.text and problems.append(f'[{tag}] console: {m.text}'))

def shot(page, name):
    if SHOTS:
        os.makedirs(SHOTS, exist_ok=True)
        page.screenshot(path=os.path.join(SHOTS, name + '.png'))

with sync_playwright() as p:
    b = p.chromium.launch()
    # ---------- desktop ----------
    page = b.new_page(viewport={'width': 1440, 'height': 900})
    route(page); watch(page, 'desktop')
    page.goto(URL); page.wait_for_timeout(3200)
    n_nodes = page.evaluate('nodes.length')
    if n_nodes < 100: problems.append(f'only {n_nodes} nodes')
    shot(page, '01_main')
    # every node opens and fills the panel
    ids = page.evaluate('nodes.map(n => n.id)')
    for i in ids:
        page.evaluate(f'selectNode({i!r})')
        if not page.evaluate("document.getElementById('detailContent').innerText.length > 40"):
            problems.append(f'node {i}: empty panel')
    page.evaluate("selectNode('dreyfus')"); page.wait_for_timeout(700); shot(page, '02_node_bridge')
    if page.evaluate("location.hash") != '#n=dreyfus': problems.append('hash not updated on select')
    # every sidebar button, and a click on every clickable thing inside its overlay
    buttons = page.evaluate("[...document.querySelectorAll('.sidebar button')].map((b, i) => i)")
    inner = 0
    for i in buttons:
        page.evaluate("closeOverlay && closeOverlay()")
        page.evaluate(f"document.querySelectorAll('.sidebar button')[{i}].click()")
        page.wait_for_timeout(60)
        opened = page.evaluate("getComputedStyle(document.getElementById('overlay')).display !== 'none'")
        if opened:
            n = page.evaluate("document.querySelectorAll('#overlay [data-id], #overlay .dd-link, #overlay .cbtn, #overlay .ch-chip, #overlay .wc-cell').length")
            for k in range(min(n, 40)):
                page.evaluate(f"""(() => {{ const els = document.querySelectorAll('#overlay [data-id], #overlay .dd-link, #overlay .cbtn, #overlay .ch-chip, #overlay .wc-cell'); const el = els[{k}]; if (el && !/dDown|dCopy|relCopy/.test(el.id)) el.click(); }})()""")
                inner += 1
                if not page.evaluate("getComputedStyle(document.getElementById('overlay')).display !== 'none'"):
                    page.evaluate(f"document.querySelectorAll('.sidebar button')[{i}].click()")
    page.evaluate("closeOverlay()")
    page.click('#bridgesBtn'); page.wait_for_timeout(200); shot(page, '03_bridges')
    nb = page.evaluate("document.querySelectorAll('#overlay .br-item').length")
    if nb < 10: problems.append(f'bridges overlay shows {nb} items')
    page.evaluate("closeOverlay()")
    # routes
    page.evaluate("document.querySelector('#pathList [data-route]:last-child').click()"); page.wait_for_timeout(150); shot(page, '04_route_machines')
    page.evaluate("closeOverlay()")
    # search and relate
    page.fill('#searchInput', 'turing'); page.wait_for_timeout(150)
    if not page.evaluate("document.getElementById('searchResults').innerText.includes('Turing')"): problems.append('search did not find Turing')
    page.fill('#searchInput', ''); page.keyboard.press('Escape')
    page.click('#relToggle'); page.fill('#relInput', 'Kant'); page.keyboard.press('Enter'); page.fill('#relInput', 'Searle'); page.keyboard.press('Enter')
    page.click('#relRun'); page.wait_for_timeout(500); shot(page, '05_relate')
    if not page.evaluate("!!lastRelation"): problems.append('relate produced nothing')
    page.click('#resetBtn'); page.click('#fitBtn'); page.wait_for_timeout(300)
    page.click('#aboutBtn'); page.wait_for_timeout(100); shot(page, '06_about'); page.evaluate("closeOverlay()")
    page.click('#dataBtn'); page.wait_for_timeout(100); page.evaluate("closeOverlay()")
    page.click('#tlToggle'); page.click('#tlToggle')
    page.click('.mode-btn[data-mode="clean"]'); page.wait_for_timeout(200); shot(page, '07_clean'); page.click('.mode-btn[data-mode="constellation"]')
    # link to a node
    page.goto(URL + '#n=turing'); page.wait_for_timeout(2600)
    if 'Turing' not in page.evaluate("document.getElementById('detailContent').innerText"): problems.append('#n=turing did not open Turing')
    page.close()
    # ---------- phone ----------
    m = b.new_page(viewport={'width': 390, 'height': 844}, is_mobile=True, has_touch=True)
    route(m); watch(m, 'phone')
    m.goto(URL); m.wait_for_timeout(3000); shot(m, '08_phone')
    m.click('#menuBtn'); m.wait_for_timeout(300)
    if not m.evaluate("document.querySelector('.sidebar').classList.contains('open')"): problems.append('phone: menu did not open')
    shot(m, '09_phone_menu')
    m.click('#bridgesBtn'); m.wait_for_timeout(200)
    if m.evaluate("document.querySelector('.sidebar').classList.contains('open')"): problems.append('phone: menu did not close after a choice')
    m.evaluate("closeOverlay()")
    m.evaluate("selectNode('searle')"); m.wait_for_timeout(400)
    if not m.evaluate("document.querySelector('.detail').classList.contains('open')"): problems.append('phone: details did not open')
    shot(m, '10_phone_detail')
    m.click('#detailClose'); m.wait_for_timeout(250)
    b.close()

print(f'nodes: {n_nodes}; sidebar buttons: {len(buttons)}; clicks inside overlays: {inner}')
if problems:
    print('PROBLEMS:'); [print(' -', x) for x in problems[:60]]; sys.exit(1)
print('smoke test passed')
