"use client";

import { createBrowserClient } from "@supabase/ssr";
import { accountsEnabled } from "@/lib/accounts";
import { fetchWithTimeout, getSupabasePublicEnv } from "./config";

export function createClient() {
  if (!accountsEnabled) {
    // A client without a session or a network: everyone is a guest, and no component has to ask first
    return createBrowserClient("http://accounts.invalid", "off", {
      global: { fetch: () => Promise.reject(new Error("Accounts are off")) },
    });
  }

  const { key, url } = getSupabasePublicEnv();

  return createBrowserClient(url, key, { global: { fetch: fetchWithTimeout } });
}
