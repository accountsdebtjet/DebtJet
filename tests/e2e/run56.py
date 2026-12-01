# Debt Recovery procedure library (QLD / QCAT): collapsible "what can happen next" rows by stage, the current
# stage marked, every document with its official link, and a placeholder for states not yet researched.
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
        await pg.goto(APP); await pg.wait_for_timeout(800)
        await pg.evaluate("""(()=>{ const D=window.__DB; Object.assign(D.debtors[0], {legal_name:'BLUESTONE LEGAL PTY LTD', abn:'53004085616', abn_status:'Active', address_line1:'Level 4, 120 Edward St', suburb:'Brisbane', state:'QLD', postcode:'4000', debtor_kind:'company'});
          const c=D.cases[0]; D.recovery_matters=[{id:'rm1', org_id:'org1', case_id:c.id, debtor_id:c.debtor_id, jurisdiction:'QLD', forum:'QCAT_MINOR_DEBT', status:'lodged', lodged_on:'2026-11-20', file_number:'MCDO1/26', applicant:{}, respondent:{}, checklist:{application_saved:true}, created_at:'2026-11-20T00:00:00Z'}]; })()""")
        await pg.click('#refreshBtn'); await pg.wait_for_timeout(900)
        await pg.click('.nav-btn[data-view="recovery"]'); await pg.wait_for_timeout(900)
        await pg.click('[data-rtab-btn="lodge"]'); await pg.wait_for_timeout(500)
        check(await pg.locator('#recRoot .rp').count() == 1, 'Lodge & serve shows "What can happen next"')
        now = await pg.locator('#recRoot .rp-stage .rp-stage-h').first.inner_text()
        check('SERVING' in now.upper() and 'NOW' in now.upper(), 'Current stage (lodged → serving) is first and marked Now', now)
        check(await pg.locator('#recRoot .rp-ev[open]').count() == 0, 'Rows are collapsed by default')
        await pg.click('#recRoot .rp-ev summary:has-text("Serving the application")'); await pg.wait_for_timeout(200)
        body = await pg.inner_text('#recRoot .rp-ev[open]')
        check('90 days' in body and 'registered office' in body and 'Form 9' in body, 'Row opens to what it means, steps and forms', body[:300])
        href = await pg.get_attribute('#recRoot .rp-ev[open] .rp-docs-in a', 'href')
        check(href and href.startswith('https://www.qcat.qld.gov.au/'), 'Form links go to QCAT', href)
        await pg.click('#recRoot .rp-lib > summary'); await pg.wait_for_timeout(200)
        lib = await pg.inner_text('#recRoot .rp-lib')
        for f in ['Form 3', 'Form 6', 'Form 7', 'Form 55', 'Form 43', 'Form 39', 'Court Form 71', 'Court Form 75']:
            check(f in lib, 'Library lists ' + f)
        check('Sources (checked' in lib, 'Library shows sources and the date checked')
        await pg.locator('#recRoot .rp').screenshot(path=os.path.join(OUT,'run56_lodge.png'))
        await pg.click('[data-rtab-btn="outcome"]'); await pg.wait_for_timeout(500)
        t = await pg.inner_text('#recRoot .rp')
        check('The order isn’t paid' in t and 'Notice of hearing' in t, 'Outcome tab shows hearing, decision and enforcement steps')
        # Every state's tribunal or court now has its own library (forum picked per state; VIC also checks VCAT).
        forums = {'VIC':'VIC_MC_COMPLAINT','NSW':'NSW_LC_SMALL_CLAIMS','SA':'SA_MC_MINOR_CIVIL','WA':'WA_MC_MINOR_CASE','TAS':'TAS_MC_MINOR_CIVIL','ACT':'ACAT_CIVIL_DEBT','NT':'NTCAT_SMALL_CLAIM'}
        for st, fk in forums.items():
            await pg.evaluate("window.__DB.recovery_matters[0].jurisdiction=%r; window.__DB.recovery_matters[0].forum=%r" % (st, fk))
            await pg.select_option('#recJurSelect', st); await pg.wait_for_timeout(400)
            await pg.click('[data-rtab-btn="lodge"]'); await pg.wait_for_timeout(300)
            n = await pg.evaluate("Object.keys(REC_PROC[%r].docs).length" % fk)
            lib = await pg.locator('#recRoot .rp-lib > summary').inner_text() if await pg.locator('#recRoot .rp-lib').count() else ''
            check(n >= 20 and ('(%d)' % n) in lib and await pg.locator('#recRoot .rp-ev').count() > 0, st + ': library shows (' + str(n) + ' documents)', lib)
        check(await pg.evaluate("!!REC_PROC.VCAT_CIVIL_CLAIMS && REC_PROC.VCAT_CIVIL_CLAIMS.events.length > 20"), 'VCAT library loaded')
        # A forum with no library yet still shows the placeholder with the official guide
        await pg.evaluate("window.__keep = REC_PROC.NTCAT_SMALL_CLAIM; delete REC_PROC.NTCAT_SMALL_CLAIM; renderRecovery()")
        await pg.click('[data-rtab-btn="outcome"]'); await pg.wait_for_timeout(300); await pg.click('[data-rtab-btn="lodge"]'); await pg.wait_for_timeout(300)
        check('being added' in await pg.inner_text('#recRoot'), 'A forum without a library says steps are being added')
        await pg.evaluate("REC_PROC.NTCAT_SMALL_CLAIM = window.__keep")
        await pg.set_viewport_size({'width':420,'height':900}); await pg.wait_for_timeout(300)
        over = await pg.evaluate("document.documentElement.scrollWidth - document.documentElement.clientWidth")
        check(over <= 1, 'Fits a narrow screen', over)
        print('errs', errs); await b.close()
asyncio.run(main())
