/** Colours, and how the two of them are built. */
import { INDIGO, INK, PAPER } from "../../drawing/colours";
import type { Pt } from "../../drawing/pencil";

export type Coat = "calico" | "tabby";

export type Theme = { paper: string; lead: string; ginger: string; blush: string };

/** What comes out of her eyes, very rarely. */
export const LASER = "#e2563c";

/** What they are drawn with: the same three colours as the page, and a blush. */
export const theme: Theme = { paper: PAPER, lead: INK, ginger: INDIGO, blush: "#e59a8c" };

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
  tail: number;
  tailWidth: number;
  limb: number;
  eye: Pt;
  gap: number;
  lid: number;
  sag: number;
  waist: number;
  cheek: number;
  brush: number;
  carry: number;
  loose: number;
  /** How far her muzzle stands out of her face, and how deep her head is from front to back. */
  muzzle: number;
  deep: number;
  /** How big her paws are. */
  paw: number;
};

export const builds: Record<Coat, Build> = {
  calico: {
    long: 1.16,
    rise: 7.5,
    plump: 1,
    head: [24.5, 22.5],
    ear: [0.84, 1.82],
    tail: 1.46,
    tailWidth: 5.8,
    limb: -0.5,
    eye: [17, 20.5],
    gap: 25,
    lid: 1,
    sag: 0.6,
    waist: 2,
    cheek: -0.11,
    brush: 0.34,
    carry: -0.3,
    loose: 0.04,
    muzzle: 0.1,
    deep: 0.94,
    paw: 0.95,
  },
  tabby: {
    long: 1.18,
    rise: 2.8,
    plump: 7.2,
    head: [29, 23.5],
    ear: [0.93, 1.45],
    tail: 1.12,
    tailWidth: 5,
    limb: 1.4,
    eye: [15.5, 18.5],
    gap: 25,
    lid: 0.94,
    sag: 2.6,
    waist: 0.4,
    cheek: 0.1,
    brush: -0.4,
    carry: 0.12,
    loose: 0.11,
    muzzle: 0.09,
    deep: 0.92,
    paw: 0.98,
  },
};

/** The hand that draws them: a soft pencil. */
export const hand = {
  /** The line round her and the line inside her: how thick, how much of it goes over itself again, and how unsteady it is. */
  line: { out: 1.5, in: 1.3, again: 0.55, rough: 1 },
  /** Pencil strokes in the shade under her, 0 to 1. */
  hatch: 0.55,
  /** The strokes her fur is painted with: how long and how wide, how many over one another, how much they differ, and how much of the fine detail in her markings they show. */
  fur: { long: 8.5, wide: 3, over: 2.2, vary: 0.05, fine: 0.55 },
};
