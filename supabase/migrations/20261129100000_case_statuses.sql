-- Case statuses that follow the case journey (29 Nov 2026).
-- Existing values keep their keys; the app relabels them:
--   new -> "Overdue", letter_sent -> "Letter of demand sent", tribunal -> "Lodged with tribunal/court",
--   resolved -> "Paid in full". awaiting_response and escalated are retired (kept in the type for old rows).
alter type public.case_status add value if not exists 'reminder_sent' after 'new';
alter type public.case_status add value if not exists 'statement_sent' after 'reminder_sent';
alter type public.case_status add value if not exists 'final_demand_sent' after 'letter_sent';
alter type public.case_status add value if not exists 'promise_to_pay' after 'final_demand_sent';
alter type public.case_status add value if not exists 'disputed' after 'payment_plan';
alter type public.case_status add value if not exists 'on_hold' after 'disputed';
alter type public.case_status add value if not exists 'closed' after 'resolved';
