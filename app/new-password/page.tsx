import type { Metadata } from "next";
import { Entrance } from "@/components/account/entrance";
import { NewPassword } from "@/components/account/new-password";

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
      intro="When you save it, your other devices are signed out within an hour."
      title="New password"
    >
      <NewPassword tokenHash={tokenHash} />
    </Entrance>
  );
}
