"use client";

import { type ReactNode, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { TextField } from "@/components/ui/field";
import { signInWithGoogle } from "@/lib/account-auth";
import { MIN_PASSWORD_LENGTH } from "@/lib/accounts";
import "./account.css";

export interface Faults {
  email?: string;
  form?: string;
  password?: string;
}

/** What is wrong before anything is sent. `isNew`: nobody who makes their first account ever had a user name. */
export const checkEmail = (
  email: string,
  isNew = false
): string | undefined => {
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return;
  }
  return !isNew && email && !email.includes("@")
    ? "Enter your email address. Usernames no longer work here."
    : "Enter your whole email address, like name@example.com.";
};

export const checkNewPassword = (password: string): string | undefined =>
  password.length < MIN_PASSWORD_LENGTH
    ? `Use at least ${MIN_PASSWORD_LENGTH} characters.`
    : undefined;

/**
 * A form that is sent by script. `method="post"` is for the moment before the script is there: without it the browser
 * would put the password in the address.
 */
export function AccountForm({
  busy,
  children,
  fault,
  label,
  onSend,
}: {
  /** What the button says while the answer is on its way, or null. */
  busy: string | null;
  children: ReactNode;
  fault?: ReactNode;
  label: string;
  onSend: (values: { email: string; password: string }) => void;
}) {
  return (
    <form
      className="account-form"
      method="post"
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        const values = new FormData(event.currentTarget);
        if (!busy) {
          onSend({
            email: String(values.get("email") ?? "")
              .trim()
              .toLowerCase(),
            password: String(values.get("password") ?? ""),
          });
          const form = event.currentTarget;
          // Once the faults stand there
          setTimeout(() =>
            form.querySelector<HTMLElement>("[aria-invalid=true]")?.focus()
          );
        }
      }}
    >
      {children}
      <Fault>{fault}</Fault>
      <Button aria-busy={busy !== null} type="submit">
        {busy ?? label}
      </Button>
    </form>
  );
}

/** Takes the form's place when a mail is on its way, and the keyboard's place with it. */
export function Mailed({
  children,
  onAgain,
}: {
  children: ReactNode;
  /** Shows the form again. */
  onAgain: () => void;
}) {
  const place = useRef<HTMLDivElement>(null);
  useEffect(() => place.current?.focus(), []);
  return (
    <div className="account-form" ref={place} role="status" tabIndex={-1}>
      {children}
      <Button
        onClick={() => {
          onAgain();
          // Once the form stands there
          setTimeout(() =>
            document
              .querySelector<HTMLElement>(".account-form [name=email]")
              ?.focus()
          );
        }}
        quiet
      >
        Change the address or send again
      </Button>
    </div>
  );
}

export function Fault({ children }: { children?: ReactNode }) {
  return children ? (
    <p className="account-fault" role="alert">
      {children}
    </p>
  ) : null;
}

export function EmailField({
  defaultValue,
  error,
}: {
  defaultValue?: string;
  error?: string;
}) {
  return (
    <TextField
      autoCapitalize="none"
      autoComplete="username"
      defaultValue={defaultValue}
      error={error}
      inputMode="email"
      label="Email address"
      name="email"
      spellCheck={false}
      type="email"
    />
  );
}

export function PasswordField({
  error,
  isNew,
}: {
  error?: string;
  isNew?: boolean;
}) {
  const [isShown, setIsShown] = useState(false);
  return (
    <div>
      <TextField
        autoComplete={isNew ? "new-password" : "current-password"}
        error={error}
        help={isNew ? `At least ${MIN_PASSWORD_LENGTH} characters` : undefined}
        label={isNew ? "New password" : "Password"}
        name="password"
        type={isShown ? "text" : "password"}
      />
      <Checkbox checked={isShown} onChange={setIsShown}>
        Show the password
      </Checkbox>
    </div>
  );
}

export function GoogleButton({ filled }: { filled?: boolean }) {
  const [isBusy, setIsBusy] = useState(false);
  const [fault, setFault] = useState<string | null>(null);
  const start = async () => {
    setIsBusy(true);
    setFault(null);
    const answer = await signInWithGoogle();
    // Without a fault the browser is on its way to Google
    if (answer) {
      setFault(answer);
      setIsBusy(false);
    }
  };
  return (
    <>
      <Button
        aria-busy={isBusy}
        onClick={isBusy ? undefined : start}
        quiet={!filled}
      >
        {isBusy ? "Opening Google" : "Continue with Google"}
      </Button>
      <Fault>{fault}</Fault>
    </>
  );
}
