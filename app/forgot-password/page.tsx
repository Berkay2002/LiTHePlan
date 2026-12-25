import type { Metadata } from "next";

import { Entrance } from "@/components/account/entrance";
import { ForgottenPassword } from "@/components/account/new-password";
import {
  accountsEnabled,
  mailEnabled,
  SIGN_IN_UNAVAILABLE,
} from "@/lib/accounts";

export const metadata: Metadata = {
  robots: { follow: false, index: false },
  title: "Forgotten password",
};

export default function Page() {
  return (
    <Entrance
      intro={
        accountsEnabled && mailEnabled
          ? "Get a link that lets you choose a new one."
          : null
      }
      title="Forgotten password"
    >
      {accountsEnabled ? <ForgottenPassword /> : <p>{SIGN_IN_UNAVAILABLE}</p>}
    </Entrance>
  );
}
