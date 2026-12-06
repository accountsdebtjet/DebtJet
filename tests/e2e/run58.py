# Dashboard (js/dashboard.js): the date as the heading, Overdue / Next 30 days, a date scale down the page (oldest at
# the top, a sun for Today), 4 or 8 colour bands, small flip tiles, folding bands, by customer or by invoice,
# compact rows for busy bands.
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
        await pg.evaluate("['mode','cols','closed.4','closed.8'].forEach(k=>localStorage.removeItem('dj.dash.'+k)); dashMode='customer'; dashCols='4'; showView('dashboard'); setActiveNav('dashboard'); renderDashboard()"); await pg.wait_for_timeout(300)
        T = '#dashTimeline'
        title = await pg.inner_text('#pageTitle')
        check('28 November 2026' in title and 'Saturday' in title, 'Heading is the date', title)
        check((await pg.inner_text('#pageSub')).strip() == '', 'No summary line under the date (saves space)')
        check(await pg.locator('#kpiRow').count() == 0, 'The big figures row is gone')
        figs = await pg.inner_text(T + ' .dt-figs')
        check('OVERDUE' in figs.upper() and 'NEXT 30 DAYS' in figs.upper(), 'Just two figures: Overdue and Next 30 days', figs)
        check((await pg.inner_text('.nav-btn[data-view="dashboard"]')).strip() == 'Dashboard', 'Sidebar still says Dashboard')
        # 4 colours (default): oldest at the top, the sun for Today above "Not due yet"
        order = await pg.evaluate("[...document.querySelectorAll('#dashTimeline .dt-band, #dashTimeline .dt-today')].map(e=>e.dataset.band||'TODAY')")
        check(order == ['r','m','e','TODAY','n'], '4 colours: 90+, 30–89, 1–29, Today, Not due yet', order)
        check(await pg.locator(T + ' .dt-today svg[aria-label="Today"]').count() == 1, 'Today is marked with a sun')
        rng = await pg.inner_text(T + ' [data-band="r"] .dt-range')
        check(rng.split('\n')[0] == 'Before' and await pg.locator(T + ' [data-band="r"] .dt-brk').count() == 1, 'Scale dates on two lines with a bracket', rng)
        check(await pg.locator(T + ' .dt-legend .dt-key').count() == 4, 'Colour key has 4 entries')
        check([x.strip() for x in await pg.locator(T + ' [data-dash-cols]').all_inner_texts()] == ['4 bands','8 bands'], 'Switch says 4 bands / 8 bands')
        # By customer: split across bands, small tiles, count badge and age bar only for several invoices
        name = await pg.evaluate("cases[0].debtor.name")
        bands_with = await pg.evaluate("n => [...document.querySelectorAll('#dashTimeline .dt-band')].filter(b=>[...b.querySelectorAll('.dt-front .dt-name')].some(x=>x.textContent===n)).length", name)
        check(bands_with >= 2, 'By customer: a customer appears in each band they have invoices in', bands_with)
        h = await pg.evaluate("document.querySelector('#dashTimeline .dt-card').getBoundingClientRect().height")
        check(h <= 72, 'Tiles are small (70px tall)', h)
        check(await pg.locator(T + ' .dt-front .dt-bar').count() >= 1, 'Customers with several invoices get the age bar')
        check(await pg.locator(T + ' .dt-front .dt-count').count() >= 1, 'Several invoices: a count under the flip icon')
        front_txt = await pg.inner_text(T + ' .dt-front >> nth=0')
        check('overdue' not in front_txt.lower() and 'invoice' not in front_txt.lower(), 'Tile front is just the name and amount', front_txt)
        # Flip, then Open case from the back
        await pg.click(T + ' .dt-front >> nth=0'); await pg.wait_for_timeout(600)
        check(await pg.evaluate("document.querySelector('#dashTimeline .dt-card').classList.contains('flipped')"), 'Clicking a tile flips it')
        await pg.locator(T + ' .dt-card >> nth=0').screenshot(path=os.path.join(OUT,'run58_flipped.png'))
        await pg.screenshot(path=os.path.join(OUT,'run58_customer.png'), full_page=True)
        links = await pg.evaluate("[...document.querySelectorAll('#dashTimeline .dt-card.flipped .dt-go')].map(b=>[b.getAttribute('aria-label'), !!b.querySelector('svg')])")
        check([l[0] for l in links] == ['Open case','Interest & Fees','Account statement','Letter of demand','Debt Recovery'] and all(l[1] for l in links), 'Back of a tile links to other parts of the app with sidebar symbols', links)
        check(await pg.evaluate("document.querySelector('#dashTimeline .dt-card.flipped .dt-go[data-dash-go=interest] svg').outerHTML === document.querySelector('.nav-btn[data-view=interest] svg').outerHTML"), 'Icons are the sidebar symbols')
        await pg.click(T + ' .dt-card.flipped .dt-back-main'); await pg.wait_for_timeout(600)
        check(not await pg.evaluate("document.querySelector('#dashTimeline .dt-card').classList.contains('flipped')"), 'Clicking again turns it back')
        # Fold one band, then the one fold-all button
        await pg.click(T + ' [data-dash-band="r"]'); await pg.wait_for_timeout(200)
        check(await pg.locator(T + ' [data-band="r"] .dt-card').count() == 0, 'A band folds with its triangle')
        check(await pg.evaluate("JSON.parse(localStorage.getItem('dj.dash.closed.4')).r") == True, 'Folds are remembered')
        lab = await pg.get_attribute(T + ' .dt-all', 'aria-label')
        check(lab == 'Fold all bands', 'One button folds everything while bands are open', lab)
        await pg.click(T + ' .dt-all'); await pg.wait_for_timeout(200)
        check(await pg.locator(T + ' .dt-card').count() == 0 and await pg.get_attribute(T + ' .dt-all', 'aria-label') == 'Open all bands', 'Fold all, then the button opens all')
        await pg.click(T + ' .dt-all'); await pg.wait_for_timeout(200)
        check(await pg.locator(T + ' .dt-card').count() > 0, 'Open all brings the tiles back')
        # 8 colours
        await pg.click('[data-dash-cols="8"]'); await pg.wait_for_timeout(300)
        order8 = await pg.evaluate("[...document.querySelectorAll('#dashTimeline .dt-band')].map(e=>e.dataset.band)")
        check(order8 == ['a','b','c','d','e','f','g','h'], '8 colours: eight bands in time order', order8)
        check(await pg.evaluate("localStorage.getItem('dj.dash.cols')") == '8', 'Colour choice is remembered')
        cols = await pg.evaluate("[...document.querySelectorAll('#dashTimeline .dt-legend .dt-sw')].map(e=>getComputedStyle(e).backgroundColor)")
        check(len(set(cols)) == 8, 'Eight different colours', cols)
        # By invoice
        await pg.click('[data-dash-mode="invoice"]'); await pg.wait_for_timeout(300)
        n_open = await pg.evaluate("cases.reduce((s,c)=>s+c.invoices.length,0)")
        check(await pg.locator(T + ' .dt-card').count() == n_open, 'By invoice: one tile per open invoice', n_open)
        who = await pg.inner_text(T + ' .dt-card .dt-front .dt-who >> nth=0')
        check(who == await pg.evaluate("cases[0].debtor.name"), 'By invoice: the customer name is on the front', who)
        await pg.click(T + ' .dt-front >> nth=0'); await pg.wait_for_timeout(600)
        await pg.locator(T + ' .dt-card.flipped').first.screenshot(path=os.path.join(OUT,'run58_invoice_back.png'))
        await pg.click(T + ' .dt-card.flipped .dt-go[data-dash-go="interest"]'); await pg.wait_for_timeout(400)
        check(await pg.evaluate("!document.querySelector('.view[data-view=interest]').hidden"), 'The Interest & Fees symbol goes to Interest & Fees')
        await pg.evaluate("showView('dashboard'); setActiveNav('dashboard'); renderDashboard()"); await pg.wait_for_timeout(300)
        await pg.screenshot(path=os.path.join(OUT,'run58_invoice.png'), full_page=True)
        # Busy band: more than 20 items switches to compact rows
        await pg.evaluate("""(async()=>{ const D=window.__DB; const base=D.invoices.find(i=>i.case_id===cases[0].id);
          const cs=D.cases.find(c=>c.id===cases[0].id); for(let k=0;k<25;k++){ const x=Object.assign({}, base, {id:'bulk'+k, invoice_number:'INV-B'+(100+k), amount:100+k, status:'overdue', due_date:'2026-10-15', xero_invoice_id:null, source:'manual'}); D.invoices.push(x); if(cs && cs.invoices!==D.invoices) cs.invoices.push(x); }
          await loadCases(); renderDashboard(); })()"""); await pg.wait_for_timeout(500)
        check(await pg.locator(T + ' [data-band="d"] .dt-rows .dt-row').count() > 20, 'A band with more than 20 invoices shows compact rows')
        await pg.click(T + ' [data-band="d"] .dt-row >> nth=0'); await pg.wait_for_timeout(600)
        check(await pg.evaluate("!document.querySelector('.view[data-view=detail]').hidden"), 'A row opens the case')
        await pg.evaluate("dashCols='4'; dashMode='customer'; showView('dashboard'); renderDashboard()"); await pg.wait_for_timeout(300)
        await pg.set_viewport_size({'width':420,'height':900}); await pg.wait_for_timeout(300)
        over = await pg.evaluate("document.querySelector('#dashTimeline').scrollWidth - document.querySelector('#dashTimeline').clientWidth")
        check(over <= 1, 'Dashboard fits a narrow screen', over)
        await pg.screenshot(path=os.path.join(OUT,'run58_narrow.png'), full_page=False)
        await pg.set_viewport_size({'width':1400,'height':1000}); await pg.emulate_media(color_scheme='dark'); await pg.wait_for_timeout(300)
        await pg.screenshot(path=os.path.join(OUT,'run58_dark.png'), full_page=True)
        print('errs', errs); check(not errs, 'No page errors', errs); await b.close()
asyncio.run(main())
