import { Anek_Latin } from "next/font/google";
import "./fallback.css";

/** One family: normal width for text, slightly wide and bold for codes and figures. */
export const anek = Anek_Latin({
  // Next's own fallback knows normal text only; ours is in fallback.css
  adjustFontFallback: false,
  axes: ["wdth"],
  display: "swap",
  fallback: ["anek-arial", "anek-roboto"],
  subsets: ["latin", "latin-ext"],
  variable: "--font-anek",
});
