-- Case detail rework (29 Nov 2026)
-- 1. Payments logged by hand get a reference and a note, and can be removed (by any org member)
--    if entered wrongly. Xero payments stay locked by guard_synced_payments.
alter table public.payments
  add column if not exists reference text check (reference is null or char_length(reference) <= 100),
  add column if not exists note text check (note is null or char_length(note) <= 500);

drop policy if exists "org members can delete manual payments" on public.payments;
create policy "org members can delete manual payments" on public.payments
  for delete using (app_private.is_org_member(org_id) and coalesce(source, 'manual') <> 'xero');

-- 2. Notes logged by hand: how it came in, which way, who, and an optional file.
alter table public.case_notes
  add column if not exists channel text check (channel is null or channel in ('phone','email','message','letter','in_person','meeting','document','other')),
  add column if not exists direction text check (direction is null or direction in ('in','out')),
  add column if not exists contact_person text check (contact_person is null or char_length(contact_person) <= 200),
  add column if not exists file_path text check (file_path is null or char_length(file_path) <= 500),
  add column if not exists file_name text check (file_name is null or char_length(file_name) <= 255),
  add column if not exists file_mime text check (file_mime is null or char_length(file_mime) <= 120),
  add column if not exists file_size integer check (file_size is null or file_size <= 10485760),
  add column if not exists updated_at timestamptz;

alter table public.case_notes drop constraint if exists case_notes_summary_check;
alter table public.case_notes add constraint case_notes_summary_check check (length(summary) <= 5000);

-- 3. Private bucket for files attached to notes. Path: <org_id>/<case_id>/<random>-<file name>
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('case-files', 'case-files', false, 10485760, array[
  'application/pdf','image/png','image/jpeg','image/webp','image/heic','text/plain','text/csv','message/rfc822',
  'application/vnd.ms-outlook',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/msword','application/vnd.ms-excel'])
on conflict (id) do nothing;

drop policy if exists "members read case files" on storage.objects;
create policy "members read case files" on storage.objects for select
  using (bucket_id = 'case-files' and app_private.is_org_member(((storage.foldername(name))[1])::uuid));
drop policy if exists "members upload case files" on storage.objects;
create policy "members upload case files" on storage.objects for insert
  with check (bucket_id = 'case-files' and app_private.is_org_member(((storage.foldername(name))[1])::uuid));
drop policy if exists "members delete case files" on storage.objects;
create policy "members delete case files" on storage.objects for delete
  using (bucket_id = 'case-files' and app_private.is_org_member(((storage.foldername(name))[1])::uuid));
