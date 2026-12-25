"use client";

import { useSyncExternalStore } from "react";
import { ACCOUNT_OFF, type AccountState } from "@/lib/account-sync";
import { accountsEnabled } from "@/lib/accounts";
import { getAccountSync } from "@/lib/browser-account";

const subscribe = (listener: () => void) =>
  accountsEnabled ? getAccountSync().subscribe(listener) : () => undefined;
const getState = () =>
  accountsEnabled ? getAccountSync().getState() : ACCOUNT_OFF;
const getServerState = () => ACCOUNT_OFF;

/** Who is signed in, and how saving to the account goes. */
export const useAccount = (): AccountState =>
  useSyncExternalStore(subscribe, getState, getServerState);
