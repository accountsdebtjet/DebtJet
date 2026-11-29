# Case history: hidden by default with Show/Hide; repeats in a row (e.g. portal views) show once with a count.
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
        cid = await pg.evaluate("cases[0].id")
        await pg.evaluate("""(()=>{ const D=window.__DB; const ev=(t,ti,b,at)=>({org_id:'org1',case_id:%r,event_type:t,title:ti,body:b,occurred_at:at});
          D.case_events=[ev('note_added','Phone call','Left a voicemail.','2026-10-28T01:00:00Z')]
            .concat([1,2,3,4,5].map(i=>ev('portal_viewed','Debtor viewed portal',null,'2026-11-2'+i+'T01:00:00Z')))
            .concat([ev('status_changed','Status: Reminder sent','Changed from Overdue.','2026-11-27T01:00:00Z'), ev('portal_viewed','Debtor viewed portal',null,'2026-11-28T01:00:00Z')]); })()""" % cid)
        await pg.evaluate("openCase(%r)" % cid); await pg.wait_for_timeout(800)
        check(await pg.locator('#caseHistory').count() == 1, 'Case history section shows')
        check(not await pg.is_visible('#caseHistory .timeline'), 'Case history is hidden by default')
        check('8 events' in await pg.inner_text('#caseHistory summary'), 'Summary line says how many events')
        await pg.click('#caseHistory summary'); await pg.wait_for_timeout(200)
        check(await pg.is_visible('#caseHistory .timeline'), 'Show opens the history')
        items = await pg.locator('#caseHistory .tl-item').count()
        check(items == 4, 'Five portal views in a row show as one item (separate later view stays separate)', items)
        t = await pg.inner_text('#caseHistory')
        check('×5' in t and '21 Nov 2026 – 25 Nov 2026' in t, 'Grouped item shows ×5 and the date range', t[:300])
        await pg.locator('#caseHistory').screenshot(path=os.path.join(OUT,'run54_history.png'))
        await pg.evaluate("openCase(%r)" % cid); await pg.wait_for_timeout(600)
        check(await pg.is_visible('#caseHistory .timeline'), 'Stays open after the page refreshes')
        await pg.click('#caseHistory summary'); await pg.wait_for_timeout(200)
        check(not await pg.is_visible('#caseHistory .timeline'), 'Hide closes it again')
        print('errs', errs); await b.close()
asyncio.run(main())
