const TYPED = /(?<=\p{L})'(?=\p{L})|(?<=s)'(?= )/gu;
const DASH = /(?<=[\p{L}\p{N})] )-(?= \p{L})/gu;
/** What a text brought along from a word processor, as JSON writes it: a control character, or a space without width. */
const INVISIBLE = /\\u00[01][\da-f]|\u200b|\u00ad(?=-)/gu;
/** A soft hyphen in "state-of-the-art": a browser hides it, and the words run together. */
const SOFT_HYPHEN = /\u00ad ?(?=\p{L})/gu;

/**
 * The university types ', and the site writes ’. It types " - " in one name and " – " in the next, and the site always
 * the longer. Its files stay as they were read, so this is done as they are loaded: every text in `data`, but not
 * quotation marks around a word. Nothing invisible is left in a word.
 */
export const withApostrophes = <Data>(data: Data): Data =>
  JSON.parse(
    JSON.stringify(data)
      .replace(TYPED, "’")
      .replace(DASH, "–")
      .replace(INVISIBLE, "")
      .replace(SOFT_HYPHEN, "-")
  );
