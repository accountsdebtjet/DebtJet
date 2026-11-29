-- Acceptance evidence from an email (29 Nov 2026).
-- The user drops the email file (.eml) into DebtJet. Their browser reads only the date, sender and
-- subject and pulls out the signed attachment; the email text is never sent or stored (hard rule 5).
-- DebtJet AI (review-evidence) then checks the attached document: signed, by whom, when, right terms
-- and customer. Its result is written by the server only.
alter table public.terms_evidence
  add column if not exists email_date timestamptz,
  add column if not exists email_from text check (email_from is null or char_length(email_from) <= 320),
  add column if not exists email_subject text check (email_subject is null or char_length(email_subject) <= 500),
  add column if not exists ai_check jsonb,
  add column if not exists ai_model text,
  add column if not exists ai_checked_at timestamptz;

create or replace function app_private.guard_terms_evidence()
returns trigger language plpgsql security definer set search_path to 'public' as $function$
begin
  if not app_private.is_server() then
    if new.grade = 'verified' or new.source in ('xero', 'quickbooks', 'servicem8', 'esign') then
      raise exception 'Verified evidence can only come from a connected app.';
    end if;
    if not exists (select 1 from public.terms_acceptances a where a.id = new.acceptance_id and a.org_id = new.org_id) then
      raise exception 'Evidence must belong to an acceptance record in the same organisation.';
    end if;
    -- DebtJet AI's check is written by the server only.
    if tg_op = 'INSERT' then
      new.ai_check := null; new.ai_model := null; new.ai_checked_at := null;
    else
      new.ai_check := old.ai_check; new.ai_model := old.ai_model; new.ai_checked_at := old.ai_checked_at;
    end if;
  end if;
  return new;
end $function$;
