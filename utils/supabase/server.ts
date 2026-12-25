import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { fetchWithTimeout, getSupabasePublicEnv } from "./config";

/** For route handlers only: they can renew the session cookie. No page reads the session on the server. */
export async function createClient() {
  const cookieStore = await cookies();
  const { key, url } = getSupabasePublicEnv();

  return createServerClient(url, key, {
    global: { fetch: fetchWithTimeout },
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        for (const { name, value, options } of cookiesToSet) {
          cookieStore.set(name, value, options);
        }
      },
    },
  });
}
