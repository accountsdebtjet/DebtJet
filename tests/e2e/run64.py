# Interest & Fees: tabs Customers · Terms · Apply · Overdue invoices. Nothing is chosen until you pick a customer; the strip shows their terms (flip tile) and figures (flip panel).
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
        await pg.evaluate("localStorage.setItem('dj.pins', JSON.stringify({'ins:interest':false}))")
        await pg.click('.nav-btn[data-view="interest"]'); await pg.wait_for_timeout(900)
        tabs = [t.strip() for t in await pg.locator('[data-chgtab]').all_inner_texts()]
        check(tabs == ['Customers','Terms','Apply','Overdue invoices'], 'Tabs: Customers first, then Terms, Apply, Overdue invoices', tabs)
        check(await pg.get_attribute('[data-chgtab="customers"]', 'aria-selected') == 'true', 'Opens on Customers')
        # Nothing chosen at the start
        check(await pg.inner_text('#termsTile') == 'Choose a customer', 'Terms tile starts blank', await pg.inner_text('#termsTile'))
        check('None chosen' in await pg.inner_text('#termsStripCols'), 'No customer chosen at the start')
        check(await pg.locator('#termsWho .cwho-row.sel').count() == 0, 'No customer row selected')
        await pg.screenshot(path=os.path.join(OUT,'run64_start.png'))
        await pg.click('[data-chgtab="terms"]'); await pg.wait_for_timeout(300)
        check(await pg.is_visible('#termsNone') and 'Choose a customer' in await pg.inner_text('#termsNone') and await pg.is_hidden('#termsReviewCard'), 'Terms tab asks you to choose a customer first')
        await pg.click('#termsNone [data-goto-cust]'); await pg.wait_for_timeout(300)
        check(await pg.get_attribute('[data-chgtab="customers"]', 'aria-selected') == 'true', 'The link goes to Customers')
        # Customers list: every customer, with their terms
        heads = [h.upper() for h in await pg.locator('#termsWho thead th').all_inner_texts()]
        check(heads[:5] == ['CUSTOMER','TERMS','STATUS','ACCEPTED','EVIDENCE'], 'List shows each customer’s terms, status, acceptance and evidence', heads)
        check(await pg.locator('#termsWho .cwho-row').count() == 2, 'Both customers listed')
        await pg.fill('#whoQ', 'wren'); await pg.wait_for_timeout(200)
        check(await pg.locator('#termsWho .cwho-row').count() == 1 and await pg.evaluate("document.activeElement.id") == 'whoQ', 'Search narrows the list and keeps the cursor')
        await pg.fill('#whoQ', ''); await pg.wait_for_timeout(200)
        # Pick a customer
        await pg.click('#termsWho .cwho-row:has-text("Bluestone") td.k'); await pg.wait_for_timeout(500)
        check(await pg.locator('#termsWho .cwho-row.sel:has-text("Bluestone")').count() == 1, 'Picked customer is highlighted')
        check(await pg.inner_text('#termsTile .dt-front .dt-name') == 'Terms of trade (demo)', 'The strip shows the terms they accepted')
        cols = [c.upper() for c in await pg.locator('#termsStripCols .cp-k').all_inner_texts()]
        check(cols == ['CUSTOMER','STATUS','INTEREST','FEES'], 'Figures: Customer, Status, Interest, Fees', cols)
        check('Bluestone Legal' in await pg.inner_text('#termsStripCols') and 'Up to 12%' in await pg.inner_text('#termsStripCols'), 'Figures show the customer and what the terms allow')
        # Strip layout: no rule over the tile; flush against the next section
        check(await pg.evaluate("getComputedStyle(document.getElementById('termsStrip')).borderTopWidth") == '0px' and await pg.evaluate("getComputedStyle(document.getElementById('termsInfo')).borderTopWidth") == '3px', 'No blue rule over the tile; the figures keep theirs')
        sb = await pg.locator('#termsStrip').bounding_box(); kb = await pg.locator('#termsWhoCard').bounding_box()
        check(abs(kb['y'] - (sb['y'] + sb['height'])) <= 1, 'The next section’s blue rule is the strip’s bottom line', [sb, kb])
        # The figures flip
        await pg.click('#termsInfoFlip'); await pg.wait_for_timeout(600)
        check(await pg.evaluate("document.getElementById('termsInfo').classList.contains('flipped')"), 'The figures flip over')
        back = await pg.inner_text('#termsInfoBack')
        check('Accepted' in back and '1 Jan 2026' in back and 'Interest' in back and 'Admin fee' in back and 'Accepted by' in back, 'The back shows acceptance, interest, each fee and who accepted', back)
        check(await pg.get_attribute('#termsInfoFlip', 'aria-pressed') == 'true', 'Flip button says it is turned over')
        await pg.screenshot(path=os.path.join(OUT,'run64_info_back.png'))
        await pg.click('#termsInfoFlip'); await pg.wait_for_timeout(600)
        check(not await pg.evaluate("document.getElementById('termsInfo').classList.contains('flipped')"), 'And back again')
        # Terms tile still flips, with its arrow bottom right
        tb = await pg.locator('#termsTile').bounding_box(); ab = await pg.locator('#termsPickBtn').bounding_box()
        check(ab['y'] + ab['height'] > tb['y'] + tb['height'] - 6 and ab['x'] + ab['width'] > tb['x'] + tb['width'] - 6, 'Terms list arrow bottom right')
        await pg.click('#termsTile .dt-front'); await pg.wait_for_timeout(600)
        acts = await pg.evaluate("[...document.querySelectorAll('#termsTile .dt-back [data-tact]')].map(b=>b.getAttribute('aria-label'))")
        check(acts == ['Edit the terms','Review again with DebtJet AI','Add terms','Remove these terms'], 'Terms tile back has edit, review, add and remove', acts)
        await pg.click('#termsTile .dt-back-main'); await pg.wait_for_timeout(500)
        # Terms and Apply tabs now show this customer's terms
        await pg.click('[data-chgtab="terms"]'); await pg.wait_for_timeout(300)
        check(await pg.is_visible('#termsReviewCard') and await pg.is_hidden('#termsNone') and await pg.locator('#termsReview .tr-sum').count() == 0, 'Terms tab shows the key points, no bullet summary')
        await pg.click('[data-chgtab="rules"]'); await pg.wait_for_timeout(300)
        check(await pg.is_visible('#chgRules') and 'Terms of trade (demo)' in await pg.inner_text('#chgRulesTitle'), 'Apply shows the charge settings for these terms')
        # Clicking the picked customer again clears it
        await pg.click('[data-chgtab="customers"]'); await pg.click('#termsWho .cwho-row.sel td.k'); await pg.wait_for_timeout(400)
        check('None chosen' in await pg.inner_text('#termsStripCols'), 'Clicking the picked customer again clears the choice')
        # Overdue invoices carries the Xero section
        await pg.click('[data-chgtab="invoices"]'); await pg.wait_for_timeout(400)
        check(await pg.is_visible('#chgXero') and await pg.is_hidden('#termsStrip'), 'Posting to Xero sits under Overdue invoices')
        await pg.evaluate("showChargeTab('calc')"); await pg.wait_for_timeout(200)
        check(await pg.evaluate("chgTab") == 'invoices', 'Old Calculator links land on Overdue invoices')
        await pg.evaluate("showChargeTab('customers'); chgPickCustomer(cases[0].debtor.id)"); await pg.emulate_media(color_scheme='dark'); await pg.wait_for_timeout(300)
        await pg.screenshot(path=os.path.join(OUT,'run64_dark.png'))
        await pg.set_viewport_size({'width':420,'height':900}); await pg.wait_for_timeout(300)
        over = await pg.evaluate("document.documentElement.scrollWidth - document.documentElement.clientWidth")
        check(over <= 1, 'Fits a narrow screen', over)
        await pg.screenshot(path=os.path.join(OUT,'run64_narrow.png'))
        print('errs', errs); check(not errs, 'No page errors', errs); await b.close()
asyncio.run(main())
