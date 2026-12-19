export function authDestination(search: string, profileComplete = true) {
  const requested = new URLSearchParams(search).get("returnTo")
  const destination =
    requested &&
    (/^\/feedback(?:\?|$)/.test(requested) ||
      /^\/rooms\/[1-9]\d*(?:\?[^#]*)?$/.test(requested))
      ? requested
      : "/"
  return profileComplete
    ? destination
    : "/complete-profile" +
        (destination === "/"
          ? ""
          : "?returnTo=" + encodeURIComponent(destination))
}
