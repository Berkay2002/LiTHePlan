// Characters 160 to 255 in order, which is how HTML names them.
const LATIN_1 =
  "nbsp iexcl cent pound curren yen brvbar sect uml copy ordf laquo not shy reg macr deg plusmn sup2 sup3 acute micro para middot cedil sup1 ordm raquo frac14 frac12 frac34 iquest Agrave Aacute Acirc Atilde Auml Aring AElig Ccedil Egrave Eacute Ecirc Euml Igrave Iacute Icirc Iuml ETH Ntilde Ograve Oacute Ocirc Otilde Ouml times Oslash Ugrave Uacute Ucirc Uuml Yacute THORN szlig agrave aacute acirc atilde auml aring aelig ccedil egrave eacute ecirc euml igrave iacute icirc iuml eth ntilde ograve oacute ocirc otilde ouml divide oslash ugrave uacute ucirc uuml yacute thorn yuml";

const ENTITIES: Record<string, string> = {
  ...Object.fromEntries(
    LATIN_1.split(" ").map((name, index) => [
      name,
      String.fromCodePoint(160 + index),
    ])
  ),
  amp: "&",
  apos: "'",
  bull: "•",
  gt: ">",
  hellip: "…",
  ldquo: "“",
  lsquo: "‘",
  lt: "<",
  mdash: "—",
  ndash: "–",
  quot: '"',
  rdquo: "”",
  rsquo: "’",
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
    throw new Error(
      `${where}: ${pattern} not found in "${value.slice(0, 80)}"`
    );
  }
  return match;
}

/** Old syllabuses break their lines by hand. Where a sentence plainly runs on, the break goes. */
const HAND_BREAK =
  /(,|\b(?:a|an|and|as|by|for|from|in|of|on|or|the|to|with|att|av|eller|en|ett|för|i|med|och|om|på|samt|som|till))\s*<br ?\/?>\s*/gi;

/** The visible text with one line per paragraph or list item. */
export const paragraphs = (html: string) =>
  html
    .replace(HAND_BREAK, "$1 ")
    .replace(/<li[^>]*>/g, "\n• ")
    .split(/<\/?(?:p|br|ul|ol|div|h\d|table|tr)\b[^>]*>|\n(?=• )|<\/li>/)
    .map(text)
    .filter((line) => line && line !== "•")
    .join("\n");
