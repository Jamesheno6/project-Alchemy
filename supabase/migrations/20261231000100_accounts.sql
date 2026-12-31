-- Dedicated Project Alchemy instance. Supabase Auth owns email and credentials.
-- Keep team invitations out of the public API and the published app.
create schema if not exists private;
create table private.team_registration (email text primary key);
revoke all on private.team_registration from public, anon, authenticated;

create table public.study_accounts (
  user_id uuid primary key references auth.users(id) on delete cascade,
  adult_confirmed boolean not null check (adult_confirmed),
  terms_version text not null,
  accepted_at timestamptz not null default now(),
  revision integer not null default 0,
  snapshot jsonb check (jsonb_typeof(snapshot) = 'object' and octet_length(snapshot::text) <= 4000000)
);
alter table public.study_accounts enable row level security;
revoke all on public.study_accounts from public, anon, authenticated;
grant select, update(snapshot) on public.study_accounts to authenticated;
create policy read_own_progress on public.study_accounts for select to authenticated
  using ((select auth.uid()) = user_id);
create policy save_own_progress on public.study_accounts for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

create function public.enrol_student() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.email is null or new.raw_user_meta_data->'adult_confirmed' is distinct from 'true'::jsonb
    or new.raw_user_meta_data->>'terms_version' is distinct from '2026-12-31' then
    raise exception 'Account eligibility and terms acknowledgement required';
  end if;
  if not exists (select 1 from private.team_registration where email = lower(new.email)) then
    raise exception 'Team registration only';
  end if;
  insert into public.study_accounts(user_id,adult_confirmed,terms_version)
  values (new.id,true,'2026-12-31');
  return new;
end;
$$;
revoke all on function public.enrol_student() from public, anon, authenticated;
create trigger alchemy_enrol after insert on auth.users for each row execute function public.enrol_student();

create function public.increment_study_revision() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.revision := old.revision + 1;
  return new;
end;
$$;
revoke all on function public.increment_study_revision() from public, anon, authenticated;
create trigger alchemy_revision before update on public.study_accounts
  for each row execute function public.increment_study_revision();

-- Only the signed-in account can request its own deletion.
create function public.delete_study_account() returns void
language sql security definer set search_path = '' as $$
  delete from auth.users where id = (select auth.uid());
$$;
revoke all on function public.delete_study_account() from public, anon;
grant execute on function public.delete_study_account() to authenticated;
