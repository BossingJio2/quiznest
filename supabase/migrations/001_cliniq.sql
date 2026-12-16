-- Run in the Supabase SQL editor. No public workspace access.
create table if not exists public.cliniq_workspaces (
 user_id uuid primary key references auth.users(id) on delete cascade,
 revision integer not null check (revision > 0),
 payload jsonb not null,
 updated_at timestamptz not null default now()
);
alter table public.cliniq_workspaces enable row level security;
revoke all on public.cliniq_workspaces from anon, authenticated;
grant select on public.cliniq_workspaces to authenticated;
drop policy if exists "own workspace read" on public.cliniq_workspaces;
create policy "own workspace read" on public.cliniq_workspaces for select to authenticated using ((select auth.uid())=user_id);
create or replace function public.cliniq_save_workspace(expected_revision integer,new_payload jsonb)
returns integer language plpgsql security definer set search_path = '' as $$
declare who uuid:=auth.uid(); next_revision integer;
begin
 if who is null then raise exception 'Authentication required'; end if;
 if new_payload is null or jsonb_typeof(new_payload)<>'object' or octet_length(new_payload::text)>8000000 then raise exception 'Invalid or oversized workspace'; end if;
 if expected_revision=0 then
  insert into public.cliniq_workspaces(user_id,revision,payload) values(who,1,new_payload)
  on conflict(user_id) do nothing returning revision into next_revision;
 else
  update public.cliniq_workspaces set revision=revision+1,payload=new_payload,updated_at=now()
  where user_id=who and revision=expected_revision returning revision into next_revision;
 end if;
 if next_revision is null then raise exception 'Cloud revision conflict: download the latest workspace first'; end if;
 return next_revision;
end; $$;
revoke all on function public.cliniq_save_workspace(integer,jsonb) from public,anon;
grant execute on function public.cliniq_save_workspace(integer,jsonb) to authenticated;
create table if not exists public.cliniq_tutor_usage (
 user_id uuid not null references auth.users(id) on delete cascade,
 usage_day date not null,
 requests integer not null,
 primary key(user_id,usage_day)
);
alter table public.cliniq_tutor_usage enable row level security;
revoke all on public.cliniq_tutor_usage from anon,authenticated;
create or replace function public.cliniq_reserve_tutor_request(who uuid)
returns boolean language plpgsql security definer set search_path = '' as $$
declare used integer;
begin
 insert into public.cliniq_tutor_usage(user_id,usage_day,requests)
 values(who,(now() at time zone 'UTC')::date,1)
 on conflict(user_id,usage_day) do update set requests=cliniq_tutor_usage.requests+1
 where cliniq_tutor_usage.requests<20 returning requests into used;
 return used is not null;
end; $$;
revoke all on function public.cliniq_reserve_tutor_request(uuid) from public,anon,authenticated;
grant execute on function public.cliniq_reserve_tutor_request(uuid) to service_role;
