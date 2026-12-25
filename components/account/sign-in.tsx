"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { signIn } from "@/lib/account-auth";
import {
  AccountForm,
  checkEmail,
  EmailField,
  Fault,
  type Faults,
  GoogleButton,
  PasswordField,
} from "./form";
import { useAccount } from "./use-account";

/** In place of a form, for somebody who has signed in from another tab: the server sends the others on. */
export function SignedIn() {
  const router = useRouter();
  useEffect(() => router.replace("/account"), [router]);
  return <p role="status">Opening your account</p>;
}

export function SignIn({ problem }: { problem?: string }) {
  const router = useRouter();
  const { user } = useAccount();
  const [faults, setFaults] = useState<Faults>({});
  const [isBusy, setIsBusy] = useState(false);

  const send = async ({
    email,
    password,
  }: {
    email: string;
    password: string;
  }) => {
    const found: Faults = {
      email: checkEmail(email),
      password: password ? undefined : "Enter your password.",
    };
    setFaults(found);
    if (found.email || found.password) {
      return;
    }
    setIsBusy(true);
    const fault = await signIn(email, password);
    if (fault) {
      setFaults({ form: fault });
      setIsBusy(false);
    } else {
      router.push("/profile/edit");
    }
  };

  if (user && !isBusy) {
    return <SignedIn />;
  }
  return (
    <>
      <div className="account-form">
        <Fault>
          {problem && !faults.form
            ? "You weren’t signed in: the sign-in was stopped, or the link was old. If you have just confirmed your address, sign in with your password."
            : undefined}
        </Fault>
        <GoogleButton />
      </div>
      <p className="account-or">or</p>
      <AccountForm
        busy={isBusy ? "Signing in" : null}
        fault={faults.form}
        label="Sign in"
        onSend={send}
      >
        <EmailField error={faults.email} />
        <PasswordField error={faults.password} />
      </AccountForm>
      <p className="account-links">
        <Link className="text-link" href="/forgot-password">
          Forgotten your password?
        </Link>
        <Link className="text-link" href="/signup">
          Create an account
        </Link>
      </p>
    </>
  );
}
