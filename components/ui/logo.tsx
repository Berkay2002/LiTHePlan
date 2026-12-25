/** The logo is assets/logo.svg, for the header, the footer, print and the share pictures (lib/share-picture.tsx). */
export function Logo() {
  return (
    <span
      aria-label="LiTHePlan"
      className="logo"
      // biome-ignore lint/security/noDangerouslySetInnerHtml: our own file, read when the site is built
      dangerouslySetInnerHTML={{ __html: process.env.LOGO ?? "" }}
      role="img"
    />
  );
}
