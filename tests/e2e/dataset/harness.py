# Opens DebtJet (local index.html) with the fake backend loaded with six months of made-up history (dataset.json),
# with the clock set to 12 Dec 2026. For exploratory testing and for run65.
#   from harness import open_app
#   async with open_app(width=1400, dark=False) as (pg, errs): ...
import os, json, contextlib
from playwright.async_api import async_playwright
HERE = os.path.dirname(os.path.abspath(__file__))
E2E = os.path.dirname(HERE)
APP = 'file://' + os.path.abspath(os.path.join(E2E, '..', '..', 'index.html'))
CHROME = os.environ.get('CHROME_PATH') or None
DATA = open(os.path.join(HERE, 'dataset.json')).read()

@contextlib.asynccontextmanager
async def open_app(width=1400, height=1000, dark=False, now='2026-12-12T00:00:00Z', role='owner'):
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        ctx = await b.new_context(viewport={'width': width, 'height': height}, color_scheme='dark' if dark else 'light')
        await ctx.add_init_script('window.__TEST_NOW=%s; window.__ROLE=%s; window.__DATASET=%s;' % (json.dumps(now), json.dumps(role), DATA))
        pg = await ctx.new_page(); errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.on('console', lambda m: errs.append('console.' + m.type + ': ' + m.text) if m.type == 'error' else None)
        async def route(r):
            u = r.request.url
            if 'supabase' in u and u.endswith('.js'): await r.fulfill(path=os.path.join(E2E, 'fake-supabase.js'), content_type='application/javascript')
            elif u.startswith('file://'): await r.continue_()
            else: await r.abort()
        await pg.route('**/*', route)
        await pg.goto(APP); await pg.wait_for_timeout(1200)
        try:
            yield pg, errs
        finally:
            await b.close()
