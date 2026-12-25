/**
 * Accounts are offered when Supabase is set up. `NEXT_PUBLIC_ACCOUNTS_ENABLED=false` turns them off without
 * touching the other settings, for a time when the database is paused.
 */
export const accountsEnabled =
  process.env.NEXT_PUBLIC_ACCOUNTS_ENABLED !== "false" &&
  Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL) &&
  Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  );

/**
 * Supabase only mails members of its own team until the project has a mail server (SMTP) of its own. Until
 * `NEXT_PUBLIC_ACCOUNT_MAIL=true` says it has, new accounts are made with Google, and nobody is promised a mail.
 */
export const mailEnabled = process.env.NEXT_PUBLIC_ACCOUNT_MAIL === "true";

export const MIN_PASSWORD_LENGTH = 8;

export const SIGN_IN_UNAVAILABLE =
  "Signing in isn’t available right now. You can keep planning without an account.";

/** Says "may": whether an address has an account is nobody else's business. */
export const ADDRESS_TAKEN =
  "You may already have an account. Sign in, or choose a new password.";

const TOO_MANY = "Too many attempts. Wait a few minutes and try again.";
const SIGNED_OUT = "You are no longer signed in. Sign in again first.";
const NO_MAIL =
  "The email couldn’t be sent. Wait a while and try again, or continue with Google.";

export const OLD_LINK =
  "This link has been used or is too old. Ask for a new one.";

/** What the visitor can do about each fault that Supabase names. */
const MESSAGES: Record<string, string> = {
  AuthSessionMissingError: SIGNED_OUT,
  email_address_invalid: "That isn’t an email address we can use. Check it.",
  email_address_not_authorized: NO_MAIL,
  email_exists: ADDRESS_TAKEN,
  email_not_confirmed:
    "Your address isn’t confirmed yet. Open the link in the email you got when you created the account.",
  email_provider_disabled: "For now, you create an account with Google.",
  invalid_credentials: "The email address or the password is wrong.",
  otp_expired: OLD_LINK,
  over_email_send_rate_limit: NO_MAIL,
  over_request_rate_limit: TOO_MANY,
  reauthentication_needed:
    "You signed in a long time ago. Sign out, sign in again, then choose the new password.",
  same_password: "That is the password you have now. Choose another one.",
  session_expired: SIGNED_OUT,
  session_not_found: SIGNED_OUT,
  signup_disabled: "New accounts can’t be created right now.",
  user_already_exists: ADDRESS_TAKEN,
  user_banned: "This account has been closed.",
  weak_password: `That password is too easy to guess. Use at least ${MIN_PASSWORD_LENGTH} characters, and not a common one.`,
};

/** A sentence for the visitor. No answer, or a fault in Supabase itself, never sounds like a wrong password. */
export const describeAuthError = ({
  code,
  name,
  status,
}: {
  code?: string;
  /** Some faults never leave the browser, and have only this. */
  name?: string;
  status?: number;
}): string => {
  const message = MESSAGES[code ?? name ?? ""];
  if (message) {
    return message;
  }
  if (status === 429) {
    return TOO_MANY;
  }
  return status && status >= 400 && status < 500
    ? "That didn’t work. Check what you wrote and try again."
    : SIGN_IN_UNAVAILABLE;
};
