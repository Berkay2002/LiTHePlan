const ENTITIES: Record<string, string> = {
  amp: "&",
  apos: "'",
  gt: ">",
  lt: "<",
  mdash: "—",
  nbsp: " ",
  ndash: "–",
  quot: '"',
};

const decode = (value: string) =>
  value.replace(/&(#x[\da-f]+|#\d+|\w+);/gi, (whole, name: string) => {
    if (name[0] !== "#") {
      const character = ENTITIES[name];
      if (!character) {
        throw new Error(`Unknown entity ${whole}`);
      }
      return character;
    }
    const hex = name[1].toLowerCase() === "x";
    return String.fromCodePoint(
      Number.parseInt(name.slice(hex ? 2 : 1), hex ? 16 : 10)
    );
  });

/** The visible text of a piece of HTML on one line. */
export const text = (html: string) =>
  decode(html.replace(/<[^>]+>/g, " "))
    .replace(/\s+/g, " ")
    .trim();

export const cells = (row: string) =>
  [...row.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map((cell) => text(cell[1]));

/** The match, or a stop: a page that no longer looks as expected must never become course data. */
export function required(pattern: RegExp, value: string, where: string) {
  const match = value.match(pattern);
  if (!match) {
    throw new Error(`${where}: ${pattern} not found in "${value.slice(0, 80)}"`);
  }
  return match;
}
