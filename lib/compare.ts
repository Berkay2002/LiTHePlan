/** More than four can't be told apart by eye. */
export const MOST_COMPARED = 4;

/** "/compare/TDDE01-TBMI26": the address holds the whole comparison, in the order given. The first four count. */
export const compareHref = (ids: string[]): string =>
  `/compare/${[...new Set(ids.map((id) => id.toUpperCase()))].slice(0, MOST_COMPARED).join("-")}`;

export interface ComparedCodes {
  /** What to compare, each once and in capitals. */
  codes: string[];
  /** More than there is room for. */
  tooMany: string[];
}

/** Longer than this is nobody's link. */
const MAX_LENGTH = 200;

/** Reads the codes of an address written by `compareHref`, or by hand. */
export function readCompared(segment: string): ComparedCodes {
  const codes = [
    ...new Set(
      segment
        .slice(0, MAX_LENGTH)
        .toUpperCase()
        .split(/[^\p{L}\d]+/u)
        .filter(Boolean)
    ),
  ];
  return {
    codes: codes.slice(0, MOST_COMPARED),
    tooMany: codes.slice(MOST_COMPARED),
  };
}
