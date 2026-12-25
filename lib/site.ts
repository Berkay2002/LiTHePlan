/** The address the site is published at, for everything that needs a full link. No slash at the end. */
export const SITE_URL =
  process.env.NEXT_PUBLIC_BASE_URL || "https://litheplan.vercel.app";

export const REPOSITORY_URL = "https://github.com/Berkay2002/LiTHePlan";

/** Who gives the courses and the programmes: never this site. */
export const LIU = {
  "@type": "CollegeOrUniversity",
  name: "Linköping University",
  sameAs: "https://liu.se/en",
};
