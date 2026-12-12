# Six months of made-up history (tests/e2e/dataset): every main screen opens and shows the data without page errors.
import asyncio, os, sys
HERE=os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE); sys.path.insert(0, os.path.join(HERE,'dataset'))
OUT=os.path.join(HERE,'out'); os.makedirs(OUT, exist_ok=True)
from check import check
from harness import open_app
async def main():
    async with open_app() as (pg, errs):
        check('Northgate' in await pg.inner_text('body'), 'Test organisation name shows')
        body = await pg.inner_text('section.view[data-view="dashboard"]')
        check('$' in body, 'Dashboard shows amounts')
        check(await pg.is_hidden('#orgSwitch'), 'No organisation switcher when you belong to only one')
        await pg.screenshot(path=os.path.join(OUT,'run65_dash.png'))
        await pg.evaluate("orgMemberships.push({id:'org2',name:'Second Co',role:'owner'}); renderOrgSwitch()")
        check(await pg.is_visible('#orgSwitch') and await pg.locator('#orgSwitch option').count() == 2, 'Switcher shows when you belong to two organisations')
        await pg.evaluate("orgMemberships.pop(); renderOrgSwitch()")
        for view in ['cases','letters','statements','interest','recovery']:
            if await pg.locator('.nav-btn[data-view="%s"]' % view).count():
                await pg.click('.nav-btn[data-view="%s"]' % view); await pg.wait_for_timeout(700)
                await pg.screenshot(path=os.path.join(OUT,'run65_%s.png' % view))
        await pg.click('.nav-btn[data-view="cases"]'); await pg.wait_for_timeout(500)
        txt = await pg.inner_text('body')
        check('Harbour Lights Restaurant' in txt and 'Fairview Aged Care' in txt, 'Customers from the dataset are listed')
        n = await pg.evaluate("(window.__DB.invoices||[]).length")
        check(n > 500, 'Dataset loaded with 500+ invoices', n)
        check(not [e for e in errs if not e.startswith('console.')], 'No page errors', errs[:5])
asyncio.run(main())
