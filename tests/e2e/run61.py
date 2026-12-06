# One-line alerts (Letters) and checklist-style eligibility (Debt Recovery).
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
        pg = await b.new_page(viewport={'width':1400,'height':1000}); errs=[]
        pg.on('pageerror', lambda e: errs.append(str(e)))
        async def route(r):
            u=r.request.url
            if 'supabase' in u and u.endswith('.js'): await r.fulfill(path=os.path.join(HERE,'fake-supabase.js'), content_type='application/javascript')
            elif u.startswith('file://'): await r.continue_()
            else: await r.abort()
        await pg.route('**/*', route)
        await pg.goto(APP); await pg.wait_for_timeout(900)
        await pg.click('.nav-btn[data-view="letters"]'); await pg.wait_for_timeout(1200)
        F = '#letterFlags .ai-flag'
        check(await pg.locator(F).count() >= 3, 'Letters shows its notices', await pg.locator(F).count())
        hs = await pg.evaluate("[...document.querySelectorAll('#letterFlags .ai-flag:not(.stop)')].map(e=>e.getBoundingClientRect().height)")
        check(hs and max(hs) <= 34, 'Cautions and info notices take one line each', hs)
        long_ = await pg.evaluate("(()=>{ const s=[...document.querySelectorAll('#letterFlags .ai-flag:not(.stop) > span:first-child')].find(x=>x.scrollWidth>x.clientWidth+2); if(!s) return null; s.setAttribute('data-long','1'); return s.textContent; })()")
        check(long_ is not None, 'A long notice is cut to one line')
        await pg.click('[data-long="1"]'); await pg.wait_for_timeout(150)
        h_open = await pg.evaluate("document.querySelector('[data-long=\"1\"]').parentNode.getBoundingClientRect().height")
        check(h_open > 34, 'Clicking a cut notice shows all of it', h_open)
        stop_ws = await pg.evaluate("getComputedStyle(document.querySelector('#letterFlags .ai-flag.stop > span')).whiteSpace")
        check(stop_ws != 'nowrap', 'Notices that stop a send are always shown in full', stop_ws)
        await pg.locator('#letterFlags').screenshot(path=os.path.join(OUT,'run61_flags.png'))

        await pg.click('.nav-btn[data-view="recovery"]'); await pg.wait_for_timeout(1200)
        lv = await pg.evaluate("[...document.querySelectorAll('#recRoot .rec-checks li')].filter(li=>!li.closest('.rec-pass')).map(li=>li.className)")
        check(lv and lv[0] == 'stop' and 'ok' not in lv, 'Eligibility lists stops first and keeps passing checks out of the main list', lv)
        order = {'stop':0,'caution':1,'info':2}
        check([order[x] for x in lv] == sorted(order[x] for x in lv), 'Then cautions, then information', lv)
        summ = await pg.inner_text('#recRoot .rec-pass > summary')
        n_ok = await pg.locator('#recRoot .rec-pass .rec-checks li.ok').count()
        check(summ.strip() == '%d checks pass' % n_ok and n_ok >= 1, 'Passing checks fold into one line', summ)
        check(not await pg.evaluate("document.querySelector('#recRoot .rec-pass').open"), 'Passing checks start folded when something needs a look')
        check(await pg.locator('#recRoot .rec-checks li.stop .sr-only').count() >= 1, 'Each check says its result for screen readers')
        await pg.click('#recRoot .rec-pass > summary'); await pg.wait_for_timeout(150)
        check(await pg.is_visible('#recRoot .rec-pass .rec-checks li.ok'), 'Opening shows the passing checks')
        await pg.locator('#recRoot .rec-step').first.screenshot(path=os.path.join(OUT,'run61_checks.png'))
        await pg.emulate_media(color_scheme='dark'); await pg.wait_for_timeout(300)
        await pg.screenshot(path=os.path.join(OUT,'run61_dark.png'))
        print('errs', errs); check(not errs, 'No page errors', errs); await b.close()
asyncio.run(main())
