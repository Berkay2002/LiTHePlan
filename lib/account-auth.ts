import { forgetSession } from "@/lib/account-session";
import { describeAuthError, SIGN_IN_UNAVAILABLE } from "@/lib/accounts";
import {
  getAccountSync,
  getClient,
  signOutIfGone,
} from "@/lib/browser-account";
import { fetchWithTimeout } from "@/utils/supabase/config";

/** Null when it worked, otherwise a sentence for the visitor. */
type Fault = string | null;
type Client = Awaited<ReturnType<typeof getClient>>;

const attempt = async (
  work: (auth: Client["auth"]) => Promise<{
    error: { code?: string; name?: string; status?: number } | null;
  }>
): Promise<Fault> => {
  try {
    const { error } = await work((await getClient()).auth);
    return error && describeAuthError(error);
  } catch {
    return SIGN_IN_UNAVAILABLE;
  }
};

const CALLBACK = "/api/auth/callback";

export const signIn = (email: string, password: string): Promise<Fault> =>
  attempt((auth) => auth.signInWithPassword({ email, password }));

export async function signInWithGoogle(): Promise<Fault> {
  try {
    // The visitor is sent away to Supabase. Ask first that it answers, so that nobody ends on a browser's error page
    await fetchWithTimeout(process.env.NEXT_PUBLIC_SUPABASE_URL ?? "", {
      mode: "no-cors",
    });
  } catch {
    return SIGN_IN_UNAVAILABLE;
  }
  return attempt((auth) =>
    auth.signInWithOAuth({
      options: { redirectTo: `${window.location.origin}${CALLBACK}` },
      provider: "google",
    })
  );
}

/** Makes the account. `mailed` when the address has to be confirmed first. */
export async function signUp(
  email: string,
  password: string
): Promise<{ fault: Fault; mailed: boolean }> {
  let mailed = false;
  const fault = await attempt(async (auth) => {
    const { data, error } = await auth.signUp({
      email,
      options: { emailRedirectTo: `${window.location.origin}${CALLBACK}` },
      password,
    });
    mailed = !(error || data.session);
    return { error };
  });
  return { fault, mailed };
}

/** The answer is the same whether the address has an account or not. */
export const mailNewPasswordLink = (email: string): Promise<Fault> =>
  attempt((auth) =>
    auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/new-password`,
    })
  );

/** Opens a link from a mail. Only on a press: scanners that open every link in a mail would use it up. */
export const openMailLink = (
  tokenHash: string,
  type: "email" | "recovery"
): Promise<Fault> =>
  attempt((auth) => auth.verifyOtp({ token_hash: tokenHash, type }));

/** True when somebody is signed in, also through the link that brought them to this page. */
export async function hasSession(): Promise<boolean> {
  try {
    const { data } = await (await getClient()).auth.getSession();
    return data.session !== null;
  } catch {
    return false;
  }
}

/** Sets the password, and signs out every other device. */
export const setNewPassword = (password: string): Promise<Fault> =>
  attempt(async (auth) => {
    const { error } = await auth.updateUser({ password });
    if (!error) {
      await auth.signOut({ scope: "others" });
    }
    return { error };
  });

/** Deletes the account and everything saved in it. The plan in this browser stays. */
export async function deleteAccount(): Promise<Fault> {
  try {
    // Renews the session if it has run out, so that the server can see who asks
    await hasSession();
    const response = await fetch("/api/account", { method: "DELETE" });
    if (!response.ok) {
      return response.status === 401
        ? "Sign in again first, then delete the account."
        : "The account couldn’t be deleted right now. Nothing has been removed. Try again later.";
    }
  } catch {
    // The account can be gone all the same
    if (!(await signOutIfGone().catch(() => false))) {
      return "No answer came, so it isn’t certain that the account is gone. Reload the page to see.";
    }
  }
  forgetSession();
  getAccountSync().leave({ forget: false });
  return null;
}
