import type { Metadata } from "next";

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
      intro={mailEnabled ? "Get a link that lets you choose a new one." : null}
      title="Forgotten password"
    >
      <ForgottenPassword />
    </Entrance>
  );
}
