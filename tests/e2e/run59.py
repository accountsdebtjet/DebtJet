# Case picker (js/case-picker.js): one picker at the top of Letters of Demand and Debt Recovery replaces their Cases tabs.
import asyncio, os, sys
HERE=os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
APP='file://'+os.path.abspath(os.path.join(HERE,'..','..','index.html'))
OUT=os.path.join(HERE,'out'); os.makedirs(OUT, exist_ok=True)
CHROME=os.environ.get('CHROME_PATH') or None
from check import check
import re
def money(t):
    m=re.search(r'\$([\d,]+\.\d\d)', t or '')
    return float(m.group(1).replace(',','')) if m else None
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
        # A second customer, so there is something to pick.
        await pg.evaluate("""(async()=>{ const D=window.__DB, d={id:'d-hv',name:'Harbourview Dental',abn:null,contact_name:null,email:'x@example.com',phone:null,state:'NSW'};
          const i={id:'i-hv1',debtor_id:'d-hv',case_id:'c-hv',invoice_number:'INV-9001',description:'Fit-out',amount:1250,issued_date:'2026-09-01',due_date:'2026-10-01',status:'open',source:'xero',external_id:'x-hv1',pay_url:null,debtors:d};
          D.debtors.push(d); D.invoices.push(i);
          D.cases.push({id:'c-hv',debtor_id:'d-hv',status:'new',interest_rate:0.1,opened_at:'2026-10-05',tribunal_body:null,debtors:d,invoices:[i],payments:[]});
          await refreshAll(); })()"""); await pg.wait_for_timeout(600)

        # Letters
        await pg.click('.nav-btn[data-view="letters"]'); await pg.wait_for_timeout(900)
        check(await pg.locator('[data-ltab-btn="cases"]').count() == 0, 'Letters: no Cases tab any more')
        check(await pg.evaluate("!document.querySelector('[data-ltab-panel=work]').hidden"), 'Letters opens straight on the letter')
        now = await pg.inner_text('#ldPicker .dt-front .dt-name')
        check(now == await pg.evaluate("currentLetterCase().debtor.name"), 'Picker shows the current case', now)
        cols = await pg.locator('#ldPicker .cp-col .cp-k').all_inner_texts()
        check([c.upper() for c in cols] == ['OVERDUE','INVOICES','LAST LETTER'], 'Letters strip: Overdue, Invoices, Last letter', cols)
        over_exp = await pg.evaluate("currentLetterCase().invoices.filter(i=>i.daysOverdue>0).reduce((s,i)=>s+i.outstanding,0)")
        over_txt = await pg.inner_text('#ldPicker .cp-col >> nth=0')
        check(money(over_txt.split('\n')[-1]) is not None and abs(money(over_txt.split('\n')[-1]) - over_exp) < 0.01, 'Overdue leaves out invoices not yet due', [over_txt, over_exp])
        check(await pg.evaluate("currentLetterCase().total") > over_exp, 'This customer has an invoice not yet due, so overdue is less than the total')
        T = '#ldPicker .cp-tile'
        check(await pg.locator(T + '.dt-card .dt-front .dt-amt').count() == 1 and await pg.locator(T + ' .dt-bar').count() == 1, 'Case is a dashboard tile: name, amount and age bar')
        check(await pg.evaluate("document.querySelector('#ldPicker .cp-tile').className.includes('dt-c-')"), 'Tile is coloured by the oldest overdue invoice')
        tb = await pg.locator(T).bounding_box(); fb = await pg.locator(T + ' .dt-front .dt-corner').bounding_box(); ab = await pg.locator('#ldPicker .cp-btn').bounding_box()
        check(fb['y'] < tb['y'] + 12 and fb['x'] + fb['width'] > tb['x'] + tb['width'] - 14, 'Flip icon is top right', [tb, fb])
        check(ab['y'] + ab['height'] > tb['y'] + tb['height'] - 6 and ab['x'] + ab['width'] > tb['x'] + tb['width'] - 6, 'List arrow is bottom right', [tb, ab])
        check(await pg.evaluate("getComputedStyle(document.getElementById('ldPicker')).borderTopWidth") == '0px' and await pg.evaluate("getComputedStyle(document.querySelector('#ldPicker .cp-cols')).borderTopWidth") == '3px', 'No blue rule over the tile; the figures keep theirs')
        await pg.click(T + ' .dt-front'); await pg.wait_for_timeout(600)
        check(await pg.evaluate("document.querySelector('#ldPicker .cp-tile').classList.contains('flipped')"), 'Clicking the tile flips it')
        check(await pg.locator(T + ' .dt-back .dt-go').count() == 5, 'The back has the sidebar-symbol links')
        ab2 = await pg.locator('#ldPicker .cp-btn').bounding_box()
        check(abs(ab2['x'] - ab['x']) < 1 and abs(ab2['y'] - ab['y']) < 1 and await pg.is_visible('#ldPicker .cp-btn'), 'The list arrow stays in place when flipped')
        await pg.click(T + ' .dt-back-main'); await pg.wait_for_timeout(600)
        check(not await pg.evaluate("document.querySelector('#ldPicker .cp-tile').classList.contains('flipped')"), 'Clicking the back turns it over again')
        check(await pg.locator('#ldPicker').get_by_text('Change case').count() == 0 and await pg.locator('#ldPicker .cp-k', has_text='Case').count() == 0, 'No Change case button and no Case heading')
        await pg.click('#ldPicker .cp-btn'); await pg.wait_for_timeout(200)
        check(await pg.evaluate("document.activeElement === document.querySelector('#ldPicker .cp-tools input')"), 'Opening the picker puts the cursor in search')
        check(await pg.get_attribute('#ldPicker .cp-btn', 'aria-expanded') == 'true', 'Picker says it is open')
        check(await pg.locator('#ldPicker .cp-row').count() == 2, 'Both open cases are listed')
        await pg.screenshot(path=os.path.join(OUT,'run59_letters_open.png'))
        await pg.fill('#ldPicker .cp-tools input', '9001'); await pg.wait_for_timeout(200)
        rows = await pg.locator('#ldPicker .cp-row b').all_inner_texts()
        check([r for r in rows if not r.startswith('$')] == ['Harbourview Dental'], 'Search by invoice number finds the case', rows)
        await pg.keyboard.press('ArrowDown'); await pg.wait_for_timeout(100)
        check(await pg.evaluate("document.activeElement.classList.contains('cp-row')"), 'Arrow down moves into the list')
        await pg.click('#ldPicker .cp-row[data-cp="c-hv"]'); await pg.wait_for_timeout(700)
        check(await pg.evaluate("document.querySelector('#ldPicker .cp-pop').hidden"), 'Picking closes the list')
        check(await pg.evaluate("currentLetterCase().id") == 'c-hv', 'Picking a case selects it for the letter')
        check(await pg.inner_text('#ldPicker .dt-front .dt-name') == 'Harbourview Dental', 'Picker shows the new case')
        check('Harbourview Dental' in await pg.inner_text('#letterPaper'), 'The letter is addressed to the picked customer')
        await pg.click('#ldPicker .cp-btn'); await pg.wait_for_timeout(150); await pg.keyboard.press('Escape'); await pg.wait_for_timeout(150)
        check(await pg.evaluate("document.querySelector('#ldPicker .cp-pop').hidden && document.activeElement === document.querySelector('#ldPicker .cp-btn')"), 'Escape closes the list and returns focus')
        await pg.click('#ldPicker .cp-btn'); await pg.wait_for_timeout(150); await pg.mouse.click(700, 900); await pg.wait_for_timeout(150)
        check(await pg.evaluate("document.querySelector('#ldPicker .cp-pop').hidden"), 'Clicking elsewhere closes the list')
        await pg.click('[data-ltab-btn="audit"]'); await pg.wait_for_timeout(300)
        check('Harbourview Dental' in await pg.inner_text('#ldAuditHint'), 'Audit history follows the picked case')
        await pg.click('[data-ltab-btn="letter"]'); await pg.wait_for_timeout(300)
        await pg.screenshot(path=os.path.join(OUT,'run59_letters.png'))

        # Debt Recovery
        await pg.click('.nav-btn[data-view="recovery"]'); await pg.wait_for_timeout(900)
        check(await pg.locator('[data-rtab-btn="cases"]').count() == 0, 'Recovery: no Cases tab any more')
        check(await pg.get_attribute('[data-rtab-btn="eligibility"]', 'aria-selected') == 'true', 'Recovery opens on Eligibility')
        check('-->' not in await pg.inner_text('.view[data-view=recovery]') and '-->' not in await pg.inner_text('.view[data-view=letters]'), 'No stray markup text on the page')
        check('Not started' in await pg.inner_text('#recPicker .cp-cols') and 'RECOVERY FILE' in (await pg.inner_text('#recPicker .cp-cols')).upper(), 'Recovery strip says whether there is a recovery file')
        await pg.click('#recPicker .cp-btn'); await pg.wait_for_timeout(200)
        await pg.select_option('#recPicker .cp-tools select', 'files'); await pg.wait_for_timeout(200)
        check(await pg.locator('#recPicker .cp-row').count() == 1, 'With a recovery file: only the current case stays listed (none have files)')
        await pg.select_option('#recPicker .cp-tools select', 'open'); await pg.wait_for_timeout(200)
        other = await pg.evaluate("cases.filter(c=>c.id!==recState.caseId)[0].id")
        await pg.click('#recPicker .cp-row[data-cp="' + other + '"]'); await pg.wait_for_timeout(800)
        check(await pg.evaluate("recState.caseId") == other, 'Picking a case selects it for recovery')
        check(await pg.inner_text('#recPicker .dt-front .dt-name') == await pg.evaluate("recCase().debtor.name"), 'Recovery picker shows the new case')
        await pg.screenshot(path=os.path.join(OUT,'run59_recovery.png'))

        await pg.set_viewport_size({'width':420,'height':900}); await pg.wait_for_timeout(300)
        over = await pg.evaluate("document.documentElement.scrollWidth - document.documentElement.clientWidth")
        check(over <= 1, 'Picker fits a narrow screen', over)
        await pg.click('#recPicker .cp-btn'); await pg.wait_for_timeout(200)
        await pg.screenshot(path=os.path.join(OUT,'run59_narrow.png'))
        await pg.keyboard.press('Escape')
        await pg.set_viewport_size({'width':1400,'height':1000}); await pg.emulate_media(color_scheme='dark'); await pg.wait_for_timeout(300)
        await pg.click('#recPicker .cp-btn'); await pg.wait_for_timeout(200)
        await pg.screenshot(path=os.path.join(OUT,'run59_dark.png'))
        print('errs', errs); check(not errs, 'No page errors', errs); await b.close()
asyncio.run(main())
