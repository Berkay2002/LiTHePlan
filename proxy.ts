import { type NextRequest, NextResponse } from "next/server";

/** An address with a broken percent sign (/course/%E0%A4%A) can't be read, and Next.js answers 500. Here it is a 404 like any other. */
export function proxy({ nextUrl }: NextRequest) {
  try {
    decodeURIComponent(nextUrl.pathname);
  } catch {
    return NextResponse.rewrite(new URL("/no-such-page", nextUrl));
  }
}

export const config = { matcher: "/(.*%.*)" };
