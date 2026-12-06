# Case page (js/cases.js): money first, Next step and contact card in a side column, facts from the records.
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
        await pg.evaluate("openCase(%r)" % cid); await pg.wait_for_timeout(1000)
        check(await pg.locator('#detailView .case-grid .case-main .case-sum').count() == 1, 'Money summary is in the main column')
        check(await pg.locator('#detailView .case-rail .case-next').count() == 1 and await pg.locator('#detailView .case-rail #contactCard .cc-card').count() == 1, 'Next step and contact card are in the side column')
        box_main = await pg.locator('.case-main').bounding_box(); box_rail = await pg.locator('.case-rail').bounding_box()
        check(box_rail['x'] > box_main['x'] + box_main['width'] - 1, 'Side column sits to the right on a wide screen')
        check(await pg.evaluate("document.querySelector('.nav-btn[data-view=cases]').classList.contains('active')"), 'Sidebar highlights Debtors & Cases on a case')
        nxt = await pg.inner_text('.case-next')
        check('Letter of demand sent' in nxt and 'Open Debt Recovery' in nxt, 'Next step: letter sent, so it offers Debt Recovery', nxt)
        facts = await pg.locator('.case-facts li').all_inner_texts()
        check(any('Accepted terms on file' in f for f in facts) and any('No postal address' in f for f in facts), 'Records checklist shows what is on file and what is missing', facts)
        check(await pg.locator('.case-facts li.no').count() >= 1 and await pg.locator('.case-facts li.ok').count() >= 1, 'Checklist marks done and missing items')
        await pg.screenshot(path=os.path.join(OUT,'run60_case.png'), full_page=True)
        await pg.click('.case-next [data-cs-next="recovery"]'); await pg.wait_for_timeout(800)
        check(await pg.evaluate("!document.querySelector('.view[data-view=recovery]').hidden && recState.caseId === %r" % cid), 'Open Debt Recovery opens this case in Debt Recovery')
        # No letter yet: the step offers a letter of demand.
        await pg.evaluate("delete ldLastLetter[%r]; openCase(%r)" % (cid, cid)); await pg.wait_for_timeout(900)
        nxt = await pg.inner_text('.case-next')
        check('No letter of demand recorded yet' in nxt, 'Next step: no letter yet', nxt)
        await pg.click('.case-next [data-cs-next="letter"]'); await pg.wait_for_timeout(800)
        check(await pg.evaluate("!document.querySelector('.view[data-view=letters]').hidden && currentLetterCase().id === %r" % cid), 'Write a letter of demand opens Letters on this case')
        # Paid up: nothing overdue.
        await pg.evaluate("cases[0].invoices.forEach(i=>{ i._d=i.daysOverdue; i.daysOverdue=0; }); openCase(%r)" % cid); await pg.wait_for_timeout(900)
        check('Nothing overdue' in await pg.inner_text('.case-next'), 'Next step: nothing overdue')
        await pg.evaluate("cases[0].invoices.forEach(i=>{ i.daysOverdue=i._d; })")
        # Narrow: Next step first, contact card last.
        await pg.set_viewport_size({'width':420,'height':900}); await pg.evaluate("openCase(%r)" % cid); await pg.wait_for_timeout(900)
        y = lambda sel: pg.evaluate("document.querySelector(%r).getBoundingClientRect().top" % sel)
        check(await y('.case-next') < await y('.case-sum') < await y('#contactCard'), 'Narrow: Next step, then the money, then the contact card')
        over = await pg.evaluate("document.documentElement.scrollWidth - document.documentElement.clientWidth")
        check(over <= 1, 'Case page fits a narrow screen', over)
        await pg.screenshot(path=os.path.join(OUT,'run60_narrow.png'))
        await pg.set_viewport_size({'width':1400,'height':1000}); await pg.emulate_media(color_scheme='dark'); await pg.wait_for_timeout(300)
        await pg.screenshot(path=os.path.join(OUT,'run60_dark.png'))
        print('errs', errs); check(not errs, 'No page errors', errs); await b.close()
asyncio.run(main())
