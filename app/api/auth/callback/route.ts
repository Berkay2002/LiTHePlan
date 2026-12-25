import { type NextRequest, NextResponse } from "next/server";
import { accountsEnabled } from "@/lib/accounts";
import { createClient } from "@/utils/supabase/server";

/** Only a path, so that it stays on the address the visitor came to. */
const leadTo = (path: string) =>
  new NextResponse(null, { headers: { Location: path }, status: 303 });

/**
 * Where Google and the links in mails send people back to. It only ever leads to two addresses on this site, whatever
 * the link says.
 */
export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const code = searchParams.get("code");

  if (accountsEnabled && code) {
    try {
      const supabase = await createClient();
      const { error } = await supabase.auth.exchangeCodeForSession(code);
      if (!error) {
        return leadTo("/profile/edit");
      }
      console.error("Sign-in callback failed:", error.code ?? error.message);
    } catch (error) {
      console.error("Sign-in callback got no answer:", error);
    }
  }
  return leadTo("/login?problem=unfinished");
}
