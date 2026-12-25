import type { Metadata } from "next";
import { Entrance } from "@/components/account/entrance";
import { NewPassword } from "@/components/account/new-password";
import { accountsEnabled, SIGN_IN_UNAVAILABLE } from "@/lib/accounts";

export const metadata: Metadata = {
  robots: { follow: false, index: false },
  title: "New password",
};

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ token_hash?: string }>;
}) {
  const { token_hash: tokenHash } = await searchParams;
  return (
    <Entrance
      intro="You are signed in with it from now on, and other devices are signed out."
      title="New password"
    >
      {accountsEnabled ? (
        <NewPassword tokenHash={tokenHash} />
      ) : (
        <p>{SIGN_IN_UNAVAILABLE}</p>
      )}
    </Entrance>
  );
}
