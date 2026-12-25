/** What a page is about, for search engines. */
export function JsonLd({ graph }: { graph: object[] }) {
  return (
    <script
      // biome-ignore lint/security/noDangerouslySetInnerHtml: JSON-LD has to be raw text, and a "<" in the university's texts is escaped
      dangerouslySetInnerHTML={{
        __html: JSON.stringify({
          "@context": "https://schema.org",
          "@graph": graph,
        }).replaceAll("<", "\\u003c"),
      }}
      type="application/ld+json"
    />
  );
}
