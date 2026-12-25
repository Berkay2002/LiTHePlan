/** "HT 2025" as English readers write it. The university's plans use the Swedish short forms. */
export const inEnglish = (text: string) =>
  text
    .replace(/\badmitted (HT|VT) /g, "admitted in $1 ")
    .replace(/\bHT (?=\d{4})/g, "autumn ")
    .replace(/\bVT (?=\d{4})/g, "spring ");
