import { type Household, type Options } from "./household";

/**
 * The one way the cats get onto a page. They come on their own, so nothing waits for them, and they are
 * gone with `signal`. No cats if they are not wanted any more by then, or this browser cannot draw them.
 */
export async function bringCats(options: Options): Promise<Household | undefined> {
  const { Household, ready } = await import("./household"),
    { signal } = options;
  if (!(await ready(signal))) return;
  const home = new Household(options);
  signal.addEventListener("abort", () => home.leave());
  if (import.meta.env.DEV) void import("./debug").then((cats) => Object.assign(window, { home, cats }));
  return home;
}
