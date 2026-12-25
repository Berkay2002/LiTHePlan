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
  "Signing in isn’t available right now. You can keep planning without an account: your plan is saved in this browser.";

const TOO_MANY = "Too many attempts. Wait a few minutes and try again.";
const NO_MAIL =
  "The mail couldn’t be sent. Wait a while and try again, or continue with Google.";

/** What the visitor can do about each fault that Supabase names. */
const MESSAGES: Record<string, string> = {
  email_address_invalid: "That isn’t an e-mail address we can use. Check it.",
  email_address_not_authorized: NO_MAIL,
  email_not_confirmed:
    "Your address isn’t confirmed yet. Open the link in the mail you got when you made the account.",
  email_provider_disabled: "New accounts are made with Google for now.",
  invalid_credentials: "The e-mail address or the password is wrong.",
  otp_expired: "This link has been used or is too old. Ask for a new one.",
  over_email_send_rate_limit: NO_MAIL,
  over_request_rate_limit: TOO_MANY,
  reauthentication_needed:
    "You signed in a long time ago. Sign out, sign in again, then choose the new password.",
  same_password: "That is the password you have now. Choose another one.",
  signup_disabled: "New accounts can’t be made right now.",
  weak_password: `That password is too easy to guess. Use at least ${MIN_PASSWORD_LENGTH} characters, and not a common one.`,
};

/** A sentence for the visitor. No answer, or a fault in Supabase itself, never sounds like a wrong password. */
export const describeAuthError = ({
  code,
  status,
}: {
  code?: string;
  status?: number;
}): string => {
  const message = MESSAGES[code ?? ""];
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
