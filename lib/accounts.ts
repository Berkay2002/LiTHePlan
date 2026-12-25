/**
 * Accounts are offered when Supabase is set up. `NEXT_PUBLIC_ACCOUNTS_ENABLED=false` turns them off without
 * touching the other settings, for a time when the database is paused.
 */
export const accountsEnabled =
  process.env.NEXT_PUBLIC_ACCOUNTS_ENABLED !== "false" &&
  Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL) &&
  Boolean(process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY);
