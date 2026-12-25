import { createBrowserClient } from "@supabase/ssr";
import type { Database } from "@/types/database";
import { fetchWithTimeout, getSupabasePublicEnv } from "./config";

/** Throws when accounts are off: ask `accountsEnabled` first. */
export function createClient() {
  const { key, url } = getSupabasePublicEnv();
  return createBrowserClient<Database>(url, key, {
    global: { fetch: fetchWithTimeout },
  });
}
