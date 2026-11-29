# Case summary: totals include applied interest and fees, charges waiting for approval are shown (not hidden),
# lateness uses tone instead of the highlighter, and the layout works at a narrow width.
import asyncio, os, sys, re
HERE=os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
APP='file://'+os.path.abspath(os.path.join(HERE,'..','..','index.html'))
OUT=os.path.join(HERE,'out'); os.makedirs(OUT, exist_ok=True)
CHROME=os.environ.get('CHROME_PATH') or None
from check import check
from playwright.async_api import async_playwright
def money(s): return float(re.sub(r'[^0-9.\-]', '', s) or 0)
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
        cid = await pg.evaluate("cases.filter(c=>c.invoices.some(i=>i.daysOverdue>30))[0].id")
        await pg.evaluate("openCase(%r)" % cid); await pg.wait_for_timeout(800)
        sec = await pg.query_selector('.case-sum')
        check(sec is not None, 'Case summary shows')
        check(await pg.locator('.case-sum .hl').count() == 1, 'Only the total uses the highlighter')
        check(await pg.locator('.case-sum .cs-age.crit, .case-sum .cs-age.warn, .case-sum .cs-age.late').count() >= 1, 'Overdue rows use a tone marker')
        txt = await pg.inner_text('.case-sum')
        check('Interest & fees' in txt or 'INTEREST & FEES' in txt.upper(), 'Interest and fees column and fact shown')
        # Totals add up: big total = sum of Owing column; and matches the case total used in lists.
        big = money(await pg.inner_text('.cs-big'))
        owing = await pg.eval_on_selector_all('.cs-t tbody tr:not(.tot) td:last-child', 'els=>els.map(e=>e.textContent)')
        check(abs(big - sum(money(x) for x in owing)) < 0.02, 'Total equals the sum of invoice rows', big)
        ctot = await pg.evaluate("cases.find(c=>c.id===%r).total" % cid)
        check(abs(big - ctot) < 0.02, 'Case total (lists, letters) includes fees too', [big, ctot])
        # Header: parts shown only when there are charges; the terms behind them are named.
        check(await pg.locator('.cs-parts').count() == 1 and 'Interest' in await pg.inner_text('.cs-parts'), 'Breakdown shows invoices, interest and fees')
        check('Charges under' in await pg.inner_text('.cs-basis'), 'Names the terms the charges come from')
        # Status menu: grouped, set to the case's status, with a hint.
        groups = await pg.eval_on_selector_all('#csStatus optgroup', 'els=>els.map(e=>e.label)')
        check(groups == ['Active','Customer responded','Recovery','Finished'], 'Status menu is grouped by stage', groups)
        cur = await pg.evaluate("cases.find(c=>c.id===%r).status" % cid)
        check(await pg.eval_on_selector('#csStatus', 'e=>e.value') == cur, 'Status menu shows the current status')
        check(len((await pg.inner_text('#csStatusHint')).strip()) > 0, 'Status has a plain-English hint')
        await pg.screenshot(path=os.path.join(OUT,'run52_auto.png'), full_page=False, clip={'x':0,'y':0,'width':1400,'height':1000})
        await pg.select_option('#csStatus', 'promise_to_pay'); await pg.wait_for_timeout(800)
        w = await pg.evaluate("window.__writes.filter(x=>x.table==='cases'&&x.op==='update').map(x=>x.payload.status)")
        check('promise_to_pay' in w, 'Choosing a status saves it', w)
        ev = await pg.evaluate("window.__writes.filter(x=>x.table==='case_events'&&x.payload.event_type==='status_changed').length")
        check(ev >= 1, 'Status change is recorded in the case history')
        # Moving forward on its own: never over a status set by a response.
        adv = await pg.evaluate("(async()=>{ const c=cases.find(c=>c.id===%r); c.status='promise_to_pay'; const a=await caseAdvance(c.id,'letter_sent'); c.status='new'; const b=await caseAdvance(c.id,'statement_sent'); const d=await caseAdvance(c.id,'reminder_sent'); return [a,b,d,c.status]; })()" % cid)
        check(adv == [False, True, False, 'statement_sent'], 'Auto status only moves forward through the Active steps', adv)
        # No terms: says so plainly, with a way to add them.
        await pg.evaluate("window.__keepAcc = termsAccepts.slice(); termsAccepts.length = 0; openCase(%r)" % cid); await pg.wait_for_timeout(700)
        bt = await pg.inner_text('.cs-basis')
        check('No interest or fees' in bt and await pg.locator('[data-cs-terms]').count() == 1, 'No terms: explains and offers Add terms', bt)
        check(await pg.locator('.cs-parts').count() == 0, 'No breakdown line when it would just repeat the total')
        await pg.locator('.case-sum .cs-top').screenshot(path=os.path.join(OUT,'run52_noterms.png'))
        await pg.evaluate("termsAccepts.push.apply(termsAccepts, window.__keepAcc)")
        # Approve-first mode: charges show as waiting and are left out of the total.
        await pg.evaluate("orgCharges.apply_mode='manual'; openCase(%r)" % cid); await pg.wait_for_timeout(800)
        check(await pg.locator('.case-sum .cs-note').count() == 1, 'Waiting-for-approval note shows')
        check(await pg.locator('.case-sum .cs-pend').count() >= 1, 'Rows show charges to approve')
        big2 = money(await pg.inner_text('.cs-big'))
        prin = await pg.evaluate("cases.find(c=>c.id===%r).invoices.reduce((s,i)=>s+i.outstanding,0)" % cid)
        check(abs(big2 - prin) < 0.02, 'Total leaves out charges awaiting approval', [big2, prin])
        await pg.click('[data-cs-review]'); await pg.wait_for_timeout(600)
        check(await pg.is_visible('.view[data-view="interest"]'), 'Review charges opens Interest & Fees')
        # Narrow width, dark mode.
        await pg.evaluate("openCase(%r)" % cid); await pg.wait_for_timeout(600)
        await pg.set_viewport_size({'width':420,'height':900}); await pg.wait_for_timeout(300)
        over = await pg.evaluate("(()=>{const s=document.querySelector('.case-sum'); return s.scrollWidth - s.clientWidth;})()")
        check(over <= 1, 'No sideways scrolling at narrow width', over)
        check(not await pg.is_visible('.cs-t th.cs-sm-hide'), 'Narrow width hides the extra columns')
        al = await pg.evaluate("(()=>{const t=document.querySelector('.cs-t'); const a=t.querySelector('thead th:last-child').getBoundingClientRect(), b=t.querySelector('tr.tot td:last-child').getBoundingClientRect(); return Math.abs(a.right-b.right);})()")
        check(al < 1, 'Total lines up with the Owing column at narrow width', al)
        await pg.locator('.case-sum').screenshot(path=os.path.join(OUT,'run52_narrow.png'))
        await pg.emulate_media(color_scheme='dark'); await pg.set_viewport_size({'width':1400,'height':1000}); await pg.wait_for_timeout(300)
        al = await pg.evaluate("(()=>{const t=document.querySelector('.cs-t'); const a=t.querySelector('thead th:last-child').getBoundingClientRect(), b=t.querySelector('tr.tot td:last-child').getBoundingClientRect(); return Math.abs(a.right-b.right);})()")
        check(al < 1, 'Total lines up with the Owing column at full width', al)
        await pg.locator('.case-sum').screenshot(path=os.path.join(OUT,'run52_dark.png'))
        print('errs', errs); await b.close()
asyncio.run(main())
