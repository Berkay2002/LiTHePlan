import { createAccountCloud } from "@/lib/account-cloud";
import { forgetSession, readSessionUser } from "@/lib/account-session";
import {
  type AccountSync,
  createAccountSync,
  LINK_KEY,
} from "@/lib/account-sync";
import { accountsEnabled } from "@/lib/accounts";
import { getBrowserStore, getDemoPlan } from "@/lib/browser-plan-store";
import type { createClient } from "@/utils/supabase/client";

type Client = ReturnType<typeof createClient>;

let sync: AccountSync | undefined;
let client: Promise<Client> | undefined;

/** Supabase is only loaded by those who are signed in or about to be: a guest's page never asks it anything. */
export const getClient = (): Promise<Client> => {
  client ??= import("@/utils/supabase/client").then((module) => {
    const created = module.createClient();
    created.auth.onAuthStateChange((event, session) => {
      if (getDemoPlan()) {
        // The sample plan is nobody's. Whoever signs in from here goes on in a tab that shows their own
        if (event === "SIGNED_IN") {
          window.location.replace("/profile/edit");
        }
        return;
      }
      if (session) {
        getAccountSync().setUser({
          email: session.user.email,
          id: session.user.id,
        });
      } else if (event === "SIGNED_OUT") {
        getAccountSync().setUser(null);
      }
      // No session at the start while the cookie is still there: Supabase doesn't answer. That is no sign-out
    });
    return created;
  });
  // A page that lost its network while loading the code can try again
  client.catch(() => {
    client = undefined;
  });
  return client;
};

/**
 * Asks Supabase whether the account still exists, and signs this browser out if it doesn't. A session goes on for up to
 * an hour after the account was deleted, on another device or here while the answer got lost.
 */
export async function signOutIfGone(): Promise<boolean> {
  const { error } = await (await getClient()).auth.getUser();
  const isGone =
    error?.code === "user_not_found" ||
    error?.name === "AuthSessionMissingError";
  if (isGone) {
    forgetSession();
    getAccountSync().setUser(null);
  }
  return isGone;
}

const cloud = createAccountCloud(async (userId) => {
  const current = await getClient();
  const { data, error } = await current.auth.getSession();
  if (error || !data.session) {
    throw error ?? new Error("No session");
  }
  const id = userId ?? getAccountSync().getState().user?.id;
  // Another tab can have signed somebody else in, or out
  if (
    data.session.user.id !== id ||
    readSessionUser(document.cookie)?.id !== id
  ) {
    throw new Error("Another account is signed in");
  }
  return current;
}, signOutIfGone);

export const getAccountSync = (): AccountSync => {
  sync ??= createAccountSync({
    cloud,
    getStorage: () => window.localStorage,
    isSignedIn: (id) => readSessionUser(document.cookie)?.id === id,
    store: getBrowserStore(),
  });
  return sync;
};

/** Starts saving to the account, for as long as the page is open. Returns the way to stop listening. */
export function startAccount(): () => void {
  if (!accountsEnabled || getDemoPlan()) {
    return () => undefined;
  }
  const account = getAccountSync();
  account.setUser(readSessionUser(document.cookie));
  if (new URLSearchParams(window.location.search).has("code")) {
    // When Supabase doesn't know the address to come back to, a sign-in ends on the first page with its code
    getClient();
  }

  const look = () => {
    if (document.visibilityState === "visible") {
      account.setUser(readSessionUser(document.cookie));
      account.refresh();
    }
  };
  const onStorage = ({ key, newValue }: StorageEvent) => {
    if (key === LINK_KEY) {
      if (newValue === null) {
        // Taken away at sign-out
        account.setUser(readSessionUser(document.cookie));
      }
      account.check();
    }
  };
  document.addEventListener("visibilitychange", look);
  window.addEventListener("online", look);
  window.addEventListener("storage", onStorage);
  return () => {
    document.removeEventListener("visibilitychange", look);
    window.removeEventListener("online", look);
    window.removeEventListener("storage", onStorage);
  };
}

/** Signs this browser out, also when Supabase doesn't answer. Other devices stay signed in. */
export async function signOut({ forget }: { forget: boolean }) {
  try {
    const current = await getClient();
    await current.auth.signOut({ scope: "local" });
  } catch {
    // The cookie goes either way
  }
  forgetSession();
  if (forget) {
    getAccountSync().forget();
  } else {
    getAccountSync().leave();
  }
}
