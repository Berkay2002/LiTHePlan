-- Step 1. Safe at any time, also while the old site is running: nothing it uses is taken away.
-- Tested against the schema of 2026-12-25 in a local Postgres. Not applied anywhere by the agent that wrote it.
begin;
set local lock_timeout = '5s';

-- An old link /profile/<id> opens one plan, for whoever has the link. Once step 2 has closed the table, this is the
-- only way in from outside. Some old links hold the user's id instead of the plan's: they open the newest public plan.
create function public.get_shared_plan(plan_id uuid)
returns table (name text, profile_data jsonb, updated_at timestamptz)
language sql stable security definer set search_path = ''
as $$
  select p.name, p.profile_data, p.updated_at
  from public.academic_profiles p
  where (p.id = plan_id or p.user_id = plan_id) and p.is_public
  order by (p.id = plan_id) desc, p.created_at desc
  limit 1;
$$;
revoke execute on function public.get_shared_plan(uuid) from public;
grant execute on function public.get_shared_plan(uuid) to anon, authenticated;

-- The site has never used this bucket, and anyone can fill it.
drop policy "Anyone can upload an avatar." on storage.objects;
drop policy "Avatar images are publicly accessible." on storage.objects;
drop policy "Users can update their own avatar." on storage.objects;
drop policy "Users can delete their own avatar." on storage.objects;

-- Only the sign-up trigger writes here. An account that can write its own e-mail address can find out which addresses
-- are registered, and can keep somebody else's from ever signing up.
drop policy "Users can insert their own profile." on public.profiles;
drop policy "Users can update own profile." on public.profiles;
revoke all on public.profiles from anon, authenticated;
grant select on public.profiles to authenticated;

-- Sign-up no longer fails for a name shorter than 3 characters, as in ab@example.com.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare
  wanted text := left(coalesce(
    nullif(btrim(new.raw_user_meta_data->>'username'), ''), split_part(new.email, '@', 1)), 50);
begin
  if char_length(wanted) < 3 or exists (select 1 from public.profiles where username = wanted) then
    wanted := wanted || '_' || substr(new.id::text, 1, 8);
  end if;
  insert into public.profiles (id, email, username, avatar_url)
  values (new.id, new.email, wanted, new.raw_user_meta_data->>'avatar_url');
  return new;
end;
$$;
revoke execute on function public.handle_new_user(), public.update_updated_at_column()
  from public, anon, authenticated;

commit;
