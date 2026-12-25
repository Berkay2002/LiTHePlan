import type { MetadataRoute } from "next";

/** For those who put the site on their home screen. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    background_color: "#e0dedc",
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
    id: "/",
    name: "LiTHePlan",
    short_name: "LiTHePlan",
    start_url: "/",
    theme_color: "#e0dedc",
  };
}
