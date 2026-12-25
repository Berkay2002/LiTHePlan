import "server-only";

import { cache } from "react";
import { accountsEnabled } from "@/lib/accounts";

/** What `get_shared_plan` returns, and what the table gives before that function exists. */
export interface SavedPlanRow {
  name: string | null;
  profile_data: unknown;
  updated_at: string | null;
}

export type SavedPlanAnswer =
  | { row: SavedPlanRow; status: "found" }
  | { status: "missing" }
  /** Nobody answered, or accounts are off: says nothing about whether the plan exists. */
  | { status: "unavailable" };

const TIMEOUT_MS = 6000;
const COLUMNS = "select=name,profile_data,updated_at&is_public=eq.true&limit=1";
const UUID = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

export const isSavedPlanId = (id: string) => UUID.test(id);

/**
 * Reads a plan that somebody saved and shared before the link itself carried the plan. Plain fetch with the
 * public key: no session is needed, and supabase-js would try four times when the database is asleep.
 */
export const loadSavedPlan = cache(
  async (id: string): Promise<SavedPlanAnswer> => {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key =
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ??
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    if (!(accountsEnabled && url && key)) {
      return { status: "unavailable" };
    }
    const signal = AbortSignal.timeout(TIMEOUT_MS);
    const ask = (path: string, init?: RequestInit) =>
      fetch(`${url}/rest/v1/${path}`, {
        ...init,
        cache: "no-store",
        headers: { apikey: key, "content-type": "application/json" },
        signal,
      });
    const firstRow = async (
      response: Response
    ): Promise<SavedPlanRow | undefined> => {
      if (!response.ok) {
        throw new Error(`Saved plans answered ${response.status}`);
      }
      const rows: SavedPlanRow[] = await response.json();
      return rows[0];
    };

    try {
      const byFunction = await ask("rpc/get_shared_plan", {
        body: JSON.stringify({ plan_id: id }),
        method: "POST",
      });
      // 404 is "no such function": the migration that adds it hasn't run yet, so the table is still open to read.
      const row =
        byFunction.status === 404
          ? ((await firstRow(
              await ask(`academic_profiles?id=eq.${id}&${COLUMNS}`)
            )) ??
            // The oldest links hold the user's id and mean that user's newest plan.
            (await firstRow(
              await ask(
                `academic_profiles?user_id=eq.${id}&${COLUMNS}&order=created_at.desc`
              )
            )))
          : await firstRow(byFunction);
      return row ? { row, status: "found" } : { status: "missing" };
    } catch (error) {
      console.error("A saved plan couldn't be read:", error);
      return { status: "unavailable" };
    }
  }
);
