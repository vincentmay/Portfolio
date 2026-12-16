/** Curved ground: the height of a perch at a given distance along it. The scene draws it, the cats walk on it. */
export const slopes = new WeakMap<HTMLElement, (along: number) => number>();
