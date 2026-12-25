/** Where to send someone after signing in: a path on this site, whatever the link says. */
export function getSafeRedirectPath(
  next: string | null,
  origin: string
): string {
  if (!(next && URL.canParse(next, origin))) {
    return "/";
  }
  const url = new URL(next, origin);
  return url.origin === origin
    ? `${url.pathname}${url.search}${url.hash}`
    : "/";
}
