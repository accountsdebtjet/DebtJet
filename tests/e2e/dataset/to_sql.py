# Packs dataset.json into compact SQL for the live test organisation (run with execute_sql, in order).
# Ids become short numbers (@n) that SQL expands to fixed UUIDs; repeated columns are filled in by SQL;
# statements, their log entries and letter pages are rebuilt in the database from the invoices.
# Output: out_sql/01_setup.sql, 02_...sql (each well under 2 MB).
import json, os, re
HERE = os.path.dirname(os.path.abspath(__file__))
D = json.load(open(os.path.join(HERE, 'dataset.json')))
T = D['tables']; USER = '9cd524dd-4530-4af4-a32e-97aae75e8d5e'
UU = re.compile(r'^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$')
ids = {}
DESCS = sorted(set(i['description'] for i in T['invoices']))
def tok(v):
    if isinstance(v, str) and UU.match(v) and v != USER:
        if v not in ids: ids[v] = len(ids) + 1
        return '@%d' % ids[v]
    if isinstance(v, list): return [tok(x) for x in v]
    return v
ORG_N = tok(D['org_id'])
DROP = {'*': ['org_id', 'created_by', 'decided_by', 'rules_confirmed_by', 'reviewed_by', 'sent_by'],
        'invoices': ['source', 'external_id', 'created_at', 'pay_url', 'terms_days'],
        'payments': ['source', 'external_id', 'note'],
        'letters': ['snapshot', 'body', 'status', 'template_key'],
        'debtors': ['country', 'notes'], 'case_events': ['created_by']}
SKIP = {'statements', 'correspondence_log'}  # rebuilt in SQL
ORDER = ['organizations', 'org_members', 'org_payment_details', 'org_terms_documents', 'org_charge_settings', 'debtors', 'debtor_contacts', 'contact_groups',
         'contact_group_members', 'terms_acceptances', 'terms_evidence', 'cases', 'invoices', 'payments', 'case_notes', 'case_events', 'letters', 'payment_plans',
         'recovery_matters', 'recovery_disputes', 'invoice_charge_decisions']
FILL = {  # columns set the same way for every row
 'created_by': "'%s'" % USER, 'decided_by': "'%s'" % USER, 'rules_confirmed_by': "'%s'" % USER, 'reviewed_by': "'%s'" % USER, 'sent_by': "'%s'" % USER}
def pack(name):
    rows = T[name]
    keys = []
    for r in rows:
        for k in r:
            if k not in keys: keys.append(k)
    cols = [c for c in keys if c not in DROP['*'] and c not in DROP.get(name, [])]
    if name == 'org_members': cols = ['user_id', 'role']
    if name in ('payments', 'case_events', 'case_notes', 'debtor_contacts', 'correspondence_log'): cols = [c for c in cols if c != 'id']
    if name == 'payments': cols = ['invoice_id', 'amount', 'paid_at', 'reference']
    data = [[tok(r.get(c)) for c in cols] for r in rows]
    if name == 'payments':
        num = {i['id']: i['invoice_number'] for i in T['invoices']}
        for r, row in zip(rows, data): row[3] = None if r['reference'] == num.get(r['invoice_id']) else r['reference']
    if name == 'invoices':
        k = cols.index('description')
        for row in data: row[k] = '#%d' % DESCS.index(row[k])
    return cols, data
out = os.path.join(HERE, 'out_sql'); os.makedirs(out, exist_ok=True)
for f in os.listdir(out): os.remove(os.path.join(out, f))
setup = r"""
-- Test organisation loader. Ids: '@n' -> 6d3f0c1e-0000-4000-8000-<n, 12 digits>.
create or replace function pg_temp.dj_id(v jsonb) returns jsonb language sql immutable as $f$
  select case when jsonb_typeof(v) = 'string' and left(v #>> '{}', 1) = '@'
              then to_jsonb('6d3f0c1e-0000-4000-8000-' || lpad(substr(v #>> '{}', 2), 12, '0'))
              when jsonb_typeof(v) = 'array' and v <> '[]'::jsonb and left(coalesce(v ->> 0, ''), 1) = '@'
              then (select jsonb_agg(pg_temp.dj_id(x)) from jsonb_array_elements(v) x)
              else v end $f$;
create or replace function pg_temp.dj_load(tbl text, cols text[], rows jsonb, extra jsonb) returns int language plpgsql as $f$
declare n int; rec jsonb; cl text;
begin
  rec := (select jsonb_agg(extra || (select jsonb_object_agg(cols[i], pg_temp.dj_id(r -> (i - 1))) from generate_subscripts(cols, 1) i))
          from jsonb_array_elements(rows) r);
  select string_agg(quote_ident(k), ',') into cl from (select distinct jsonb_object_keys(e) k from jsonb_array_elements(rec) e) s;
  execute format('insert into public.%I (%s) select %s from jsonb_populate_recordset(null::public.%I, $1)', tbl, cl, cl, tbl) using rec;
  get diagnostics n = row_count; return n;
end $f$;
"""
ORG = '6d3f0c1e-0000-4000-8000-%012d' % int(ORG_N[1:])
EXTRA = {'org_id': ORG}
def stmt(name):
    cols, data = pack(name)
    extra = dict(EXTRA)
    for c in ['created_by', 'decided_by', 'rules_confirmed_by', 'reviewed_by', 'sent_by']:
        if c in T[name][0] and T[name][0][c]: extra[c] = USER
    if name == 'org_members': extra['user_id'] = USER
    if name == 'organizations': extra = {}; cols, data = cols, data
    if name == 'invoices': extra['source'] = 'xero'
    if name == 'payments': extra['source'] = 'xero'
    if name == 'letters': extra.update({'status': 'sent'})
    if name == 'debtors': extra['country'] = 'Australia'; extra['notes'] = 'TEST DATA – made up.'
    out = []
    chunk = []
    def flush():
        if chunk: out.append(one(chunk))
    def one(rows):
        j = json.dumps(rows, separators=(',', ':'), ensure_ascii=False)
        return "select '%s' t, pg_temp.dj_load('%s', %s, $J$%s$J$::jsonb, $J$%s$J$::jsonb) n;\n" % (
            name, name, "array[%s]" % ','.join("'%s'" % c for c in cols), j, json.dumps(extra))
    size = 0
    for r in data:
        l = len(json.dumps(r, ensure_ascii=False))
        if size + l > 18000 and chunk: flush(); chunk = []; size = 0
        chunk.append(r); size += l
    flush()
    return out
    j = None
    return "select '%s' t, pg_temp.dj_load('%s', %s, $J$%s$J$::jsonb, $J$%s$J$::jsonb) n;\n" % (
        name, name, "array[%s]" % ','.join("'%s'" % c for c in cols), j, json.dumps(extra))
stmts = []
for name in ORDER: stmts += stmt(name)
parts = []
# Derived columns and rebuilt rows
parts.append(r"""
update public.invoices set external_id = 'test-xero-' || substr(invoice_number, 5), created_at = issued_date::timestamptz,
  terms_days = (due_date - issued_date) where org_id = '%(org)s';
update public.invoices set description = (%(descs)s)[substr(description, 2)::int + 1] where org_id = '%(org)s' and description like '#%%';
update public.payments p set external_id = 'test-pay-' || left(p.id::text, 8), case_id = i.case_id, method = 'bank_transfer', reference = coalesce(p.reference, i.invoice_number)
  from public.invoices i where i.id = p.invoice_id and p.org_id = '%(org)s';
-- Letter pages (the copy kept of each letter sent)
update public.letters l set template_key = 'builtin:' || l.type,
  body = 'We refer to your account with Northgate Plumbing & Gas. Our records show $' || to_char(l.amount_at_send, 'FM999,990.00') || ' is overdue.' || chr(10) || chr(10) || 'Please pay within 14 days of this letter, or contact us if you dispute any amount or need to discuss an arrangement.',
  snapshot = jsonb_build_object('ai', false, 'ref', 'LD-' || to_char(l.sent_at, 'YYMMDD') || '-' || upper(left(md5(l.id::text), 4)),
    'template_name', case l.type when 'reminder' then 'Overdue reminder' when 'first_demand' then 'First letter of demand' when 'final_demand' then 'Final letter of demand' else 'SA pre-action notice' end,
    'html', '<div class="ld" style="font-family:Arial,sans-serif;font-size:12.5px;line-height:1.6;color:#1b2433;background:#fff;padding:36px 42px"><div style="display:flex;justify-content:space-between"><b>Northgate Plumbing &amp; Gas (TEST)</b><span>'
      || to_char(l.sent_at, 'FMDD Mon YYYY') || '</span></div><p><b>' || replace(d.name, '&', '&amp;') || '</b><br>' || coalesce(d.email, '') || '</p><h3>' || replace(coalesce(l.subject, ''), '&', '&amp;') || '</h3><p>We refer to your account with Northgate Plumbing &amp; Gas. Our records show $'
      || to_char(l.amount_at_send, 'FM999,990.00') || ' is overdue.</p><p>Please pay within 14 days of this letter, or contact us if you dispute any amount or need to discuss an arrangement.</p><p>Northgate Plumbing &amp; Gas Accounts</p></div>')
  from public.cases c join public.debtors d on d.id = c.debtor_id where c.id = l.case_id and l.org_id = '%(org)s';
""" % {'org': ORG, 'descs': 'array[' + ','.join("'" + d.replace("'", "''") + "'" for d in DESCS) + ']'})
# Statements: one per month for customers with overdue invoices on the day (rebuilt from invoices and payments)
STM = []
for s in T['statements']:
    STM.append([tok(s['id']), tok(s['debtor_ids'][0]), s['generated_at'][:10], s['totals']['number'], 1 if any(i['interest'] for i in s['items']) else 0])
parts.append(r"""
with h as (select pg_temp.dj_id(to_jsonb(x->>0))#>>'{}' sid, pg_temp.dj_id(to_jsonb(x->>1))#>>'{}' did, (x->>2)::date sd, x->>3 num, (x->>4)::int acc
           from jsonb_array_elements($J$%(stm)s$J$::jsonb) x),
 it as (select h.sid, i.*, (h.sd - i.due_date) od, h.acc, h.sd from h join public.invoices i on i.debtor_id = h.did::uuid and i.issued_date < h.sd
        where not exists (select 1 from public.payments p where p.invoice_id = i.id and p.paid_at < h.sd)),
 s as (select h.*, d.name dname, d.email,
         (select jsonb_agg(jsonb_build_object('invoice_number', invoice_number, 'description', description, 'issued_date', issued_date, 'due_date', due_date, 'amount', amount, 'paid', 0, 'balance', amount,
            'status', case when od > 0 then 'Overdue' else 'Not yet due' end, 'days_overdue', greatest(od, 0), 'interest', case when acc = 1 and od > 0 then round(amount * 0.10 * od / 365, 2) else 0 end,
            'fees', 0, 'debtor_name', d.name, 'disputed', false, 'fully_paid', false, 'note', '') order by due_date) from it where it.sid = h.sid) items,
         (select sum(amount) from it where it.sid = h.sid) tot, (select sum(amount) from it where it.sid = h.sid and od > 0) odv, (select count(*) from it where it.sid = h.sid and od > 0) odc
       from h join public.debtors d on d.id = h.did::uuid)
insert into public.statements (id, org_id, title, recipient_name, debtor_ids, items, total_amount, late_count, late_value, generated_at, created_by, totals, status, sent_at, sent_via, sent_to, sent_by)
select sid::uuid, '%(org)s', 'Statement ' || num || ' — ' || dname, dname, array[did::uuid], items, tot, odc, odv, sd + time '09:00', '%(user)s',
  jsonb_build_object('number', num, 'balance', tot, 'overdue', odv, 'due', tot), 'sent', sd + time '09:30', 'email', email, '%(user)s'
from s where items is not null and odc > 0;
insert into public.correspondence_log (org_id, debtor_id, case_id, direction, channel, occurred_at, subject, summary, counts_as_contact, created_by)
select st.org_id, st.debtor_ids[1], c.id, 'out', 'email', st.sent_at, 'Statement ' || (st.totals->>'number'), 'Monthly statement emailed.', true, '%(user)s'
from public.statements st join public.cases c on c.debtor_id = st.debtor_ids[1] where st.org_id = '%(org)s';
select (select count(*) from public.invoices where org_id = '%(org)s') invoices, (select count(*) from public.statements where org_id = '%(org)s') statements,
       (select count(*) from public.letters where org_id = '%(org)s') letters;
""" % {'stm': json.dumps(STM, separators=(',', ':')), 'org': ORG, 'user': USER})
batches, cur = [], ''
for st in stmts:
    if len(cur) + len(st) > 24000 and cur: batches.append(cur); cur = ''
    cur += st
batches.append(cur); batches.append(''.join(parts))
for n, b in enumerate(batches, 1):
    open(os.path.join(out, '%02d.sql' % n), 'w').write(setup.strip() + '\n' + b)
open(os.path.join(out, 'all.sql'), 'w').write('begin;\n' + setup + ''.join(stmts) + ''.join(parts) + 'commit;\n')
print('org', ORG, 'batches', [len(open(os.path.join(out, '%02d.sql' % (n + 1))).read()) for n in range(len(batches))])
