-- FocusRamp sync stores only the chosen plan and aggregate daily totals.
-- Apply in a dedicated Supabase project before enabling client config.
create table if not exists public.focusramp_records (
  user_id uuid not null references auth.users(id) on delete cascade,
  record_key text not null,
  payload jsonb not null,
  revision bigint not null default 1,
  updated_at timestamptz not null default now(),
  primary key (user_id, record_key),
  constraint focusramp_record_key check (
    record_key = 'plan' or record_key ~ '^source#(web|extension|android)#[a-f0-9]{32}$'
  ),
  constraint focusramp_payload_size check (octet_length(payload::text) <= 32768),
  constraint focusramp_revision_positive check (revision > 0)
);

alter table public.focusramp_records enable row level security;
revoke all on table public.focusramp_records from public, anon, authenticated;
grant select, insert, update, delete on table public.focusramp_records to authenticated;

create policy "Users can read own FocusRamp records"
  on public.focusramp_records for select to authenticated
  using ((select auth.uid()) = user_id);
create policy "Users can insert own FocusRamp records"
  on public.focusramp_records for insert to authenticated
  with check ((select auth.uid()) = user_id);
create policy "Users can update own FocusRamp records"
  on public.focusramp_records for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
create policy "Users can delete own FocusRamp records"
  on public.focusramp_records for delete to authenticated
  using ((select auth.uid()) = user_id);
