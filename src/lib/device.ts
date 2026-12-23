/** What this visitor and this device want. */
export const calm = matchMedia("(prefers-reduced-motion: reduce)");

/** Phones and small windows: draw the cats less often, at a lower resolution. */
export const small = matchMedia("(max-width: 700px), (pointer: coarse)").matches;
