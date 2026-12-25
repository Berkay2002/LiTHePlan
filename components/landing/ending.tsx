import type { ComponentProps } from "react";
import { Start } from "./start";

/** The way in once more, as the piece that fills the last open place. */
export function Ending(props: ComponentProps<typeof Start>) {
  return (
    <section className="ending">
      <h2 className="wrap">Now plan yours.</h2>
      <Start {...props} />
      <p className="wrap">Free, and made by someone who studied at LiU.</p>
    </section>
  );
}
