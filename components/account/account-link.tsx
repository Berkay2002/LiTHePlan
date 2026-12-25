"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ComponentProps } from "react";
import { accountsEnabled } from "@/lib/accounts";
import { useAccount } from "./use-account";

/** The header's way in: "Sign in", or "Account" for somebody who has done that. Nothing when accounts are off. */
export function AccountLink(props: Omit<ComponentProps<typeof Link>, "href">) {
  const { problem, status, unsaved, user } = useAccount();
  const pathname = usePathname();
  if (!accountsEnabled) {
    return null;
  }
  const href = user ? "/account" : "/login";
  const isStuck = unsaved && (problem !== null || status === "ask");
  return (
    <Link
      {...props}
      aria-current={pathname === href ? "page" : undefined}
      href={href}
    >
      {user ? "Account" : "Sign in"}
      {isStuck ? <small>, not saved</small> : null}
    </Link>
  );
}
