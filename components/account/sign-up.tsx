"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { openMailLink, signUp } from "@/lib/account-auth";
import { mailEnabled } from "@/lib/accounts";
import {
  AccountForm,
  checkEmail,
  checkNewPassword,
  EmailField,
  Fault,
  type Faults,
  GoogleButton,
  PasswordField,
} from "./form";
import { SignedIn } from "./sign-in";
import { useAccount } from "./use-account";

/** From the link in the mail. One press more, because mail scanners open every link and would use it up. */
function Confirm({ tokenHash }: { tokenHash: string }) {
  const router = useRouter();
  const [fault, setFault] = useState<string | null>(null);
  const [isBusy, setIsBusy] = useState(false);
  const confirm = async () => {
    setIsBusy(true);
    const answer = await openMailLink(tokenHash, "email");
    if (answer) {
      setFault(answer);
      setIsBusy(false);
    } else {
      router.replace("/profile/edit");
    }
  };
  return (
    <div className="account-form">
      <p>One press left, and your account is ready.</p>
      <Fault>{fault}</Fault>
      <Button aria-busy={isBusy} onClick={isBusy ? undefined : confirm}>
        {isBusy ? "Confirming" : "Confirm my address"}
      </Button>
    </div>
  );
}

export function SignUp() {
  const router = useRouter();
  const tokenHash = useSearchParams().get("token_hash");
  const { user } = useAccount();
  const [faults, setFaults] = useState<Faults>({});
  const [isBusy, setIsBusy] = useState(false);
  const [mailedTo, setMailedTo] = useState<string | null>(null);

  const send = async ({
    email,
    password,
  }: {
    email: string;
    password: string;
  }) => {
    const found: Faults = {
      email: checkEmail(email),
      password: checkNewPassword(password),
    };
    setFaults(found);
    if (found.email || found.password) {
      return;
    }
    setIsBusy(true);
    const { fault, mailed } = await signUp(email, password);
    if (fault) {
      setFaults({ form: fault });
    } else if (mailed) {
      setMailedTo(email);
    } else {
      router.push("/profile/edit");
      return;
    }
    setIsBusy(false);
  };

  if (user && !isBusy) {
    return <SignedIn />;
  }
  if (tokenHash) {
    return <Confirm tokenHash={tokenHash} />;
  }
  if (mailedTo) {
    return (
      <div className="account-form" role="status">
        <p>
          Open the link in the mail to <b>{mailedTo}</b>. Your account is ready
          when you have.
        </p>
        <p>
          No mail after a few minutes? Look among the junk mail. If the address
          has an account already, no mail comes:{" "}
          <Link className="underline" href="/login">
            sign in
          </Link>{" "}
          instead.
        </p>
      </div>
    );
  }
  return (
    <>
      <div className="account-form">
        <GoogleButton filled={!mailEnabled} />
      </div>
      {mailEnabled ? (
        <>
          <hr className="account-or" />
          <AccountForm
            busy={isBusy ? "Creating the account" : null}
            fault={faults.form}
            label="Create an account"
            onSend={send}
          >
            <EmailField error={faults.email} />
            <PasswordField error={faults.password} isNew />
          </AccountForm>
        </>
      ) : (
        <p className="account-note">
          New accounts are made with a Google account for now.
        </p>
      )}
      <p className="account-links">
        <Link className="text-link" href="/login">
          I have an account
        </Link>
      </p>
      <p className="account-note">
        Making an account means that you accept the{" "}
        <Link className="underline" href="/terms">
          terms
        </Link>
        . What is saved about you stands under{" "}
        <Link className="underline" href="/privacy">
          privacy
        </Link>
        .
      </p>
    </>
  );
}
