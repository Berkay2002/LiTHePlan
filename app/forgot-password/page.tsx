import type { Metadata } from "next";
import Link from "next/link";
import { Entrance } from "@/components/account/entrance";
import { ForgottenPassword } from "@/components/account/new-password";
import { mailEnabled } from "@/lib/accounts";

export const metadata: Metadata = {
  robots: { follow: false, index: false },
  title: "Forgotten password",
};

export default function Page() {
  return (
    <Entrance
      intro={
        mailEnabled ? "A link in an email lets you choose a new one." : null
      }
      title="Forgotten password"
    >
      <ForgottenPassword />
      <p className="account-links">
        <Link className="text-link" href="/login">
          Back to sign in
        </Link>
      </p>
    </Entrance>
  );
}
