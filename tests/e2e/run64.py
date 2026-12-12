# Interest & Fees: tabs Terms · What you charge · Customers · Overdue invoices; the terms strip with a flip tile; Customers list with filters.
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
        await pg.evaluate("localStorage.setItem('dj.pins', JSON.stringify({'ins:interest':false})); showView('interest'); setActiveNav('interest'); showChargeTab('terms')"); await pg.wait_for_timeout(900)
        tabs = [t.strip() for t in await pg.locator('[data-chgtab]').all_inner_texts()]
        check(tabs == ['Terms','What you charge','Customers','Overdue invoices'], 'Four tabs: no Calculator and no separate Xero tab', tabs)
        # Strip: flip tile flush between the blue rules
        check(await pg.evaluate("getComputedStyle(document.getElementById('termsStrip')).borderTopWidth") == '0px' and await pg.evaluate("getComputedStyle(document.getElementById('termsStripCols')).borderTopWidth") == '3px', 'No blue rule over the tile; the figures keep theirs')
        sb = await pg.locator('#termsStrip').bounding_box(); kb = await pg.locator('#termsReviewCard').bounding_box()
        check(abs(kb['y'] - (sb['y'] + sb['height'])) <= 1, 'The next section’s blue rule is the strip’s bottom line', [sb, kb])
        cols = [c.upper() for c in await pg.locator('#termsStripCols .cp-k').all_inner_texts()]
        check(cols == ['STATUS','INTEREST','FEES','ACCEPTED BY'], 'Strip shows status, interest, fees and accepted by', cols)
        check('Up to 12%' in await pg.inner_text('#termsStripCols'), 'Strip shows the interest the terms allow')
        check(await pg.evaluate("document.getElementById('termsTile').classList.contains('tt-ok')"), 'Confirmed terms show a green bar')
        check(await pg.inner_text('#termsTile .dt-front .dt-name') == 'Terms of trade (demo)', 'Tile front shows the terms name')
        ab = await pg.locator('#termsPickBtn').bounding_box(); tb = await pg.locator('#termsTile').bounding_box(); fb = await pg.locator('#termsTile .dt-front .dt-corner').bounding_box()
        check(fb['y'] < tb['y'] + 14 and fb['x'] + fb['width'] > tb['x'] + tb['width'] - 16, 'Flip icon top right')
        check(ab['y'] + ab['height'] > tb['y'] + tb['height'] - 6 and ab['x'] + ab['width'] > tb['x'] + tb['width'] - 6, 'List arrow bottom right')
        await pg.click('#termsTile .dt-front'); await pg.wait_for_timeout(600)
        check(await pg.evaluate("document.getElementById('termsTile').classList.contains('flipped')"), 'Clicking the tile flips it')
        acts = await pg.evaluate("[...document.querySelectorAll('#termsTile .dt-back [data-tact]')].map(b=>b.getAttribute('aria-label'))")
        check(acts == ['Edit the terms','Review again with DebtJet AI','Add terms','Remove these terms'], 'Back has edit, review, add and remove', acts)
        ab2 = await pg.locator('#termsPickBtn').bounding_box()
        check(abs(ab2['x'] - ab['x']) < 1 and abs(ab2['y'] - ab['y']) < 1, 'List arrow stays put when flipped')
        await pg.locator('#termsTile').screenshot(path=os.path.join(OUT,'run64_tile_back.png'))
        await pg.click('#termsTile [data-tact="add"]'); await pg.wait_for_timeout(400)
        check(await pg.is_visible('#termsCard') and await pg.is_visible('#termsDrop'), 'Add terms opens the upload panel')
        await pg.click('#termsAddClose'); await pg.wait_for_timeout(300)
        check(await pg.is_hidden('#termsCard'), 'Cancel hides it again')
        await pg.click('#termsTile .dt-back-main'); await pg.wait_for_timeout(600)
        check(not await pg.evaluate("document.getElementById('termsTile').classList.contains('flipped')"), 'Clicking the back turns it over')
        await pg.click('#termsPickBtn'); await pg.wait_for_timeout(200)
        check(await pg.is_visible('#termsPickPop') and await pg.locator('#termsList .tpick-row').count() == 1, 'Arrow opens the list of terms')
        await pg.keyboard.press('Escape'); await pg.wait_for_timeout(150)
        check(await pg.is_hidden('#termsPickPop'), 'Escape closes it')
        check(await pg.locator('#termsReview .tr-sum').count() == 0, 'No bullet summary above the key points')
        await pg.screenshot(path=os.path.join(OUT,'run64_terms.png'))
        # What you charge
        await pg.click('[data-chgtab="rules"]'); await pg.wait_for_timeout(300)
        check(await pg.is_visible('#chgRules') and await pg.is_visible('#termsStrip') and await pg.is_hidden('#termsReviewCard'), 'What you charge shows the rules with the strip')
        # Customers
        await pg.click('[data-chgtab="customers"]'); await pg.wait_for_timeout(300)
        check(await pg.is_visible('#termsWho .who-table') and await pg.locator('#termsWho .who-table tbody tr').count() == 2, 'Customers lists who accepted')
        chips = await pg.locator('#termsWho [data-who-f]').all_inner_texts()
        check(chips[0].startswith('All') and any('Evidence attached' in c for c in chips) and not any(c.strip().endswith(' 0') for c in chips), 'Filter chips, empty ones hidden', chips)
        await pg.click('#termsWho [data-who-f="evidence"]'); await pg.wait_for_timeout(200)
        check(await pg.get_attribute('#termsWho [data-who-f="evidence"]', 'aria-pressed') == 'true', 'Choosing a filter marks it')
        await pg.screenshot(path=os.path.join(OUT,'run64_customers.png'))
        # Overdue invoices carries the Xero section
        await pg.click('[data-chgtab="invoices"]'); await pg.wait_for_timeout(400)
        check(await pg.is_visible('#chgXero') and await pg.is_hidden('#termsStrip'), 'Posting to Xero sits under Overdue invoices')
        await pg.evaluate("showChargeTab('calc')"); await pg.wait_for_timeout(200)
        check(await pg.evaluate("chgTab") == 'invoices', 'Old Calculator links land on Overdue invoices')
        await pg.evaluate("showChargeTab('terms')"); await pg.emulate_media(color_scheme='dark'); await pg.wait_for_timeout(300)
        await pg.screenshot(path=os.path.join(OUT,'run64_dark.png'))
        await pg.set_viewport_size({'width':420,'height':900}); await pg.wait_for_timeout(300)
        over = await pg.evaluate("document.documentElement.scrollWidth - document.documentElement.clientWidth")
        check(over <= 1, 'Fits a narrow screen', over)
        await pg.screenshot(path=os.path.join(OUT,'run64_narrow.png'))
        print('errs', errs); check(not errs, 'No page errors', errs); await b.close()
asyncio.run(main())
