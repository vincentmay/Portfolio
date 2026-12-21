/** Colours, and how the two of them are built. */
import type { Pt } from "./pencil";

export type Coat = "calico" | "tabby";

export type Theme = { paper: string; lead: string; ginger: string; blush: string };

/** What comes out of her eyes, very rarely. */
export const LASER = "#e2563c";

export const theme: Theme = {
  paper: "#f1eee6",
  lead: "#26211d",
  ginger: "#dc9a5f",
  blush: "#e59a8c",
};

/** Their real colours, taken from photos and calmed down a little. */
export type Ink = Record<
  | "base" | "far" | "dark" | "back" | "soft" | "warm" | "deep" | "glow" | "white" | "paw" | "ear"
  | "nose" | "eye" | "seam" | "hint",
  string
>;

export const inks: Record<Coat, Ink> = {
  calico: {
    base: "#2d2724",
    far: "#231e1b",
    dark: "#2d2724",
    back: "#2d2724",
    soft: "#e9bd8d",
    warm: "#d99a62",
    deep: "#9a6238",
    glow: "#efcfa6",
    white: "#fbf6ec",
    paw: "#fbf6ec",
    ear: "#c9978a",
    nose: "#dc8f86",
    eye: "#ccd06f",
    seam: "#7d6957",
    hint: "#75624f",
  },
  tabby: {
    base: "#8c8071",
    far: "#71665a",
    dark: "#3a322b",
    back: "#6a5f53",
    soft: "#b3a796",
    warm: "#a67c58",
    deep: "#7d5c40",
    glow: "#b3a796",
    white: "#f3ece0",
    paw: "#a89c8c",
    ear: "#c4a598",
    nose: "#b5654f",
    eye: "#b9cd98",
    seam: "#3a322b",
    hint: "#4a4037",
  },
};

/**
 * Two bodies, and either one should be clear from her shadow alone. Manuka stands on long legs, with a small
 * pointed face, tall ears and a bottle brush held straight up. Marla is a loaf: low, round, broad in the cheeks,
 * with small ears far apart and a shorter tail that runs out to a point.
 */
export type Build = {
  long: number;
  rise: number;
  plump: number;
  head: Pt;
  ear: Pt;
  /** How far from the middle of her head her ears begin. */
  ears: number;
  tail: number;
  tailWidth: number;
  limb: number;
  eye: Pt;
  gap: number;
  /** How far her eyes are tilted, their outer corners up, in radians. */
  slant: number;
  lid: number;
  sag: number;
  waist: number;
  cheek: number;
  brush: number;
  carry: number;
  loose: number;
  /** How far down her face her nose and mouth are, in degrees. */
  snout: number;
  /** How far her muzzle stands out of her face, and how deep her head is from front to back. */
  muzzle: number;
  deep: number;
  /** How big her paws are. */
  paw: number;
  /** How thick her neck is where it meets her head, as a share of her head. */
  neck: number;
};

export const builds: Record<Coat, Build> = {
  calico: {
    long: 1.16,
    rise: 6.5,
    plump: 2.6,
    head: [23.4, 21],
    ear: [0.98, 1.62],
    ears: 0.22,
    tail: 1.36,
    tailWidth: 6,
    limb: -0.4,
    eye: [16.6, 19],
    gap: 26,
    slant: 0.12,
    lid: 1,
    sag: 1.4,
    waist: 1.2,
    cheek: -0.09,
    brush: 0.3,
    carry: -0.3,
    loose: 0.05,
    snout: 3.5,
    muzzle: 0.12,
    deep: 0.95,
    paw: 0.94,
    neck: 0.62,
  },
  tabby: {
    long: 1.2,
    rise: 2.6,
    plump: 8,
    head: [28, 22.4],
    ear: [1, 1.36],
    ears: 0.36,
    tail: 1.1,
    tailWidth: 4.7,
    limb: 1.2,
    eye: [15.2, 17.4],
    gap: 25.5,
    slant: 0,
    lid: 0.94,
    sag: 3.2,
    waist: 0,
    cheek: 0.1,
    brush: -0.3,
    carry: 0.12,
    loose: 0.11,
    snout: 2.5,
    muzzle: 0.12,
    deep: 0.94,
    paw: 0.98,
    neck: 0.76,
  },
};

/** The hand that draws them: a soft pencil. */
export const hand = {
  /** The line round her and the line inside her: how thick, how much of it goes over itself again, and how unsteady it is. */
  line: { out: 1.35, in: 1.05, again: 0.5, rough: 1 },
  /** Pencil strokes in the shade under her, 0 to 1. */
  hatch: 0,
  /** The strokes her fur is painted with: how long and how wide, how many over one another, and how much they differ. */
  fur: { long: 7, wide: 1.5, over: 2.8, vary: 0.1 },
};
