# Dashboard timeline (js/dashboard.js): date as the heading, a date scale down the page with the oldest debts at
# the top, a Today line, then what falls due. By customer (a customer appears in each band they have invoices in)
# or by invoice; a band with more than 20 items switches to compact rows.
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
        await pg.evaluate("localStorage.removeItem('dj.dash.mode'); showView('dashboard'); setActiveNav('dashboard'); renderDashboard()"); await pg.wait_for_timeout(300)
        title = await pg.inner_text('#pageTitle'); sub = await pg.inner_text('#pageSub')
        check('28 November 2026' in title and 'Saturday' in title, 'Heading is the date', title)
        check('overdue' in sub and 'falling due' in sub, 'Line under the date sums up overdue and coming due', sub)
        check((await pg.inner_text('.nav-btn[data-view="dashboard"]')).strip() == 'Dashboard', 'Sidebar still says Dashboard')
        order = await pg.evaluate("[...document.querySelectorAll('#dashTimeline .dt-band, #dashTimeline .dt-today')].map(e=>e.dataset.band||'TODAY')")
        check(order == ['o90','o60','o30','o1','TODAY','f7','f30','later'], 'Oldest debts at the top, then Today, then coming due', order)
        rng = await pg.inner_text('#dashTimeline [data-band="o90"] .dt-range')
        check(rng.startswith('Before '), '90+ band shows its dates on the scale', rng)
        # By customer: the same customer can appear in several bands
        name = await pg.evaluate("cases[0].debtor.name")
        bands_with = await pg.evaluate("n => [...document.querySelectorAll('#dashTimeline .dt-band')].filter(b=>[...b.querySelectorAll('.dt-tile.cust b')].some(x=>x.textContent===n)).length", name)
        check(bands_with >= 2, 'By customer: a customer appears in each band they have invoices in', bands_with)
        check(await pg.locator('#dashTimeline .dt-tile.cust .dt-bar').count() >= 1, 'Customer tiles show a bar of their invoices')
        await pg.locator('#dashTimeline').screenshot(path=os.path.join(OUT,'run58_customer.png'))
        # By invoice
        await pg.click('[data-dash-mode="invoice"]'); await pg.wait_for_timeout(300)
        n_open = await pg.evaluate("cases.reduce((s,c)=>s+c.invoices.length,0)")
        check(await pg.locator('#dashTimeline .dt-tile.inv').count() == n_open, 'By invoice: one tile per open invoice', n_open)
        check(await pg.evaluate("localStorage.getItem('dj.dash.mode')") == 'invoice', 'The chosen view is remembered')
        await pg.locator('#dashTimeline').screenshot(path=os.path.join(OUT,'run58_invoice.png'))
        # Busy band: more than 20 items switches to compact rows
        await pg.evaluate("""(async()=>{ const D=window.__DB; const base=D.invoices.find(i=>i.case_id===cases[0].id);
          const cs=D.cases.find(c=>c.id===cases[0].id); for(let k=0;k<25;k++){ const x=Object.assign({}, base, {id:'bulk'+k, invoice_number:'INV-B'+(100+k), amount:100+k, status:'overdue', due_date:'2026-10-15', xero_invoice_id:null, source:'manual'}); D.invoices.push(x); if(cs && cs.invoices!==D.invoices) cs.invoices.push(x); }
          await loadCases(); renderDashboard(); })()"""); await pg.wait_for_timeout(500)
        check(await pg.locator('#dashTimeline [data-band="o30"] .dt-rows .dt-row').count() > 20, 'A band with more than 20 invoices shows compact rows')
        check(await pg.locator('#dashTimeline [data-band="o30"] .dt-tile').count() == 0, 'No tiles in that busy band')
        await pg.locator('#dashTimeline [data-band="o30"]').screenshot(path=os.path.join(OUT,'run58_compact.png'))
        # Clicking a tile opens the case
        await pg.click('[data-dash-mode="customer"]'); await pg.wait_for_timeout(200)
        await pg.click('#dashTimeline .dt-tile.cust'); await pg.wait_for_timeout(600)
        check(await pg.evaluate("!document.querySelector('.view[data-view=\"detail\"]').hidden"), 'Clicking a tile opens the case')
        await pg.evaluate("showView('dashboard'); renderDashboard()"); await pg.wait_for_timeout(300)
        await pg.set_viewport_size({'width':420,'height':900}); await pg.wait_for_timeout(300)
        over = await pg.evaluate("document.querySelector('#dashTimeline').scrollWidth - document.querySelector('#dashTimeline').clientWidth")
        check(over <= 1, 'Timeline fits a narrow screen', over)
        await pg.screenshot(path=os.path.join(OUT,'run58_narrow.png'), full_page=False)
        await pg.set_viewport_size({'width':1400,'height':1000}); await pg.emulate_media(color_scheme='dark'); await pg.wait_for_timeout(300)
        await pg.locator('#dashTimeline').screenshot(path=os.path.join(OUT,'run58_dark.png'))
        print('errs', errs); check(not errs, 'No page errors', errs); await b.close()
asyncio.run(main())
