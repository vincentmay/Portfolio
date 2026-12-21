/**
 * Her fur, painted once and laid out flat: every part of her has a patch of its own, and both of
 * her flanks are on it, so her markings are on her and not on the picture of her. Along a patch is
 * along that part; across it is all the way round, from one side of her belly over her back to the
 * other. On a leg, "back" is the front of the leg.
 */
import { type Coat, inks } from "./look";
import type { Pt } from "./pencil";
import { Skin } from "./skin";
import type { Patch } from "./solid";

const { asin, PI, abs, sin, sign } = Math;

/** How big the whole thing is in her own units, and how many pixels one of those gets. */
const SHEET = 204.8,
  FINE = 5;

const cut = (x: number, y: number, w: number, h: number): Patch => [
  x / SHEET,
  y / SHEET,
  w / SHEET,
  h / SHEET,
];

export const patches = {
  trunk: cut(1, 1, 70, 86),
  neck: cut(74, 1, 28, 62),
  thighR: cut(105, 1, 32, 58),
  thighL: cut(140, 1, 32, 58),
  tail: cut(1, 90, 100, 34),
  foreR: cut(105, 62, 44, 30),
  foreL: cut(152, 62, 44, 30),
  hindR: cut(105, 95, 46, 36),
  hindL: cut(154, 95, 46, 36),
  pawFR: cut(1, 127, 14, 28),
  pawFL: cut(18, 127, 14, 28),
  pawHR: cut(35, 127, 14, 28),
  pawHL: cut(52, 127, 14, 28),
  shoulderR: cut(70, 134, 22, 34),
  shoulderL: cut(95, 134, 22, 34),
} as const;

export type Where = keyof typeof patches;

/** One flank of a patch, in the coordinates every marking is given in: `s` along it, `v` from her back, -1, down to her belly, 1. */
class Hide extends Skin {
  constructor(
    [x, y, w, h]: Patch,
    private readonly side: 1 | -1,
  ) {
    const mid = (y + h * (side > 0 ? 0.75 : 0.25)) * SHEET;
    super(
      [
        [x * SHEET, mid],
        [(x + w) * SHEET, mid],
      ],
      [(h / 4) * SHEET, (h / 4) * SHEET],
      false,
    );
  }
  override at(s: number, v: number): Pt {
    const [a, b] = this.line,
      q = abs(v) < 1 ? asin(v) / (PI / 2) : sign(v) + (v - sign(v)) * 0.5;
    return [a[0] + (b[0] - a[0]) * s, a[1] + q * this.radii[0] * this.side];
  }
}

const made = new Map<string, HTMLCanvasElement>();

export function coatOf(coat: Coat) {
  let sheet = made.get(coat);
  if (!sheet) made.set(coat, (sheet = paint(coat)));
  return sheet;
}

function paint(coat: Coat) {
  const sheet = document.createElement("canvas");
  sheet.width = sheet.height = SHEET * FINE;
  const c = sheet.getContext("2d")!,
    ink = inks[coat];
  c.scale(FINE, FINE);
  c.lineCap = c.lineJoin = "round";
  c.fillStyle = ink.base;
  c.fillRect(0, 0, SHEET, SHEET);
  /** Both flanks of a patch. `f` gets the fur of one, and whether it is her right. */
  const on = (where: Where, f: (h: Hide, right: boolean) => void) => {
    const [x, y, w, h] = patches[where].map((v) => v * SHEET);
    c.save();
    c.beginPath();
    c.rect(x - 1, y - 1, w + 2, h + 2);
    c.clip();
    f(new Hide(patches[where], -1), false);
    f(new Hide(patches[where], 1), true);
    c.restore();
  };
  (coat === "calico" ? calico : tabby)(c, on);
  for (const [where, hind] of [
    ["pawFR", 0],
    ["pawFL", 0],
    ["pawHR", 1],
    ["pawHL", 1],
  ] as const)
    toes(c, coat, patches[where], !!hind);
  return sheet;
}

type On = (where: Where, f: (h: Hide, right: boolean) => void) => void;

/** Black, with apricot brushed through it the way the hair lies, a white belly and bib, and white socks. */
function calico(c: CanvasRenderingContext2D, on: On) {
  const ink = inks.calico,
    mix = [ink.warm, ink.deep, ink.warm, ink.soft, ink.deep];
  on("trunk", (h, right) => {
    // her other side is not a mirror of this one: other patches, elsewhere
    for (const [s, v, rs, rv, seed, n] of right
      ? [
          [0.66, -0.5, 0.14, 0.4, 41, 7],
          [0.46, -0.2, 0.12, 0.44, 45, 7],
          [0.26, -0.62, 0.13, 0.36, 42, 6],
          [0.86, -0.42, 0.07, 0.34, 43, 4],
          [0.6, 0.38, 0.1, 0.2, 44, 4],
          [0.2, 0.1, 0.07, 0.3, 46, 4],
        ]
      : [
          [0.54, -0.56, 0.15, 0.36, 141, 7],
          [0.82, -0.3, 0.09, 0.36, 142, 6],
          [0.34, -0.1, 0.12, 0.4, 143, 7],
          [0.14, -0.5, 0.07, 0.3, 145, 4],
          [0.64, 0.3, 0.09, 0.24, 144, 4],
        ])
      h.brindle(c, s, v, rs, rv, mix, seed, n);
    h.hairs(c, 30, right ? 16 : 17, ink.hint, { from: [0.14, -0.9], to: [0.9, 0.9], long: 6 });
    h.hairs(c, 14, right ? 17 : 18, "#1a1613", {
      from: [0.2, -0.8],
      to: [0.84, 0.2],
      long: 7,
      width: 1,
      alpha: 0.8,
    });
    h.zone(c, 0.2, 0.92, (t) => 0.93 - 0.16 * sin(t * PI), () => 1.3, ink.white, 0.05);
    // her bib: from between her front legs up into her throat
    h.zone(c, 0.8, 1.02, (t) => 0.76 - 1.7 * t ** 1.4, () => 1.4, ink.white, 0.07, 12);
    h.hairs(c, 10, 18, ink.soft, { from: [0.3, 0.86], to: [0.9, 0.98], long: 6, alpha: 0.8 });
  });
  on("neck", (h, right) => {
    h.brindle(c, 0.5, right ? -0.5 : -0.2, 0.3, 0.34, mix, right ? 51 : 52, 5);
    h.hairs(c, 12, 53, ink.hint, { long: 6 });
    h.zone(c, -0.05, 1.05, (t) => 0.02 + 0.08 * sin(t * PI), () => 1.4, ink.white, 0.07, 12);
    h.hairs(c, 6, 54, ink.soft, { from: [0.1, 0.4], to: [0.9, 0.95], long: 6, alpha: 0.7 });
  });
  for (const where of ["thighR", "thighL"] as const)
    on(where, (h, right) => {
      if (right !== (where === "thighR")) return h.hairs(c, 6, 60, ink.hint, { long: 7 });
      h.brindle(c, 0.44, 0.1, 0.34, 0.62, [ink.warm, ink.warm, ink.deep], right ? 21 : 22, 8);
      h.hairs(c, 12, 8, ink.hint, { long: 8 });
      h.hairs(c, 8, 9, ink.deep, { from: [0.2, -0.5], to: [0.8, 0.5], long: 8 });
    });
  for (const where of ["shoulderR", "shoulderL"] as const)
    on(where, (h) => h.hairs(c, 6, 61, ink.hint, { long: 7 }));
  for (const [where, out, seed] of [
    ["foreR", true, 12],
    ["foreL", false, 13],
    ["hindR", true, 5],
    ["hindL", false, 6],
  ] as const)
    on(where, (h, right) => {
      const hind = seed < 10;
      if (right === out)
        h.brindle(c, hind ? 0.42 : 0.3, 0.2, 0.16, 0.42, [ink.warm, ink.deep], seed, 4);
      h.hairs(c, 9, seed, ink.hint, { to: [0.74, 0.9], long: 5 });
      h.dip(c, hind ? 0.8 : 0.84, ink.white);
    });
  on("tail", (h, right) => {
    // black, with ginger brindled into it in a few loose, ragged patches: not rings
    for (const [s, v, rs, rv, seed, n] of [
      [0.3, right ? 0.1 : -0.3, 0.12, 0.8, 71, 6],
      [0.56, right ? -0.2 : 0.2, 0.09, 0.75, 72, 5],
      [0.76, right ? 0.3 : -0.4, 0.06, 0.6, 73, 4],
    ]) {
      h.patch(c, s, v, rs * 0.8, rv * 0.85, ink.warm, 0.18);
      h.brindle(c, s, v, rs, rv, [ink.deep, ink.warm, ink.base], seed, n);
    }
    h.hairs(c, 22, 24, ink.base, { long: 9, width: 1, alpha: 0.75 });
    h.hairs(c, 12, 25, ink.hint, { long: 9 });
  });
}

/** Smoky: a dark back, stripes running down from it like the bones of a fish, rust showing through, a white bib. */
function tabby(c: CanvasRenderingContext2D, on: On) {
  const ink = inks.tabby;
  on("trunk", (h, right) => {
    h.zone(c, 0.16, 0.9, (t) => 0.95 - 0.2 * sin(t * PI), () => 1.3, ink.soft, 0.05);
    h.patch(c, 0.38, right ? 0.26 : 0.1, 0.07, 0.28, ink.warm);
    h.patch(c, 0.66, right ? 0.1 : 0.3, 0.08, 0.26, ink.warm);
    h.zone(c, 0.02, 0.98, () => -1, (t) => -0.92 + 0.2 * sin(t * PI), ink.back, 0.05, 22);
  });
  on("trunk", (h, right) => {
    // one dark line down her spine, and the rest of them come off it and run down and back
    h.zone(c, 0.03, 0.97, () => -1, (t) => -0.992 + 0.012 * sin(t * PI), ink.dark, 0.002, 12);
    for (const [i, s] of [0.12, 0.24, 0.36, 0.48, 0.6, 0.72, 0.83].entries())
      h.stripe(c, s, -1, (i % 2 ? 0.5 : 0.2) + (right ? 0 : 0.1), 5, ink.dark, -0.06, -0.03);
    h.zone(c, 0.82, 1.02, (t) => 0.7 - 1.5 * t ** 1.4, () => 1.4, ink.white, 0.07, 12);
    h.hairs(c, 40, right ? 16 : 17, ink.dark, { from: [0.14, -0.95], to: [0.9, 0.9], long: 7, alpha: 0.42 });
    h.hairs(c, 16, right ? 17 : 18, ink.soft, { from: [0.14, -0.5], to: [0.9, 0.8], long: 7, alpha: 0.6 });
  });
  on("neck", (h) => {
    h.zone(c, -0.05, 1.05, () => -1, () => -0.86, ink.back, 0.05);
    for (const s of [0.36, 0.66]) h.stripe(c, s, -1, 0.3, 4.6, ink.dark, -0.03);
    h.zone(c, -0.05, 1.05, (t) => 0.2 + 0.06 * t, () => 1.4, ink.white, 0.07, 12);
    h.hairs(c, 16, 53, ink.dark, { to: [0.98, 0.1], long: 6, alpha: 0.42 });
  });
  for (const where of ["thighR", "thighL"] as const)
    on(where, (h, right) => {
      if (right !== (where === "thighR")) return;
      h.patch(c, 0.54, 0.16, 0.2, 0.34, ink.warm);
      for (const s of [0.24, 0.44, 0.64, 0.82])
        h.stripe(c, s, 1.1, -0.2 + abs(s - 0.5), 4.4, ink.dark, -0.06);
      h.hairs(c, 16, 8, ink.dark, { long: 8, alpha: 0.4 });
    });
  for (const where of ["shoulderR", "shoulderL"] as const)
    on(where, (h) => h.hairs(c, 8, 61, ink.dark, { long: 7, alpha: 0.4 }));
  for (const [where, out, seed] of [
    ["foreR", true, 12],
    ["foreL", false, 13],
    ["hindR", true, 5],
    ["hindL", false, 6],
  ] as const)
    on(where, (h, right) => {
      for (const s of seed > 9 ? [0.4, 0.54, 0.68, 0.82] : [0.42, 0.56, 0.7, 0.84])
        h.stripe(c, s, right === out ? 1.1 : -1.1, right === out ? -0.7 : 0.2, 3.6, ink.dark, 0.03);
      h.hairs(c, 9, seed, ink.dark, { long: 6, alpha: 0.4 });
    });
  on("tail", (h, right) => {
    h.zone(c, -0.05, 1.05, () => -1.3, () => -0.2, ink.back, 0.05);
    for (const s of [0.16, 0.29, 0.42, 0.54]) h.ring(c, s, 5, ink.dark, 0.3);
    h.dip(c, 0.64, ink.dark);
    if (right) h.streak(c, [0.84, -0.5], [1, -0.2], 0.5, ink.white); // one side of the tip only. you have to know her
    h.hairs(c, 22, 24, ink.dark, { long: 9, alpha: 0.45 });
  });
}

/** Three gaps between four toes, and what is under them. */
function toes(c: CanvasRenderingContext2D, coat: Coat, patch: Patch, hind: boolean) {
  const [x, y, w, h] = patch.map((v) => v * SHEET),
    ink = inks[coat],
    calico = coat === "calico",
    dipped = !calico && patch === patches.pawFR; // she stepped into the milk once
  c.save();
  c.beginPath();
  c.rect(x - 1, y - 1, w + 2, h + 2);
  c.clip();
  c.fillStyle = calico ? ink.white : ink.paw;
  c.fillRect(x - 1, y - 1, w + 2, h + 2);
  if (dipped) {
    c.fillStyle = ink.white;
    c.fillRect(x + w * 0.5, y - 1, w, h + 2);
  }
  /** Along the paw, and how far round it: 0 is the back of it, a half is underneath. */
  const at = (s: number, a: number): Pt => [x + w * s, y + h * (0.5 + a)];
  // between her toes: straight over the front of the paw, from the top of it down to the floor
  c.strokeStyle = "#26211d";
  c.lineWidth = 0.9;
  for (const z of [-0.62, -0.2, 0.2, 0.62]) {
    const r = Math.sqrt(1 - z * z);
    c.beginPath();
    for (let i = 0; i <= 10; i++) {
      const b = 0.62 - (i / 10) * 1.15,
        p = at((1 + r * Math.cos(b)) / 2, Math.atan2(z, r * sin(b)) / (2 * PI));
      if (i) c.lineTo(...p);
      else c.moveTo(...p);
    }
    c.stroke();
  }
  c.fillStyle = calico ? "#d99a90" : "#5b4a42";
  for (const side of [-1, 1]) {
    c.beginPath();
    c.ellipse(...at(0.46, side * 0.5), w * 0.15, h * 0.12, 0, 0, PI * 2);
    c.fill();
    for (const a of [0.45, 0.35]) {
      c.beginPath();
      c.ellipse(...at(hind ? 0.8 : 0.79, side * a), w * 0.075, h * 0.034, 0, 0, PI * 2);
      c.fill();
    }
  }
  c.restore();
}
