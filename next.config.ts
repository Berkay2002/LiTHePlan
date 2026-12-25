import { readFileSync } from "node:fs";
import type { NextConfig } from "next";
import { PLANNER_PARAMS } from "./lib/planner-address";

/** The colours live in globals.css alone. What can't read CSS gets them from there, through lib/colours.ts. */
const css = readFileSync("app/globals.css", "utf8");
const coloursIn = (theme: string) =>
  Object.fromEntries(
    [
      ...css
        .slice(css.indexOf(`\n${theme} {`))
        .split("}")[0]
        .matchAll(/--([\w-]+): (#\w+);/g),
    ].map(([, role, colour]) => [
      role.replace(/-(\w)/g, (_, letter) => letter.toUpperCase()),
      colour,
    ])
  );

const nextConfig: NextConfig = {
  env: {
    COLOURS_DARK: JSON.stringify(coloursIn(".dark")),
    COLOURS_LIGHT: JSON.stringify(coloursIn(":root")),
    LOGO: readFileSync("assets/logo.svg", "utf8").replace(/\s*\n\s*/g, ""),
  },
  // A course's piece flies from the list to its page, and from page to page: components/ui/flying-piece.tsx
  experimental: { viewTransition: true },
  // A shared plan's own noindex can arrive after the head, once the database has answered.
  headers: () =>
    Promise.resolve([
      {
        // No other site shows this one in a frame, where a press could be meant for something else
        headers: [
          { key: "Content-Security-Policy", value: "frame-ancestors 'none'" },
        ],
        source: "/:path*",
      },
      {
        headers: [{ key: "X-Robots-Tag", value: "noindex" }],
        source: "/profile/:id",
      },
      {
        // Any two to four courses make one: more pages than there are students
        headers: [{ key: "X-Robots-Tag", value: "noindex" }],
        source: "/compare/:path*",
      },
    ]),
  redirects: () =>
    Promise.resolve([
      // Addresses the old site gave out: to search engines, installed copies and in its own links.
      { destination: "/courses", permanent: true, source: "/course" },
      { destination: "/profile/edit", permanent: true, source: "/profile" },
      {
        destination: "/manifest.webmanifest",
        permanent: true,
        source: "/:old(manifest.json|site.webmanifest)",
      },
      {
        destination: "/courses?q=:text",
        has: [{ key: "search", type: "query", value: "(?<text>.+)" }],
        missing: [{ key: "q", type: "query" }],
        permanent: true,
        source: "/",
      },
      {
        destination: "/courses?area=:area",
        has: [{ key: "huvudomraden", type: "query", value: "(?<area>.+)" }],
        missing: [{ key: "area", type: "query" }],
        permanent: true,
        source: "/",
      },
      // The planner stood at "/": what was asked there goes along by itself.
      ...PLANNER_PARAMS.map((key) => ({
        destination: "/courses",
        has: [{ key, type: "query" as const }],
        permanent: true,
        source: "/",
      })),
    ]),
};

export default nextConfig;
