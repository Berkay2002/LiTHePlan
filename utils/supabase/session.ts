import { type CookieMethodsServer, createServerClient } from "@supabase/ssr";
import { type NextRequest, NextResponse } from "next/server";
import { accountsEnabled } from "@/lib/accounts";
import { getSupabasePublicEnv } from "./config";

// Renewing a session retries for up to half a minute when Supabase is silent; the page must not wait for that
const SESSION_TIMEOUT_MS = 4000;

type SetAllCookies = NonNullable<CookieMethodsServer["setAll"]>;
type CookiesToSet = Parameters<SetAllCookies>[0];
type ResponseHeaders = Record<string, string>;

export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({
    request,
  });
  if (!accountsEnabled) {
    return supabaseResponse;
  }

  const { key, url } = getSupabasePublicEnv();

  const cookies: CookieMethodsServer = {
    getAll() {
      return request.cookies.getAll();
    },
    setAll(cookiesToSet: CookiesToSet, headers?: ResponseHeaders) {
      for (const { name, value } of cookiesToSet) {
        request.cookies.set(name, value);
      }
      supabaseResponse = NextResponse.next({
        request,
      });
      for (const { name, value, options } of cookiesToSet) {
        supabaseResponse.cookies.set(name, value, options);
      }

      let hasCacheControlHeader = false;
      for (const [headerName, headerValue] of Object.entries(headers ?? {})) {
        if (headerName.toLowerCase() === "cache-control") {
          hasCacheControlHeader = true;
        }
        supabaseResponse.headers.set(headerName, headerValue);
      }
      if (!hasCacheControlHeader) {
        supabaseResponse.headers.set("Cache-Control", "private, no-store");
      }
    },
  };

  const supabase = createServerClient(url, key, {
    cookies,
  });

  // refreshing the auth token
  await Promise.race([
    supabase.auth.getUser(),
    new Promise((resolve) => setTimeout(resolve, SESSION_TIMEOUT_MS)),
  ]);

  return supabaseResponse;
}
