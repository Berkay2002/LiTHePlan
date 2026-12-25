import type { ReactNode } from "react";
import { readLines } from "@/lib/course-page";

/* biome-ignore-start lint/suspicious/noArrayIndexKey: a fixed text can say the same line twice */
/** A text of the university's: its lines as paragraphs, and the points it typed as a list. */
export const Lines = ({
  say = (line) => line,
  text,
}: {
  say?: (line: string) => ReactNode;
  text: string;
}) =>
  readLines(text).map((part, index) =>
    typeof part === "string" ? (
      <p key={index}>{say(part)}</p>
    ) : (
      <ul key={index}>
        {part.map((point, at) => (
          <li key={at}>{say(point)}</li>
        ))}
      </ul>
    )
  );
/* biome-ignore-end lint/suspicious/noArrayIndexKey: a fixed text can say the same line twice */
