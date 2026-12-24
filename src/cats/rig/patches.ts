/** Her fur, laid out flat: where each part of her is on that sheet. */
import type { Patch } from "./solid";

/** How big the sheet is, in her own units. */
export const SHEET = [224, 204] as const;

const cut = (x: number, y: number, w: number, h: number): Patch => [
  x / SHEET[0],
  y / SHEET[1],
  w / SHEET[0],
  h / SHEET[1],
];

/**
 * Along a patch is along that part; across it is all the way round, from one side of her belly over
 * her back to the other. On a leg, "back" is the front of the leg. Her face and the back of her
 * head are round, the way you would see them.
 */
export const patches = {
  trunk: cut(1, 1, 70, 86),
  neck: cut(74, 1, 28, 62),
  thighR: cut(105, 1, 34, 40),
  thighL: cut(140, 1, 34, 40),
  foreR: cut(175, 1, 44, 30),
  foreL: cut(175, 34, 44, 30),
  hindR: cut(175, 67, 46, 36),
  hindL: cut(175, 106, 46, 36),
  tail: cut(1, 90, 100, 34),
  pawFR: cut(104, 62, 14, 28),
  pawFL: cut(121, 62, 14, 28),
  pawHR: cut(138, 62, 14, 28),
  pawHL: cut(155, 62, 14, 28),
  face: cut(1, 128, 74, 74),
  nape: cut(78, 128, 74, 74),
  earOut: cut(155, 146, 24, 26),
  earIn: cut(182, 146, 24, 26),
} as const;

/** What her tie is cut from, on the coat with her clothes. */
export const ribbon = cut(75, 66, 26, 20);

/** What they wear on their heads at Christmas: in the corner nothing else needs. */
export const trimmings = {
  felt: cut(156, 176, 28, 25),
  fluff: cut(188, 176, 14, 25),
  horn: cut(206, 176, 14, 25),
} as const;

/** What Fishy is made of. He is on every coat, because either of them may have him. */
export const felt = cut(105, 94, 67, 31);

export type Where = keyof typeof patches;
