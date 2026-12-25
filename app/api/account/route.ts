import { type NextRequest, NextResponse } from "next/server";
import { accountsEnabled } from "@/lib/accounts";
import { createAdminClient } from "@/utils/supabase/admin";
import { createClient } from "@/utils/supabase/server";

const answer = (status: number) => new NextResponse(null, { status });

/** Deletes the account of whoever asks. The database removes the profile and the saved plans with it. */
export async function DELETE(request: NextRequest) {
  // The session cookie isn't sent along from other sites; this says no before anything is looked up
  const origin = request.headers.get("origin");
  if (
    origin &&
    // "null" from a page in a sandbox is no address at all
    (!URL.canParse(origin) ||
      new URL(origin).host !== request.headers.get("host"))
  ) {
    return answer(403);
  }
  if (!accountsEnabled) {
    return answer(503);
  }
  try {
    const supabase = await createClient();
    // getUser asks Supabase; what the cookie says about itself proves nothing
    const { data, error } = await supabase.auth.getUser();
    if (error || !data.user) {
      return answer(error?.status && error.status < 500 ? 401 : 503);
    }
    const { error: refused } = await createAdminClient().auth.admin.deleteUser(
      data.user.id
    );
    if (refused) {
      throw refused;
    }
    return answer(204);
  } catch (error) {
    console.error("Deleting an account failed:", error);
    return answer(503);
  }
}
