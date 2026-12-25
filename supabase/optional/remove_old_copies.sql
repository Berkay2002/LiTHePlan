-- Step 3, when Berkay agrees. Can't be undone: take a dump first.
-- The copies of 2025-10-31 hold 7 people's e-mail addresses and 76 plans, and deleting an account doesn't reach them.
-- The privacy page says that deleting an account removes everything, so run this before the page is published.
-- It stands outside supabase/migrations so that `supabase db push` never runs it by itself.
begin;
set local lock_timeout = '5s';

drop schema archive cascade;

-- Nothing calls these. The first read an e-mail address from a user name, which is no longer a way to sign in.
drop function public.get_email_from_username(text);
drop function public.get_profile_stats(uuid);
drop function public.cleanup_old_profiles(integer);
drop function public.import_course_data(jsonb);

commit;
