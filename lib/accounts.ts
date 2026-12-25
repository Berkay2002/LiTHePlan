/**
 * Accounts are offered when Supabase is set up. `NEXT_PUBLIC_ACCOUNTS_ENABLED=false` turns them off without
 * touching the other settings, for a time when the database is paused.
 */
export const accountsEnabled =
  process.env.NEXT_PUBLIC_ACCOUNTS_ENABLED !== "false" &&
  Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL) &&
  Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ??
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  );

export const SIGN_IN_UNAVAILABLE =
  "Signing in isn't available right now. You can keep planning without an account: your plan is saved in this browser.";

/** What a failed sign-up means to the visitor: the reason, or that nobody answered. */
export const describeAuthError = (error: {
  message: string;
  status?: number;
}) =>
  error.status && error.status < 500 ? error.message : SIGN_IN_UNAVAILABLE;
