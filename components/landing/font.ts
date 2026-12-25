import localFont from "next/font/local";

/** The letters of the logo, for the headlines and the large codes of the landing page. Nowhere else. */
export const shoulders = localFont({
  display: "swap",
  src: "../../app/fonts/big-shoulders-display-900.woff2",
  variable: "--font-shoulders",
  weight: "900",
});
