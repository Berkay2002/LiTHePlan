import type { MetadataRoute } from "next";
import { COLOURS } from "@/lib/colours";

/** For those who put the site on their home screen. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    background_color: COLOURS.light.ground,
    description: "Choose your courses for terms 7, 8 and 9.",
    display: "standalone",
    icons: [
      { sizes: "192x192", src: "/icons/192.png", type: "image/png" },
      { sizes: "512x512", src: "/icons/512.png", type: "image/png" },
      {
        purpose: "maskable",
        sizes: "512x512",
        src: "/icons/maskable-512.png",
        type: "image/png",
      },
    ],
    // The same app as when the planner stood at "/"
    id: "/",
    name: "LiTHePlan",
    short_name: "LiTHePlan",
    start_url: "/courses",
    theme_color: COLOURS.light.ground,
  };
}
