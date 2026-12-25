import { type NextRequest, NextResponse } from "next/server";
import { accountsEnabled } from "@/lib/accounts";
import { updateSession } from "@/utils/supabase/session";

export function proxy(request: NextRequest) {
  return accountsEnabled ? updateSession(request) : NextResponse.next();
}

export const config = {
  matcher: [
    "/((?!api/courses|_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
