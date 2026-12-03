-- Atomic per-account quota. Never accepts a caller-provided user ID.
create table if not exists public.focusramp_ai_quota (
 user_id uuid primary key references auth.users(id) on delete cascade,
 quota_day date not null,
 attempts integer not null default 0 check (attempts >= 0),
 last_attempt timestamptz
);
alter table public.focusramp_ai_quota enable row level security;
revoke all on public.focusramp_ai_quota from public, anon, authenticated;
create or replace function public.consume_focusramp_ai_quota()
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
 uid uuid := auth.uid();
 stamp timestamptz := clock_timestamp();
 today_utc date := (stamp at time zone 'UTC')::date;
 row_state public.focusramp_ai_quota%rowtype;
 wait_seconds integer;
begin
 if uid is null then raise exception 'Authentication required' using errcode = '28000'; end if;
 insert into public.focusramp_ai_quota(user_id,quota_day,attempts) values(uid,today_utc,0) on conflict(user_id) do nothing;
 select * into row_state from public.focusramp_ai_quota where user_id=uid for update;
 if row_state.quota_day <> today_utc then row_state.attempts := 0; end if;
 if row_state.attempts >= 3 then
  wait_seconds := greatest(1,ceil(extract(epoch from (((today_utc+1)::timestamp at time zone 'UTC')-stamp)))::integer);
  return jsonb_build_object('allowed',false,'retry_after',wait_seconds,'remaining',0);
 end if;
 if row_state.last_attempt is not null and stamp-row_state.last_attempt < interval '60 seconds' then
  wait_seconds := greatest(1,ceil(60-extract(epoch from (stamp-row_state.last_attempt)))::integer);
  return jsonb_build_object('allowed',false,'retry_after',wait_seconds,'remaining',3-row_state.attempts);
 end if;
 update public.focusramp_ai_quota set quota_day=today_utc,attempts=row_state.attempts+1,last_attempt=stamp where user_id=uid;
 return jsonb_build_object('allowed',true,'retry_after',0,'remaining',2-row_state.attempts);
end $$;
revoke all on function public.consume_focusramp_ai_quota() from public, anon;
grant execute on function public.consume_focusramp_ai_quota() to authenticated;
