import Link from "next/link";
import type { ComponentProps } from "react";

const classes = (quiet?: boolean, className = "") =>
  `button ${quiet ? "button-quiet" : ""} ${className}`;

/** Filled for the one thing to do here; `quiet` (outlined) for everything beside it. */
export function Button({
  className,
  quiet,
  type = "button",
  ...props
}: ComponentProps<"button"> & { quiet?: boolean }) {
  return (
    <button className={classes(quiet, className)} type={type} {...props} />
  );
}

/** A link that looks like a button. For links in text, use the class `text-link`. */
export function ButtonLink({
  className,
  quiet,
  ...props
}: ComponentProps<typeof Link> & { quiet?: boolean }) {
  return <Link className={classes(quiet, className)} {...props} />;
}
