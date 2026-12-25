"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ComponentProps } from "react";
import { accountsEnabled } from "@/lib/accounts";
import { useAccount } from "./use-account";

/** The pages one press from "Sign in", which belong to it. */
const WAYS_IN = ["/signup", "/forgot-password"];

/** The header's way in: "Sign in", or "Account" for somebody who has done that. Nothing when accounts are off. */
export function AccountLink(props: Omit<ComponentProps<typeof Link>, "href">) {
  const { problem, status, unsaved, user } = useAccount();
  const pathname = usePathname();
  if (!accountsEnabled) {
    return null;
  }
  const href = user ? "/account" : "/login";
  const isNear = !user && WAYS_IN.includes(pathname);
  const isStuck = unsaved && (problem !== null || status === "ask");
  return (
    <Link
      {...props}
      aria-current={pathname === href ? "page" : isNear || undefined}
      href={href}
    >
      {user ? "Account" : "Sign in"}
      {isStuck ? <small>, not saved</small> : null}
    </Link>
  );
}
