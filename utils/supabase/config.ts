import { accountsEnabled } from "@/lib/accounts";

const REQUEST_TIMEOUT_MS = 8000;

/**
 * A database that doesn't answer becomes an error, never an endless wait. It is a plain abort and not
 * AbortSignal.timeout(), because supabase-js tries again three times after a timeout but not after an abort.
 */
export const fetchWithTimeout: typeof fetch = (input, init) => {
  if (init?.signal) {
    return fetch(input, init);
  }
  const controller = new AbortController();
  setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  return fetch(input, { ...init, signal: controller.signal });
};

interface SupabasePublicEnv {
  key: string;
  url: string;
}

function requireEnv(value: string | undefined, name: string): string {
  if (!value) {
    throw new Error(`Missing Supabase environment variable: ${name}`);
  }

  return value;
}

export function getSupabasePublicEnv(): SupabasePublicEnv {
  if (!accountsEnabled) {
    throw new Error("Accounts are turned off");
  }

  const url = requireEnv(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    "NEXT_PUBLIC_SUPABASE_URL"
  );
  const key =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ??
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  return {
    key: requireEnv(
      key,
      "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY or NEXT_PUBLIC_SUPABASE_ANON_KEY"
    ),
    url,
  };
}
