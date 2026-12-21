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
export const inks = {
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
  /** How thick her neck is where it meets her head, as a share of her head. */
  neck: number;
};

export const builds: Record<Coat, Build> = {
  calico: {
    long: 1.16,
    rise: 6.5,
    plump: 2.6,
    head: [21.5, 19.2],
    ear: [0.86, 1.56],
    tail: 1.36,
    tailWidth: 6,
    limb: -0.4,
    eye: [15.5, 17],
    gap: 27,
    lid: 1,
    sag: 1.4,
    waist: 1.2,
    cheek: 0.05,
    brush: 0.3,
    carry: -0.3,
    loose: 0.05,
    muzzle: 0.2,
    deep: 0.95,
    paw: 0.94,
    neck: 0.62,
  },
  tabby: {
    long: 1.2,
    rise: 2.6,
    plump: 8,
    head: [24.5, 20.2],
    ear: [0.92, 1.46],
    tail: 1.1,
    tailWidth: 4.7,
    limb: 1.2,
    eye: [14.5, 15.5],
    gap: 27,
    lid: 0.94,
    sag: 3.2,
    waist: 0,
    cheek: 0.1,
    brush: -0.3,
    carry: 0.12,
    loose: 0.11,
    muzzle: 0.18,
    deep: 0.94,
    paw: 0.98,
    neck: 0.76,
  },
};

export type Ink = Record<
  | "base" | "far" | "dark" | "back" | "soft" | "warm" | "deep" | "glow" | "white" | "paw" | "ear"
  | "nose" | "eye" | "seam" | "hint",
  string
>;

/** How they are drawn. The cats, what they do and how they move are the same in all of them. */
export type Style = "pencil" | "fur" | "ink";

export type Hand = {
  /** The line round her and the line inside her: how thick, and how much of it goes over itself again. */
  line: { out: number; in: number; again: number; rough: number; lead?: string; seam?: Record<Coat, string> };
  /** Pencil strokes in the shade under her, 0 to 1. */
  hatch: number;
  /** Ink that runs dry towards the ends of her, 0 to 1. */
  dry: number;
  /** Single hairs that stick out of her: how long, how wide, how far out. */
  hair?: [number, number, number];
  /** The strokes her fur is painted with: how long and how wide, how many over one another, how much they differ, and how much of the fine detail in her markings they show. */
  fur: { long: number; wide: number; over: number; vary: number; fine: number };
  eyes: "round" | "real" | "flat";
  build: Record<Coat, Partial<Build>>;
  inks: Record<Coat, Partial<Ink>>;
};

export const hands: Record<Style, Hand> = {
  pencil: {
    line: { out: 1.35, in: 1.05, again: 0.5, rough: 1 },
    hatch: 0.55,
    dry: 0,
    fur: { long: 7, wide: 1.5, over: 2.8, vary: 0.1, fine: 0.29 },
    eyes: "round",
    build: { calico: {}, tabby: {} },
    inks: { calico: {}, tabby: {} },
  },
  fur: {
    line: {
      out: 0.75,
      in: 0.7,
      again: 0.35,
      rough: 1.6,
      lead: "#2b231e",
      seam: { calico: "#8c7763", tabby: "#2b231e" },
    },
    hatch: 0.4,
    dry: 0,
    hair: [4.6, 0.9, 0.34],
    fur: { long: 7, wide: 1.15, over: 3, vary: 0.13, fine: 1 },
    eyes: "real",
    build: {
      calico: {
        head: [20.5, 18.6],
        ear: [0.84, 1.78],
        eye: [15, 14.5],
        gap: 28,
        muzzle: 0.36,
        deep: 0.98,
        rise: 12.5,
        plump: 1.4,
        limb: -0.8,
        paw: 0.88,
        tail: 1.46,
        tailWidth: 4.8,
        cheek: 0.04,
      },
      tabby: {
        head: [23.8, 20],
        ear: [0.9, 1.5],
        eye: [14, 13.5],
        gap: 28,
        muzzle: 0.3,
        deep: 0.96,
        rise: 6.5,
        plump: 4.6,
        limb: 0.6,
        paw: 0.94,
        tail: 1.2,
        tailWidth: 4.6,
        cheek: 0.13,
      },
    },
    inks: {
      calico: {
        base: "#231d1b",
        back: "#231d1b",
        dark: "#171312",
        warm: "#cf8f55",
        deep: "#8e5b34",
        soft: "#e8c79c",
        glow: "#ecd3b0",
        white: "#fbf7ef",
        paw: "#fbf7ef",
        ear: "#b98577",
        nose: "#d98f83",
        eye: "#c3cc72",
        hint: "#5e4a3a",
      },
      tabby: {
        base: "#80735f",
        back: "#554a3e",
        dark: "#2c2620",
        warm: "#a3784f",
        deep: "#6f4f34",
        soft: "#b9ab95",
        glow: "#cdbda3",
        white: "#f6f0e5",
        paw: "#8f826f",
        nose: "#b0604d",
        eye: "#b3cc9c",
      },
    },
  },
  ink: {
    line: { out: 0.8, in: 1.1, again: 0, rough: 0, seam: { calico: "#f1eee6", tabby: "#f1eee6" } },
    hatch: 0,
    dry: 1,
    fur: { long: 5, wide: 2, over: 3, vary: 0, fine: 0.2 },
    eyes: "flat",
    build: {
      calico: {
        head: [28, 23.4],
        ear: [0.8, 1.62],
        eye: [18, 21],
        gap: 28,
        muzzle: 0.03,
        rise: 8,
        limb: 0.5,
        paw: 0.86,
        tailWidth: 5.6,
        brush: 0.1,
        cheek: 0.04,
      },
      tabby: {
        head: [31, 24.2],
        ear: [0.86, 1.4],
        eye: [16.5, 19],
        gap: 28,
        muzzle: 0.03,
        limb: 1.6,
        paw: 0.88,
        cheek: 0.1,
      },
    },
    inks: {
      calico: {
        base: "#1d1a18",
        back: "#1d1a18",
        dark: "#1d1a18",
        warm: "#e08a3c",
        deep: "#c06f2b",
        soft: "#edb273",
        white: "#f8f4ea",
        paw: "#f8f4ea",
        ear: "#5a4640",
        nose: "#e59a8c",
        eye: "#e6d64f",
        hint: "#1d1a18",
      },
      tabby: {
        base: "#7b7064",
        back: "#4a423a",
        dark: "#262220",
        warm: "#b27a48",
        deep: "#8a5b34",
        soft: "#a1957f",
        white: "#f8f4ea",
        paw: "#7b7064",
        ear: "#c7a394",
        nose: "#c06a55",
        eye: "#c2dc8e",
      },
    },
  },
};

const known = new Map<string, unknown>();
const once = <T>(key: string, make: () => T) => {
  if (!known.has(key)) known.set(key, make());
  return known.get(key) as T;
};
/** How she is built, and her colours, the way she is drawn at the moment. */
export const buildOf = (coat: Coat, style: Style): Build =>
  once(`b${coat}${style}`, () => ({ ...builds[coat], ...hands[style].build[coat] }));
export const inkOf = (coat: Coat, style: Style): Ink =>
  once(`i${coat}${style}`, () => ({ ...inks[coat], ...hands[style].inks[coat] }));
