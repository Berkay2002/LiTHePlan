-- Applied to the live database on 2026-12-25, after a backup. The site has never used this bucket, and anyone could fill it.
set local lock_timeout = '5s';
drop policy "Anyone can upload an avatar." on storage.objects;
drop policy "Users can update their own avatar." on storage.objects;
