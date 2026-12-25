import type { AccountUser } from "@/lib/account-sync";

/*
 * @supabase/ssr keeps the session in cookies: "base64-" and base64url, cut in pieces when it is long.
 * Reading it here tells who is signed in without loading Supabase and without a network. It is for the page only:
 * the database checks the session itself on every request.
 */
const SESSION_COOKIE = /^sb-[^=]+-auth-token(?:\.(\d+))?$/;

const decode = (value: string): string => {
  if (!value.startsWith("base64-")) {
    return value;
  }
  const base64 = value.slice(7).replaceAll("-", "+").replaceAll("_", "/");
  const bytes = Uint8Array.from(atob(base64), (sign) => sign.charCodeAt(0));
  return new TextDecoder().decode(bytes);
};

const readCookies = (cookies: string) =>
  cookies.split("; ").flatMap((cookie) => {
    const [name = "", ...value] = cookie.split("=");
    const match = SESSION_COOKIE.exec(name);
    return match
      ? [{ name, piece: Number(match[1] ?? 0), value: value.join("=") }]
      : [];
  });

export function readSessionUser(cookies: string): AccountUser | null {
  const pieces = readCookies(cookies).sort((a, b) => a.piece - b.piece);
  if (pieces.length === 0) {
    return null;
  }
  try {
    const text = pieces.map(({ value }) => decodeURIComponent(value)).join("");
    const { user } = JSON.parse(decode(text));
    return typeof user?.id === "string"
      ? { email: user.email, id: user.id }
      : null;
  } catch {
    return null;
  }
}

/** Signs this browser out without asking the server. For when it doesn't answer. */
export function forgetSession() {
  for (const { name } of readCookies(document.cookie)) {
    // biome-ignore lint/suspicious/noDocumentCookie: the cookie store isn't in every browser yet
    document.cookie = `${name}=; Path=/; Max-Age=0; SameSite=Lax`;
  }
}
