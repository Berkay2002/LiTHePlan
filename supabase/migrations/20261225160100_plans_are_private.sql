-- Step 2. ONLY after the redesigned site is live: the old one reads shared plans straight from the table.
-- Tested against the schema of 2026-12-25, with step 1, in a local Postgres. Not applied anywhere by its author.
begin;
set local lock_timeout = '5s';

-- Until now anyone could list every saved plan. Shared links go on working through get_shared_plan.
drop policy "Users can read own and public profiles" on public.academic_profiles;
create policy "Users can read their own plans" on public.academic_profiles
  for select to authenticated using ((select auth.uid()) = user_id);
revoke all on public.academic_profiles from anon, authenticated;
grant select, insert, update, delete on public.academic_profiles to authenticated;

-- New plans are private. The plans that exist keep what they have, so their links still open.
alter table public.academic_profiles alter column is_public set default false;
-- A row without a value has never been readable by others. The trigger would call this a change by the student.
alter table public.academic_profiles disable trigger update_academic_profiles_updated_at;
update public.academic_profiles set is_public = false where is_public is null;
alter table public.academic_profiles enable trigger update_academic_profiles_updated_at;
alter table public.academic_profiles alter column is_public set not null;

-- One account can't fill the database. The largest plan the site can make is about a third of this.
alter table public.academic_profiles
  add constraint plan_size check (octet_length(profile_data::text) <= 262144 and char_length(name) <= 100) not valid;

-- One plan per account from now on. The two owners who have several keep them all, and can go on changing them.
-- It runs with the student's own rights, so that it can't tell anyone whether somebody else has a plan.
create function public.allow_one_plan()
returns trigger language plpgsql security invoker set search_path = ''
as $$
begin
  perform pg_advisory_xact_lock(hashtext(new.user_id::text));
  if exists (select 1 from public.academic_profiles where user_id = new.user_id) then
    raise exception 'This account already has a plan' using errcode = '23505';
  end if;
  return new;
end;
$$;
revoke execute on function public.allow_one_plan() from public, anon, authenticated;
create trigger allow_one_plan before insert on public.academic_profiles
  for each row execute function public.allow_one_plan();

-- The site no longer listens to changes.
alter publication supabase_realtime drop table public.academic_profiles, public.courses;

commit;
