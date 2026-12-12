# Six months of made-up history for a test organisation (1 Jun – 12 Dec 2026).
# Everything here is fictional: business, customers, people, addresses and emails (example.com.au).
# Output: dataset.json — flat rows per table, ready for the live test org (SQL) and the test backend (fake-supabase.js).
# Run: python3 tests/e2e/dataset/make_dataset.py
import json, random, uuid, datetime as dt, os, html

random.seed(20261212)
TODAY = dt.date(2026, 12, 12)
START = dt.date(2026, 6, 1)
NS = uuid.UUID('6d3f0c1e-8b8a-4c55-9a51-7d1e2c0b5a10')
def uid(*k): return str(uuid.uuid5(NS, '/'.join(map(str, k))))
def d(x): return x.isoformat()
def ts(x, h=10, m=0): return dt.datetime(x.year, x.month, x.day, h, m).isoformat() + '+10:00'
def r2(x): return round(x + 1e-9, 2)

ORG = uid('org')
USER = '9cd524dd-4530-4af4-a32e-97aae75e8d5e'  # the owner, added as a member of the test org
T = {k: [] for k in ['organizations','org_members','debtors','debtor_contacts','cases','invoices','payments','case_notes','case_events','correspondence_log',
     'letters','statements','payment_plans','recovery_matters','recovery_disputes','org_terms_documents','terms_acceptances','terms_evidence',
     'invoice_charge_decisions','org_charge_settings','org_payment_details','contact_groups','contact_group_members']}

T['organizations'].append({'id': ORG, 'name': 'TEST – Northgate Plumbing & Gas (6-month demo)', 'abn': None, 'billing_email': 'accounts@northgate-test.example.com.au',
    'address': '12 Example Street, Stafford QLD 4053', 'phone': '07 3000 0000', 'website': 'northgate-test.example.com.au', 'entity_kind': 'company', 'logo': None})
T['org_members'].append({'org_id': ORG, 'user_id': USER, 'role': 'owner'})
T['org_payment_details'].append({'org_id': ORG, 'account_name': 'Northgate Plumbing & Gas Pty Ltd (TEST)', 'bsb': '000-000', 'account_number': '00000000', 'bank_name': 'Test Bank',
    'payid': 'accounts@northgate-test.example.com.au', 'payid_type': 'email', 'bpay_biller_code': None, 'reference_format': 'invoice', 'show_bank': True, 'show_payid': True,
    'show_bpay': False, 'online_provider': 'none', 'instructions': 'Please quote the invoice number. TEST DATA – do not pay.'})

# ---------- Terms ----------
TERMS_TEXT = """NORTHGATE PLUMBING & GAS – TERMS OF TRADE (TEST DOCUMENT, JANUARY 2026)
1. Application. 1.1 These terms apply to all work and goods we supply to you from the date you accept them.
2. Quotes and variations. 2.1 Quotes are valid for 30 days. 2.2 Variations must be agreed in writing.
3. Invoices. 3.1 We invoice on completion of each job or monthly for ongoing work.
4. Payment. 4.1 Each invoice must be paid in full within 30 days of the invoice date. 4.2 Payment is by bank transfer quoting the invoice number. 4.3 A payment is applied to the invoice named in the reference, otherwise to the oldest unpaid invoice first.
5. Late payment. 5.1 If you do not pay an invoice by its due date, you must pay interest on the overdue amount at the rate of 10% per annum, simple interest, calculated daily from the due date until the date of payment.
5.2 A late payment fee of $20 (including GST) may be charged once on each invoice that remains unpaid 14 days after its due date.
5.3 An account administration fee of $15 (including GST) may be charged once for each overdue account statement we send while any invoice is more than 30 days overdue.
5.4 You must pay the reasonable costs we incur in recovering overdue amounts from you, including tribunal or court filing fees and service costs.
6. Disputes. 6.1 You must tell us in writing of any dispute about an invoice within 7 days of the invoice date. 6.2 No interest or fees are charged on a disputed amount while the dispute is open.
7. General. 7.1 Goods remain ours until paid for in full. 7.2 Queensland law governs these terms.
8. Acceptance. You accept these terms by signing below or by instructing us to start work after receiving them.
Signed for the customer: ____________________  Name: __________  Date: __________"""
CREDIT_TEXT = """NORTHGATE PLUMBING & GAS – CREDIT APPLICATION (TEST DOCUMENT, VERSION 2)
1. The applicant applies for a credit account and agrees to these conditions of credit.
2. Accounts are payable within 14 days of the invoice date.
3. Overdue accounts attract interest at 8% per annum, simple, calculated daily from the due date.
4. A dishonour fee equal to our bank's charge applies to any dishonoured payment.
5. The applicant agrees to pay reasonable recovery costs.
6. Director's guarantee: the director signing below guarantees payment of the account.
Signed: ____________________ Position: __________ Date: __________"""
SERVICE_TEXT = """NORTHGATE PLUMBING & GAS – MAINTENANCE SERVICE AGREEMENT (DRAFT, TEST DOCUMENT)
1. We will service your plumbing and gas systems quarterly. 2. Fees are invoiced quarterly in advance and are due 7 days from the invoice date.
3. Late payment may result in suspension of scheduled visits. 4. Either party may end this agreement with 30 days' notice."""

def review_tot():
    return {"is_terms": True, "document_kind": "terms_of_trade", "text_readable": True, "governing_law": "Queensland (clause 7.2)",
      "acceptance": "The customer accepts by signing, or by instructing work to start after receiving the terms (clause 8).",
      "payment_terms": {"days": 30, "text": "Each invoice must be paid in full within 30 days of the invoice date.", "basis": "invoice_date", "clause": "4.1"},
      "interest": {"quote": "at the rate of 10% per annum, simple interest, calculated daily from the due date until the date of payment", "start": "due_date", "clause": "5.1",
        "method": "simple", "stated": True, "rate_text": "10% per annum, simple interest, calculated daily", "start_days": None, "quote_found": True, "rate_pa_percent": 10},
      "fees": [
        {"name": "Late payment fee", "note": "Fixed $20 including GST, once per invoice 14 days after the due date.", "type": "fixed", "quote": "A late payment fee of $20 (including GST) may be charged once on each invoice that remains unpaid 14 days after its due date.", "amount": 20, "clause": "5.2", "trigger": "overdue_invoice", "after_days": 14, "quote_found": True, "debtjet_can_charge": True},
        {"name": "Account administration fee", "note": "Fixed $15 including GST per overdue statement while an invoice is over 30 days overdue.", "type": "fixed", "quote": "An account administration fee of $15 (including GST) may be charged once for each overdue account statement we send", "amount": 15, "clause": "5.3", "trigger": "per_reminder_or_statement", "after_days": 30, "quote_found": True, "debtjet_can_charge": True},
        {"name": "Recovery costs", "note": "Actual costs, added manually when they happen.", "type": "fixed", "quote": "You must pay the reasonable costs we incur in recovering overdue amounts from you", "amount": None, "clause": "5.4", "trigger": "recovery_costs", "after_days": None, "quote_found": True, "debtjet_can_charge": False}],
      "recovery_costs": {"scope": "Reasonable recovery costs, including tribunal or court filing fees and service costs.", "clause": "5.4", "stated": True},
      "key_points": [
        {"topic": "Payment terms", "clause": "4.1, 4.2", "effect": "supports_charges", "finding": "Each invoice is due within 30 days of the invoice date, by bank transfer quoting the invoice number."},
        {"topic": "Interest", "clause": "5.1", "effect": "supports_charges", "finding": "10% per annum simple interest, calculated daily from the due date until payment."},
        {"topic": "Fees", "clause": "5.2, 5.3", "effect": "supports_charges", "finding": "$20 late fee once per invoice 14 days after the due date; $15 administration fee per overdue statement while an invoice is over 30 days overdue."},
        {"topic": "Disputes", "clause": "6.1, 6.2", "effect": "limits_charges", "finding": "Disputes must be raised in writing within 7 days of the invoice date. No interest or fees on a disputed amount while the dispute is open."},
        {"topic": "Recovery costs", "clause": "5.4", "effect": "supports_charges", "finding": "The customer pays reasonable recovery costs, including tribunal or court filing fees."},
        {"topic": "Retention of title", "clause": "7.1", "effect": "supports_charges", "finding": "Goods remain the supplier's until paid in full."},
        {"topic": "Acceptance", "clause": "8", "effect": "neutral", "finding": "Accepted by signing, or by instructing work to start after receiving the terms."},
        {"topic": "Guarantees", "clause": "Not stated", "effect": "missing", "finding": "No director or personal guarantee."}],
      "summary_points": ["Test terms of trade for Northgate Plumbing & Gas."]}
def limits_tot():
    return {"interest": {"allowed": True, "max_rate_pa": 0.10, "method": "simple", "start": "due_date", "grace_days": 0, "clause": "5.1", "rate_text": "10% per annum, simple interest, calculated daily"},
      "fees": [{"name": "Late payment fee", "type": "fixed", "max_amount": 20, "applies": "per_invoice", "min_after_days": 14, "clause": "5.2"},
               {"name": "Account administration fee", "type": "fixed", "max_amount": 15, "applies": "per_statement", "min_after_days": 30, "clause": "5.3"}],
      "manual": [{"name": "Recovery costs", "text": "Actual costs, added manually when they happen.", "clause": "5.4"}], "text_checked": True,
      "evidence": {k: {"found": True, "quote": "at the rate of 10% per annum, simple interest, calculated daily from the due date until the date of payment", "clause": "5.1", "source": "ai"} for k in ["rate", "start", "method", "interest"]}}
RULES_TOT = {"interest_enabled": True, "rate_pa": 0.10, "method": "simple", "interest_start": "due_date", "grace_days": 0, "min_balance": 50, "cap_pct": None,
    "fees": [{"name": "Late payment fee", "type": "fixed", "amount": 20, "applies": "per_invoice", "after_days": 14}, {"name": "Account administration fee", "type": "fixed", "amount": 15, "applies": "per_statement", "after_days": 30}]}
def review_credit():
    R = {"is_terms": True, "document_kind": "credit_application", "text_readable": True, "governing_law": "Not stated", "acceptance": "Signed by the applicant's director.",
      "payment_terms": {"days": 14, "text": "Accounts are payable within 14 days of the invoice date.", "basis": "invoice_date", "clause": "2"},
      "interest": {"quote": "Overdue accounts attract interest at 8% per annum, simple, calculated daily from the due date.", "start": "due_date", "clause": "3", "method": "simple", "stated": True, "rate_text": "8% per annum, simple", "start_days": None, "quote_found": True, "rate_pa_percent": 8},
      "fees": [{"name": "Dishonour fee", "note": "Bank's actual charge, added manually.", "type": "fixed", "quote": "A dishonour fee equal to our bank's charge applies to any dishonoured payment.", "amount": None, "clause": "4", "trigger": "dishonoured_payment", "after_days": None, "quote_found": True, "debtjet_can_charge": False}],
      "recovery_costs": {"scope": "Reasonable recovery costs.", "clause": "5", "stated": True},
      "key_points": [{"topic": "Payment terms", "clause": "2", "effect": "supports_charges", "finding": "Payable within 14 days of the invoice date."},
        {"topic": "Interest", "clause": "3", "effect": "supports_charges", "finding": "8% per annum simple interest from the due date."},
        {"topic": "Guarantees", "clause": "6", "effect": "supports_charges", "finding": "The signing director guarantees payment of the account."}],
      "summary_points": ["Test credit application."]}
    return R

docs = [
  {'id': uid('terms', 1), 'org_id': ORG, 'title': 'Northgate Terms of Trade (January 2026)', 'kind': 'terms_of_trade', 'source': 'text', 'body_text': TERMS_TEXT, 'doc_text': TERMS_TEXT,
   'is_current': True, 'archived': False, 'effective_date': '2026-01-15', 'created_at': ts(dt.date(2026, 5, 20)), 'review': review_tot(), 'review_model': 'claude-sonnet-5-5', 'reviewed_at': ts(dt.date(2026, 5, 20), 11),
   'limits': limits_tot(), 'rules': RULES_TOT, 'rules_confirmed_at': ts(dt.date(2026, 5, 21)), 'rules_confirmed_by': USER, 'reviewed_by': USER, 'created_by': USER},
  {'id': uid('terms', 2), 'org_id': ORG, 'title': 'Credit Application (version 2)', 'kind': 'credit_application', 'source': 'text', 'body_text': CREDIT_TEXT, 'doc_text': CREDIT_TEXT,
   'is_current': True, 'archived': False, 'effective_date': '2026-03-01', 'created_at': ts(dt.date(2026, 5, 22)), 'review': review_credit(), 'review_model': 'claude-sonnet-5-5', 'reviewed_at': ts(dt.date(2026, 5, 22), 11),
   'limits': {"interest": {"allowed": True, "max_rate_pa": 0.08, "method": "simple", "start": "due_date", "grace_days": 0, "clause": "3", "rate_text": "8% per annum, simple"}, "fees": [], "manual": [{"name": "Dishonour fee", "text": "Bank's actual charge, added manually.", "clause": "4"}], "text_checked": True},
   'rules': {"interest_enabled": True, "rate_pa": 0.08, "method": "simple", "interest_start": "due_date", "grace_days": 0, "min_balance": 0, "cap_pct": None, "fees": []},
   'rules_confirmed_at': ts(dt.date(2026, 5, 22), 15), 'rules_confirmed_by': USER, 'reviewed_by': USER, 'created_by': USER},
  {'id': uid('terms', 3), 'org_id': ORG, 'title': 'Maintenance Service Agreement (draft)', 'kind': 'terms_of_service', 'source': 'text', 'body_text': SERVICE_TEXT, 'doc_text': SERVICE_TEXT,
   'is_current': False, 'archived': False, 'effective_date': None, 'created_at': ts(dt.date(2026, 11, 20)), 'review': None, 'review_model': None, 'reviewed_at': None,
   'limits': None, 'rules': None, 'rules_confirmed_at': None, 'rules_confirmed_by': None, 'reviewed_by': None, 'created_by': USER},
]
T['org_terms_documents'] = docs
T['org_charge_settings'].append({'org_id': ORG, 'terms_allow_charges': True, 'interest_enabled': True, 'rate_pa': 0.10, 'method': 'simple', 'grace_days': 0, 'min_balance': 50, 'cap_pct': None,
    'fees': RULES_TOT['fees'], 'apply_mode': 'auto', 'interest_start': 'due_date', 'terms_document_id': None, 'terms_sources': {}})

# ---------- Customers ----------
STATES = {
 'QLD': [('Brisbane', '4000'), ('Chermside', '4032'), ('Toowoomba', '4350'), ('Cairns', '4870'), ('Southport', '4215')],
 'NSW': [('Parramatta', '2150'), ('Newcastle', '2300'), ('Wollongong', '2500'), ('Penrith', '2750')],
 'VIC': [('Geelong', '3220'), ('Ballarat', '3350'), ('Richmond', '3121'), ('Dandenong', '3175')],
 'SA': [('Adelaide', '5000'), ('Mount Barker', '5251')], 'WA': [('Fremantle', '6160'), ('Joondalup', '6027')],
 'TAS': [('Hobart', '7000'), ('Launceston', '7250')], 'ACT': [('Belconnen', '2617'), ('Tuggeranong', '2900')], 'NT': [('Darwin', '0800'), ('Palmerston', '0830')]}
# (name, kind, state, profile)
CUST = [
 ('Fairview Aged Care', 'company', 'QLD', 'good'), ('Riverbend Childcare Centre', 'company', 'QLD', 'good'), ('Coral Coast Motel', 'company', 'QLD', 'late'),
 ('Kedron Medical Suites', 'company', 'QLD', 'good'), ('Sunnybank Bakery', 'sole_trader', 'QLD', 'plan'), ('Harbour Lights Restaurant', 'company', 'QLD', 'recovery_lodged'),
 ('Westside Body Corporate', 'company', 'QLD', 'good'), ('Daniel Okafor', 'individual', 'QLD', 'late'), ('Greenleaf Property Group', 'company', 'QLD', 'dispute'),
 ('Morningside Physio', 'sole_trader', 'QLD', 'new'), ('Toowong Strata Services', 'company', 'QLD', 'good'), ('Ashgrove Cafe Co', 'company', 'QLD', 'promise'),
 ('Parramatta Dental Group', 'company', 'NSW', 'good'), ('Hunter Valley Wines Cellar Door', 'company', 'NSW', 'late'), ('Illawarra Fitness Hub', 'company', 'NSW', 'recovery_preparing'),
 ('Penrith Panel & Paint', 'sole_trader', 'NSW', 'plan'), ('Samantha Lee', 'individual', 'NSW', 'good'), ('Blue Mountains Lodge', 'company', 'NSW', 'hardship'),
 ('Geelong Marine Supplies', 'company', 'VIC', 'good'), ('Ballarat Grammar Canteen', 'company', 'VIC', 'late'), ('Richmond Brewing Co', 'company', 'VIC', 'recovery_hearing'),
 ('Dandenong Auto Wreckers', 'sole_trader', 'VIC', 'dispute_recovery'), ('Yarraville Yoga Studio', 'sole_trader', 'VIC', 'new'),
 ('Adelaide Hills Orchards', 'company', 'SA', 'good'), ('Glenelg Surf School', 'sole_trader', 'SA', 'recovery_sa'),
 ('Fremantle Fish Market', 'company', 'WA', 'late'), ('Joondalup Electrical', 'company', 'WA', 'recovery_decided'),
 ('Salamanca Gallery', 'company', 'TAS', 'good'), ('Launceston Joinery', 'sole_trader', 'TAS', 'written_off'),
 ('Belconnen Vet Clinic', 'company', 'ACT', 'good'), ('Capital Courier Co', 'company', 'ACT', 'recovery_act'),
 ('Top End Fishing Charters', 'company', 'NT', 'plan'), ('Palmerston Party Hire', 'sole_trader', 'NT', 'late'),
 ('Northside Real Estate', 'company', 'QLD', 'good'), ('Bulimba Boat Club', 'company', 'QLD', 'promise'), ('Mark & Priya Patel', 'individual', 'QLD', 'paid_after_letter'),
 ('Ipswich Mechanical', 'company', 'QLD', 'late'), ('Logan Community Hall', 'company', 'QLD', 'new'), ('Redcliffe Seafood Shack', 'sole_trader', 'QLD', 'paid_after_letter'),
 ('Springfield Early Learning', 'company', 'QLD', 'new'),
]
FIRST = ['Alex', 'Jordan', 'Sam', 'Taylor', 'Morgan', 'Casey', 'Jamie', 'Riley', 'Chris', 'Pat', 'Robin', 'Lee', 'Dana', 'Kim', 'Avery', 'Quinn']
LAST = ['Nguyen', 'Smith', 'Brown', 'Wilson', 'Taylor', 'Martin', 'Anderson', 'Thompson', 'White', 'Harris', 'Clarke', 'Walker', 'Young', 'King', 'Wright', 'Scott']
STREETS = ['Test Street', 'Sample Road', 'Example Avenue', 'Demo Lane', 'Mock Parade', 'Trial Court']
def slug(n): return ''.join(c for c in n.lower() if c.isalnum())[:18]

debtors = []
for k, (name, kind, st, prof) in enumerate(CUST):
    sub, pc = random.choice(STATES[st]); did = uid('debtor', k)
    person = random.choice(FIRST) + ' ' + random.choice(LAST)
    email = 'accounts@' + slug(name) + '.example.com.au' if kind != 'individual' else slug(name) + '@example.com.au'
    no_addr = prof in ('new',) and k % 2 == 0
    row = {'id': did, 'org_id': ORG, 'name': name, 'abn': None, 'contact_name': person if kind != 'individual' else name, 'email': email,
        'phone': '04%02d 000 %03d' % (k, k * 7 % 1000), 'legal_name': (name + ' Pty Ltd') if kind == 'company' else None, 'debtor_kind': kind,
        'address_line1': None if no_addr else '%d %s' % (random.randint(1, 240), random.choice(STREETS)), 'suburb': None if no_addr else sub, 'state': st,
        'postcode': None if no_addr else pc, 'country': 'Australia', 'notes': 'TEST DATA – made up.', 'created_at': ts(dt.date(2026, 5, 25) if prof != 'new' else dt.date(2026, 11, 1) + dt.timedelta(days=k % 20))}
    debtors.append((row, prof)); T['debtors'].append(row)
    if kind == 'company':
        T['debtor_contacts'].append({'id': uid('contact', k), 'org_id': ORG, 'debtor_id': did, 'name': person, 'role': 'Accounts payable', 'email': email, 'phone': row['phone'], 'is_primary': True, 'notes': None})
        if k % 3 == 0: T['debtor_contacts'].append({'id': uid('contact2', k), 'org_id': ORG, 'debtor_id': did, 'name': random.choice(FIRST) + ' ' + random.choice(LAST), 'role': 'Director', 'email': 'director@' + slug(name) + '.example.com.au', 'phone': None, 'is_primary': False, 'notes': None})

# Groups
gid = uid('group', 'strata'); T['contact_groups'].append({'id': gid, 'org_id': ORG, 'name': 'Strata and body corporate', 'xero_group_id': None})
for row, prof in debtors:
    if 'Strata' in row['name'] or 'Body Corporate' in row['name'] or 'Real Estate' in row['name']: T['contact_group_members'].append({'group_id': gid, 'debtor_id': row['id'], 'org_id': ORG})
gid2 = uid('group', 'hosp'); T['contact_groups'].append({'id': gid2, 'org_id': ORG, 'name': 'Hospitality', 'xero_group_id': None})
for row, prof in debtors:
    if any(w in row['name'] for w in ['Cafe', 'Restaurant', 'Motel', 'Bakery', 'Brewing', 'Seafood', 'Wines', 'Lodge']): T['contact_group_members'].append({'group_id': gid2, 'debtor_id': row['id'], 'org_id': ORG})

# ---------- Activity per customer ----------
inv_no = [2001]
JOBS = ['Hot water system replacement', 'Blocked drain – CCTV and jet', 'Quarterly backflow testing', 'Gas fitting – commercial kitchen', 'Bathroom rough-in',
        'Emergency call-out – burst pipe', 'Grease trap service', 'Roof plumbing repairs', 'Tap and toilet maintenance', 'Gas compliance certificate', 'Stormwater pit repair']
def add_note(did, cid, when, cat, summary, channel='phone', direction='in', inv=None, **kw):
    when = min(when, TODAY - dt.timedelta(days=1))
    n = {'id': uid('note', did, when, cat, summary[:20]), 'org_id': ORG, 'debtor_id': did, 'case_id': cid, 'invoice_id': inv, 'category': cat, 'summary': summary, 'source': 'manual',
         'channel': channel, 'direction': direction, 'occurred_at': ts(when, random.randint(8, 16), random.choice([0, 15, 30, 45])), 'created_by': USER}
    n.update(kw); T['case_notes'].append(n); return n
def add_log(did, cid, when, channel, direction, subject, summary):
    T['correspondence_log'].append({'id': uid('log', did, when, subject), 'org_id': ORG, 'debtor_id': did, 'case_id': cid, 'direction': direction, 'channel': channel,
        'occurred_at': ts(when, 11), 'subject': subject, 'summary': summary, 'counts_as_contact': True, 'created_by': USER})
def add_event(cid, when, etype, title, body=None):
    T['case_events'].append({'id': uid('evt', cid, when, etype, title), 'org_id': ORG, 'case_id': cid, 'event_type': etype, 'title': title, 'body': body, 'occurred_at': ts(when, 9), 'created_by': USER})
def letter_html(debtor, subject, body, ref, when):
    paras = ''.join('<p>' + html.escape(p) + '</p>' for p in body.split('\n\n'))
    return ('<div class="ld" style="font-family:Arial,sans-serif;font-size:12.5px;line-height:1.6;color:#1b2433;background:#fff;padding:36px 42px">'
        '<div style="display:flex;justify-content:space-between"><b>Northgate Plumbing &amp; Gas (TEST)</b><span>' + when.strftime('%-d %b %Y') + '<br>Our reference ' + ref + '</span></div>'
        '<p><b>' + html.escape(debtor['name']) + '</b><br>' + html.escape(debtor['email'] or '') + '</p><h3>' + html.escape(subject) + '</h3>' + paras + '<p>Northgate Plumbing &amp; Gas Accounts</p></div>')
def add_letter(debtor, cid, when, ltype, owing, interest, via='google_workspace'):
    names = {'reminder': 'Overdue reminder', 'first_demand': 'First letter of demand', 'final_demand': 'Final letter of demand', 'pre_legal': 'SA pre-action notice'}
    subj = {'reminder': 'Reminder: your account is overdue', 'first_demand': 'Letter of demand: overdue account', 'final_demand': 'Final letter of demand: $%s overdue' % format(owing, ',.2f'), 'pre_legal': 'Notice of intended claim'}[ltype]
    body = ('We refer to your account with Northgate Plumbing & Gas. Our records show $%s is overdue.\n\nPlease pay within 14 days of this letter, or contact us if you dispute any amount or need to discuss an arrangement.' % format(owing, ',.2f'))
    ref = 'LD-%s-%s' % (when.strftime('%y%m%d'), uid('ref', cid, ltype)[:4].upper())
    T['letters'].append({'id': uid('letter', cid, ltype, when), 'org_id': ORG, 'case_id': cid, 'type': ltype, 'subject': subj, 'body': body, 'amount_at_send': owing, 'interest_at_send': interest,
        'send_via': via, 'status': 'sent', 'sent_at': ts(when, 14), 'created_by': USER, 'template_key': 'builtin:' + ltype,
        'snapshot': {'ai': False, 'ref': ref, 'template_name': names[ltype], 'html': letter_html(debtor, subj, body, ref, when)}})
    add_event(cid, when, 'letter_sent', names[ltype] + ' sent')

def interest(amount, due, upto, rate=0.10):
    days = max(0, (upto - due).days); return r2(amount * rate * days / 365)

status_for = {'good': 'resolved', 'late': 'reminder_sent', 'plan': 'payment_plan', 'promise': 'promise_to_pay', 'dispute': 'disputed', 'hardship': 'on_hold', 'new': 'new',
              'recovery_lodged': 'tribunal', 'recovery_preparing': 'debt_recovery', 'recovery_hearing': 'tribunal', 'dispute_recovery': 'debt_recovery', 'recovery_sa': 'final_demand_sent',
              'recovery_decided': 'tribunal', 'written_off': 'closed', 'recovery_act': 'tribunal', 'paid_after_letter': 'resolved'}
FORUM = {'QLD': 'QCAT_MINOR_DEBT', 'NSW': 'NSW_LC_SMALL_CLAIMS', 'VIC': 'VIC_MC_COMPLAINT', 'SA': 'SA_MC_MINOR_CIVIL', 'WA': 'WA_MC_MINOR_CASE', 'TAS': 'TAS_MC_MINOR_CIVIL', 'ACT': 'ACAT_CIVIL_DEBT', 'NT': 'NTCAT_SMALL_CLAIM'}
FILING = {'QLD': 405.6, 'NSW': 212, 'VIC': 189.4, 'SA': 186, 'WA': 193, 'TAS': 150.3, 'ACT': 172, 'NT': 115}

for k, (deb, prof) in enumerate(debtors):
    did = deb['id']; cid = uid('case', k)
    term_days = 14 if k % 7 == 3 else 30
    # Terms acceptance
    acc_doc = docs[1]['id'] if term_days == 14 else docs[0]['id']
    grade = None
    if prof == 'new': grade = None if k % 2 else 'evidence'
    elif k % 9 == 4: grade = 'declared'
    elif k % 11 == 7: grade = None
    else: grade = 'verified' if k % 5 == 0 else 'evidence'
    if grade:
        aid = uid('acc', k); acc_on = dt.date(2026, 5, 28) if prof != 'new' else dt.date(2026, 11, 3)
        how = 'signed_credit_application' if acc_doc == docs[1]['id'] else random.choice(['signed_terms', 'signed_terms', 'signed_quote_or_contract'])
        T['terms_acceptances'].append({'id': aid, 'org_id': ORG, 'document_id': acc_doc, 'debtor_id': did, 'group_id': None, 'accepted_on': d(acc_on), 'accepted_how': how,
            'note': 'Recorded without the signed copy.' if grade == 'declared' else None, 'created_by': USER, 'created_at': ts(acc_on), 'evidence_grade': grade})
        if grade in ('evidence', 'verified'):
            src = 'esign' if grade == 'verified' else 'upload'
            T['terms_evidence'].append({'id': uid('ev', k), 'org_id': ORG, 'acceptance_id': aid, 'source': src, 'grade': grade,
                'description': 'Signed terms' if src == 'upload' else 'Signed electronically', 'storage_path': None if src == 'esign' else ORG + '/evidence/test-signed-' + slug(deb['name']) + '.pdf',
                'file_name': None if src == 'esign' else 'Signed terms – ' + deb['name'] + '.pdf', 'mime': 'application/pdf' if src == 'upload' else None, 'size_bytes': 48211 if src == 'upload' else None,
                'external_id': 'env-%04d' % k if src == 'esign' else None, 'external_url': None, 'occurred_at': ts(acc_on), 'party': deb['contact_name'], 'created_by': USER, 'created_at': ts(acc_on)})
    accepted = grade in ('evidence', 'verified'); acc_date = dt.date(2026, 5, 28) if prof != 'new' else dt.date(2026, 11, 3)
    # Invoices: roughly monthly from June (new customers from November)
    start = START if prof != 'new' else dt.date(2026, 11, 4)
    invs = []; day = start + dt.timedelta(days=k % 18)
    freq = [7, 10, 14, 10, 12][k % 5]
    while day <= TODAY - dt.timedelta(days=2):
        amt = r2(random.choice([280, 345, 420, 560, 680, 890, 1150, 1480, 1920, 2450, 3200, 4100, 5600]) * random.uniform(0.85, 1.2))
        if prof in ('recovery_lodged', 'recovery_hearing', 'recovery_decided', 'recovery_act'): amt = r2(amt * 1.6)
        iid = uid('inv', k, inv_no[0])
        inv = {'id': iid, 'org_id': ORG, 'debtor_id': did, 'case_id': cid, 'invoice_number': 'INV-%d' % inv_no[0], 'description': random.choice(JOBS), 'amount': amt,
               'issued_date': d(day), 'due_date': d(day + dt.timedelta(days=term_days)), 'terms_days': term_days, 'status': 'open', 'source': 'xero',
               'external_id': 'test-xero-%d' % inv_no[0], 'pay_url': None, 'created_at': ts(day)}
        invs.append(inv); T['invoices'].append(inv); inv_no[0] += 1
        day += dt.timedelta(days=max(3, freq + random.randint(-3, 4)))
        if prof in ('recovery_lodged', 'recovery_preparing', 'recovery_hearing', 'dispute_recovery', 'recovery_sa', 'recovery_decided', 'written_off', 'recovery_act') and day > dt.date(2026, 9, 1): break
    # Payment behaviour
    def pay(inv, when, amount=None, method='bank_transfer', ref=None):
        a = r2(amount if amount is not None else inv['amount'])
        T['payments'].append({'id': uid('pay', inv['id'], when, a), 'org_id': ORG, 'case_id': cid, 'invoice_id': inv['id'], 'amount': a, 'paid_at': d(when), 'method': method,
            'source': 'xero', 'external_id': 'test-pay-' + uid('p', inv['id'], when)[:8], 'reference': ref or inv['invoice_number'], 'note': None, 'created_by': None})
        return a
    paid_total = {}
    def due(inv): return dt.date.fromisoformat(inv['due_date'])
    def issued(inv): return dt.date.fromisoformat(inv['issued_date'])
    cutoff = {'late': 0, 'plan': 0, 'promise': 0}
    for n, inv in enumerate(invs):
        du = due(inv)
        if prof in ('good', 'paid_after_letter') or (prof == 'new' and du < TODAY):
            when = du + dt.timedelta(days=random.randint(-6, 4) if prof != 'paid_after_letter' else random.randint(-3, 25))
            if prof == 'paid_after_letter' and n == len(invs) - 2: when = du + dt.timedelta(days=55)
            if when < TODAY - dt.timedelta(days=1): paid_total[inv['id']] = pay(inv, when)
        elif prof == 'late':
            when = du + dt.timedelta(days=random.randint(18, 55))
            if when < TODAY - dt.timedelta(days=3): paid_total[inv['id']] = pay(inv, when)
        elif prof in ('plan', 'promise', 'hardship', 'dispute'):
            if du < dt.date(2026, 8, 10):
                when = du + dt.timedelta(days=random.randint(0, 20)); paid_total[inv['id']] = pay(inv, when)
        # recovery profiles: early ones paid, later unpaid
        elif prof.startswith('recovery') or prof in ('dispute_recovery', 'written_off'):
            if n == 0: paid_total[inv['id']] = pay(inv, du + dt.timedelta(days=12))
    open_invs = [i for i in invs if i['id'] not in paid_total]
    owing = r2(sum(i['amount'] for i in open_invs)); overdue_invs = [i for i in open_invs if due(i) < TODAY]
    overdue_amt = r2(sum(i['amount'] for i in overdue_invs))
    oldest = min((due(i) for i in overdue_invs), default=None)
    # Case
    status = status_for[prof]
    if prof == 'late' and overdue_amt == 0: status = 'resolved'
    if prof == 'good' and open_invs: status = 'new'
    T['cases'].append({'id': cid, 'org_id': ORG, 'debtor_id': did, 'status': status, 'interest_rate': 0.10, 'tribunal_body': None,
        'opened_at': ts(invs[0] and issued(invs[0]) or START), 'resolved_at': ts(TODAY - dt.timedelta(days=5)) if status in ('resolved', 'closed') else None})
    add_event(cid, issued(invs[0]), 'status_changed', 'Case opened')
    # Statements for late/plan/promise/recovery customers: monthly
    if prof not in ('good', 'new'):
        for m in [7, 8, 9, 10, 11, 12]:
            sd = dt.date(2026, m, 3 if m < 12 else 2)
            if sd > TODAY: continue
            items = [i for i in invs if issued(i) < sd and not (i['id'] in paid_total and any(p['invoice_id'] == i['id'] and p['paid_at'] < d(sd) for p in T['payments']))]
            if not items: continue
            od = [i for i in items if due(i) < sd]
            if not od: continue
            tot = r2(sum(i['amount'] for i in items)); num = 'ST-%s-%s' % (sd.strftime('%y%m%d'), uid('st', did, m)[:4].upper())
            it = [{'invoice_number': i['invoice_number'], 'description': i['description'], 'issued_date': i['issued_date'], 'due_date': i['due_date'], 'amount': i['amount'], 'paid': 0,
                   'balance': i['amount'], 'status': 'Overdue' if due(i) < sd else 'Not yet due', 'days_overdue': max(0, (sd - due(i)).days),
                   'interest': interest(i['amount'], due(i), sd) if accepted else 0, 'fees': 0, 'debtor_name': deb['name'], 'disputed': False, 'fully_paid': False, 'note': ''} for i in items]
            T['statements'].append({'id': uid('stmt', did, m), 'org_id': ORG, 'title': 'Statement %s — %s' % (num, deb['name']), 'recipient_name': deb['name'], 'debtor_ids': [did],
                'items': it, 'total_amount': tot, 'late_count': len(od), 'late_value': r2(sum(i['amount'] for i in od)), 'generated_at': ts(sd, 9), 'created_by': USER, 'notes': None,
                'totals': {'number': num, 'balance': tot, 'overdue': r2(sum(i['amount'] for i in od)), 'due': tot}, 'status': 'sent', 'sent_at': ts(sd, 9, 30), 'sent_via': 'email', 'sent_to': deb['email'], 'sent_by': USER})
            add_log(did, cid, sd, 'email', 'out', 'Statement ' + num, 'Monthly statement emailed.')
    # Profile stories
    nm = deb['name']; cp = deb['contact_name']
    if prof == 'late':
        for i in overdue_invs[:2]:
            add_note(did, cid, due(i) + dt.timedelta(days=9), 'other', 'Called %s about %s. Said it is in this week\'s pay run.' % (cp, i['invoice_number']), 'phone', 'out', i['id'], contact_person=cp)
        if overdue_invs: add_letter(deb, cid, due(overdue_invs[0]) + dt.timedelta(days=20), 'reminder', overdue_amt, 0)
    if prof == 'promise':
        add_note(did, cid, dt.date(2026, 11, 20), 'promise_to_pay', '%s promised to pay %s by 5 December.' % (cp, '${:,.2f}'.format(overdue_amt)), 'phone', 'in', None, promised_date='2026-12-05', promised_amount=overdue_amt, contact_person=cp)
        add_note(did, cid, dt.date(2026, 12, 8), 'other', 'Promised payment did not arrive. Left a voicemail.', 'phone', 'out', None, contact_person=cp)
        add_letter(deb, cid, dt.date(2026, 10, 15), 'reminder', overdue_amt, 0)
    if prof == 'plan':
        T['payment_plans'].append({'id': uid('plan', k), 'org_id': ORG, 'case_id': cid, 'frequency': 'fortnightly', 'installment_amount': 250 if k % 2 else 400, 'status': 'active', 'created_at': ts(dt.date(2026, 9, 15))})
        add_note(did, cid, dt.date(2026, 9, 12), 'promise_to_pay', 'Agreed a fortnightly payment plan of $%d from 19 September.' % (250 if k % 2 else 400), 'phone', 'in', None, contact_person=cp)
        add_letter(deb, cid, dt.date(2026, 9, 1), 'first_demand', overdue_amt, interest(overdue_amt, dt.date(2026, 8, 1), dt.date(2026, 9, 1)) if accepted else 0)
        # instalments against the oldest open invoices
        when = dt.date(2026, 9, 19); amt = 250 if k % 2 else 400
        for i in sorted(open_invs, key=due):
            left = i['amount']
            while left > 0.01 and when < TODAY:
                a = min(amt, left); pay(i, when, a, ref='Plan payment'); left = r2(left - a); when += dt.timedelta(days=14)
                if k % 3 == 0 and when > dt.date(2026, 11, 10): when = TODAY + dt.timedelta(days=30)  # one plan has stopped
            if when >= TODAY: break
    if prof == 'dispute':
        i = overdue_invs[0] if overdue_invs else invs[-1]
        add_note(did, cid, issued(i) + dt.timedelta(days=5), 'dispute', '%s disputes %s: says the hot water unit was not the model quoted.' % (cp, i['invoice_number']), 'email', 'in', i['id'],
                 email_subject='Re: ' + i['invoice_number'], email_from=cp + ' <' + deb['email'] + '>', dispute_reason='Wrong model supplied', contact_person=cp)
        T['invoice_charge_decisions'].append({'invoice_id': i['id'], 'org_id': ORG, 'decision': 'waive', 'reason': 'Disputed – charges paused while we look into it.', 'decided_by': USER, 'decided_at': ts(issued(i) + dt.timedelta(days=6))})
    if prof == 'hardship':
        add_note(did, cid, dt.date(2026, 10, 2), 'hardship', 'Owner says bookings collapsed after the road closure; asked for time until January.', 'phone', 'in', None, contact_person=cp)
        for i in overdue_invs[:3]: T['invoice_charge_decisions'].append({'invoice_id': i['id'], 'org_id': ORG, 'decision': 'waive', 'reason': 'Hardship – waived as goodwill.', 'decided_by': USER, 'decided_at': ts(dt.date(2026, 10, 3))})
    if prof == 'new':
        add_note(did, cid, dt.date(2026, 11, 4), 'other', 'New customer set up. Terms sent with the first quote.', 'email', 'out', None)
    if prof == 'paid_after_letter':
        add_letter(deb, cid, dt.date(2026, 8, 20), 'first_demand', 1450.00, 18.2)
        add_note(did, cid, dt.date(2026, 8, 28), 'payment_made', 'Paid in full after the letter of demand.', 'email', 'in', None)
    if prof.startswith('recovery') or prof in ('dispute_recovery', 'written_off'):
        st = deb['state']; od0 = oldest or TODAY
        intr = interest(overdue_amt, od0 + dt.timedelta(days=20), TODAY) if accepted else 0
        add_letter(deb, cid, od0 + dt.timedelta(days=21), 'reminder', overdue_amt, 0)
        add_letter(deb, cid, od0 + dt.timedelta(days=42), 'first_demand', overdue_amt, r2(intr * 0.4))
        if prof != 'recovery_sa': add_letter(deb, cid, od0 + dt.timedelta(days=63), 'final_demand', overdue_amt, r2(intr * 0.7))
        else: add_letter(deb, cid, od0 + dt.timedelta(days=63), 'pre_legal', overdue_amt, r2(intr * 0.7), via='post')
        add_note(did, cid, od0 + dt.timedelta(days=30), 'other', 'No answer on mobile; emailed %s.' % cp, 'phone', 'out', None, contact_person=cp)
        mstatus = {'recovery_lodged': 'lodged', 'recovery_preparing': 'preparing', 'recovery_hearing': 'hearing', 'dispute_recovery': 'responded', 'recovery_sa': 'preparing',
                   'recovery_decided': 'decided', 'written_off': 'closed', 'recovery_act': 'served'}[prof]
        fees = 20 * len(overdue_invs) if accepted else 0
        snap_items = [{'invoice_number': i['invoice_number'], 'issued_date': i['issued_date'], 'due_date': i['due_date'], 'amount': i['amount'], 'paid': 0, 'balance': i['amount'],
                       'interest': interest(i['amount'], due(i), TODAY) if accepted else 0, 'fees': 20 if accepted else 0, 'disputed': False} for i in overdue_invs]
        mid = uid('matter', k); lodged = od0 + dt.timedelta(days=80)
        m = {'id': mid, 'org_id': ORG, 'case_id': cid, 'debtor_id': did, 'jurisdiction': st, 'forum': FORUM[st], 'status': mstatus, 'principal': overdue_amt, 'interest': intr, 'fees': fees,
             'total_claimed': r2(overdue_amt + intr + fees), 'filing_fee': FILING[st], 'applicant': {}, 'respondent': {},
             'claim_snapshot': {'at': ts(lodged - dt.timedelta(days=3)), 'items': snap_items, 'details': 'The respondent engaged the applicant to carry out plumbing work. The invoices listed remain unpaid despite reminders and letters of demand.'},
             'checklist': {'items': {}, 'options': {'include_fees': True, 'include_interest': True, 'include_disputed': False, 'abandon_excess': False, 'leave_out_stale': False}, 'application_saved': mstatus != 'preparing'},
             'file_number': None, 'lodged_on': None, 'served_on': None, 'service_method': None, 'response_due': None, 'hearing_at': None, 'outcome': None,
             'notes': 'TEST DATA.', 'created_by': USER, 'created_at': ts(lodged - dt.timedelta(days=10))}
        if mstatus in ('lodged', 'served', 'responded', 'hearing', 'decided', 'closed'):
            m.update({'file_number': '%s-TEST-%04d' % (st, k * 37), 'lodged_on': d(lodged)})
        if mstatus in ('served', 'responded', 'hearing', 'decided', 'closed'):
            m.update({'served_on': d(lodged + dt.timedelta(days=6)), 'service_method': 'post', 'response_due': d(lodged + dt.timedelta(days=34))})
        if mstatus == 'hearing': m['hearing_at'] = ts(TODAY + dt.timedelta(days=19), 10)
        if mstatus == 'decided': m['outcome'] = 'Order made for the full amount claimed plus the filing fee. Payment due in 28 days.'
        if mstatus == 'closed': m['outcome'] = 'Debtor business closed. Debt written off on accountant\'s advice.'
        T['recovery_matters'].append(m)
        add_event(cid, lodged - dt.timedelta(days=10), 'recovery_file_started', 'Recovery file started (%s)' % st)
        if prof == 'dispute_recovery':
            T['recovery_disputes'].append({'id': uid('rdisp', k), 'org_id': ORG, 'matter_id': mid, 'case_id': cid, 'invoice_id': overdue_invs[0]['id'] if overdue_invs else None, 'raised_via': 'tribunal_response',
                'raised_on': d(lodged + dt.timedelta(days=20)), 'debtor_says': 'The work on the workshop drains was never finished, so the last invoice is not owed.',
                'our_response': None, 'evidence': [], 'gaps': [], 'ai_drafted': False, 'created_by': USER})
        if prof == 'written_off':
            for i in overdue_invs: i['status'] = 'written_off'
    if prof == 'good' and k % 4 == 1:
        add_note(did, cid, TODAY - dt.timedelta(days=random.randint(5, 60)), 'other', 'Asked for a copy of the backflow test certificate. Sent.', 'email', 'in', None)
    # Mark fully paid invoices
    for inv in invs:
        paid = sum(p['amount'] for p in T['payments'] if p['invoice_id'] == inv['id'])
        if paid >= inv['amount'] - 0.01: inv['status'] = 'paid'

out = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'dataset.json')
json.dump({'org_id': ORG, 'today': d(TODAY), 'tables': T}, open(out, 'w'), indent=None)
print('wrote', out); print({k: len(v) for k, v in T.items()})
