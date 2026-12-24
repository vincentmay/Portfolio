let known: boolean | undefined;

/**
 * Christmas is from 1 December to 6 January by the visitor's own clock, so it goes up and comes down by itself.
 * `/?christmas` puts it up on any other day, `/?christmas=off` takes it down, for as long as the site stays open.
 */
export function christmas() {
  if (known !== undefined) return known;
  const today = new Date(),
    asked = new URLSearchParams(location.search).get("christmas");
  return (known =
    asked === null
      ? today.getMonth() === 11 || (today.getMonth() === 0 && today.getDate() <= 6)
      : asked !== "off");
}
