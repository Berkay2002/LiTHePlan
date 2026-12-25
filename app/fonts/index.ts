import { Anek_Latin } from "next/font/google";

/** One family: normal width for text, slightly wide and bold for codes and figures. */
export const anek = Anek_Latin({
  axes: ["wdth"],
  display: "swap",
  subsets: ["latin", "latin-ext"],
  variable: "--font-anek",
});
