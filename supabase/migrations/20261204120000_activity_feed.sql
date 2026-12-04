-- One activity feed for the whole app (4 Dec 2026).
-- A view, not a table: it reads the existing tables live, so nothing is copied or can drift.
-- security_invoker = true means each underlying table's row-level security still applies to the reader.
-- Columns are the same for every row; anything kind-specific goes in `meta`. The app builds the wording.
--   source: where it happened   debtjet | portal | xero | quickbooks | gmail | outlook | manual | csv
--   channel: how                system | portal | payment | email | phone | message | letter | meeting | document | note | statement | invoice | terms | other
create or replace view public.activity_feed with (security_invoker = true) as
-- DebtJet events on cases (status changes, payments recorded by hand, recovery steps, portal views)
select 'evt:' || e.id::text as id, e.org_id, c.debtor_id, e.case_id, null::uuid as invoice_id,
  coalesce(e.occurred_at, e.created_at) as occurred_at,
  case when e.event_type like 'portal%' then 'portal' else 'debtjet' end as source,
  case when e.event_type like 'portal%' then 'portal' when e.event_type like 'payment%' then 'payment' else 'system' end as channel,
  e.event_type as kind, null::text as direction, e.title, e.body as quote, e.created_by as actor,
  'case_events'::text as ref_table, e.id as ref_id, false as counts_as_contact, '{}'::jsonb as meta
from public.case_events e join public.cases c on c.id = e.case_id
where e.event_type not in ('note_added', 'letter_sent')

union all
-- Notes: reviewed email summaries (Gmail / Outlook) and notes logged by hand (any channel)
select 'note:' || n.id::text, n.org_id, coalesce(n.debtor_id, c.debtor_id), n.case_id, n.invoice_id, n.occurred_at,
  case when n.source in ('gmail', 'outlook') then n.source when n.source = 'chrome_extension' then 'gmail' else 'manual' end,
  coalesce(n.channel, case when n.source = 'manual' then 'note' else 'email' end),
  'note', coalesce(n.direction, case when n.source = 'manual' then null else 'in' end),
  null::text, n.summary, n.created_by, 'case_notes', n.id,
  false,
  jsonb_strip_nulls(jsonb_build_object('category', n.category, 'person', n.contact_person, 'email_from', n.email_from, 'email_subject', n.email_subject,
    'file_name', n.file_name, 'file_path', n.file_path, 'file_size', n.file_size, 'promised_date', n.promised_date, 'promised_amount', n.promised_amount,
    'dispute_reason', n.dispute_reason, 'key_points', case when cardinality(n.key_points) > 0 then to_jsonb(n.key_points) end, 'ai_model', n.ai_model,
    'note_source', n.source, 'updated_at', n.updated_at))
from public.case_notes n left join public.cases c on c.id = n.case_id

union all
-- Contact logged from the Account Statements / Letters history panel
select 'log:' || l.id::text, l.org_id, l.debtor_id, l.case_id, l.invoice_id, l.occurred_at, 'manual',
  case l.channel when 'sms' then 'message' else l.channel end, 'log', l.direction, l.subject, l.summary, l.created_by,
  'correspondence_log', l.id, coalesce(l.counts_as_contact, false), '{}'::jsonb
from public.correspondence_log l

union all
-- Letters recorded as sent
select 'ltr:' || t.id::text, t.org_id, c.debtor_id, t.case_id, null::uuid, coalesce(t.sent_at, t.created_at), 'debtjet', 'letter', 'letter_sent', 'out',
  null::text, t.subject, t.created_by, 'letters', t.id, true,
  jsonb_strip_nulls(jsonb_build_object('type', t.type, 'send_via', t.send_via, 'amount', t.amount_at_send, 'interest', t.interest_at_send))
from public.letters t join public.cases c on c.id = t.case_id
where t.status = 'sent'

union all
-- Account statements: prepared, and sent (one row per customer on the statement)
select 'stp:' || s.id::text || ':' || d.debtor_id::text, s.org_id, d.debtor_id, null::uuid, null::uuid, coalesce(s.generated_at, s.created_at), 'debtjet', 'statement',
  'statement_prepared', null, null::text, null::text, s.created_by, 'statements', s.id, false,
  jsonb_strip_nulls(jsonb_build_object('number', s.totals ->> 'number', 'recipient', s.recipient_name, 'amount', s.total_amount))
from public.statements s cross join lateral unnest(coalesce(s.debtor_ids, '{}'::uuid[])) as d(debtor_id)
union all
select 'sts:' || s.id::text || ':' || d.debtor_id::text, s.org_id, d.debtor_id, null::uuid, null::uuid, s.sent_at, 'debtjet', 'statement',
  'statement_sent', 'out', null::text, null::text, coalesce(s.sent_by, s.created_by), 'statements', s.id, true,
  jsonb_strip_nulls(jsonb_build_object('number', s.totals ->> 'number', 'recipient', s.recipient_name, 'amount', s.total_amount, 'sent_via', s.sent_via, 'sent_to', s.sent_to))
from public.statements s cross join lateral unnest(coalesce(s.debtor_ids, '{}'::uuid[])) as d(debtor_id)
where s.status = 'sent' and s.sent_at is not null

union all
-- Payments and credits from the accounting app (payments recorded by hand show as DebtJet events)
select 'pay:' || p.id::text, p.org_id, i.debtor_id, p.case_id, p.invoice_id, p.paid_at::timestamptz, p.source, 'payment',
  'payment:' || coalesce(p.method, 'payment'), 'in', null::text, null::text, p.created_by, 'payments', p.id, false,
  jsonb_strip_nulls(jsonb_build_object('amount', p.amount, 'invoice', i.invoice_number, 'reference', p.reference))
from public.payments p join public.invoices i on i.id = p.invoice_id
where p.source in ('xero', 'quickbooks')

union all
-- Invoices issued (from the accounting app, a CSV import, or added by hand)
select 'inv:' || i.id::text, i.org_id, i.debtor_id, i.case_id, i.id, coalesce(i.issued_date::timestamptz, i.created_at),
  case when i.source in ('xero', 'quickbooks', 'csv') then i.source else 'debtjet' end, 'invoice', 'invoice_issued', 'out',
  null::text, i.description, null::uuid, 'invoices', i.id, false,
  jsonb_strip_nulls(jsonb_build_object('invoice', i.invoice_number, 'amount', i.amount, 'due', i.due_date, 'status', i.status))
from public.invoices i

union all
-- Interest and fee decisions
select 'chg:' || d.invoice_id::text, d.org_id, i.debtor_id, i.case_id, d.invoice_id, d.decided_at, 'debtjet', 'system',
  'charge_' || d.decision, null, null::text, d.reason, d.decided_by, 'invoice_charge_decisions', d.invoice_id, false,
  jsonb_strip_nulls(jsonb_build_object('invoice', i.invoice_number))
from public.invoice_charge_decisions d join public.invoices i on i.id = d.invoice_id

union all
-- Terms accepted (per customer)
select 'trm:' || a.id::text, a.org_id, a.debtor_id, null::uuid, null::uuid, a.accepted_on::timestamptz, 'debtjet', 'terms',
  'terms_accepted', 'in', null::text, a.note, a.created_by, 'terms_acceptances', a.id, false,
  jsonb_strip_nulls(jsonb_build_object('terms', o.title, 'how', a.accepted_how, 'grade', a.evidence_grade))
from public.terms_acceptances a join public.org_terms_documents o on o.id = a.document_id
where a.debtor_id is not null;

revoke all on public.activity_feed from anon;
grant select on public.activity_feed to authenticated;
