# Case page: record a payment (typed amount, spread oldest first or to one invoice), remove it with undo,
# and the notes & contact log (any channel, promise fields, file, edit, remove with undo, search).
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
        cid = await pg.evaluate("cases.filter(c=>c.invoices.length>2)[0].id")
        await pg.evaluate("openCase(%r)" % cid); await pg.wait_for_timeout(800)
        # Xero invoices: payments are recorded in Xero, not here.
        await pg.click('[data-pay-open]'); await pg.fill('[data-pf="amount"]', '10'); await pg.click('[data-pay-save]'); await pg.wait_for_timeout(400)
        check('Record the payment in Xero' in await pg.inner_text('#toast'), 'Xero invoices: points to Xero instead')
        await pg.click('[data-pay-cancel]')
        await pg.evaluate("(async()=>{ (window.__DB.invoices||[]).forEach(i=>i.source='manual'); (window.__DB.cases||[]).forEach(c=>(c.invoices||[]).forEach(i=>i.source='manual')); await caseLogRefresh(%r); })()" % cid); await pg.wait_for_timeout(800)
        W = lambda t, op: pg.evaluate("window.__writes.filter(x=>x.table===%r&&x.op===%r).map(x=>x.payload)" % (t, op))
        # ----- Payments
        check(await pg.locator('#casePayments').count() == 1, 'Payments section shows')
        await pg.click('[data-pay-open]'); await pg.wait_for_timeout(200)
        t = await pg.get_attribute('[data-pf="amount"]', 'type')
        check(t == 'text' and await pg.get_attribute('[data-pf="amount"]', 'inputmode') == 'decimal', 'Amount is a plain typed box (no up/down arrows)', t)
        inv = await pg.evaluate("cases.find(c=>c.id===%r).invoices.slice().sort((a,b)=>String(a.due_date).localeCompare(String(b.due_date))).map(i=>[i.id,i.outstanding])" % cid)
        amt = round(inv[0][1] + 100, 2)
        await pg.fill('[data-pf="amount"]', '{:,.2f}'.format(amt)); await pg.fill('[data-pf="ref"]', 'EFT 1234')
        await pg.click('[data-pay-save]'); await pg.wait_for_timeout(900)
        ins = await W('payments','insert')
        rows = ins[-1] if ins else []
        check(isinstance(rows, list) and len(rows) == 2 and rows[0]['invoice_id'] == inv[0][0] and abs(rows[0]['amount'] - inv[0][1]) < 0.01 and abs(rows[1]['amount'] - 100) < 0.01, 'Payment spread oldest first across invoices', rows)
        check(all(r['source'] == 'manual' and r['reference'] == 'EFT 1234' and r['method'] == 'bank_transfer' for r in rows), 'Payment saves method and reference')
        ev = await pg.evaluate("window.__writes.filter(x=>x.table==='case_events'&&x.payload.event_type==='payment_logged').length")
        check(ev >= 1, 'Payment recorded in case history')
        # Too much
        await pg.click('[data-pay-open]'); await pg.fill('[data-pf="amount"]', '99999999'); await pg.click('[data-pay-save]'); await pg.wait_for_timeout(400)
        check('more than is owing' in await pg.inner_text('#toast'), 'Refuses more than is owing')
        n_before = len(await W('payments','insert'))
        await pg.fill('[data-pf="amount"]', 'abc'); await pg.click('[data-pay-save]'); await pg.wait_for_timeout(300)
        check(len(await W('payments','insert')) == n_before, 'Refuses an amount that isn’t a number')
        await pg.click('[data-pay-cancel]')
        # Remove + undo (seed a manual payment into the list)
        await pg.evaluate("""(async()=>{ window.__DB.payments.push({id:'pm1',org_id:'org1',case_id:%r,invoice_id:%r,amount:250,paid_at:'2026-11-20',method:'cash',source:'manual'}); await caseLogRefresh(%r); })()""" % (cid, inv[0][0], cid)); await pg.wait_for_timeout(700)
        check(await pg.locator('[data-pay-rm="pm1"]').count() == 1, 'Manual payment can be removed')
        await pg.click('[data-pay-rm="pm1"]'); await pg.wait_for_timeout(700)
        dels = await pg.evaluate("window.__writes.filter(x=>x.table==='payments'&&x.op==='delete').length")
        check(dels >= 1 and 'Undo' in await pg.inner_text('#toast'), 'Removing a payment offers Undo')
        await pg.click('#toast .toast-undo'); await pg.wait_for_timeout(700)
        back = (await W('payments','insert'))[-1]
        check(back.get('amount') == 250 and back.get('method') == 'cash', 'Undo puts the payment back', back)
        await pg.evaluate("window.__DB.payments.push({id:'px1',org_id:'org1',case_id:%r,invoice_id:%r,amount:10,paid_at:'2026-11-21',source:'xero',external_id:'X1'}); caseLogRefresh(%r)" % (cid, inv[0][0], cid)); await pg.wait_for_timeout(700)
        check(await pg.locator('[data-pay-rm="px1"]').count() == 0, 'Xero payments can’t be removed here')
        # ----- Notes
        await pg.click('[data-note-new]'); await pg.wait_for_timeout(200)
        await pg.select_option('[data-nf="channel"]', 'message')
        check('chat' in (await pg.inner_text('[data-nf-hint]')).lower(), 'Channel hint explains text or chat messages')
        check(not await pg.is_visible('[data-nf="pdate"]'), 'Promise fields hidden until needed')
        await pg.select_option('[data-nf="category"]', 'promise_to_pay'); await pg.wait_for_timeout(100)
        check(await pg.is_visible('[data-nf="pdate"]'), 'Promise fields show for a promise to pay')
        await pg.fill('[data-nf="person"]', 'Jordan Pike'); await pg.fill('[data-nf="pdate"]', '2026-12-05'); await pg.fill('[data-nf="pamount"]', '1,500')
        await pg.fill('[data-nf="text"]', 'Said they will pay $1,500 by Friday 5 Dec.\nWill send remittance.')
        await pg.set_input_files('[data-nf="file"]', files=[{'name':'screenshot.png','mimeType':'image/png','buffer':b'\x89PNG\r\n\x1a\n0000'}])
        await pg.click('[data-note-save]'); await pg.wait_for_timeout(900)
        ni = (await W('case_notes','insert'))[-1]
        check(ni.get('channel') == 'message' and ni.get('contact_person') == 'Jordan Pike' and ni.get('promised_amount') == 1500 and ni.get('promised_date') == '2026-12-05' and ni.get('source') == 'manual', 'Note saves channel, person and promise', ni)
        up = await pg.evaluate("window.__writes.filter(x=>x.storage==='upload').map(x=>x.path)")
        check(any(x.startswith('org1/') and x.endswith('screenshot.png') for x in up) and ni.get('file_name') == 'screenshot.png', 'File uploaded to the org’s folder and linked', up)
        await pg.evaluate("(async()=>{ const n=window.__writes.filter(x=>x.table==='case_notes'&&x.op==='insert').slice(-1)[0].payload; n.id='nn1'; window.__DB.case_notes.push(n); await caseLogRefresh(%r); })()" % cid); await pg.wait_for_timeout(700)
        txt = await pg.inner_text('#caseActivity')
        check('text or chat message' in txt.lower() and 'from jordan pike' in txt.lower() and 'Promised $1,500.00 by' in txt, 'Note shows channel, who and the promise', txt[:400])
        check(await pg.locator('[data-note-file="nn1"]').count() == 1, 'Note shows the attached file')
        # Gmail notes are read-only
        gm = await pg.evaluate("window.__DB.case_notes.filter(n=>n.source==='gmail').length")
        check(gm == 0 or 'summarised' in txt, 'Gmail notes are labelled as email summaries')
        # Edit
        await pg.click('[data-note-edit="nn1"]'); await pg.wait_for_timeout(200)
        await pg.fill('[data-note-form="nn1"] [data-nf="text"]', 'Updated: will pay Friday.'); await pg.click('[data-note-form="nn1"] [data-note-save]'); await pg.wait_for_timeout(600)
        upd = await W('case_notes','update')
        check(upd and upd[-1].get('summary') == 'Updated: will pay Friday.' and upd[-1].get('updated_at'), 'Editing a note saves the change')
        await pg.locator('#caseActivity').screenshot(path=os.path.join(OUT,'run53_notes.png'))
        await pg.locator('#casePayments').screenshot(path=os.path.join(OUT,'run53_payments.png'))
        # Remove + undo
        await pg.click('[data-note-rm="nn1"]'); await pg.wait_for_timeout(600)
        check('Undo' in await pg.inner_text('#toast'), 'Removing a note offers Undo')
        await pg.click('#toast .toast-undo'); await pg.wait_for_timeout(600)
        check((await W('case_notes','insert'))[-1].get('summary'), 'Undo puts the note back')
        # Search (needs more than 3 notes)
        await pg.evaluate("(async()=>{ for(let i=0;i<4;i++) window.__DB.case_notes.push({id:'q'+i,org_id:'org1',case_id:%r,debtor_id:cases.find(c=>c.id===%r).debtor.id,source:'manual',channel:i?'phone':'document',summary:'Call number '+i,occurred_at:'2026-11-2'+i+'T01:00:00Z'}); await caseLogRefresh(%r); })()" % (cid, cid, cid)); await pg.wait_for_timeout(700)
        await pg.fill('#caseActivity [data-act-q]', 'number 2'); await pg.wait_for_timeout(300)
        check(await pg.locator('#caseActivity .act-ev').count() == 1, 'Search narrows the activity')
        await pg.fill('#caseActivity [data-act-q]', ''); await pg.click('#caseActivity [data-act-src="document"]'); await pg.wait_for_timeout(300)
        check(await pg.locator('#caseActivity .act-ev').count() == 1, 'Filter by source chip (documents)')
        # Narrow + dark
        await pg.set_viewport_size({'width':420,'height':900}); await pg.click('[data-pay-open]'); await pg.wait_for_timeout(300)
        over = await pg.evaluate("document.querySelector('#casePayments').scrollWidth - document.querySelector('#casePayments').clientWidth")
        check(over <= 1, 'Payments fit a narrow screen', over)
        await pg.locator('#casePayments').screenshot(path=os.path.join(OUT,'run53_narrow.png'))
        await pg.emulate_media(color_scheme='dark'); await pg.set_viewport_size({'width':1400,'height':1000}); await pg.wait_for_timeout(300)
        await pg.locator('#caseActivity').screenshot(path=os.path.join(OUT,'run53_dark.png'))
        print('errs', errs); await b.close()
asyncio.run(main())
