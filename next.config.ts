import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  redirects: () =>
    Promise.resolve([
      // Addresses the old site gave out: to search engines, installed copies and in its own links.
      { destination: "/", permanent: true, source: "/course" },
      { destination: "/profile/edit", permanent: true, source: "/profile" },
      {
        destination: "/manifest.webmanifest",
        permanent: true,
        source: "/:old(manifest.json|site.webmanifest)",
      },
      {
        destination: "/?q=:text",
        has: [{ key: "search", type: "query", value: "(?<text>.+)" }],
        missing: [{ key: "q", type: "query" }],
        permanent: true,
        source: "/",
      },
      {
        destination: "/?area=:area",
        has: [{ key: "huvudomraden", type: "query", value: "(?<area>.+)" }],
        missing: [{ key: "area", type: "query" }],
        permanent: true,
        source: "/",
      },
    ]),
};

export default nextConfig;
