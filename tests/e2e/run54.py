# Activity feed (js/activity.js + the activity_feed view): one feed on the case page and in History & correspondence.
# Source marks (DebtJet, Xero, phone...), quote bracket with ··· for long text, days fold and stay folded,
# repeats on the same day show once with ×N, filter chips and search.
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
        did = await pg.evaluate("cases[0].debtor.id")
        long = 'Jordan says the site manager approved the variation in writing and the remittance will follow. ' * 5
        await pg.evaluate("""(()=>{ const D=window.__DB; const ev=(t,ti,b,at)=>({id:'e'+Math.random(),org_id:'org1',case_id:%r,event_type:t,title:ti,body:b,occurred_at:at});
          D.case_events=[ev('note_added','Old duplicate note event','Should not show.','2026-10-28T01:00:00Z')]
            .concat([1,2,3,4,5].map(i=>ev('portal_viewed','Debtor viewed portal',null,'2026-11-27T0'+i+':00:00Z')))
            .concat([ev('status_changed','Status: Reminder sent','Changed from Overdue.','2026-11-26T01:00:00Z')]);
          D.case_notes.push({id:'cn-long',org_id:'org1',case_id:%r,debtor_id:%r,source:'manual',channel:'phone',direction:'in',contact_person:'Jordan Pike',category:'promise_to_pay',promised_date:'2026-12-05',summary:%r,occurred_at:'2026-11-28T02:00:00Z'});
          D.payments.push({id:'px9',org_id:'org1',invoice_id:'i3111',amount:500,paid_at:'2026-11-28',source:'xero',reference:'EFT9'}); })()""" % (cid, cid, did, long))
        await pg.evaluate("openCase(%r)" % cid); await pg.wait_for_timeout(900)
        A = '#caseActivity'
        check(await pg.locator(A).count() == 1, 'Case page has one Activity section')
        check(await pg.locator('#caseHistory').count() == 0, 'Old separate Case history is gone')
        t = await pg.inner_text(A)
        check('Old duplicate note event' not in t, 'Old note_added events are not shown twice')
        # Source marks
        check(await pg.locator(A + ' .act-mk img[src*="debtjet-mark"]').count() >= 1, 'DebtJet items carry the DebtJet mark')
        check(await pg.locator(A + ' .act-mk img[src*="xero-logo-blue"]').count() >= 1, 'Xero items carry the official blue Xero logo')
        check(await pg.locator(A + ' .act-mk.bare img[src*="xero"]').count() >= 1, 'Partner logos stand alone (no box around them)')
        check(await pg.locator(A + ' .act-mk[title="Calls"] svg').count() >= 1, 'Phone notes show a phone mark')
        check(await pg.locator(A + ' img[src*="gmail" i], ' + A + ' img[alt*="Gmail"]').count() == 0, 'No Google logo is drawn')
        check('Payment applied in Xero to INV-3111' in t, 'Xero payment reads plainly', t[:600])
        # Quote bracket + ···
        q = pg.locator(A + ' [data-act-id="note:cn-long"] .act-q')
        check(await q.count() == 1, 'Note text sits in a quote bracket')
        check(await pg.is_visible(A + ' [data-act-id="note:cn-long"] [data-act-more]'), 'Long text is cut with ···')
        await pg.click(A + ' [data-act-id="note:cn-long"] [data-act-more]'); await pg.wait_for_timeout(150)
        check(await pg.locator(A + ' [data-act-id="note:cn-long"] .act-rest').is_visible(), '··· shows the rest')
        check('Promised by 5 Dec 2026' in await q.inner_text(), 'Promise shows under the note')
        # Grouping on one day
        grp = pg.locator(A + ' .act-ev', has_text='Debtor viewed portal')
        check(await grp.count() == 1 and '×5' in await grp.inner_text(), 'Five portal views on one day show once with ×5', await grp.count())
        # Days fold, and stay folded
        days = await pg.evaluate("[...document.querySelectorAll('#caseActivity details.act-day')].map(d=>[d.dataset.actDay,d.open])")
        check(days[0][0] == '2026-11-28' and days[0][1] and all(not o for _, o in days[3:]), 'Newest three days open, older days folded', days[:5])
        sm = await pg.inner_text(A + ' details.act-day[data-act-day="2026-11-28"] > summary')
        check('today' in sm.lower() and 'events' in sm.lower(), 'Day line says Today and how many events', sm)
        await pg.click(A + ' details.act-day[data-act-day="2026-11-28"] > summary'); await pg.wait_for_timeout(200)
        await pg.evaluate("openCase(%r)" % cid); await pg.wait_for_timeout(700)
        check(not await pg.evaluate("document.querySelector('#caseActivity details.act-day[data-act-day=\"2026-11-28\"]').open"), 'A folded day stays folded after the page refreshes')
        await pg.click(A + ' details.act-day[data-act-day="2026-11-28"] > summary'); await pg.wait_for_timeout(200)
        # Open all / Fold all, remembered
        await pg.click(A + ' [data-act-all="1"]'); await pg.wait_for_timeout(300)
        check(await pg.evaluate("[...document.querySelectorAll('#caseActivity details.act-day')].every(d=>d.open)"), 'Open all opens every day')
        await pg.click(A + ' [data-act-all="0"]'); await pg.wait_for_timeout(300)
        check(await pg.evaluate("[...document.querySelectorAll('#caseActivity details.act-day')].every(d=>!d.open)"), 'Fold all folds every day')
        await pg.evaluate("openCase(%r)" % cid); await pg.wait_for_timeout(700)
        check(await pg.evaluate("[...document.querySelectorAll('#caseActivity details.act-day')].every(d=>!d.open)"), 'Folded days stay folded after a refresh')
        await pg.click(A + ' [data-act-all="1"]'); await pg.wait_for_timeout(300)
        # Chips and search
        await pg.click(A + ' [data-act-src="xero"]'); await pg.wait_for_timeout(200)
        marks = await pg.evaluate("[...document.querySelectorAll('#caseActivity .act-list .act-mk')].map(m=>m.title)")
        check(marks and all(m == 'Xero' for m in marks), 'Xero chip shows only Xero items', marks[:6])
        await pg.click(A + ' [data-act-src=""]'); await pg.fill(A + ' [data-act-q]', 'changed from overdue'); await pg.wait_for_timeout(200)
        found = await pg.evaluate("[...document.querySelectorAll('#caseActivity .act-list .act-title')].map(x=>x.textContent)")
        check(found == ['Status: Reminder sent'], 'Search finds the status change', found)
        await pg.fill(A + ' [data-act-q]', ''); await pg.wait_for_timeout(200)
        await pg.locator(A).screenshot(path=os.path.join(OUT,'run54_activity.png'))
        await pg.set_viewport_size({'width':420,'height':900}); await pg.wait_for_timeout(300)
        over = await pg.evaluate("document.querySelector('#caseActivity').scrollWidth - document.querySelector('#caseActivity').clientWidth")
        check(over <= 1, 'Activity fits a narrow screen', over)
        await pg.locator(A).screenshot(path=os.path.join(OUT,'run54_narrow.png'))
        await pg.emulate_media(color_scheme='dark'); await pg.set_viewport_size({'width':1400,'height':1000}); await pg.wait_for_timeout(300)
        check(await pg.evaluate("getComputedStyle(document.querySelector('#caseActivity .act-mk img.act-xero')).display") != 'none', 'Blue Xero logo shows in dark mode too')
        await pg.locator(A).screenshot(path=os.path.join(OUT,'run54_dark.png'))
        await pg.emulate_media(color_scheme='light')
        # History & correspondence panel: same feed, compact, with contact counts and the log form
        await pg.click('.nav-btn[data-view="statements"]'); await pg.wait_for_timeout(500)
        await pg.evaluate("setHistoryDebtors('stmt', [%r])" % did); await pg.evaluate("document.getElementById('hist-stmt').open=true"); await pg.wait_for_timeout(700)
        H = '#hist-stmt'
        check(await pg.locator(H + ' .act-feed.compact').count() == 1, 'History panel uses the compact feed')
        ht = await pg.evaluate("document.getElementById('hist-stmt').textContent")
        check('Catherine called' in ht and 'counts as contact' in ht, 'Logged calls and contact tags show in History', ht[:400])
        check('Contacts: ' in ht, 'Contact counts still show')
        check(await pg.locator(H + ' [data-hdel="cl1"]').count() == 1, 'Your own log entries can be deleted')
        await pg.locator(H).screenshot(path=os.path.join(OUT,'run54_history.png'))
        print('errs', errs); check(not errs, 'No page errors', errs); await b.close()
asyncio.run(main())
