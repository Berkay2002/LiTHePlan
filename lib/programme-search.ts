import { simplify } from "@/lib/course-query";
import type { Catalogue, Programme } from "@/types/course";

export type LeftOutProgramme = NonNullable<Catalogue["leftOut"]>[number];

const NOT_IN_WORD = /[^\p{L}\p{N}]+/u;
const KIND = /^Master['’]s Programme in |^Master of Science in /;
const KIND_WORDS =
  /^(master of science in|master['’]s programme in|civilingenjor(sprogram)? i|masterprogram i) /;

/** Programmes by the words of their English or Swedish name, or by code. */
export function findProgrammes<
  Item extends Pick<Programme, "code" | "name" | "nameSv">,
>(programmes: readonly Item[], text: string): Item[] {
  const wanted = simplify(text).trim();
  const words = wanted.split(NOT_IN_WORD);
  if (wanted.length < 3) {
    return [];
  }
  return programmes.filter(({ code, name, nameSv }) => {
    const names = [name, nameSv].map((value) =>
      simplify(value).replace(KIND_WORDS, "")
    );
    return (
      code.toLowerCase().startsWith(wanted) ||
      names.some((value) =>
        words.every((word) =>
          value.split(NOT_IN_WORD).some((part) => part.startsWith(word))
        )
      )
    );
  });
}

/** The group's heading already says that it is a master's programme. */
export const shortenProgramme = (name: string) =>
  name.replace(KIND, "").replaceAll(" - ", " – ");
