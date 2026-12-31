begin;
insert into private.team_registration (email) values ('study-a@example.invalid'), ('study-b@example.invalid');
do $$
begin
  begin
    insert into auth.users(id,email,raw_user_meta_data) values(gen_random_uuid(),'study-a@example.invalid','{}');
    raise exception 'missing confirmation accepted';
  exception when raise_exception then
    if sqlerrm <> 'Account eligibility and terms acknowledgement required' then raise; end if;
  end;
  begin
    insert into auth.users(id,email,raw_user_meta_data) values(gen_random_uuid(),'other@example.invalid','{"adult_confirmed":true,"terms_version":"2026-12-31"}');
    raise exception 'uninvited account accepted';
  exception when raise_exception then
    if sqlerrm <> 'Team registration only' then raise; end if;
  end;
end $$;
insert into auth.users(id,email,raw_user_meta_data) values
('00000000-0000-4000-8000-0000000000ab','study-a@example.invalid','{"adult_confirmed":true,"terms_version":"2026-12-31"}'),
('00000000-0000-4000-8000-0000000000cd','study-b@example.invalid','{"adult_confirmed":true,"terms_version":"2026-12-31"}');
set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-4000-8000-0000000000ab';
do $$
begin
  if (select count(*) from public.study_accounts) <> 1 then raise exception 'read isolation'; end if;
  update public.study_accounts set snapshot='{}' where revision=0;
  if (select revision from public.study_accounts) <> 1 then raise exception 'revision'; end if;
  update public.study_accounts set snapshot='{}' where revision=0;
  if found then raise exception 'stale write'; end if;
  perform public.delete_study_account();
  if exists (select from public.study_accounts) then raise exception 'delete'; end if;
end $$;
reset role;
do $$ begin
 if not exists(select from public.study_accounts where user_id='00000000-0000-4000-8000-0000000000cd' and revision=0) then raise exception 'cross-account write'; end if;
end $$;
select 'passed' as isolation_checks;
rollback;
