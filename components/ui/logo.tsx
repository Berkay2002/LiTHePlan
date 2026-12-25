/** The mark: LiTH in bold, the e in the logo's own colour, Plan in light, on one line. */
export function Logo({ size = "1.625rem" }: { size?: string }) {
  return (
    <span className="logo" style={{ fontSize: size }}>
      <b>LiTH</b>
      <span className="logo-e">e</span>
      Plan
    </span>
  );
}
