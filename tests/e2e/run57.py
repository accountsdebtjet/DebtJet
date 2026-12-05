# Top bar: the connect button is just "+", and each connected app shows its own logo to the left of it
# (Xero: the official blue round logo, on its own; QuickBooks: its own logo, white text in dark mode).
import asyncio, os, sys
HERE=os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
APP='file://'+os.path.abspath(os.path.join(HERE,'..','..','index.html'))
OUT=os.path.join(HERE,'out'); os.makedirs(OUT, exist_ok=True)
CHROME=os.environ.get('CHROME_PATH') or None
from check import check
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        pg = await b.new_page(viewport={'width':1400,'height':900}); errs=[]
        pg.on('pageerror', lambda e: errs.append(str(e)))
        async def route(r):
            u=r.request.url
            if 'supabase' in u and u.endswith('.js'): await r.fulfill(path=os.path.join(HERE,'fake-supabase.js'), content_type='application/javascript')
            elif u.startswith('file://'): await r.continue_()
            else: await r.abort()
        await pg.route('**/*', route)
        await pg.goto(APP); await pg.wait_for_timeout(900)
        # Wordmark: Debt in Signal Yellow, Jet in Jet Blue
        cols = await pg.evaluate("[getComputedStyle(document.querySelector('.brand-name')).color, getComputedStyle(document.querySelector('.brand-name .jet')).color]")
        check(cols == ['rgb(255, 199, 44)', 'rgb(30, 111, 217)'], 'Logo: Debt yellow, Jet blue', cols)
        await pg.locator('.brand').screenshot(path=os.path.join(OUT, 'run57_brand.png'))
        # Redesign phase 1: royal blue ink, no yellow swash on the active nav item, underline tabs, square chips
        st = await pg.evaluate("""(()=>{ const a=document.querySelector('.nav-btn.active'), cs=getComputedStyle(a);
          showView('interest'); setActiveNav('interest'); const seg=getComputedStyle(document.querySelector('.seg-btn.active'));
          showView('cases'); setActiveNav('cases'); const ch=getComputedStyle(document.querySelector('#caseFilters .chip'));
          return {ink:getComputedStyle(document.documentElement).getPropertyValue('--ink').trim(), navbg:cs.backgroundImage, segBg:seg.backgroundColor, segLine:seg.borderBottomColor, chipR:ch.borderTopLeftRadius}; })()""")
        check(st['ink'].upper() == '#1F3A93', 'Main colour is royal blue', st)
        check(st['navbg'] == 'none', 'Active sidebar item has no yellow swash', st)
        check(st['segBg'] in ('rgba(0, 0, 0, 0)', 'transparent') and st['segLine'] == 'rgb(30, 111, 217)', 'Interest & Fees tabs are underline tabs', st)
        check(st['chipR'] == '2px', 'Filter chips are square', st)
        await pg.evaluate("xeroConnected=false; integrationRows=[]; renderSourceStates()")
        check((await pg.inner_text('#tbSrcAdd')).strip() == '+', 'Connect button is just "+"')
        check('Connect' in (await pg.get_attribute('#tbSrcAdd', 'aria-label') or ''), 'The "+" still says what it does to screen readers and on hover')
        check(await pg.locator('#tbSrcLogos .tb-src-chip').count() == 0, 'No logos when nothing is connected')
        await pg.evaluate("xeroConnected=true; integrationRows=[{provider:'quickbooks',status:'connected'}]; renderSourceStates()"); await pg.wait_for_timeout(300)
        check(await pg.locator('#tbSrcLogos img[src*="xero-logo-blue"]').count() == 1, 'Xero connected: blue Xero logo shows')
        check(await pg.locator('#tbSrcLogos img[src*="quickbooks-dark-text"]').count() == 1, 'QuickBooks connected: its logo shows')
        order = await pg.evaluate("(()=>{ const x=document.querySelector('#tbSrcLogos img[src*=\"xero-logo-blue\"]').getBoundingClientRect(), p=document.getElementById('tbSrcAdd').getBoundingClientRect(); return x.right <= p.left; })()")
        check(order, 'Logos sit to the left of the "+"')
        bg = await pg.evaluate("getComputedStyle(document.querySelector('#tbSrcLogos .tb-src-chip')).borderTopWidth")
        check(bg == '0px', 'Partner logos stand alone (no box around them)', bg)
        await pg.click('#tbSrcLogos .tb-src-chip'); await pg.wait_for_timeout(300)
        check(await pg.is_visible('#srcModal'), 'Clicking a logo opens the connections window')
        await pg.keyboard.press('Escape'); await pg.wait_for_timeout(200)
        await pg.locator('.tb-sources').screenshot(path=os.path.join(OUT, 'run57_topbar.png'))
        await pg.emulate_media(color_scheme='dark'); await pg.wait_for_timeout(300)
        check(await pg.evaluate("getComputedStyle(document.querySelector('#tbSrcLogos img.lg-dark')).display") != 'none', 'Dark mode: QuickBooks white-text logo')
        check(await pg.evaluate("getComputedStyle(document.querySelector('.brand-name .jet')).color") == 'rgb(91, 155, 245)', 'Dark mode: Jet in lighter blue')
        await pg.locator('.brand').screenshot(path=os.path.join(OUT, 'run57_brand_dark.png'))
        await pg.locator('.tb-sources').screenshot(path=os.path.join(OUT, 'run57_topbar_dark.png'))
        await pg.emulate_media(color_scheme='light'); await pg.set_viewport_size({'width':420,'height':900}); await pg.wait_for_timeout(300)
        await pg.screenshot(path=os.path.join(OUT, 'run57_narrow.png'), clip={'x':0,'y':0,'width':420,'height':200})
        print('errs', errs); check(not errs, 'No page errors', errs); await b.close()
asyncio.run(main())
