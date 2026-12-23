/** The three colours all of it is drawn in. paper.css knows them as --bone, --ink and --indigo. */
export const PAPER = "#e7e5dc",
  INK = "#14120f",
  /** For whatever is not of this world: stars, notes, and what is next. */
  INDIGO = "#6f72dc";

/** #rrggbb as three numbers from 0 to 255. */
export const channels = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
