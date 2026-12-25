import type { Metadata } from "next";
import { Suspense } from "react";
import { Entrance } from "@/components/account/entrance";
import { NewPassword } from "@/components/account/new-password";
import { accountsEnabled, SIGN_IN_UNAVAILABLE } from "@/lib/accounts";

export const metadata: Metadata = {
  robots: { follow: false, index: false },
  title: "New password",
};

export default function Page() {
  return (
    <Entrance
      intro="You are signed in with it from now on, and other devices are signed out."
      title="New password"
    >
      {accountsEnabled ? (
        <Suspense>
          <NewPassword />
        </Suspense>
      ) : (
        <p>{SIGN_IN_UNAVAILABLE}</p>
      )}
    </Entrance>
  );
}
