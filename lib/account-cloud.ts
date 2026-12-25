import type { SupabaseClient } from "@supabase/supabase-js";
import type { AccountCloud } from "@/lib/account-sync";
import type { Database, Json } from "@/types/database";
import type { StudentProfile } from "@/types/profile";

const TABLE = "academic_profiles";
/** Postgres: the account this plan belongs to doesn't exist. */
const NO_ACCOUNT = "23503";
/** Postgres: the row, or the account's one plan, is there already. */
const ALREADY_THERE = "23505";

const toJson = (plan: StudentProfile): Json => JSON.parse(JSON.stringify(plan));

/** The account's plan in Supabase. `getClient` throws when there is no session, or somebody else's. */
export function createAccountCloud(
  getClient: (userId?: string) => Promise<SupabaseClient<Database>>,
  /** The account has been deleted, but this browser's session hasn't run out yet. */
  onNoAccount: () => Promise<unknown>
): AccountCloud {
  return {
    async insert({ id, plan, userId }) {
      const client = await getClient(userId);
      const { data, error } = await client
        .from(TABLE)
        .insert({
          id,
          // Sharing uses a link that carries the plan, so a new plan is nobody else's business
          is_public: false,
          name: plan.name || "My plan",
          profile_data: toJson(plan),
          user_id: userId,
        })
        .select("updated_at");
      if (error?.code === ALREADY_THERE) {
        return null;
      }
      if (error?.code === NO_ACCOUNT) {
        await onNoAccount();
      }
      if (error) {
        throw error;
      }
      return data[0]?.updated_at ?? null;
    },

    async load(userId) {
      const client = await getClient(userId);
      const { data, error } = await client
        .from(TABLE)
        .select("id, is_public, profile_data, updated_at")
        .eq("user_id", userId)
        // Some accounts have several. The newest is the one every version of the site has shown
        .order("created_at", { ascending: false, nullsFirst: false })
        .order("id")
        .limit(1);
      if (error) {
        throw error;
      }
      await getClient(userId);
      const [row] = data;
      return row
        ? {
            data: row.profile_data,
            id: row.id,
            isPublic: row.is_public === true,
            updatedAt: row.updated_at,
          }
        : null;
    },

    async update({ id, updatedAt }, plan) {
      const client = await getClient();
      const change = client
        .from(TABLE)
        .update({ profile_data: toJson(plan) })
        .eq("id", id);
      // The database sets a new updated_at on every change, so this row only matches while nobody else has made one
      const { data, error } = await (updatedAt === null
        ? change.is("updated_at", null)
        : change.eq("updated_at", updatedAt)
      ).select("updated_at");
      if (error) {
        throw error;
      }
      return data[0]?.updated_at ?? null;
    },
  };
}
