type Role =
  | "clash"
  | "gap"
  | "ground"
  | "ink"
  | "onClash"
  | "onInk"
  | "sheet"
  | "soft";

const read = (theme = "{}") => JSON.parse(theme) as Record<Role, string>;

/** The colours of app/globals.css, for what can't read CSS: share pictures, the manifest, the browser's own bar. */
export const COLOURS = {
  dark: read(process.env.COLOURS_DARK),
  light: read(process.env.COLOURS_LIGHT),
};
