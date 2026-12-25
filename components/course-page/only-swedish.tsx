import { languageOf } from "@/lib/course-page";

/** Above a text that suddenly isn't in English. */
export const OnlySwedish = ({ text }: { text: string }) =>
  languageOf(text) === "sv" ? (
    <p className="pb-2 text-[0.9375rem] text-soft" lang="en">
      The university has this only in Swedish.
    </p>
  ) : null;
