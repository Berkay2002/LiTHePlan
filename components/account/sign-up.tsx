"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { openMailLink, signUp } from "@/lib/account-auth";
import { ADDRESS_TAKEN, mailEnabled } from "@/lib/accounts";
import {
  AccountForm,
  checkEmail,
  checkNewPassword,
  EmailField,
  Fault,
  type Faults,
  GoogleButton,
  Mailed,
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
      <p>Confirm your address, and your account is ready.</p>
      <Fault>{fault}</Fault>
      <Button aria-busy={isBusy} onClick={isBusy ? undefined : confirm}>
        {isBusy ? "Confirming" : "Confirm my address"}
      </Button>
      {fault ? (
        <p>
          If you have confirmed it before, your account is ready:{" "}
          <Link className="underline" href="/login">
            sign in
          </Link>
          .
        </p>
      ) : null}
    </div>
  );
}

/** ADDRESS_TAKEN, with the ways on in it. */
const Taken = () => (
  <>
    You may already have an account.{" "}
    <Link className="underline" href="/login">
      Sign in
    </Link>
    , or{" "}
    <Link className="underline" href="/forgot-password">
      choose a new password
    </Link>
    .
  </>
);

export function SignUp({ tokenHash }: { tokenHash?: string }) {
  const router = useRouter();
  const { user } = useAccount();
  const [faults, setFaults] = useState<Faults>({});
  const [isBusy, setIsBusy] = useState(false);
  const [address, setAddress] = useState("");
  const [isMailed, setIsMailed] = useState(false);

  const send = async ({
    email,
    password,
  }: {
    email: string;
    password: string;
  }) => {
    const found: Faults = {
      email: checkEmail(email, true),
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
      setAddress(email);
      setIsMailed(true);
    } else {
      router.push("/profile/edit");
      return;
    }
    setIsBusy(false);
  };

  if (tokenHash) {
    return <Confirm tokenHash={tokenHash} />;
  }
  if (user && !isBusy) {
    return <SignedIn />;
  }
  if (isMailed) {
    return (
      <Mailed onAgain={() => setIsMailed(false)}>
        <p>
          We have sent an email to <b>{address}</b>. Open the link in it, and
          your account is ready.
        </p>
        <p>
          Nothing after a few minutes? Check your junk mail. If the address
          already has an account, no email is sent:{" "}
          <Link className="underline" href="/login">
            sign in
          </Link>{" "}
          instead.
        </p>
      </Mailed>
    );
  }
  return (
    <>
      <div className="account-form">
        <GoogleButton filled={!mailEnabled} />
      </div>
      {mailEnabled ? (
        <>
          <p className="account-or">or</p>
          <AccountForm
            busy={isBusy ? "Creating the account" : null}
            fault={faults.form === ADDRESS_TAKEN ? <Taken /> : faults.form}
            label="Create an account"
            onSend={send}
          >
            <EmailField defaultValue={address} error={faults.email} />
            <PasswordField error={faults.password} isNew />
          </AccountForm>
        </>
      ) : (
        <p className="account-note">
          For now, you create an account with Google.
        </p>
      )}
      <p className="account-links">
        <Link className="text-link" href="/login">
          I already have an account
        </Link>
      </p>
      <p className="account-note">
        By creating an account you accept the{" "}
        <Link className="underline" href="/terms">
          terms
        </Link>
        . Read what the site saves about you under{" "}
        <Link className="underline" href="/privacy">
          Privacy
        </Link>
        .
      </p>
    </>
  );
}
