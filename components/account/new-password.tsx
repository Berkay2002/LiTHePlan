"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { ButtonLink } from "@/components/ui/button";
import { showToast } from "@/components/ui/toast";
import {
  hasSession,
  mailNewPasswordLink,
  openMailLink,
  setNewPassword,
} from "@/lib/account-auth";
import { accountsEnabled, mailEnabled, OLD_LINK } from "@/lib/accounts";
import {
  AccountForm,
  checkEmail,
  checkNewPassword,
  EmailField,
  type Faults,
  GoogleButton,
  Mailed,
  PasswordField,
} from "./form";
import { useFocusAfter } from "./use-focus-after";

/** Asks for the mail with the link. */
export function ForgottenPassword() {
  const [faults, setFaults] = useState<Faults>({});
  const [isBusy, setIsBusy] = useState(false);
  const [address, setAddress] = useState("");
  const [isMailed, setIsMailed] = useState(false);

  if (!mailEnabled) {
    return (
      <div className="account-form">
        <p>
          The site can’t send email yet, so it can’t send you a link. If your
          address belongs to a Google account, continue with Google: it opens
          the same account and the same plan.
        </p>
        <GoogleButton filled />
      </div>
    );
  }
  if (isMailed) {
    return (
      <Mailed onAgain={() => setIsMailed(false)}>
        <p>
          If <b>{address}</b> has an account, an email is on its way. Open the
          link in it to choose a new password.
        </p>
        <p>Nothing after a few minutes? Check your junk mail.</p>
      </Mailed>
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
        setAddress(email);
        setIsMailed(!fault);
      }}
    >
      <EmailField defaultValue={address} error={faults.email} />
    </AccountForm>
  );
}

/** Reached by the link in the mail, or from the account page. */
export function NewPassword({ tokenHash }: { tokenHash?: string }) {
  const router = useRouter();
  const isOpened = useRef(false);
  const refused = useRef<HTMLDivElement>(null);
  const [mayChange, setMayChange] = useState<boolean | null>(
    tokenHash ? true : null
  );
  const [faults, setFaults] = useState<Faults>({});
  const [isBusy, setIsBusy] = useState(false);
  useFocusAfter(refused, faults.form === OLD_LINK && "refused");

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
      <div className="account-form" ref={refused} tabIndex={-1}>
        <p>
          This link has been used, is too old, or was opened in a different
          browser from the one that asked for it.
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
          // No password helps here: only a new link does
          setMayChange(fault !== OLD_LINK);
          return;
        }
        showToast(
          "New password saved. Other devices are signed out within an hour."
        );
        router.replace("/account");
      }}
    >
      <PasswordField error={faults.password} isNew />
      <p className="account-note">
        When you save it, your other devices are signed out within an hour.
      </p>
    </AccountForm>
  );
}
