# Acceptance evidence from an email file (.eml): the browser reads only date, sender, subject and the attachment;
# the email's text is never saved or sent. DebtJet AI's check of the signed document shows under Evidence.
import asyncio, os, sys, base64, json
HERE=os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
APP='file://'+os.path.abspath(os.path.join(HERE,'..','..','index.html'))
OUT=os.path.join(HERE,'out'); os.makedirs(OUT, exist_ok=True)
CHROME=os.environ.get('CHROME_PATH') or None
from check import check
from playwright.async_api import async_playwright
PDF=b'%PDF-1.4\n% signed terms demo\n'
SECRET='Private body text that must never be stored'
EML=('From: =?UTF-8?Q?Jordan_Pike?= <accounts+bayside@debtjet.com.au>\r\nTo: accounts@debtjet.com.au\r\n'
     'Subject: =?UTF-8?B?' + base64.b64encode('Re: Terms of Trade – signed copy'.encode()).decode() + '?=\r\n'
     'Date: Sun, 29 Nov 2026 20:30:00 +1000\r\nMIME-Version: 1.0\r\n'
     'Content-Type: multipart/mixed; boundary="BOUND"\r\n\r\n'
     '--BOUND\r\nContent-Type: multipart/alternative; boundary="ALT"\r\n\r\n'
     '--ALT\r\nContent-Type: text/plain; charset="UTF-8"\r\n\r\n' + SECRET + '\r\n--ALT--\r\n'
     '--BOUND\r\nContent-Type: application/pdf; name="Terms_signed.pdf"\r\nContent-Disposition: attachment; filename="Terms_signed.pdf"\r\nContent-Transfer-Encoding: base64\r\n\r\n'
     + base64.b64encode(PDF).decode() + '\r\n--BOUND--\r\n').encode()
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        pg = await b.new_page(viewport={'width':1400,'height':1000}); errs=[]
        pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.add_init_script("window.__NO_TERMS=true")
        async def route(r):
            u=r.request.url
            if 'supabase' in u and u.endswith('.js'): await r.fulfill(path=os.path.join(HERE,'fake-supabase.js'), content_type='application/javascript')
            elif u.startswith('file://'): await r.continue_()
            else: await r.abort()
        await pg.route('**/*', route)
        await pg.goto(APP); await pg.wait_for_timeout(900)
        await pg.click('.nav-btn[data-view="interest"]'); await pg.wait_for_timeout(600)
        await pg.set_input_files('#termsFile', files=[{'name':'Acme_Terms.pdf','mimeType':'application/pdf','buffer':b'%PDF-1.4'}]); await pg.wait_for_timeout(1300)
        await pg.check('[data-lk="checked"]'); await pg.click('[data-lim="confirm"]'); await pg.wait_for_timeout(800)
        await pg.click('[data-chgtab="customers"]'); await pg.wait_for_timeout(300)
        await pg.click('#termsWho tr:has-text("Bluestone") [data-acc-cust]'); await pg.wait_for_timeout(300)
        await pg.fill('[data-ak="accepted_on"]','2026-05-01')
        await pg.check('[data-ak-src="eml"]'); await pg.wait_for_timeout(200)
        await pg.set_input_files('[data-ak-eml]', files=[{'name':'Re_Terms.eml','mimeType':'message/rfc822','buffer':EML}]); await pg.wait_for_timeout(600)
        meta = await pg.inner_text('.eml-meta')
        check('Jordan Pike' in meta and 'accounts+bayside@debtjet.com.au' in meta, 'Reads the sender', meta)
        check('Re: Terms of Trade – signed copy' in meta, 'Decodes the subject', meta)
        check('29 Nov' in meta and '2026' in meta, 'Reads the email date', meta)
        check(await pg.is_checked('[data-ak-emlatt="0"]') and 'Terms_signed.pdf' in await pg.inner_text('.eml-atts'), 'Finds and picks the signed PDF')
        await pg.screenshot(path=os.path.join(OUT,'run55_form.png'), full_page=False)
        await pg.click('[data-acc="save"]'); await pg.wait_for_timeout(1500)
        ev = await pg.evaluate("window.__DB.terms_evidence.filter(e=>e.email_subject).map(e=>({s:e.source,d:e.email_date,f:e.email_from,sub:e.email_subject,path:e.storage_path,name:e.file_name,ai:!!e.ai_check}))")
        check(len(ev) == 1 and ev[0]['d'] == '2026-11-29T10:30:00.000Z' and ev[0]['sub'] == 'Re: Terms of Trade – signed copy' and ev[0]['name'] == 'Terms_signed.pdf' and ev[0]['path'], 'Saves date, sender, subject and the attachment', ev)
        up = await pg.evaluate("window.__writes.filter(x=>x.storage).map(x=>x.path+'|'+x.type)")
        check(any('Terms_signed.pdf|application/pdf' in u for u in up), 'Uploads only the attachment', up)
        writes = await pg.evaluate("JSON.stringify(window.__writes)")
        check(SECRET not in writes and 'multipart' not in writes, 'The email’s text is never saved or sent')
        calls = await pg.evaluate("window.__writes.filter(x=>x.fn==='review-evidence').length")
        check(calls == 1, 'DebtJet AI check runs after saving', calls)
        cell = await pg.inner_text('#termsWho table')
        check('Email from' in cell and 'DebtJet AI: signed copy checked' in cell, 'Evidence shows the email details and the AI result', cell[:400])
        await pg.locator('#termsWho tr:has-text("Bluestone") .ev-ai summary').last.click(); await pg.wait_for_timeout(200)
        t = await pg.locator('#termsWho tr:has-text("Bluestone") .ev-ai').last.inner_text()
        check('Signed for the customer by Jordan Pike (Director).' in t and 'Signed on 1 May 2026' in t, 'AI check lists who signed and when', t)
        await pg.locator('#termsWho table').screenshot(path=os.path.join(OUT,'run55_evidence.png'))
        # Not an email file
        await pg.click('[data-acc-ev]'); await pg.wait_for_timeout(200); await pg.check('[data-ak-src="eml"]'); await pg.wait_for_timeout(200)
        await pg.set_input_files('[data-ak-eml]', files=[{'name':'x.eml','mimeType':'message/rfc822','buffer':b'hello world'}]); await pg.wait_for_timeout(400)
        check('doesn’t look like an email file' in await pg.inner_text('.acc-form'), 'Explains when the file isn’t an email')
        print('errs', errs); await b.close()
asyncio.run(main())
