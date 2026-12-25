/** The address the site is published at, for everything that needs a full link. No slash at the end. */
export const SITE_URL =
  process.env.NEXT_PUBLIC_BASE_URL || "https://litheplan.vercel.app";

export const REPOSITORY_URL = "https://github.com/Berkay2002/LiTHePlan";

/** The page's own colour, --ground in globals.css, for places that can't read CSS. */
export const GROUND = { dark: "#2b2a2f", light: "#e0dedc" } as const;
