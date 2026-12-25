"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { ButtonLink } from "@/components/ui/button";
import { showToast } from "@/components/ui/toast";
import {
  hasSession,
  mailNewPasswordLink,
  openMailLink,
  setNewPassword,
} from "@/lib/account-auth";
import { accountsEnabled, mailEnabled } from "@/lib/accounts";
import {
  AccountForm,
  checkEmail,
  checkNewPassword,
  EmailField,
  type Faults,
  GoogleButton,
  PasswordField,
} from "./form";

/** Asks for the mail with the link. */
export function ForgottenPassword() {
  const [faults, setFaults] = useState<Faults>({});
  const [isBusy, setIsBusy] = useState(false);
  const [mailedTo, setMailedTo] = useState<string | null>(null);

  if (!mailEnabled) {
    return (
      <div className="account-form">
        <p>
          The site can’t send mail yet, so there is no link to get. If your
          address belongs to a Google account, continue with Google: you come to
          the same account and the same plan.
        </p>
        <GoogleButton filled />
      </div>
    );
  }
  if (mailedTo) {
    return (
      <div className="account-form" role="status">
        <p>
          If <b>{mailedTo}</b> has an account, a mail is on its way. The link in
          it leads to a page where you choose a new password.
        </p>
        <p>No mail after a few minutes? Look among the junk mail.</p>
      </div>
    );
  }
  return (
    <AccountForm
      busy={isBusy ? "Sending" : null}
      fault={faults.form}
      label="Send me a link"
      onSend={async ({ email }) => {
        const wrong = checkEmail(email);
        setFaults({ email: wrong });
        if (wrong) {
          return;
        }
        setIsBusy(true);
        const fault = await mailNewPasswordLink(email);
        setIsBusy(false);
        setFaults({ form: fault ?? undefined });
        setMailedTo(fault ? null : email);
      }}
    >
      <EmailField error={faults.email} />
    </AccountForm>
  );
}

/** Reached by the link in the mail, or from the account page. */
export function NewPassword() {
  const router = useRouter();
  const tokenHash = useSearchParams().get("token_hash");
  const isOpened = useRef(false);
  const [mayChange, setMayChange] = useState<boolean | null>(
    tokenHash ? true : null
  );
  const [faults, setFaults] = useState<Faults>({});
  const [isBusy, setIsBusy] = useState(false);

  useEffect(() => {
    if (!tokenHash) {
      (accountsEnabled ? hasSession() : Promise.resolve(false)).then(
        setMayChange
      );
    }
  }, [tokenHash]);

  if (mayChange === null) {
    return <p role="status">Checking the link</p>;
  }
  if (!mayChange) {
    return (
      <div className="account-form">
        <p>
          This link has been used, is too old, or was opened in another browser
          than the one that asked for it.
        </p>
        <ButtonLink href="/forgot-password">Ask for a new link</ButtonLink>
        <p>
          <Link className="text-link" href="/login">
            Sign in
          </Link>
        </p>
      </div>
    );
  }
  return (
    <AccountForm
      busy={isBusy ? "Saving" : null}
      fault={faults.form}
      label="Save the new password"
      onSend={async ({ password }) => {
        const wrong = checkNewPassword(password);
        setFaults({ password: wrong });
        if (wrong) {
          return;
        }
        setIsBusy(true);
        // The link works once. If the password is refused after that, only the password is tried again
        let fault =
          tokenHash && !isOpened.current
            ? await openMailLink(tokenHash, "recovery")
            : null;
        if (!fault) {
          isOpened.current = true;
          fault = await setNewPassword(password);
        }
        if (fault) {
          setFaults({ form: fault });
          setIsBusy(false);
          return;
        }
        showToast("New password saved. Other devices are signed out.");
        router.replace("/account");
      }}
    >
      <PasswordField error={faults.password} isNew />
    </AccountForm>
  );
}
