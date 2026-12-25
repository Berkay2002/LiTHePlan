/** Where to send someone after signing in: a path on this site, whatever the link says. */
export function getSafeRedirectPath(
  next: string | null,
  origin: string
): string {
  if (!(next && URL.canParse(next, origin))) {
    return "/";
  }
  const url = new URL(next, origin);
  // One slash exactly: blob: addresses report this origin too, and "//host" is another site
  return url.origin === origin && /^\/(?!\/)/.test(url.pathname)
    ? `${url.pathname}${url.search}${url.hash}`
    : "/";
}
