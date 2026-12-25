const TYPED = /(?<=\p{L})'(?=\p{L})|(?<=s)'(?= )/gu;
const DASH = /(?<=[\p{L}\p{N})] )-(?= \p{L})/gu;

/**
 * The university types ', and the site writes ’. It types " - " in one name and " – " in the next, and the site always
 * the longer. Its files stay as they were read, so this is done as they are loaded: every text in `data`, but not
 * quotation marks around a word.
 */
export const withApostrophes = <Data>(data: Data): Data =>
  JSON.parse(JSON.stringify(data).replace(TYPED, "’").replace(DASH, "–"));
