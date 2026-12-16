/**
 * Manuka (calico) and Marla (tabby), drawn in pencil.
 *
 * Legs have a shoulder, an elbow and a wrist (solved from where the paw should be).
 * The head lives on an ellipsoid, so one drawing gives every angle. A clean, slightly
 * wobbly line, flat fur, and their own markings: those are what make it them.
 * Units: a standing cat is about 100 tall. y = 0 is the ground, up is negative.
 */
import { fish, FISH } from "./fishy";
import { box, hull, Pencil, poly, sleeve, type Pt } from "./pencil";
import { seeded } from "./random";
import { around, Skin } from "./skin";

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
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
const inks = {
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

export const rest = {
  hipX: -20,
  hipY: -33,
  hipR: 15,
  chestX: 16,
  chestY: -35,
  chestR: 14,
  arch: 0,
  headX: 29,
  headY: -60,
  yaw: 0.5,
  pitch: 0,
  roll: 0,
  fnX: 13,
  fnY: 0,
  ffX: 22,
  ffY: 0,
  hnX: -23,
  hnY: 0,
  hfX: -14,
  hfY: 0,
  wrist: 0,
  haunch: 0,
  tail: 2.2,
  curl: 0.5,
  hook: 3,
  wave: 0.12,
  wrap: 0,
  over: 0,
  tuck: 0,
  square: 0,
  fore: 0,
  puff: 0,
  open: 1,
  happy: 0,
  pupil: 0.82,
  gazeX: 0,
  gazeY: 0,
  earL: 0,
  earR: 0,
  jaw: 0,
  tongue: 0,
  sx: 1,
  sy: 1,
  spin: 0,
  lie: 0,
  sly: 0,
  wink: 0,
  flick: 0,
  one: 0,
  blur: 0,
  /** What her tail thinks: only the tip of it, a slap on the floor now and then, and shaking with joy or with rage. */
  twitch: 0,
  thump: 0,
  quiver: 0,
  /** Eyes on fire, 0 to 1. Eyes like dinner plates, 0 to 1. */
  glare: 0,
  wide: 0,
  /** Something alive: in her cheeks and on which side, on its way down and how far, and how loud it is in there. */
  cheek: 0,
  side: 0,
  lump: 0,
  down: 0,
  hum: 0,
  /** Rrrrrr. All of her shakes. */
  purr: 0,
  /** Seen from behind. Eyes on the target, nothing else exists. Very impressed. The near paw at her mouth. Elbows out. How well a loaf hides its paws. */
  back: 0,
  lock: 0,
  awe: 0,
  lick: 0,
  bow: 0,
  neat: 0,
  stow: 0,
  /** Ears turned outwards, and dragging behind. Whiskers forwards or pressed back, and hanging. Upper lids, whisker pads, nose, and the tongue on its way round. */
  swL: 0,
  swR: 0,
  sway: 0,
  fan: 0,
  droop: 0,
  lid: 0,
  pads: 0,
  nose: 0,
  lap: 0,
  /** Where Fishy is while she has her paws on him, and how far he is turned. */
  pX: 0,
  pY: 0,
  pA: 0,
};
export type Pose = typeof rest;
export type Shape = Partial<Pose>;

/**
 * Two bodies, and either one should be clear from her shadow alone. Manuka stands on long legs, with a small
 * pointed face, tall ears and a bottle brush held straight up. Marla is a loaf: low, round, broad in the cheeks,
 * with small ears far apart and a shorter tail that runs out to a point.
 */
type Build = {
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
};
const builds: Record<Coat, Build> = {
  calico: {
    long: 1.06,
    rise: 9.5,
    plump: -1.6,
    head: [24.5, 22.5],
    ear: [0.84, 1.82],
    tail: 1.46,
    tailWidth: 5.3,
    limb: -0.5,
    eye: [17, 20.5],
    gap: 25,
    lid: 1,
    sag: -0.8,
    waist: 3.6,
    cheek: -0.11,
    brush: 0.34,
    carry: -0.3,
    loose: 0.04,
  },
  tabby: {
    long: 1.04,
    rise: 3,
    plump: 6,
    head: [29, 23.5],
    ear: [0.93, 1.45],
    tail: 1.12,
    tailWidth: 6.4,
    limb: 1.4,
    eye: [15.5, 18.5],
    gap: 25,
    lid: 0.94,
    sag: 1.8,
    waist: 1,
    cheek: 0.1,
    brush: -0.4,
    carry: 0.12,
    loose: 0.11,
  },
};

export const poses = {
  stand: {},
  sit: {
    hipX: -11,
    hipY: -19,
    hipR: 19,
    chestX: 6,
    chestY: -36,
    chestR: 14,
    headX: 11,
    headY: -63,
    fnX: 8,
    ffX: 17,
    hnX: 0,
    hfX: 4,
    haunch: 1,
    tail: 2.9,
    curl: 1.1,
    hook: 4,
  },
  front: {
    hipX: 0,
    hipY: -20,
    hipR: 18,
    chestX: 0,
    chestY: -36,
    chestR: 13.5,
    headX: 0,
    headY: -62,
    fnX: -6.2,
    ffX: 6.2,
    hnX: -15.5,
    hfX: 15.5,
    square: 1,
    tail: 2.95,
    curl: 0.7,
    hook: 4,
    yaw: 0,
  },
  /** Sitting behind a tree. Only her head comes out. */
  peek: {
    hipX: 0,
    hipY: -20,
    hipR: 16,
    chestX: 0,
    chestY: -36,
    chestR: 12,
    headX: 0,
    headY: -58,
    fnX: -6.2,
    ffX: 6.2,
    hnX: -13,
    hfX: 13,
    square: 1,
    tail: 2.95,
    curl: 0.7,
    hook: 4,
    yaw: 0,
    wrap: 0,
    pupil: 1,
  },
  loaf: {
    hipX: -15,
    hipY: -20,
    hipR: 19,
    chestX: 8,
    chestY: -18,
    chestR: 18,
    headX: 17,
    headY: -43,
    tail: 3.12,
    curl: 0.1,
    hook: -4,
    tuck: 1,
    open: 0.8,
  },
  sleep: {
    hipX: -20,
    hipY: -19,
    hipR: 19,
    chestX: 10,
    chestY: -15,
    chestR: 15,
    headX: 21,
    headY: -24,
    roll: 0.14,
    pitch: -0.1,
    yaw: 0.3,
    tuck: 1,
    tail: 3.1,
    curl: 0,
    hook: 0,
    wave: 0.03,
    wrap: 1,
    open: 0,
  },
  drape: {
    hipX: -22,
    hipY: -14,
    hipR: 14.5,
    chestX: 10,
    chestY: -13,
    chestR: 13.5,
    headX: 26,
    headY: -24,
    roll: 0.12,
    pitch: -0.1,
    yaw: 0.35,
    fnX: 9,
    fnY: 17,
    ffX: 22,
    ffY: 13,
    hnX: -20,
    hnY: 20,
    hfX: -9,
    hfY: 25,
    tuck: 1,
    tail: 4.3,
    curl: -0.1,
    hook: 2.2,
    wave: 0.1,
    over: 1,
    open: 0,
  },
  crouch: {
    hipX: -21,
    hipY: -23,
    hipR: 15.5,
    chestX: 11,
    chestY: -18,
    chestR: 14,
    headX: 26,
    headY: -35,
    fnX: 15,
    ffX: 25,
    hnX: -17,
    hfX: -9,
    haunch: 1,
    tail: 2.95,
    curl: 0.5,
    hook: 3,
    pupil: 0.95,
  },
  /** The last moment on the ground: the front of her is already on its way, her hind legs are still pushing. */
  launch: {
    hipX: -3,
    hipY: -35,
    hipR: 14,
    chestX: 24,
    chestY: -55,
    chestR: 13,
    headX: 37,
    headY: -76,
    fnX: 38,
    fnY: -40,
    ffX: 43,
    ffY: -46,
    wrist: 0.9,
    hnX: -24,
    hfX: -17,
    tail: 3.4,
    curl: 0.1,
    hook: 1,
    pupil: 0.95,
  },
  leap: {
    hipX: -21,
    hipY: -33,
    hipR: 14,
    chestX: 20,
    chestY: -37,
    chestR: 13,
    headX: 36,
    headY: -54,
    fnX: 49,
    fnY: -31,
    ffX: 53,
    ffY: -38,
    wrist: 0.1,
    hnX: -66,
    hnY: -21,
    hfX: -59,
    hfY: -29,
    tail: 3.05,
    curl: 0.2,
    hook: 1.4,
    pupil: 0.9,
    sx: 1.05,
    sy: 0.96,
  },
  /** On top of the jump, everything pulled in. */
  tucked: {
    hipX: -16,
    hipY: -35,
    chestX: 15,
    chestY: -38,
    arch: 7,
    headX: 29,
    headY: -58,
    fnX: 27,
    fnY: -15,
    ffX: 35,
    ffY: -19,
    wrist: 1.1,
    hnX: -20,
    hnY: -10,
    hfX: -11,
    hfY: -13,
    tail: 2.6,
    curl: 0.5,
    hook: 2,
    pupil: 0.9,
  },
  /** Front paws out for the ground, the rest of her still up there. */
  fall: {
    hipX: -19,
    hipY: -42,
    chestX: 15,
    chestY: -35,
    headX: 28,
    headY: -54,
    fnX: 25,
    fnY: 2,
    ffX: 33,
    ffY: -3,
    wrist: 0.7,
    hnX: -40,
    hnY: -25,
    hfX: -31,
    hfY: -20,
    tail: 2.2,
    curl: 0.5,
    hook: 2,
    pupil: 0.6,
  },
  held: {
    hipX: 0,
    hipY: -6,
    hipR: 16,
    chestX: 0,
    chestY: -46,
    chestR: 11,
    headX: 0,
    headY: -69,
    yaw: 0,
    fnX: -10.5,
    fnY: -27,
    ffX: 10.5,
    ffY: -27,
    wrist: -0.8,
    fore: 1,
    hnX: -11.5,
    hnY: 23,
    hfX: 11.5,
    hfY: 23,
    square: 1,
    over: 1,
    tail: 4.6,
    curl: -0.3,
    hook: 1.2,
    pupil: 0.94,
  },
  stretch: {
    hipX: -23,
    hipY: -37,
    hipR: 14,
    chestX: 18,
    chestY: -16,
    chestR: 13,
    headX: 29,
    headY: -36,
    pitch: 0.2,
    fnX: 41,
    ffX: 50,
    hnX: -24,
    hfX: -16,
    tail: 1.8,
    curl: 0.1,
    hook: 4,
    open: 0,
    happy: 1,
  },
  /** And the other end: everything forward, one hind leg left behind. */
  reach: {
    hipX: -18,
    hipY: -32,
    hipR: 14,
    chestX: 18,
    chestY: -36,
    headX: 32,
    headY: -58,
    pitch: 0.2,
    fnX: 14,
    ffX: 22,
    hnX: -37,
    hnY: -2,
    hfX: -15,
    tail: 2.7,
    curl: 0.3,
    hook: 3,
    open: 0,
    happy: 1,
  },
  groom: {
    hipX: -11,
    hipY: -19,
    hipR: 19,
    chestX: 6,
    chestY: -36,
    chestR: 14,
    headX: 12,
    headY: -60,
    fnX: 23,
    fnY: -40,
    wrist: -1.9,
    ffX: 14,
    hnX: 0,
    hfX: 4,
    haunch: 1,
    fore: 1,
    tail: 2.9,
    curl: 1.1,
    hook: 4,
    open: 0,
    pitch: -0.14,
  },
  bat: {
    hipX: -11,
    hipY: -19,
    hipR: 19,
    chestX: 7,
    chestY: -37,
    chestR: 14,
    headX: 11,
    headY: -63,
    fnX: 33,
    fnY: -36,
    wrist: 0.4,
    ffX: 13,
    hnX: 0,
    hfX: 4,
    haunch: 1,
    tail: 2.75,
    curl: 1.2,
    hook: 4.6,
    pupil: 1,
  },
  pick: {
    hipX: -21,
    hipY: -33,
    chestX: 13,
    chestY: -24,
    headX: 31,
    headY: -27,
    pitch: -0.35,
    fnX: 15,
    ffX: 24,
    hnX: -23,
    hfX: -14,
    tail: 2.3,
    curl: 0.5,
  },
  hang: {
    hipX: 0,
    hipY: 62,
    hipR: 15,
    chestX: 0,
    chestY: 38,
    chestR: 13,
    headX: 0,
    headY: 17,
    yaw: 0,
    fnX: -33,
    fnY: 0,
    ffX: 33,
    ffY: 0,
    hnX: -11,
    hnY: 90,
    hfX: 11,
    hfY: 90,
    square: 1,
    back: 1,
    over: 1,
    tail: 4.95,
    curl: -0.15,
    hook: 1,
    wave: 0.5,
    pupil: 0.7,
  },
  /** Up against a post, both arms high. The paws are dragged down by whoever sets the pose. */
  scratch: {
    fore: 1,
    hipX: -10,
    hipY: -25,
    hipR: 14.5,
    chestX: 13,
    chestY: -51,
    chestR: 12.5,
    headX: 8,
    headY: -79,
    yaw: 0.75,
    pitch: 0.1,
    fnX: 45,
    fnY: -76,
    ffX: 46,
    ffY: -62,
    wrist: -0.5,
    hnX: -15,
    hfX: -4,
    tail: 2.9,
    curl: 0.5,
    hook: 3,
    pupil: 0.9,
  },
  /** Leaning over the edge, one paw behind something that will not be there for long. */
  push: {
    hipX: -11,
    hipY: -19,
    hipR: 19,
    chestX: 8,
    chestY: -33,
    chestR: 14,
    headX: 14,
    headY: -58,
    fnX: 30,
    fnY: -13,
    wrist: 0.2,
    ffX: 15,
    hnX: 0,
    hfX: 4,
    haunch: 1,
    tail: 2.8,
    curl: 1.1,
    hook: 4.4,
  },
  /** Are you going to click it? Seriously? Eyes on you, paw on the button. */
  insist: {
    hipX: -11,
    hipY: -19,
    hipR: 19,
    chestX: 7,
    chestY: -37,
    chestR: 14,
    headX: 8,
    headY: -63,
    yaw: -0.08,
    pitch: -0.06,
    fnX: 43,
    fnY: -37,
    wrist: -0.05,
    ffX: 13,
    hnX: 0,
    hfX: 4,
    haunch: 1,
    tail: 2.75,
    curl: 1.2,
    hook: 4.6,
    pupil: 0.72,
    sly: 0.62,
  },
  /** One paw on the ground, the other one out, head up. She practised this. */
  hero: {
    hipX: -20,
    hipY: -30,
    hipR: 14.5,
    chestX: 12,
    chestY: -23,
    chestR: 13.5,
    headX: 25,
    headY: -47,
    yaw: 0.3,
    pitch: 0.12,
    fnX: 20,
    ffX: 8,
    hnX: -38,
    hfX: -8,
    tail: 2.2,
    curl: 0.75,
    hook: 3.4,
    wink: 0.62,
    pupil: 0.8,
  },
  /** Nobody can see her. */
  sneak: {
    hipX: -22,
    hipY: -25,
    chestX: 16,
    chestY: -21,
    headX: 33,
    headY: -32,
    yaw: 0.6,
    fnX: 18,
    ffX: 26,
    tail: 2.9,
    curl: 0.2,
    hook: 1.5,
    pupil: 1,
  },
  /** Feet on the star, paws round the thread, leaning back. The thread is at x = RIDE. */
  swing: {
    hipX: -13,
    hipY: -25,
    hipR: 14.5,
    chestX: -3,
    chestY: -47,
    chestR: 12.5,
    headX: -7,
    headY: -74,
    yaw: 0.5,
    pitch: 0.1,
    fnX: 21,
    fnY: -50,
    ffX: 22,
    ffY: -38,
    wrist: 0.1,
    hnX: 10,
    hnY: -5,
    hfX: 17,
    hfY: -5,
    over: 1,
    tail: 3.5,
    curl: -0.4,
    hook: 2,
    wave: 0.2,
    pupil: 0.95,
  },
  /** Tipped over onto her side, belly to the front, head the right way up. A great honour and a trap. */
  flop: {
    hipX: 1,
    hipY: -3,
    hipR: 17,
    chestX: 2,
    chestY: -46,
    chestR: 13.5,
    headX: -3,
    headY: -71,
    yaw: 0,
    roll: -1.12,
    fnX: 13,
    fnY: -53,
    ffX: 13,
    ffY: -64,
    wrist: 0.1,
    hnX: 14,
    hnY: -25,
    hfX: 18,
    hfY: -32,
    square: 1,
    over: 1,
    lie: 1,
    tail: 4.65,
    curl: 0.1,
    hook: 1,
    wave: 0.2,
    open: 0,
    happy: 1,
  },
  /** The same, with him in the air between all four paws. */
  kick: {
    hipX: 2,
    hipY: -4,
    hipR: 17,
    chestX: 1,
    chestY: -42,
    chestR: 13.5,
    headX: -4,
    headY: -66,
    yaw: 0,
    roll: -1.1,
    fnX: -27,
    fnY: -40,
    ffX: -33,
    ffY: -36,
    wrist: 0.2,
    hnX: -27,
    hnY: -16,
    hfX: -32,
    hfY: -20,
    square: 1,
    over: 1,
    lie: 1,
    fore: 1,
    tail: 4.6,
    curl: -0.1,
    hook: 1.4,
    pupil: 1,
  },
  /** Sitting up with him in her arms, like a person with a teddy. */
  hug: {
    hipX: 0,
    hipY: -20,
    hipR: 19,
    chestX: 0,
    chestY: -36,
    chestR: 13.5,
    headX: -4,
    headY: -60,
    yaw: 0,
    roll: 0.2,
    fnX: -11,
    fnY: -17,
    ffX: 12,
    ffY: -25,
    wrist: -1.1,
    hnX: -15.5,
    hfX: 15.5,
    square: 1,
    fore: 1,
    tail: 2.95,
    curl: 0.7,
    hook: 4,
    open: 0,
    happy: 1,
  },
  /** Behold. */
  lift: {
    hipX: 0,
    hipY: -20,
    hipR: 18,
    chestX: 0,
    chestY: -39,
    chestR: 13.5,
    headX: 0,
    headY: -56,
    yaw: 0,
    pitch: 0.3,
    fnX: -18,
    fnY: -98,
    ffX: 18,
    ffY: -98,
    hnX: -15.5,
    hfX: 15.5,
    square: 1,
    tail: 2.95,
    curl: 0.7,
    hook: 4,
    pupil: 1,
  },
  /** Front half down, back half up: let us play. */
  bow: {
    hipX: -19,
    hipY: -35,
    hipR: 15,
    chestX: 13,
    chestY: -22,
    chestR: 13,
    headX: 27,
    headY: -45,
    pitch: -0.25,
    fnX: 39,
    ffX: 47,
    tail: 1.9,
    curl: 0.4,
    hook: 3,
    pupil: 1,
  },
  /** Up on her hind legs for something that dangles. */
  rear: {
    fore: 1,
    hipX: -7,
    hipY: -25,
    hipR: 14.5,
    chestX: 5,
    chestY: -54,
    chestR: 12.5,
    headX: 2,
    headY: -82,
    yaw: 0.55,
    pitch: 0.36,
    fnX: 36,
    fnY: -98,
    ffX: 33,
    ffY: -74,
    wrist: -0.8,
    hnX: -11,
    hfX: 0,
    tail: 2.95,
    curl: 0.2,
    hook: 2,
    pupil: 1,
  },
  /** Looking at something below her, with real interest. */
  peer: {
    hipX: -17,
    hipY: -30,
    hipR: 14.5,
    chestX: 14,
    chestY: -22,
    chestR: 13.5,
    headX: 30,
    headY: -24,
    pitch: -0.5,
    yaw: 0.45,
    fnX: 15,
    ffX: 23,
    hnX: -18,
    hfX: -10,
    tail: 2.1,
    curl: 0.5,
    hook: 4,
    pupil: 0.95,
  },
  /** Biscuits. The paws are kneaded by whoever sets the pose. */
  knead: {
    hipX: -19,
    hipY: -22,
    hipR: 18,
    chestX: 9,
    chestY: -27,
    chestR: 14,
    headX: 20,
    headY: -47,
    pitch: -0.12,
    fnX: 15,
    ffX: 24,
    hnX: -8,
    hfX: -4,
    haunch: 1,
    tail: 2.9,
    curl: 0.6,
    hook: 3,
    open: 0,
    happy: 1,
  },
  /** Everything up: back, fur and tail. Very large. Very dangerous. */
  big: {
    hipX: -23,
    hipY: -44,
    hipR: 14,
    chestX: 18,
    chestY: -42,
    chestR: 13.5,
    arch: 50,
    headX: 36,
    headY: -50,
    yaw: 0.35,
    pitch: -0.2,
    fnX: 20,
    ffX: 28,
    hnX: -27,
    hfX: -19,
    tail: 2.0,
    curl: 0.5,
    hook: 1,
    wave: 0.04,
    puff: 1.2,
    pupil: 1,
  },
} satisfies Record<string, Shape>;
export type PoseName = keyof typeof poses;

const { sin, cos, PI, hypot, atan2, max, min, abs } = Math;
const rad = PI / 180,
  mix = (a: number, b: number, t: number) => a + (b - a) * t;

/** `heavy`: 0 is Manuka, long steps and a lot of air. 1 is Marla, who stays on the ground. */
const reach = (run: number, heavy: number) => mix(mix(21, 17, heavy), mix(27, 24, heavy), run),
  duty = (run: number, heavy: number) => mix(mix(0.6, 0.67, heavy), mix(0.29, 0.35, heavy), run);
/** How far the body travels in one full cycle of steps. Use this, or the feet slide. `amp`: how much of a full step. */
export const strideOf = (run: number, heavy = 0.5, amp = 1) =>
  (2 * reach(run, heavy) * amp) / duty(run, heavy);
/**
 * Near hind, near fore, far hind, far fore: the order in which a cat walks. A hind paw lands
 * under the belly, right behind the front paw, and leaves the ground far behind the hip with
 * the leg stretched out. Then it trails, folds up and swings through.
 * A trot moves the diagonal pairs together. A run stretches, flies, rolls up and flies again.
 */
export function gait(phase: number, run: number, heavy = 0.5, amp = 1) {
  const s = reach(run, heavy) * amp,
    d = duty(run, heavy),
    trot = min(1, run / 0.3),
    fast = max(0, (run - 0.3) / 0.7),
    calm = 1 - fast,
    high = mix(mix(5.4, 3.4, heavy), 11, run) * (0.5 + amp * 0.5);
  const w = phase * PI * 2,
    at = (peak: number, n = 1) => cos(n * (w - peak * PI * 2)),
    air = mix(7, 3.5, heavy) * fast * amp * (0.5 + 0.5 * at(0.36, 2)) ** 1.4;
  const foot = (offset: number, home: number): Pt => {
    const p = (((phase + offset) % 1) + 1) % 1;
    if (p < d) return [home + s * (1 - (2 * p) / d), 0];
    const q = (p - d) / (1 - d),
      e =
        q < 0.16
          ? -0.05 * sin((q / 0.16) * PI)
          : ((q - 0.16) / 0.84) ** 2 * (3 - 2 * ((q - 0.16) / 0.84)); // off late, down early
    return [
      home + s * (2 * e - 1 + fast * 0.3 * sin(min(1, q / 0.9) ** 3 * PI)),
      -(sin(q * (1.28 - 0.28 * q) * PI) ** 1.3) * high - 0.01 - air * 0.9,
    ];
  };
  const order = (walk: number, trots: number, runs: number) =>
      mix(mix(walk, trots, trot), runs, fast),
    hn = foot(0, mix(-29, -25, run)),
    hf = foot(order(0.5, 0.5, 0.07), mix(-25, -22, run)),
    fn = foot(order(-0.25, -0.5, 0.49), mix(16, 13, run)),
    ff = foot(order(0.25, 0, 0.56), mix(19, 16, run));
  const over = d / 2,
    b = 0.65 * calm * (0.4 + amp * 0.6),
    roll = mix(0.3, 0.7, heavy) * calm * amp; // she rises over every leg she stands on and sinks between two of them
  const gather = at(0.87) * fast * amp,
    rock = at(0.6) * fast * amp,
    near = over + 0.25 - trot * 0.25;
  return {
    fnX: fn[0],
    fnY: fn[1],
    ffX: ff[0],
    ffY: ff[1],
    hnX: hn[0],
    hnY: hn[1],
    hfX: hf[0],
    hfY: hf[1],
    hipX: -20 + gather * 8 + at(0) * 0.8 * calm * amp,
    chestX: 17 - gather * 5 - at(0) * 0.5 * calm * amp,
    hipY: -32.5 - b * at(over, 2) - roll * at(over) + fast * 1.5 - rock * 3.5 - air,
    chestY: -34.5 - b * 0.85 * at(near, 2) - roll * 0.8 * at(near) + rock * 3 - air,
    arch: gather * 15 + fast * 4,
    headX: 31 + run * 5 - gather * 1.5 + at(near + 0.12, 2) * 0.5 * calm,
    headY: -57 - b * 0.3 * at(near + 0.1, 2) + fast * 5 - air * 0.4 + rock * 1.2,
    tail: mix(2.1, 2.85, run) + sin(w) * 0.07 * calm - rock * 0.16,
    curl: 0.4,
    hook: mix(3, 1, run),
    wave: mix(0.2, 0.24, run),
    yaw: 0.78,
  };
}

/** How far above her feet she is picked up: by the scruff. */
export const GRIP = 62;
/** How far in front of her the thread is while she rides the star. */
export const RIDE = 20;

/** Something with an outline, a way to colour it in, and the lines that go on top. */
type Part = {
  path: Path2D;
  color: string;
  /** Markings, clipped to everything that grows together with this part, so the pattern runs on. */
  marks?(): void;
  /** What sits on top: paws and their toes. */
  paint?(): void;
  crease?(): void;
  edge?: Pt[];
  foot?: Path2D;
  /** Where a limb starts. On a bare belly the fur runs on across it. */
  belly?: Path2D;
  /** Everywhere but where it joins her. */
  root?: Path2D;
};
/** Four joints with their thickness, and where the paw is and how it lies. */
type Limb = {
  j: [x: number, y: number, r: number][];
  a: number;
  x: number;
  y: number;
  long: number;
  wide: number;
};
/** Something between two ways to hold a leg. */
const meld = (a: () => Limb, b: () => Limb, t: number): Limb => {
  if (t < 0.02) return a();
  if (t > 0.98) return b();
  const A = a(),
    B = b(),
    m = (u: number, v: number) => mix(u, v, t);
  return {
    j: A.j.map((q, i) => [m(q[0], B.j[i][0]), m(q[1], B.j[i][1]), m(q[2], B.j[i][2])]),
    a: A.a + atan2(sin(B.a - A.a), cos(B.a - A.a)) * t,
    x: m(A.x, B.x),
    y: m(A.y, B.y),
    long: m(A.long, B.long),
    wide: m(A.wide, B.wide),
  };
};
/** A leg that goes under her: it gets shorter and thinner until there is nothing left of it. */
const shrink = (l: Limb, t: number) => {
  if (t > 0) {
    for (const q of l.j) q[2] *= 1 - t * 0.9;
    l.long *= 1 - t * 0.9;
    l.wide *= 1 - t * 0.9;
  }
  return l;
};
/** All outlines run the same way round, otherwise overlapping parts would cut holes into each other. */
const wound = (pts: Pt[]) => {
  let a = 0;
  pts.forEach(([x, y], i) => {
    const q = pts[(i + 1) % pts.length];
    a += x * q[1] - q[0] * y;
  });
  return a < 0 ? [...pts].reverse() : pts;
};
const solid = (pts: Pt[]) => poly(wound(pts));
const inside = ([x, y]: Pt, pts: Pt[]) => {
  let c = false;
  pts.forEach(([a, b], i) => {
    const [u, v] = pts[(i + 1) % pts.length];
    if (b > y !== v > y && x < ((u - a) * (y - b)) / (v - b) + a) c = !c;
  });
  return c;
};
const ease = (t: number) => {
  const k = max(0, min(1, t));
  return k * k * (3 - 2 * k);
};
type Spot = { lon: number; lat: number; a: number; b: number; turn?: number };
export type Emote = "heart" | "what" | "wow" | "note";

export class Cat {
  pose: Pose = { ...rest };
  time = Math.random() * 10;
  facing = 1;
  /** Horizontal scale of the body while it turns around, -1 to 1. */
  turn = 1;
  carrying = false;
  /** She turns by way of showing you her back. */
  away = false;
  /** The same for her head, which is always a little ahead of the rest of her. Not set: it goes by her body. */
  nape?: boolean;
  private reversed = false;
  /** Fishy, while she has her paws on him: in front of her, between her paws, or under her. */
  prop?: "front" | "mid" | "under";
  /** How fast she is going, in her own units a second, so that whatever is loose on her can lag behind. */
  vx = 0;
  vy = 0;
  /** The end of her tail, seen from her feet. */
  tip: Pt = [0, 0];
  /** How far under her feet the lowest bit of her tail is. */
  below = 0;
  private theta: number[] = [];
  private swing: number[] = [];
  private seen = -1;
  private ox = 0;
  private oy = 0;
  private flickIn = 2;
  private slack: Pt = [0, 0];
  private slackV: Pt = [0, 0];
  /** How much her front paws stay level with the ground while the rest of her is tipped over, 0 to 1. */
  level = 0;

  /** How far each front paw trails behind its own arm, in radians: it is loose, the shoulder is not. */
  readonly loose: [number, number] = [0, 0];
  /** Standing on the star. */
  riding = false;
  /** How far the ground under her slopes, in radians. She turns with it, round her feet. */
  tilt = 0;
  /** Takes away whatever is behind the thing she lies on. One leg always is. */
  cover?: (c: CanvasRenderingContext2D) => void;
  emote?: { kind: Emote; age: number };
  constructor(
    readonly coat: Coat,
    public look: Theme = theme,
  ) {}
  set(shape: Shape) {
    Object.assign(this.pose, rest, shape);
    return this;
  }
  get build() {
    return builds[this.coat];
  }
  get ink() {
    return inks[this.coat];
  }

  private fitted(): Pose {
    const p = { ...this.pose },
      b = this.build,
      unit = (v: number) => max(0, min(1, v)),
      up = unit((-p.hipY - 20) / 12),
      high = unit((-p.chestY - 18) / 16);
    for (const k of ["hipX", "chestX", "headX", "fnX", "ffX", "hnX", "hfX"] as const)
      p[k] *= b.long;
    p.tail +=
      b.carry *
      (1 - unit(p.over)) *
      (1 - unit(p.lie)) *
      (1 - unit(p.haunch)) *
      (1 - unit(p.square)) *
      (1 - unit(p.tuck));
    p.hipR += b.plump;
    p.chestR += b.plump * 0.7;
    if (p.purr) {
      const v = sin(this.time * 157) * p.purr,
        u = sin(this.time * 131 + 1) * p.purr;
      p.hipX += v;
      p.hipR += u * 0.7;
      p.chestX -= v * 0.7;
      p.chestY += u * 0.8;
      p.headX += u * 0.7;
      p.headY += v * 0.8;
      p.fan += u * 0.3;
    }
    const tall =
      p.square > 0.5 || p.lie
        ? 0
        : unit((-p.chestY - 42) / 8) * unit((24 - abs(p.chestX - p.hipX)) / 8); // up on her hind legs she is long and thin, and you can see them
    p.hipR = mix(p.hipR, min(p.hipR, 14.5), tall);
    p.chestR = mix(p.chestR, min(p.chestR, 13), tall);
    p.hipY -= tall * 4;
    p.chestY -= tall * 3;
    p.headY -= tall * 3;
    p.headX -= tall * max(0, b.head[0] - 25) * 1.6; // a broad face leans back, out of the way of her own arms
    const stands = unit((14 - p.hnY) / 5) * unit((10 - p.hipY) / 5) * (1 - unit(p.lie));
    p.hipY = mix(p.hipY, min(p.hipY - b.rise * up, 1 - p.hipR), stands);
    p.chestY = mix(p.chestY, min(p.chestY - b.rise * high, 1 - p.chestR), stands);
    p.headY -= b.rise * high * 1.1 * stands;
    if (p.spin && this.level > 0.01) {
      const a = -p.spin * this.level * (this.turn < 0 ? -1 : 1),
        c = cos(a),
        s = sin(a),
        set = (x: number, y: number): Pt => [x * c - (y + GRIP) * s, x * s + (y + GRIP) * c - GRIP];
      [p.fnX, p.fnY] = set(p.fnX, p.fnY);
      [p.ffX, p.ffY] = set(p.ffX, p.ffY);
    }
    // Turning round is not flipping over: halfway she faces you, or shows you her back, with everything still where it belongs.
    const f = abs(this.turn),
      sq = unit(p.square),
      goes = this.away && f < 0.98;
    this.reversed = p.back > 0.5 || (goes && (this.nape ?? true)) || (!!this.nape && sq < 0.5);
    p.back = max(p.back, goes ? 1 : 0);
    if (goes && !this.reversed) {
      const side = this.turn < 0 ? -1 : 1;
      p.yaw = side * max(p.yaw * side, 0.95 * min(1, (1 - f) * 2.5));
    } // she comes round the corner face first
    if (f < 0.995 && sq < 1 && p.lie < 0.1) {
      const q = mix(f, 1, sq),
        o = (this.away ? -1 : 1) * Math.sqrt(1 - f * f) * (1 - sq),
        foot = (x: number, home: number) => x * q + home * o;
      p.hipX *= q;
      p.chestX *= q;
      p.headX *= q;
      p.pX *= q;
      const step = 2 * f * Math.sqrt(1 - f * f) * 6 * (1 - sq) * unit(p.fnY + 4);
      p.fnY -= step;
      p.hfY -= step * (1 - unit(p.haunch));
      p.hipY += step * 0.3;
      p.chestY += step * 0.2; // in two steps, pair by pair
      p.fnX = foot(p.fnX, -6.4);
      p.ffX = foot(p.ffX, 6.4);
      p.hnX = foot(p.hnX, -11);
      p.hfX = foot(p.hfX, 11);
      p.square = max(sq, 1 - Math.asin(f) / (PI / 2));
    }
    if (p.over < 0.5) p.tuck *= 1 - unit((max(-p.hipY - p.hipR, -p.chestY - p.chestR) - 4) / 8); // nobody is a loaf before she is down
    if (p.tuck > 0 && p.over < 0.5)
      for (const k of ["fnX", "ffX", "hnX", "hfX"] as const)
        p[k] = mix(p[k], p.chestX * 0.5 + p[k] * 0.3, unit(p.tuck)); // feet go under her
    return p;
  }
  /** `halo` is a paper-coloured edge, for dark backgrounds. */
  draw(ctx: CanvasRenderingContext2D, halo = true) {
    const raw = this.pose,
      k = new Pencil(ctx, this.look.paper);
    const { turn, away } = this;
    const dir = turn < 0 ? -1 : 1;
    if (this.whirl) {
      this.turn = dir;
      this.away = false;
    }
    this.pose = this.fitted();
    k.seed(1 + (Math.floor(this.time * 5) % 3) + (this.coat === "tabby" ? 5 : 0));
    this.dangle();
    if (this.whirl) this.circling(k, halo, dir);
    else this.figure(k, halo);
    this.turn = turn;
    this.away = away;
    k.tooth(0.13, ctx.getTransform().a * 0.62);
    if (this.emote && this.pose.blur < 0.5) this.bubble(k);
    this.pose = raw;
  }

  /** Only her head, for very serious close-ups. */
  face(ctx: CanvasRenderingContext2D) {
    const k = new Pencil(ctx, this.look.paper);
    k.seed(3);
    ctx.lineJoin = ctx.lineCap = "round";
    this.head(k, 0, 0, 1);
  }

  /** Two paws holding on to an edge at y = 0, for looking over it. */
  clutch(ctx: CanvasRenderingContext2D) {
    const k = new Pencil(ctx, this.look.paper);
    k.seed(3);
    for (const s of [-1, 1]) {
      const q = this.paw(
        k,
        s * 19,
        1.5,
        PI / 2,
        5.5,
        6.4,
        this.coat === "calico" || s < 0 ? this.ink.white : this.ink.paw,
      );
      ctx.strokeStyle = this.look.lead;
      ctx.lineWidth = 3;
      ctx.stroke(q.path);
      q.paint?.();
      q.crease?.();
    }
  }

  // --------------------------------------------------------------- how she is put together
  /**
   * Everything that belongs together is outlined together and then filled, so a leg
   * grows out of the body instead of sitting on top of it. Creases are added last.
   */
  private rolled() {
    const p = this.pose,
      a = (p.lie * PI) / 2,
      low = (x: number, y: number, r: number) => x * sin(a) + (y + 36 * p.lie) * cos(a) + r,
      paw = 2 - 10 * p.lie,
      body = max(low(p.hipX, p.hipY, p.hipR), low(p.chestX, p.chestY, p.chestR));
    return (
      (p.hipR * 0.06 -
        max(body, min(body + 4, max(low(p.hfX, p.hfY, paw), low(p.ffX, p.ffY, paw))))) *
      ease(p.lie * 5)
    );
  }
  private figure(k: Pencil, halo: boolean) {
    const p = this.pose,
      c = k.c,
      folded = p.tuck > 0.5,
      sq = p.square > 0.5,
      dir = this.turn < 0 ? -1 : 1,
      behind = p.back > 0.5,
      feet = c.getTransform();
    c.save();
    c.lineJoin = c.lineCap = "round";
    if (this.tilt) c.rotate(this.tilt);
    c.scale(p.sx, p.sy);
    if (abs(p.lie) > 0.005) {
      // she rolls over whatever of her is lowest, so nothing sinks into the floor. lying down, her paws are in front of her and may hang over it a little
      c.translate(0, this.rolled());
      c.rotate((p.lie * PI * dir) / 2);
      c.translate(0, 36 * p.lie);
    } else if (p.spin) {
      const [x, y] = this.riding ? [RIDE * dir, 0] : [0, -GRIP];
      c.translate(x, y);
      c.rotate(p.spin);
      c.translate(-x, -y);
    }

    const tail: Part =
        p.stow > 0.985 ? ({ path: new Path2D(), color: this.ink.base } as Part) : this.tail(k),
      body = this.body(k),
      now = c.getTransform(),
      far: Part[] = [],
      near: Part[] = [],
      front: Part[] = [];
    this.below = max(
      ...this.trail().line.map(([x, y]) => (now.b * x * dir + now.d * y + now.f - feet.f) / feet.d),
    );
    const lies = p.lie > 0.5,
      bare = sq && !behind && (p.over > 0.5 || p.lie > 0.3),
      hang = folded && p.over > 0.5,
      sits = p.haunch * (1 - p.square) * (1 - p.tuck),
      up = (y: number) =>
        !behind && p.fore > 0.5 && p.fore < 2.5 && y < (p.wrap > 0.5 ? -3 : sq ? -12 : -20);
    if ((p.tuck < 0.92 || hang) && p.blur < 0.5) {
      if (!hang || this.cover) {
        const [leg, foot] = this.hind(k, false);
        (lies ? front : far).push(this.join(leg, foot));
      }
      (lies || (sq && up(p.ffY) && p.fore < 1.5)
        ? front
        : p.fore > 2.5
          ? far
          : folded && !hang
            ? far
            : sq && !behind
              ? near
              : far
      ).push(this.arm(k, false));
      const [leg, foot] = this.hind(k, true);
      if (sits > 0.2) near.push(leg, this.haunch(k, sits), foot);
      else (lies ? front : sq || (folded && !hang) ? far : near).push(this.join(leg, foot));
      (lies || up(p.fnY)
        ? front
        : p.fore > 2.5
          ? far
          : (behind && sq) || (folded && !hang)
            ? far
            : near
      ).push(this.arm(k, true));
    }
    const own = p.wrap < 0.5 && (!sq || lies),
      webs = own && p.puff < 0.2 ? this.web(body, tail) : [];
    if (sq && p.fore > 1.2 && p.fore < 1.5) front.reverse(); // arms folded over something, the far one on top
    if (sq && p.wrap < 0.5 && !behind && !lies) far.unshift(tail);
    const legs = sq && !lies && p.over < 0.5 && !behind ? near.splice(0) : [];
    const group = [
      ...(own ? [tail] : []),
      ...webs,
      body,
      ...this.neck(body),
      ...near,
      ...(p.wrap < 0.5 && sq && behind ? [tail] : []),
    ];

    const flip = (f: () => void) => {
      c.save();
      c.scale(dir, 1);
      f();
      c.restore();
    };
    /** Fishy, in front of her or sticking out from underneath. */
    const hold = (where: Cat["prop"]) => {
      if (this.prop === where)
        flip(() => {
          c.save();
          c.translate(p.pX, p.pY);
          c.rotate(p.pA);
          fish(k, FISH, this.look, this.time, 0.3);
          c.restore();
        });
    };
    /** One outline round all of them, then each one from back to front, with its own fur inside its own edge. */
    const draw = (parts: Part[], loose = false) => {
      c.strokeStyle = this.look.lead;
      c.lineWidth = 3;
      for (const q of parts) {
        if (loose && q.edge) {
          c.beginPath();
          q.edge.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
          c.stroke();
        } else c.stroke(q.path);
        if (loose && q.foot) c.stroke(q.foot);
      }
      if (!loose) {
        c.save();
        c.globalAlpha = 0.6;
        c.lineWidth = 2.2;
        c.translate(k.r() * 1.2 - 0.2, -0.5 - k.r() * 0.6);
        for (const q of parts) c.stroke(q.path);
        c.restore();
      } // and once more, not quite on top of it
      for (const q of parts) {
        c.fillStyle = q.color;
        c.fill(q.path);
      }
      for (const q of parts) {
        c.save();
        c.clip(q.path);
        if (q.root && !bare && !loose) c.clip(q.root, "evenodd");
        c.fillStyle = q.color;
        c.fill(q.path);
        q.marks?.();
        c.restore(); // her coat runs on across the shoulder, so a leg swings underneath it
        q.paint?.();
        if (bare && q.belly) {
          c.save();
          c.clip(body.path);
          c.clip(q.belly);
          c.fillStyle = body.color;
          c.fill(q.belly);
          body.marks?.();
          c.restore();
        }
        if (bare && q.foot) {
          c.strokeStyle = this.look.lead;
          c.lineWidth = 3;
          c.stroke(q.foot);
          q.paint?.();
        }
        q.crease?.();
      }
    };
    const astride = hang && this.cover,
      glow = (parts: Part[]) => {
        if (!halo) return;
        c.strokeStyle = this.look.paper;
        c.lineWidth = 6.4;
        for (const q of parts) c.stroke(q.path);
      };
    if (astride) {
      flip(() => {
        glow(far);
        draw(far);
      });
      c.save();
      this.cover!(c);
      c.restore();
    }
    flip(() => glow([...(astride ? [] : far), ...group, ...legs, ...front, tail]));
    if (halo) this.head(k, p.headX * dir, p.headY, dir, true);
    hold("under");
    flip(() => {
      if (!astride) draw(far);
      if (p.blur > 0.5) this.wheels(k);
    });
    hold("mid");
    flip(() => {
      draw(group);
      if (legs.length) draw(legs, true);
    });
    this.head(k, p.headX * dir, p.headY, dir);
    hold("front");
    if (p.hum > 0.4)
      for (const s of [-1, 1])
        for (const i of [0, 1]) {
          const r = p.hipR + 8 + i * 7 + k.r() * 2;
          k.line(
            Array.from({ length: 7 }, (_, q): Pt => {
              const a = (q / 6 - 0.5) * (0.8 + i * 0.16);
              return [p.hipX * dir + s * cos(a) * r, p.hipY + sin(a) * r];
            }),
            1.7,
            this.look.lead,
            { passes: 1, wobble: 0.5 },
          );
        } // like a phone on a table
    flip(() => {
      const mine = p.wrap >= 0.5 && p.fore > 0.5;
      if (mine) draw([tail], true);
      if (front.length) draw(front, true);
      if (p.wrap >= 0.5 && !mine) draw([tail], true);
    }); // no line where it leaves her: it is still her. a paw that is after it goes on top
    c.restore();
  }

  /** Where her tail leaves her there is no corner. On both sides a bit of fur runs from one into the other. */
  private web(body: Part, tail: Part): Part[] {
    const p = this.pose,
      skin = wound(body.edge!),
      edge = tail.edge,
      webs: Part[] = [];
    if (!edge) return webs;
    const n = skin.length,
      grow =
        15 *
        (1 - clamp01(p.stow * 2.5)) *
        (1 - clamp01(p.puff * 5)) *
        (p.lie > 0.5 ? clamp01((p.lie - 0.5) * 4) : 1 - clamp01((p.square - 0.1) * 2.5));
    if (grow < 1) return webs; // it grows and shrinks, it never comes and goes
    /** Along an outline from a point on it, for a given distance: everything on the way, and where it ends. */
    const along = (next: (i: number) => Pt | undefined, from: Pt, far: number) => {
      const way: Pt[] = [];
      let at = from,
        left = far;
      for (let i = 0; i < n; i++) {
        const to = next(i);
        if (!to) break;
        const l = hypot(to[0] - at[0], to[1] - at[1]);
        if (l >= left) {
          at = [mix(at[0], to[0], left / l), mix(at[1], to[1], left / l)];
          break;
        }
        left -= l;
        way.push(to);
        at = to;
      }
      return { way, end: at };
    };
    for (const side of [edge, [...edge].reverse()]) {
      let i = 1;
      while (i < 19 && !(inside(side[i - 1], skin) && !inside(side[i], skin))) i++;
      if (i > 18) continue;
      let a = side[i - 1],
        b = side[i];
      for (let q = 0; q < 7; q++) {
        const m: Pt = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
        if (inside(m, skin)) a = m;
        else b = m;
      }
      const corner = b; // exactly where the two outlines cross
      let near = 0,
        best = 1e9;
      for (let q = 0; q < n; q++) {
        const u = skin[q],
          v = skin[(q + 1) % n],
          l = hypot(v[0] - u[0], v[1] - u[1]) || 1,
          d =
            hypot(u[0] - corner[0], u[1] - corner[1]) +
            hypot(v[0] - corner[0], v[1] - corner[1]) -
            l;
        if (d < best) {
          best = d;
          near = q;
        }
      }
      const there = along((q) => side[i + q], corner, grow),
        walk = (d: number, far: number) =>
          along((q) => skin[(((d > 0 ? near + 1 + q : near - q) % n) + n) % n], corner, far),
        other = edge[max(0, edge.length - 1 - edge.indexOf(side[min(i + 4, side.length - 1)]))],
        far = (d: number) => {
          const e = walk(d, 3).end;
          return (inside(e, edge) ? 0 : 1000) + hypot(e[0] - other[0], e[1] - other[1]);
        };
      const here = walk(far(1) > far(-1) ? 1 : -1, grow),
        end = there.end,
        foot = here.end;
      const curve = Array.from({ length: 10 }, (_, q): Pt => {
          const t = q / 9,
            v = 1 - t;
          return [
            v * v * end[0] + 2 * v * t * corner[0] + t * t * foot[0],
            v * v * end[1] + 2 * v * t * corner[1] + t * t * foot[1],
          ];
        }),
        m = curve[5],
        l = hypot(corner[0] - m[0], corner[1] - m[1]) || 1,
        by = (min(1, l) * 2) / l,
        deep = ([x, y]: Pt): Pt => [x + (corner[0] - m[0]) * by, y + (corner[1] - m[1]) * by]; // and it reaches a little way into both of them, so no ink is left standing in the corner
      webs.push({
        color:
          p.square < 0.5 && foot[0] - other[0] > foot[1] - other[1] ? this.ink.back : body.color,
        marks: body.marks,
        path: solid([
          ...curve,
          ...here.way.reverse().map(deep),
          deep(deep(corner)),
          ...there.way.map(deep),
        ]),
      });
    }
    return webs;
  }

  /** Going round in a circle: how far she is bent into it, and which way she is heading. 0 is right, a quarter turn is towards you. */
  whirl?: { bend: number; phi: number };
  private round = false;
  /**
   * Her spine, bent along a circle on the ground and looked at slightly from above. Everything on
   * her, stripes included, sits on that spine, so whatever faces away from you is really hidden.
   */
  private circling(k: Pencil, halo: boolean, dir: number) {
    const { pose: p, ink, build, look } = this,
      { bend, phi } = this.whirl!,
      c = k.c,
      calico = this.coat === "calico",
      w = build.tailWidth,
      TILT = 0.24;
    const root = p.hipX - p.hipR * 0.5,
      long = 68 * build.tail,
      nose = p.headX + 20,
      R = (nose - root + long) / (2 * PI) + 1.5,
      K = max(0.0001, bend / R);
    type Dot = { x: number; y: number; z: number; r: number };
    type Chain = { dots: Dot[]; color: string; order: number; z?: number; marks?(): void };
    const at = (s: number, side: number, y: number): [number, number, number] => {
      const u = sin(K * s) / K - sin(K * s) * side,
        v = (1 - cos(K * s)) / K - bend * R + cos(K * s) * side,
        z = u * sin(phi) + v * cos(phi);
      return [u * cos(phi) - v * sin(phi), y + (z - bend * 12) * TILT, z];
    };
    /** A point on the surface of a tube round that spine: 0 is the top, positive is her inner side. Second value: can you see it. */
    const on = (s: number, a: number, y: number, r: number, side = 0): [Pt, boolean] => {
      const q = at(s, side + sin(a) * r, y - cos(a) * r);
      return [[q[0], q[1]], sin(a) * cos(phi + K * s) + cos(a) * 0.3 > 0.04];
    };
    const trace = (pts: [Pt, boolean][], width: number, color: string) => {
      c.beginPath();
      let pen = false;
      for (const [q, seen] of pts) {
        if (seen) pen ? c.lineTo(...q) : c.moveTo(...q);
        pen = seen;
      }
      c.lineWidth = width;
      c.strokeStyle = color;
      c.stroke();
    };
    const steps = (n: number, f: (t: number) => [Pt, boolean]) =>
      Array.from({ length: n + 1 }, (_, i) => f(i / n));
    const spine = (t: number) => {
      const s = mix(p.hipX, p.chestX, t),
        q = clamp01(t),
        r = mix(p.hipR, p.chestR, q) + sin(q * PI) * build.sag,
        over = t < 0 ? p.hipX - s : t > 1 ? s - p.chestX : 0;
      return {
        s,
        y: mix(p.hipY, p.chestY, q) - 3.4 * sin(q * PI),
        r: Math.sqrt(max(0.1, r * r - over * over)),
      };
    }; // round at both ends
    const held = ease(bend * 1.7),
      { line } = this.trail(),
      brush = (t: number) => {
        const j = min(21, Math.floor(t * 22)),
          f = t * 22 - j,
          own = [0, 1].map((d) => mix(line[j][d], line[j + 1][d], f)),
          high = mix(p.hipY - p.hipR * 0.35, -15, ease(t / 0.45));
        return {
          s: mix(own[0], root - t * long, held),
          y: mix(
            own[1],
            high - ease((t - 0.7) / 0.3) * 9 + sin(this.time * 9 - t * 5) * 2.4 * t,
            held,
          ),
          r:
            w *
            (1 + build.brush * (t - 0.3)) *
            (0.84 + 0.28 * sin(t * PI * 0.9)) *
            (0.6 + 0.4 * ease(t / 0.1)),
          side: (sin(this.time * 6.5 - t * 4) * 3 * t - 2 * t) * held,
        };
      };
    const dot = (s: number, side: number, y: number, r: number): Dot => {
        const [x, v, z] = at(s, side, y);
        return { x, y: v, z, r };
      },
      chains: Chain[] = [];
    // legs first, they disappear into her
    for (const [foot, lift, fore, side] of [
      [p.fnX, p.fnY, 1, 1],
      [p.ffX - 5, p.ffY, 1, -1],
      [p.hnX, p.hnY, 0, 1],
      [p.hfX - 4, p.hfY, 0, -1],
    ] as const) {
      const from = fore ? p.chestX : p.hipX,
        top = fore ? p.chestY + 3 : p.hipY + 3,
        thick = (fore ? 6.4 : 8.4) + build.limb,
        o = fore ? 6.4 : 7.4,
        knee = fore ? 1.5 : -4,
        dots = Array.from({ length: 11 }, (_, i) => {
          const t = i / 10;
          return dot(
            mix(from, foot, t) + sin(t * PI) * knee,
            side * o,
            mix(top, lift - 4.6, t),
            mix(thick, 4.6 + build.limb * 0.4, ease(t * 1.2)),
          );
        });
      const toe = [
          dot(foot + 1, side * o, lift - 4.4, 4.8),
          dot(foot + 4.6, side * o, lift - 4.1, 4.4),
        ],
        z = dots[10].z,
        home = at(from, 0, 0)[2],
        mine = at(from, side * o, 0)[2] - home,
        order = mine > 3 ? 30 + mine : z - 60; // the two on this side of her are in front of her
      const edges = () => {
          for (const d of [-1, 1])
            trace(
              dots.slice(fore ? 4 : 5, 9).map((q) => [[q.x + d * q.r, q.y], true]),
              2.4,
              calico ? ink.seam : look.lead,
            );
        },
        across = (i: number, width: number, color: string) => {
          const q = dots[i];
          trace(
            [
              [[q.x - q.r, q.y + 1], true],
              [[q.x, q.y - 0.5], true],
              [[q.x + q.r, q.y + 1], true],
            ],
            width,
            color,
          );
        };
      const turned = phi + K * foot,
        [fu, fz] = [cos(turned), sin(turned)],
        toes = () => {
          for (const v of [-1.7, 1.7])
            trace(
              steps(3, (t) => {
                const e = 0.35 - t * 0.84,
                  [x, y] = at(foot + 4.6 + cos(e) * 4.4, side * o + v, lift - 4.1 - sin(e) * 4.4);
                return [[x, y], fz * 0.9 + v * fu * 0.12 > -0.35];
              }),
              0.95,
              look.lead,
            );
        };
      chains.push(
        {
          dots,
          color: ink.base,
          order,
          z: home,
          marks: () => {
            if (calico) {
              if (side > 0) {
                const r = seeded(fore ? 3 : 6);
                for (let i = 0; i < 7; i++) {
                  const a = 2 + r() * 4.5,
                    x = r() * 1.5 - 0.75,
                    on = (q: number): [Pt, boolean] => {
                      const j = Math.floor(q),
                        f = q - j,
                        m = dots[j],
                        n = dots[j + 1];
                      return [[mix(m.x, n.x, f) + x * mix(m.r, n.r, f), mix(m.y, n.y, f)], true];
                    };
                  trace(
                    [on(a), on(a + 1 + r() * 1.4)],
                    1.5 + r() * 1.1,
                    i % 3 ? ink.warm : ink.deep,
                  );
                }
              }
              across(10, 9, ink.white);
            } else for (const i of [5, 7, 9]) across(i, 3.4, ink.dark);
            if (order > 0) edges();
          },
        },
        {
          dots: toe,
          z: home,
          color: calico || (fore && side > 0) ? ink.white : ink.paw,
          order: order + 1,
          marks: toes,
        },
      );
    }
    chains.push({
      dots: Array.from({ length: 41 }, (_, i) => {
        const q = brush(i / 40);
        return dot(q.s, q.side, q.y, q.r);
      }),
      color: ink.base,
      order: -20,
      marks: () => {
        const band = (t: number, width: number, color: string) => {
          const q = brush(t);
          trace(
            steps(20, (a) => on(q.s, (a * 2 - 1) * PI, q.y, q.r * 1.02, q.side)),
            width,
            color,
          );
        };
        if (calico) {
          for (const [t, width, warm] of [
            [0.16, 2.6, 0],
            [0.24, 5.4, 1],
            [0.32, 2.6, 0],
            [0.41, 6, 1],
            [0.49, 3, 0],
            [0.57, 5, 1],
            [0.66, 6, 1],
            [0.74, 2.8, 0],
            [0.81, 4.6, 1],
          ] as const)
            band(t, width, warm ? ink.warm : ink.deep);
        } else {
          for (const t of [0.2, 0.34, 0.48]) band(t, 5, ink.dark);
          for (let t = 0.62; t < 1.02; t += 0.04) band(t, 5, ink.dark);
          trace(
            steps(5, (t) => {
              const q = brush(0.8 + t * 0.18);
              return on(q.s, 0.7, q.y, q.r, q.side);
            }),
            3,
            ink.white,
          );
        }
      },
    });
    chains.push({
      dots: Array.from({ length: 25 }, (_, i) => {
        const q = spine(i / 24);
        return dot(q.s, 0, q.y, q.r);
      }),
      color: ink.base,
      order: 0,
      marks: () => {
        const along = (t0: number, t1: number, a: number, width: number, color: string) =>
          trace(
            steps(8, (t) => {
              const q = spine(mix(t0, t1, t));
              return on(q.s, a + sin(t * 3) * 0.06, q.y, q.r);
            }),
            width,
            color,
          );
        const len = p.chestX - p.hipX || 1,
          spot = (s: number) => (s * (len + p.hipR + p.chestR) - p.hipR) / len; // the same places as on the flat picture, so nothing on her moves when she starts to turn
        if (calico) {
          const coat = [ink.warm, ink.deep, ink.warm, ink.soft, ink.deep];
          for (const [s, v, rs, rv, seed, n] of [
            [0.62, -0.42, 0.22, 0.46, 41, 8],
            [0.28, -0.62, 0.17, 0.3, 42, 5],
            [0.86, -0.6, 0.09, 0.28, 43, 4],
            [0.4, 0.22, 0.13, 0.24, 44, 4],
          ])
            for (const side of [1, -1]) {
              const r = seeded(seed);
              for (let i = 0; i < n; i++) {
                const row = (i + 0.5) / n,
                  wide = Math.sqrt(max(0.1, 1 - (row * 2 - 1) ** 2)),
                  a = s + rs * wide * (0.45 + r() * 0.6),
                  b = s - rs * wide * (0.45 + r() * 0.6);
                along(
                  spot(b),
                  spot(a),
                  side * Math.acos(-max(-1, min(1, v + (row * 2 - 1) * rv))),
                  ((rv * 1.9) / n) * (0.75 + r() * 0.6) * 12,
                  coat[i % 5],
                );
              }
            }
        } else {
          for (const a of [-0.34, 0, 0.34]) along(-0.3, 1.1, a, 9, ink.back);
          along(0.3, 0.46, 1.35, 8, ink.warm);
          along(0.3, 0.46, -1.35, 8, ink.warm);
          for (const side of [-1, 1])
            [0.08, 0.22, 0.34, 0.46, 0.58, 0.7, 0.82].forEach((t, i) => {
              const q = spine(spot(t)),
                end = i % 2 ? 1.8 : 1.5;
              trace(
                steps(9, (a) => on(q.s - a * 2, side * a * end, q.y, q.r)),
                4.6,
                ink.dark,
              );
              trace(
                steps(5, (a) => on(q.s - 2 - a, side * (end + a * 0.26), q.y, q.r)),
                2.2,
                ink.dark,
              );
            });
        }
        for (const side of [-1, 1]) {
          along(0.16, 0.9, side * 2.6, calico ? 5 : 7, calico ? ink.white : ink.soft);
          if (calico)
            for (let i = 0; i < 6; i++)
              along(
                0.18 + i * 0.12,
                0.26 + i * 0.12,
                side * (2.42 - (i % 2) * 0.1),
                2.4,
                ink.white,
              );
          if (sin(phi + K * p.chestX) > 0.1) along(0.92, 1.25, side * 2.1, 9, ink.white);
        } // and a light belly
        const h = seeded(7);
        for (let i = 0; i < 40; i++) {
          const t = h() * 1.3 - 0.2;
          along(t, t - 0.11, (h() * 2 - 1) * 2, 0.8, calico ? ink.hint : ink.dark);
        }
      },
    });
    const paths = (dots: Dot[]) => {
        const q = new Path2D();
        for (const d of dots) {
          q.moveTo(d.x + d.r, d.y);
          q.arc(d.x, d.y, d.r, 0, 7);
        }
        return q;
      },
      NEAR = -2;
    const turned = phi + K * p.headX,
      [hx, hy, hz] = at(p.headX, bend * 5, p.headY),
      ahead = turned + 0.42 * bend,
      want = atan2(cos(ahead), sin(ahead)),
      from = p.yaw * dir,
      looks = from + atan2(sin(want - from), cos(want - from)) * ease(bend * 2.2),
      gaze = atan2(sin(looks), cos(looks)),
      face = (halo = false) => {
        const { yaw } = p;
        p.yaw = gaze * dir;
        this.round = true;
        c.save();
        c.scale(dir, 1);
        this.head(k, hx * dir, hy, dir, halo);
        c.restore();
        this.round = false;
        p.yaw = yaw;
      };
    /** One outline round everything on this side of her, then the fill. Where she comes round from the other side there is no line. */
    const side = (near: boolean) => {
      const mine = chains
        .map((q) => ({
          ...q,
          index: q.dots
            .map((d, i) => ((q.z ?? d.z) >= NEAR === near ? i : -1))
            .filter((i) => i >= 0),
        }))
        .filter((q) => q.index.length)
        .sort((a, b) => a.order - b.order);
      c.strokeStyle = look.lead;
      c.lineWidth = 3;
      for (const q of mine) c.stroke(paths(q.index.map((i) => q.dots[i])));
      for (const q of mine) {
        const all = new Set(q.index);
        if (near && q.dots.length > 20)
          for (const i of q.index) for (let n = -6; n <= 6; n++) if (q.dots[i + n]) all.add(i + n);
        const path = paths([...all].map((i) => q.dots[i]));
        c.fillStyle = q.color;
        c.fill(path);
        if (q.marks) {
          c.save();
          c.clip(path);
          q.marks();
          c.restore();
        }
      }
    };
    c.save();
    c.lineJoin = c.lineCap = "round";
    if (this.tilt) c.rotate(this.tilt);
    c.scale(p.sx * dir, p.sy);
    if (halo) {
      c.strokeStyle = look.paper;
      c.lineWidth = 6.4;
      for (const q of chains) c.stroke(paths(q.dots));
      face(true);
    }
    const far = hz < NEAR,
      leaving = sin(turned) < -0.25;
    if (far && leaving) face();
    side(false);
    if (far && !leaving) face();
    if (!far && leaving) face();
    side(true);
    if (!far && !leaving) face();
    c.restore();
  }

  /** Legs going so fast they turn into two wheels. Everybody knows this is how running works. */
  private wheels(k: Pencil) {
    const { pose: p, ink, look } = this,
      c = k.c,
      t = this.time;
    for (const [x, r, belly] of [
      [p.hipX - 2, 15, p.hipY + p.hipR],
      [p.chestX + 6, 14, p.chestY + p.chestR],
    ]) {
      const y = min(-r + 1, belly + r - 2);
      c.save();
      c.fillStyle = ink.far;
      c.globalAlpha = 0.16;
      c.beginPath();
      c.ellipse(x, y, r * 1.15, r, 0, 0, 7);
      c.fill();
      c.globalAlpha = 1;
      c.strokeStyle = look.lead;
      c.lineCap = "round";
      for (let i = 0; i < 4; i++) {
        const a = -t * 34 + i * 1.7 + x,
          q = r * (0.55 + i * 0.16);
        c.lineWidth = 2.6 - i * 0.35;
        c.beginPath();
        c.ellipse(x, y, q * 1.15, q, 0, a, a + 2.1);
        c.stroke();
      }
      for (const o of [0, 2.4]) {
        const a = -t * 34 + o + x;
        c.fillStyle = this.coat === "calico" ? ink.white : ink.paw;
        c.beginPath();
        c.ellipse(x + Math.cos(a) * r, y + Math.sin(a) * r, 4.6, 3.4, a, 0, 7);
        c.fill();
        c.lineWidth = 1.4;
        c.stroke();
      }
      c.restore();
    }
  }

  /** A hand never draws the same line twice. */
  private live(k: Pencil, pts: Pt[], by = 0.28): Pt[] {
    const a = k.r() * 7,
      b = k.r() * 7;
    return pts.map(([x, y], i) => [x + sin(i * 0.9 + a) * by, y + cos(i * 0.8 + b) * by]);
  }

  /** A limb through a few joints, each with its own thickness. */
  private limb(k: Pencil, joints: [x: number, y: number, r: number][]) {
    let line = joints.flatMap((j, i): [number, number, number][] => {
      const n = joints[i + 1];
      if (!n) return [j];
      return Array.from({ length: 5 }, (_, q): [number, number, number] => [
        mix(j[0], n[0], q / 5),
        mix(j[1], n[1], q / 5),
        mix(j[2], n[2], q / 5),
      ]);
    });
    for (let t = 0; t < 2; t++)
      line = line.map((p, i, l) =>
        i && i < l.length - 1
          ? ([0, 1, 2].map((d) => (l[i - 1][d] + p[d] * 2 + l[i + 1][d]) / 4) as [
              number,
              number,
              number,
            ])
          : p,
      );
    const centre = line.map(([x, y]): Pt => [x, y]),
      radii = line.map((p) => p[2]),
      { out, back } = around(centre, radii),
      edge = this.live(k, [...out, ...back]);
    // The top is round as well, so it sits in the body like a shoulder and not like a plank.
    const [a, b] = centre,
      m = atan2(a[1] - b[1], a[0] - b[0]),
      top = Array.from({ length: 6 }, (_, i): Pt => {
        const t = m - PI / 2 + ((i + 1) / 7) * PI;
        return [a[0] + cos(t) * radii[0], a[1] + sin(t) * radii[0]];
      });
    const belly = new Path2D(),
      root = new Path2D();
    belly.arc(a[0], a[1], radii[0] + 1.5, 0, 7);
    root.rect(-400, -400, 800, 800);
    root.arc(a[0], a[1], radii[0] + 0.5, 0, 7);
    return {
      skin: new Skin(centre, radii, false),
      edge,
      turn: out.length,
      path: solid([...edge, ...top]),
      belly,
      root,
    };
  }

  /** Two bones between two points, and the joint where they meet. */
  private bend(a: Pt, b: Pt, upper: number, lower: number, side: number): Pt {
    const dx = b[0] - a[0],
      dy = b[1] - a[1],
      d = max(3, hypot(dx, dy)),
      L = upper + lower,
      from = L * 0.86,
      e = d > from ? from + (L - from) * (1 - Math.exp(-(d - from) / (L - from))) : d,
      h = ((upper * upper - lower * lower + e * e) / (2 * e)) * (d / e),
      o = Math.sqrt(max(0, upper * upper - ((h * e) / d) ** 2)); // almost straight, she gives a little instead of snapping
    return [
      a[0] + (dx * h) / d + ((dy * o) / d) * side,
      a[1] + (dy * h) / d - ((dx * o) / d) * side,
    ];
  }

  /** How far each knee and elbow is off the straight line. It swings round to the other side, it never snaps over. */
  private bent: Record<string, Pt> = {};
  private step = 0;
  private hinge(name: string, l: Limb) {
    const [a, b, c] = l.j,
      x = b[0] - (a[0] + c[0]) / 2,
      y = b[1] - (a[1] + c[1]) / 2,
      was = this.bent[name],
      k = this.step < 0 || !was ? 1 : 1 - Math.exp(-this.step * 34),
      to: Pt = was ? [mix(was[0], x, k), mix(was[1], y, k)] : [x, y];
    this.bent[name] = to;
    b[0] += to[0] - x;
    b[1] += to[1] - y;
    return l;
  }
  /** A paw can fold down a long way and bend back a little. It never points where an ankle cannot go. */
  private ankle(name: string, from: Pt, to: Pt, want: number, fold: number, back: number) {
    const bone = atan2(to[1] - from[1], to[0] - from[0]),
      d = max(-back, min(fold, atan2(sin(want - bone), cos(want - bone)))),
      was = this.flexed[name],
      most = this.step * 22;
    return (
      bone +
      (this.flexed[name] =
        was === undefined || this.step < 0 ? d : was + max(-most, min(most, d - was)))
    );
  }
  private flexed: Record<string, number> = {};

  /** A paw seen from the side or from the front: a mitten, two lines for the toes. */
  private paw(
    k: Pencil,
    x: number,
    y: number,
    angle: number,
    long: number,
    wide: number,
    color: string,
  ): Part {
    const c = cos(angle),
      s = sin(angle),
      at = (u: number, v: number): Pt => [x + u * c - v * s, y + u * s + v * c];
    const pts = this.live(
        k,
        Array.from({ length: 18 }, (_, i) => {
          const a = (i / 18) * PI * 2,
            u = cos(a),
            v = sin(a);
          return at(long * (u > 0 ? abs(u) ** 0.8 : u), wide * Math.sign(v) * abs(v) ** 0.86);
        }),
        0.16,
      ),
      path = solid(pts);
    return {
      path,
      color,
      paint: () => {
        k.c.fillStyle = color;
        k.c.fill(path);
      },
      crease: () => {
        k.c.strokeStyle = this.look.lead;
        k.c.lineWidth = 0.95;
        k.c.beginPath();
        for (const v of [-0.36, 0.3]) {
          k.c.moveTo(...at(long * 0.9, wide * v));
          k.c.lineTo(...at(long * 0.42, wide * v * 0.9));
        }
        k.c.stroke();
      },
    };
  }
  private join(limb: Part, paw: Part): Part {
    const path = new Path2D();
    path.addPath(limb.path);
    path.addPath(paw.path);
    return {
      path,
      color: limb.color,
      marks: limb.marks,
      foot: paw.path,
      root: limb.root,
      belly: limb.belly,
      paint: paw.paint,
      crease: () => {
        limb.crease?.();
        paw.crease?.();
      },
      edge: limb.edge,
    };
  }
  /** The contour of a leg where it lies on top of her. It fades in below the joint. */
  private contour(k: Pencil, edge: Pt[], turn: number, from: number, to: number, width = 1.4) {
    const line = this.coat === "calico" ? this.ink.seam : this.look.lead;
    for (const side of [edge.slice(from, turn - 6 - to), edge.slice(turn + to, edge.length - from)])
      k.line(side, width, line, { passes: 1, wobble: 0.12 });
  }

  /** A hind leg: standing, folded under her, seen from the front, or hanging. And everything between those, so that sitting down is a movement and not a new drawing. */
  private hind(k: Pencil, near: boolean): [Part, Part] {
    const { pose: p, ink } = this,
      c = k.c,
      calico = this.coat === "calico",
      sq = p.square > 0.5,
      fat = this.build.limb,
      [fx, fy] = near ? [p.hnX, p.hnY] : [p.hfX, p.hfY],
      side = (near ? -1 : 1) * (p.back > 0.5 && p.over < 0.5 ? -1 : 1),
      color = near || sq ? ink.base : ink.far,
      toe = calico ? ink.white : ink.paw,
      r = p.hipR;
    const stand = (): Limb => {
      const hip: Pt = [p.hipX + (near ? -1 : 4), p.hipY + 1],
        back = max(-1, min(1.15, (hip[0] - fx) / 20)),
        air = min(1, max(0, -fy) / 7),
        push = max(0, back - 0.25),
        out = clamp01((-fy - 9) / 7) * clamp01((hip[0] - fx - 20) / 12),
        along = out ? atan2(fy - hip[1], fx - hip[0]) : 0,
        tilt = mix(
          (62 + (back > 0 ? push * 62 : back * 22) - air * (back > 0 ? 12 : 6)) * rad,
          along - 0.12,
          out,
        );
      const angle = mix(
        push * 0.75 * (1 - air) + air * (back > 0 ? 1.15 * back : -0.2),
        along + 0.1,
        out,
      ); // on the toes, then trailing, and in a real jump the sole points at where she came from
      const t: Pt = [fx + 6 - out * 8, fy - 1.4],
        end: Pt = [t[0] - cos(angle) * 6.5, t[1] - 2.2 - sin(angle) * 6.5],
        hock: Pt = [end[0] - cos(tilt) * 12.5, end[1] - sin(tilt) * 12.5],
        knee = this.bend(hip, hock, 14.5, 14.5, 1);
      return {
        j: [
          [...hip, r * 0.7],
          [...knee, 6.9 + fat],
          [...hock, 3.9 + fat * 0.6],
          [...end, 3.6 + fat * 0.6],
        ],
        a: angle,
        x: end[0] + cos(angle) * 2.8,
        y: end[1] + sin(angle) * 2.8,
        long: 5.9,
        wide: 3.7 + fat * 0.3,
      };
    };
    const fold = (): Limb => ({
      j: [
        [p.hipX + (near ? 1 : 5), p.hipY + 2, r * 0.6],
        [p.hipX + 9, -13, 7],
        [fx - 9, -6, 4.4],
        [fx - 4, -4, 3.8],
      ],
      a: 0,
      x: fx - 2.5,
      y: fy - 3.6,
      long: 9.5,
      wide: 3.7 + fat * 0.3,
    }); // sitting down, the whole foot is on the floor
    const ahead = (): Limb => ({
      j: [
        [side * r * 0.45, p.hipY + r * 0.2, 7.6],
        [mix(side * r * 0.55, fx, 0.3), mix(p.hipY, -6, 0.55), 7],
        [fx * 0.94, fy - 8, 4.6],
        [fx, fy - 5.5, 4.2],
      ],
      a: PI / 2 - side * 0.12,
      x: fx,
      y: fy - 3.7,
      long: 3.9,
      wide: 6.4 + fat * 0.5,
    });
    const down = (): Limb => {
      const hip: Pt = [
          mix(p.hipX + (near ? -1 : 4), side * r * 0.5, p.square),
          p.hipY + mix(1, r * 0.3, p.square),
        ],
        hock: Pt = [mix(hip[0], fx, 0.86), fy - 9],
        d = hypot(hock[0] - hip[0], hock[1] - hip[1]),
        bone = sq ? max(9, d / 2 + 0.5 + p.bow * 5) : 14.5,
        knee = this.bend(hip, hock, bone, bone, sq ? side : 1),
        end: Pt = [fx, fy - 3],
        angle = atan2(end[1] - hock[1], end[0] - hock[0]);
      return {
        j: [
          [...hip, sq ? 7.6 : r * 0.7],
          [...knee, sq ? 6.4 : 6.9 + fat],
          [...hock, 3.9 + fat * 0.6],
          [...end, 3.6 + fat * 0.6],
        ],
        a: angle,
        x: end[0] + cos(angle) * 2.8,
        y: end[1] + sin(angle) * 2.8,
        long: 4.6,
        wide: 3.7 + fat * 0.3,
      };
    };
    const loose = (): Limb => {
      // on her side. with the paw on the floor the leg is folded the way it is when she sits: a big round thigh, and a long foot that points at her chin. in the air it is hip, knee, hock and paw, and the knee bends towards her chin
      const rests = ease((fx - 3) / 9),
        hip: Pt = [side * mix(r * 0.42, 2.5, rests), p.hipY + mix(2, -1, rests)],
        a = mix(atan2(fy - hip[1], fx - hip[0]), -PI / 2, rests),
        far = mix(7, 10, rests),
        hock: Pt = [fx - cos(a) * far, fy - sin(a) * far],
        d = hypot(hock[0] - hip[0], hock[1] - hip[1]),
        bone = max(mix(14.5, 13, rests), d * 0.5 + 0.4),
        knee = this.bend(
          hip,
          hock,
          bone,
          bone,
          mix(-side * max(-1, min(1, ((fx - hip[0]) * side) / 5 - 1)), -1, rests),
        );
      return {
        j: [
          [...hip, mix(8.4 + fat * 0.6, r * 0.78, rests)],
          [...knee, mix(6.8, 8.6, rests) + fat],
          [...hock, 4.4 + fat * 0.6],
          [fx, fy, 3.9 + fat * 0.5],
        ],
        a,
        x: fx + cos(a) * mix(2.6, 0, rests),
        y: fy + sin(a) * mix(2.6, 0, rests),
        long: mix(6, 8.4, rests),
        wide: 4 + fat * 0.4,
      };
    };
    const over = clamp01(p.over),
      L = meld(
        () => meld(() => meld(stand, fold, p.haunch), down, clamp01((fy - 2) / 5)),
        () => meld(() => meld(ahead, down, over), loose, clamp01(p.lie)),
        p.square,
      );
    this.hinge(near ? "hn" : "hf", L);
    shrink(L, ease(p.tuck * 2) * (1 - over));
    const [hip, , , end] = L.j,
      { skin, edge, turn, path, root, belly } = this.limb(k, L.j),
      lain = p.lie > 0.5 && fx > 5;
    const leg: Part = {
      path,
      color,
      root,
      belly: lain ? undefined : belly,
      marks: () => {
        if (lain) {
          if (near)
            this.trousers(
              c,
              new Skin(
                [
                  [hip[0], hip[1] + 1],
                  [hip[0], hip[1] - 1],
                ],
                [hip[2], hip[2]],
              ),
            );
          return;
        }
        if (!calico) {
          if (!sq) {
            skin.zone(
              c,
              -0.1,
              0.3,
              () => -1.3,
              () => -0.2,
              ink.back,
              0.07,
              10,
            );
            if (near) skin.patch(c, 0.1, 0.25, 0.09, 0.4, ink.warm);
            for (const s of [0.06, 0.18])
              skin.stripe(c, s, -1.15, 0.7, near ? 4.6 : 3.6, ink.dark, 0.08);
          }
          for (const s of [0.34, 0.5, 0.66])
            skin.stripe(c, s, 1.15, -0.35, near ? 4 : 3.2, ink.dark, 0.05);
          skin.hairs(c, 9, near ? 3 : 4, ink.dark, { long: 6, alpha: 0.4 });
          return;
        }
        if (near && !sq)
          skin.brindle(c, 0.2, 0.1, 0.34, 0.8, [ink.warm, ink.deep, ink.warm], 6, 5); // the ginger trousers
        else if (near || sq)
          skin.brindle(c, 0.3, side * 0.3, 0.22, 0.4, [ink.warm, ink.deep], 9, 3);
        skin.hairs(c, 12, near ? 3 : 4, ink.hint, { to: [0.74, 0.9], long: 7 });
        skin.dip(c, 0.76, ink.white);
      },
      crease: () => {
        if (near && !sq && (p.over > 0.5 || p.tuck < 0.5) && p.arch < 24)
          this.thigh(k, hip[0], hip[1], r * 0.76, 0);
        if (lain) {
          if (near)
            k.line(
              Array.from({ length: 14 }, (_, i): Pt => {
                const a = PI * (1.22 + (i / 13) * 0.82);
                return [hip[0] + sin(a) * hip[2], hip[1] - cos(a) * hip[2]];
              }),
              1.2,
              calico ? ink.seam : this.look.lead,
              { passes: 1, wobble: 0.2 },
            );
          return;
        }
        if (
          ((near && !sq) || p.lie > 0.5) &&
          p.haunch < 0.5 &&
          hypot(end[0] - hip[0], end[1] - hip[1]) > 22
        )
          this.contour(k, edge, turn, 5, 4);
      },
    };
    return [leg, this.paw(k, L.x, L.y, L.a, L.long, L.wide, toe)];
  }

  /** Where her mouth is, in the same coordinates as her paws. */
  get mouth(): Pt {
    const p = this.pose,
      [RX, RY] = this.build.head,
      b = -0.56,
      c = 0.83,
      cp = cos(p.pitch),
      sp = sin(p.pitch),
      x = (c * cp - b * sp) * sin(max(-1.05, min(1.05, p.yaw))) * RX,
      y = -(b * cp + c * sp) * RY,
      dir = this.turn < 0 ? -1 : 1;
    return [
      p.headX + dir * (x * cos(p.roll) - y * sin(p.roll)),
      p.headY + x * sin(p.roll) + y * cos(p.roll),
    ];
  }

  /** A front leg: on the ground, lifted, hanging, or seen from the front. The elbow points back, and from the front it points out. */
  private arm(k: Pencil, near: boolean): Part {
    const { pose: p, ink } = this,
      c = k.c,
      calico = this.coat === "calico",
      sq = p.square > 0.5,
      fat = this.build.limb,
      lick = near ? clamp01(p.lick) : 0,
      side = (near ? -1 : 1) * (p.back > 0.5 && p.over < 0.5 ? -1 : 1),
      color = near || sq ? ink.base : ink.far,
      toe = calico || near ? ink.white : ink.paw,
      loose = this.loose[near ? 0 : 1];
    let [fx, fy] = near ? [p.fnX, p.fnY] : [p.ffX, p.ffY];
    if (lick > 0.01) {
      const [x, y] = this.mouth;
      fx = mix(fx, x + (sq ? 0 : 1), lick);
      fy = mix(fy, y + 8.5, lick);
    } // the paw goes to the tongue, wherever that is
    const root: Pt = [p.chestX + (near ? -1.5 : 3.5), p.chestY + 2],
      flat: Pt = [side * 7.2, p.chestY + 5];
    const done = (j: Limb["j"], angle: number, long: number, wide = 3.8 + fat * 0.3): Limb => {
        const e = j[3];
        return { j, a: angle, x: e[0] + cos(angle) * 2.4, y: e[1] + sin(angle) * 2.4, long, wide };
      },
      r = (i: number) => [7.6, 5 + fat, 3.9 + fat * 0.7, 3.7 + fat * 0.6][i];
    const stand = (): Limb => {
      const lift = min(1, max(0, -fy) / 7),
        back = max(0, min(1, (root[0] - fx - 4) / 16)),
        ahead = max(0, min(1, (fx - root[0] - 6) / 14));
      let angle = back * 0.6 * (1 - lift) + lift * (1.25 - ahead * 1.1);
      const t: Pt = [fx + 5.6, fy - 1.4],
        end: Pt = [t[0] - cos(angle) * 6, t[1] - 2.3 - sin(angle) * 6],
        wrist: Pt = [end[0] - 0.6 + back * 2 + lift * (1 - ahead) * 2.5 - ahead * 2, end[1] - 4.6],
        elbow = this.bend(root, wrist, 16, 16, -1);
      if (p.hipY < 8) elbow[1] = min(elbow[1], -5.6 - fat);
      angle = this.ankle(near ? "fn" : "ff", elbow, wrist, angle, 1.2, 1.9);
      return done(
        [
          [...root, r(0)],
          [...elbow, r(1)],
          [...wrist, r(2)],
          [...end, r(3)],
        ],
        angle,
        5.8,
      );
    };
    const raise = (): Limb => {
      // the shoulder blade goes first. what her arm is too short for she does not reach
      const want = mix(p.wrist, -1.15, lick),
        x = fx - cos(want) * 5.5 - root[0],
        y = fy - sin(want) * 5.5 - root[1],
        d = hypot(x, y) || 1,
        go = min(7, max(0, d - 20) * 0.45) / d,
        far = min(1, (go * d + 33) / d),
        from: Pt = [root[0] + x * go, root[1] + y * go],
        wrist: Pt = [root[0] + x * far, root[1] + y * far],
        elbow = this.bend(from, wrist, 14, 14, -1);
      if (p.hipY < 8) elbow[1] = min(elbow[1], -5.6 - fat);
      const angle = this.ankle(
        near ? "fn" : "ff",
        elbow,
        wrist,
        want + loose,
        1.7,
        mix(0.95, 1.6, lick),
      );
      return done(
        [
          [...from, r(0)],
          [...elbow, r(1)],
          [...wrist, r(2)],
          [wrist[0] + cos(angle) * 5.5, wrist[1] + sin(angle) * 5.5, r(3)],
        ],
        angle,
        5,
      );
    };
    const drop = (): Limb => {
      const from: Pt = [mix(root[0], flat[0], p.square), mix(root[1], flat[1], p.square)],
        end: Pt = [fx, fy - 3],
        wrist: Pt = [mix(from[0], fx, 0.9), fy - 8.5],
        elbow = this.bend(from, wrist, 13, 13, sq ? side * 0.7 : -1);
      return done(
        [
          [...from, r(0)],
          [...elbow, r(1)],
          [...wrist, r(2)],
          [...end, r(3)],
        ],
        atan2(end[1] - wrist[1], end[0] - wrist[0]),
        5,
      );
    };
    const plant = (): Limb => ({
      j: [
        [...flat, 6.4],
        [mix(flat[0], fx, 0.5) + side * 0.8, (flat[1] - 8 + fy) / 2, r(1)],
        [fx, fy - 8, r(2)],
        [fx, fy - 4.6, r(3)],
      ],
      a: PI / 2 - side * 0.16,
      x: fx,
      y: fy - 3.8,
      long: 4,
      wide: 5.5 + fat * 0.4,
    }); // toes turned out a little
    const reach = (): Limb => {
      // the paw hangs from the wrist, or reaches on from it
      const wrist: Pt = [fx, fy],
        d = hypot(fx - flat[0], fy - flat[1]),
        bone = max(11.5, d / 2 + 0.4 + p.bow * 6),
        elbow = this.bend(
          flat,
          wrist,
          bone,
          bone,
          side * (p.over > 0.5 || p.lie > 0.3 ? 1 : max(-1, min(1, (fy - flat[1] + 4) / 8))),
        );
      if (p.hipY < 8 && p.over < 0.5) elbow[1] = min(elbow[1], -5.6 - fat);
      const angle = lick
        ? mix(atan2(wrist[1] - elbow[1], wrist[0] - elbow[0]), -PI / 2 - side * 0.3, lick)
        : atan2(wrist[1] - elbow[1], wrist[0] - elbow[0]) + side * p.wrist + loose;
      return done(
        [
          [...flat, 6.4],
          [...elbow, r(1)],
          [...wrist, r(2)],
          [fx + cos(angle) * 4, fy + sin(angle) * 4, r(3)],
        ],
        angle,
        5,
      );
    };
    const L = meld(
        () =>
          meld(
            () => meld(stand, raise, max(lick, clamp01((-fy - 13) / 14))),
            drop,
            clamp01((fy - 2) / 5),
          ),
        () =>
          meld(plant, reach, max(lick, clamp01(p.over), clamp01(p.lie), clamp01((-fy - 3) / 8))),
        p.square,
      ),
      up = fy < -12 || p.over > 0.5 || p.lie > 0.5;
    this.hinge(near ? "fn" : "ff", L);
    shrink(L, ease(p.tuck * 2) * (1 - clamp01(p.over)));
    const [top, , , end] = L.j,
      { skin, edge, turn, path, root: rest, belly } = this.limb(k, L.j);
    const leg: Part = {
      path,
      color,
      root: rest,
      belly,
      edge: [...edge.slice(6, turn), ...edge.slice(turn, edge.length - 6)],
      marks: () => {
        if (!calico) {
          for (const s of [0.38, 0.54, 0.7])
            skin.stripe(
              c,
              s,
              sq ? side * -1.15 : 1.15,
              sq ? side * 0.4 : -0.4,
              near ? 3.8 : 3.2,
              ink.dark,
              0.04,
            );
          skin.hairs(c, 9, near ? 5 : 7, ink.dark, { long: 6, alpha: 0.4 });
          return;
        }
        if (near || sq)
          skin.brindle(
            c,
            0.26,
            sq ? side * 0.3 : 0.2,
            0.2,
            0.36,
            [ink.deep, ink.warm],
            near ? 12 : 13,
            3,
          );
        skin.hairs(c, 12, near ? 5 : 7, ink.hint, { to: [0.8, 0.9], long: 7 });
        if (!up) skin.dip(c, 0.84, ink.white);
      },
      crease: () => {
        if ((near || sq) && (up || hypot(end[0] - top[0], end[1] - top[1]) > 22))
          this.contour(k, edge, turn, up ? 6 : 5, up ? 1 : 3, up ? 2 : 1.4);
      },
    };
    return this.join(leg, this.paw(k, L.x, L.y, L.a, L.long, L.wide, toe));
  }

  /** The fur on a folded thigh. */
  private trousers(c: CanvasRenderingContext2D, skin: Skin) {
    const { ink } = this;
    if (this.coat === "calico") {
      skin.brindle(c, 0.46, 0.02, 0.36, 0.72, [ink.warm, ink.warm, ink.deep], 21, 9);
      skin.hairs(c, 12, 8, ink.hint, { long: 8 });
      skin.hairs(c, 8, 9, ink.deep, { from: [0.2, -0.5], to: [0.8, 0.5], long: 8 });
    } else {
      skin.patch(c, 0.54, 0.16, 0.24, 0.34, ink.warm);
      for (const s of [0.2, 0.42, 0.64])
        skin.stripe(c, s, -1.1, 0.1 - abs(s - 0.42), 4.4, ink.dark, 0.12);
      skin.hairs(c, 16, 8, ink.dark, { long: 8, alpha: 0.4 });
    }
  }
  /** The line over the top of a thigh. She has the same hips whether she stands, walks or sits, so it is always there. */
  private thigh(k: Pencil, x: number, y: number, r: number, sits: number) {
    const from = mix(1.46, 1.3, sits),
      to = mix(1.98, 2.08, sits);
    k.line(
      Array.from({ length: 13 }, (_, i): Pt => {
        const a = PI * mix(from, to, i / 12);
        return [x + cos(a) * r * 1.04, y + sin(a) * r * 0.94];
      }),
      mix(1, 1.2, sits),
      this.coat === "calico" ? this.ink.seam : this.look.lead,
      { passes: 1, wobble: 0.2 },
    );
  }
  /** The folded hind leg of a sitting cat. It comes up as she goes down. */
  private haunch(k: Pencil, sits: number): Part {
    const { pose: p, ink } = this,
      r = p.hipR * 0.76 * mix(0.94, 1, sits),
      x = p.hipX + 2.5 * sits,
      y = mix(p.hipY + 2, -r * 0.94, sits),
      c = k.c;
    const path = solid(
      this.live(
        k,
        Array.from({ length: 24 }, (_, i): Pt => [
          x + cos((i / 24) * PI * 2) * r * 1.04,
          y + sin((i / 24) * PI * 2) * r * 0.94,
        ]),
      ),
    );
    const skin = new Skin(
      [
        [x - 1, y - r * 0.02],
        [x + 1, y + r * 0.02],
      ],
      [r, r],
    );
    return {
      path,
      color: ink.base,
      marks: () => this.trousers(c, skin),
      crease: () => this.thigh(k, x, y, r, sits),
    };
  }

  private body(k: Pencil): Part {
    const { pose: p, ink } = this,
      calico = this.coat === "calico",
      hip: Pt = [p.hipX, p.hipY],
      chest: Pt = [p.chestX, p.chestY],
      c = k.c,
      folded = p.tuck > 0.5,
      behind = p.back > 0.5;
    const loaf = () => {
        // flat underneath, nothing sticking out
        const l = hip[0] - p.hipR,
          r = chest[0] + p.chestR,
          t = hip[1] - p.hipR,
          u = chest[1] - p.chestR,
          m: Pt = [(hip[0] + chest[0]) / 2, (t + u) / 2 - 1];
        const curves: [Pt, Pt, Pt, Pt][] = [
          [
            [l + 11, 0],
            [l - 3, 0],
            [l - 2, t * 0.4],
            [l + 3, t * 0.62],
          ],
          [[l + 3, t * 0.62], [l + 10, t * 1.06], [hip[0] + 2, t * 1.06], m],
          [m, [chest[0] + 6, u], [r, u * 0.8], [r + 1, u * 0.4]],
          [
            [r + 1, u * 0.4],
            [r + 2, u * 0.12],
            [r - 2, 0],
            [r - 10, 0],
          ],
        ];
        const edge: Pt[] = curves.flatMap(([a, b, c, d]) =>
          Array.from({ length: 9 }, (_, i): Pt => {
            const t = i / 9,
              v = 1 - t;
            return [
              v ** 3 * a[0] + 3 * v * v * t * b[0] + 3 * v * t * t * c[0] + t ** 3 * d[0],
              v ** 3 * a[1] + 3 * v * v * t * b[1] + 3 * v * t * t * c[1] + t ** 3 * d[1],
            ];
          }),
        );
        const high = (x: number) => {
          let y = -4;
          edge.forEach((q, i) => {
            const n = edge[i + 1];
            if (n && min(q[0], n[0]) <= x && max(q[0], n[0]) >= x) y = min(y, q[1], n[1]);
          });
          return y;
        };
        const line = Array.from({ length: 13 }, (_, i): Pt => {
          const x = mix(l + 2, r - 2, i / 12);
          return [x, high(x) / 2];
        });
        const skin = new Skin(
          line,
          line.map((q) => -q[1]),
          false,
        );
        for (let i = 1; i < 6; i++) edge.push([mix(r - 10, l + 11, i / 6), 0]);
        return { edge, skin };
      },
      round = () => {
        // a spine: pelvis, loin, ribs and shoulder blades. her back and her belly are two different lines, and both of them bend
        const [, sy] = this.slack,
          n = 16,
          sq = clamp01(p.square),
          over = clamp01(p.over),
          dx = chest[0] - hip[0],
          dy = chest[1] - hip[1],
          len = hypot(dx, dy) || 1,
          up: Pt = [(dy / len) * (1 - sq), (-dx / len) * (1 - sq)],
          sits = clamp01(p.haunch),
          walks = (1 - sits) * (1 - sq) * (1 - clamp01(p.tuck)) * (1 - over),
          { sag, waist } = this.build;
        const bow = max(0, dy / len - 0.3),
          tall = clamp01((-dy / len) * 1.6),
          arc = (3.4 - bow * 34) * walks + sits * mix(4.5, 6.5, tall),
          sway = sits * 2.5 * tall + walks * 0.4,
          bump = (t: number, at: number, wide: number) => Math.exp(-(((t - at) / wide) ** 2)); // a back is a bridge: level, a little round, and no step ever bends it. only stretching hollows it, and only a gallop folds it
        const line = Array.from({ length: n + 1 }, (_, i): Pt => {
            const t = i / n,
              b = 2 * t * (1 - t),
              o = arc * sin(t * PI) + sway * sin(t * 2 * PI);
            return [hip[0] + dx * t + up[0] * o, hip[1] + dy * t - p.arch * b + up[1] * o];
          }),
          r = (t: number) => mix(p.hipR, p.chestR, t);
        const blade = max(
            ...[
              [p.fnX, p.fnY],
              [p.ffX, p.ffY],
            ].map(([x, y]) => clamp01((chest[0] + 6 - x) / 20) * (1 - 0.9 * ease(-y / 5))),
          ),
          high = p.arch > 24 ? 3 : 0; // the shoulder blades go up and down as she walks. it is the most catlike thing about a cat
        const top = (t: number) =>
            r(t) +
            walks * (0.5 + blade * 1.8) * bump(t, 0.96, 0.17) -
            sq * waist * bump(t, 0.62, 0.22) * mix(0.5, 0.9, over) +
            high * sin(t * PI),
          under = (t: number) =>
            r(t) +
            (sag + sy * walks) * sin(t * PI) * (1 - over * 0.5) -
            (1 - sq) * waist * bump(t, 0.3, 0.2) * (1 - sits * 0.6) +
            walks * 1.3 * bump(t, 0.82, 0.18) -
            sq * waist * bump(t, 0.62, 0.22) * mix(0.5, 0.9, over);
        const way = line.map((_, i) => {
            const a = line[max(0, i - 1)],
              b = line[min(n, i + 1)];
            return atan2(b[1] - a[1], b[0] - a[0]);
          }),
          out = (i: number, a: number, q: number): Pt => [
            line[i][0] + cos(way[i] + a) * q,
            line[i][1] + sin(way[i] + a) * q,
          ],
          cap = (i: number, from: number, A: number, B: number) =>
            Array.from({ length: 9 }, (_, q) => {
              const t = (q + 1) / 10;
              return out(i, from + t * PI, mix(A, B, ease(t)));
            });
        const edge = [
            ...line.map((_, i) => out(i, -PI / 2, top(i / n))),
            ...cap(n, -PI / 2, top(1), under(1)),
            ...line.map((_, i) => out(n - i, PI / 2, under(1 - i / n))),
            ...cap(0, PI / 2, under(0), top(0)),
          ],
          floor = p.hipY < 8 && p.hnY < 12 && p.lie < 0.1;
        return {
          edge: floor ? edge.map(([x, y]): Pt => [x, min(y, -0.4)]) : edge,
          skin: new Skin(
            line,
            line.map((_, i) => (top(i / n) + under(i / n)) / 2),
          ),
        };
      };
    const t = clamp01(p.tuck),
      A = t < 0.98 ? round() : undefined,
      B = t > 0.02 ? loaf() : undefined,
      skin = (folded ? (B ?? A) : (A ?? B))!.skin;
    let edge = A && B ? between(A.edge, B.edge, t, [(hip[0] + chest[0]) / 2, -11]) : (A ?? B)!.edge;
    if (p.puff > 0.2)
      edge = tufted(edge, 3.6 * p.puff, (x, y) => {
        const t = max(0, min(1, (x - hip[0]) / (chest[0] - hip[0] || 1)));
        return y < mix(hip[1], chest[1], t) - p.arch * 2 * t * (1 - t) - 3;
      });
    if (p.lump > 0.02) {
      const y = mix(chest[1], hip[1], p.down);
      edge = edge.map((q) => [
        q[0] +
          Math.sign(q[0] - hip[0]) *
            min(1, abs(q[0] - hip[0]) / 8) *
            p.lump *
            8 *
            Math.exp(-(((q[1] - y) / 9) ** 4)),
        q[1],
      ]);
    } // gulp
    if (p.hum > 0.02) {
      const a = sin(this.time * 5.3) * 1.5 + PI / 2,
        t = this.time * 130;
      edge = edge.map((q, i) => {
        const x = q[0] - hip[0],
          y = q[1] - hip[1],
          b = atan2(y, x),
          by =
            y < -p.hipR
              ? 0
              : p.hum *
                (sin(i * 2.1 + t) * 1.9 +
                  7 * Math.exp(-((atan2(sin(b - a), cos(b - a)) / 0.3) ** 2))),
          l = hypot(x, y) || 1;
        return [q[0] + (x / l) * by, min(q[1] + (y / l) * by, -0.4)];
      });
    } // it wants out
    const bare = p.over > 0.5 || p.lie > 0,
      under = clamp01(p.haunch) * 0.35 + clamp01((p.arch - 12) / 12) * 0.35; // the belly shows

    const k0 = ease(p.square * 2 - 1),
      off = (1 - k0) * 1.1; // her front comes round from the front, it does not appear on her side
    const path = solid(this.live(k, edge));
    return {
      path,
      edge,
      color: ink.base,
      marks: () => {
        const side = (sq: boolean) => {
            if (sq && behind) {
              // her back: the spine runs down the middle of it
              if (calico) {
                const coat = [ink.warm, ink.deep, ink.soft, ink.warm];
                skin.brindle(c, 0.7, -0.4, 0.2, 0.4, coat, 51, 6);
                skin.brindle(c, 0.34, 0.36, 0.22, 0.42, coat, 52, 6);
                skin.brindle(c, 0.9, 0.5, 0.1, 0.3, coat, 53, 3);
                skin.hairs(c, 40, 16, ink.hint, { long: 10 });
                return;
              }
              skin.zone(
                c,
                -0.1,
                1.1,
                () => -0.34,
                () => 0.34,
                ink.back,
                0.07,
              );
              for (const side of [-1, 1])
                [0.12, 0.28, 0.44, 0.6, 0.76].forEach((s) =>
                  skin.stripe(c, s, side * 0.1, side * 0.95, 5, ink.dark, -0.05),
                );
              skin.hairs(c, 40, 16, ink.dark, { alpha: 0.42 });
            } else if (sq && calico) {
              // white down the middle, ginger showing at the sides
              const half = (t: number) =>
                (bare ? 0.36 + 0.3 * sin(min(1, t * 1.15) * PI) : 0.42 + 0.2 * sin(t * PI)) +
                (t > 0.85 ? 0.12 : 0);
              for (const side of [off * 0.5 - 1, 1 + off * 0.2]) {
                skin.brindle(
                  c,
                  0.3,
                  side * 0.84,
                  0.17,
                  0.2,
                  [ink.warm, ink.deep, ink.warm],
                  Math.sign(side) + 31,
                  4,
                );
                skin.brindle(
                  c,
                  0.66,
                  side * 0.86,
                  0.12,
                  0.16,
                  [ink.deep, ink.warm],
                  Math.sign(side) + 33,
                  3,
                );
                skin.brindle(c, 0.9, side * 0.8, 0.08, 0.16, [ink.warm], Math.sign(side) + 35, 2);
              }
              skin.hairs(c, 26, 14, ink.hint);
              skin.zone(
                c,
                bare ? 0.06 : 0,
                1.02,
                (t) => off - half(t),
                (t) => off + half(t),
                ink.white,
                0.06,
                22,
              );
              skin.hairs(c, 12, 15, ink.soft, {
                from: [0.1, off - 0.34],
                to: [0.98, off + 0.34],
                long: 7,
                alpha: 0.7,
              });
            } else if (sq) {
              for (const side of [-1, 1])
                for (const s of [0.14, 0.3, 0.46, 0.62])
                  skin.stripe(
                    c,
                    s,
                    side * 1.12,
                    side > 0 ? off + 0.42 : off * 0.6 - 0.42,
                    4.2 + off,
                    ink.dark,
                    0.05,
                  );
              if (bare)
                skin.zone(
                  c,
                  0.04,
                  0.74,
                  (t) => off - 0.28 - 0.26 * sin(t * PI),
                  (t) => off + 0.28 + 0.26 * sin(t * PI),
                  ink.soft,
                  0.05,
                );
              skin.patch(c, 0.64, 0.05 + off, 0.06, 0.42, ink.warm);
              skin.zone(
                c,
                0.68,
                1.02,
                (t) => off - 0.34 - t * 0.3,
                (t) => off + 0.34 + t * 0.3,
                ink.white,
                0.07,
                12,
              );
              skin.hairs(c, 30, 14, ink.dark, { alpha: 0.42 });
            } else if (calico) {
              // black, with apricot brushed through it the way the hair lies
              const coat = [ink.warm, ink.deep, ink.warm, ink.soft, ink.deep];
              skin.brindle(c, 0.62, -0.42, 0.22, 0.46, coat, 41, 8);
              skin.brindle(c, 0.28, -0.62, 0.17, 0.3, coat, 42, 5);
              skin.brindle(c, 0.86, -0.6, 0.09, 0.28, [ink.deep, ink.warm], 43, 4);
              skin.brindle(c, 0.4, 0.22, 0.13, 0.24, [ink.warm, ink.deep], 44, 4);
              skin.hairs(c, 44, 16, ink.hint, { long: 10 });
              skin.hairs(c, 12, 17, "#1a1613", {
                from: [0.4, -0.8],
                to: [0.84, 0],
                long: 9,
                width: 1,
                alpha: 0.8,
              });
              if (folded)
                skin.zone(
                  c,
                  0.82,
                  1.02,
                  () => 0.06,
                  () => 1.3,
                  ink.white,
                );
              else {
                if (p.haunch < 0.95 && p.arch < 24)
                  skin.zone(
                    c,
                    0.24,
                    0.9,
                    (t) => 0.92 + under - 0.3 * sin(t * PI * 0.8),
                    () => 1.3,
                    ink.white,
                    0.07,
                  );
                skin.zone(
                  c,
                  0.82,
                  1.06,
                  (t) => 0.7 - 0.75 * t,
                  () => 1.4,
                  ink.white,
                  0.08,
                  10,
                );
              }
              skin.hairs(c, 10, 18, ink.soft, {
                from: [0.3, 0.72],
                to: [0.98, 0.98],
                long: 7,
                alpha: 0.8,
              });
            } else {
              // tabby, but smoky: a dark back, stripes running down from it, rust showing through
              if (!folded && p.arch < 24)
                skin.zone(
                  c,
                  0.2,
                  0.86,
                  (t) => 0.96 + under - 0.24 * sin(t * PI),
                  () => 1.3,
                  ink.soft,
                  0.06,
                );
              skin.zone(
                c,
                -0.02,
                0.98,
                () => -1.3,
                (t) => -0.92 + 0.26 * sin(t * PI),
                ink.back,
                0.07,
                22,
              );
              if (p.arch < 24) {
                skin.patch(c, 0.38, 0.26, 0.07, 0.28, ink.warm);
                skin.patch(c, 0.66, 0.1, 0.08, 0.26, ink.warm);
              }
              [0.08, 0.22, 0.34, 0.46, 0.58, 0.7, 0.82].forEach((s, i) =>
                skin.stripe(c, s, -1.15, i % 2 ? 0.44 : 0.16, 5.4, ink.dark, -0.03),
              );
              skin.zone(
                c,
                0.86,
                1.06,
                (t) => 0.6 - 0.7 * t,
                () => 1.4,
                ink.white,
                0.08,
                10,
              );
              skin.hairs(c, 46, 16, ink.dark, { long: 9, alpha: 0.42 });
              skin.hairs(c, 18, 17, ink.soft, { from: [0.1, -0.5], long: 8, alpha: 0.6 });
            }
          },
          v = (p.square - 0.12) / 0.76;
        if (v <= 0 || v >= 1) return side(v >= 1);
        side(false); // turning towards you, the front of her comes round from the front
        const l = min(hip[0] - p.hipR, chest[0] - p.chestR) - 2,
          r = max(hip[0] + p.hipR, chest[0] + p.chestR) + 2,
          x = behind ? mix(l, r, v) : mix(r, l, v);
        c.beginPath();
        c.rect(behind ? x - 200 : x, -200, 200, 400);
        c.clip();
        c.fillStyle = ink.base;
        c.fill(path);
        side(true);
      },
      crease:
        p.tuck > 0.8 && p.over < 0.5 && p.neat < 0.95
          ? () => this.mittens(k, hip, chest)
          : undefined,
    };
  }
  /** From her shoulders up into her head. Without it she is a head on a cushion. */
  private neck(body: Part): Part[] {
    const p = this.pose,
      side = 1 - clamp01(p.square);
    if (side < 0.1 || p.lie > 0.1) return [];
    const x = p.headX - p.chestX,
      y = p.headY + 6 - p.chestY,
      r = p.chestR;
    return [
      {
        color: this.ink.base,
        marks: body.marks,
        path: solid(
          hull(
            [
              [p.chestX, p.chestY, r * 0.8],
              [p.chestX + x * 0.3, p.chestY + y * 0.3, r * 0.86 * side],
              [p.chestX + x * 0.7, p.chestY + y * 0.7, r * 0.78 * side],
            ],
            -0.4,
          ),
        ),
      },
    ];
  }
  /** A loaf from the outside: the curve of a thigh and two tucked paws. */
  private mittens(k: Pencil, hip: Pt, chest: Pt) {
    const { pose: p, ink } = this,
      r = p.hipR * 0.72,
      x = chest[0] + p.chestR,
      show = ease((p.tuck - 0.8) / 0.18);
    k.line(
      Array.from({ length: 8 }, (_, i): Pt => {
        const a = PI * (1.5 + (i / 7) * 0.62);
        return [hip[0] + cos(a) * r, -r * 0.8 + sin(a) * r];
      }),
      1.2,
      ink.seam,
      { passes: 1, wobble: 0.15 },
    );
    if (p.wrap < 0.5 && show > 0.1)
      for (const o of [-13.5, -4]) {
        const e = Array.from({ length: 13 }, (_, i): Pt => [
          x + o - 1 - cos((i / 12) * PI) * 5.4,
          4.6 * p.neat - 0.8 - sin((i / 12) * PI) * 5.6 * (1 - p.neat) * show,
        ]);
        k.c.fillStyle = this.coat === "calico" || o > -5 ? ink.white : ink.paw;
        k.c.fill(poly(e));
        k.line(e, 1.15, this.look.lead, { passes: 1, wobble: 0.15 });
      }
  }

  /** Where her tail would like to be: where it starts, and the direction of every bit of it. */
  private wish() {
    const p = this.pose,
      { build } = this,
      n = 22,
      sq = clamp01(p.square),
      w = build.tailWidth,
      floor = 1 - max(clamp01(p.over), clamp01(p.lie * 2)),
      rests = floor * max(clamp01(p.haunch), sq, clamp01(p.tuck)),
      dx = p.hipX - p.chestX,
      dy = p.hipY - p.chestY,
      l = hypot(dx, dy) || 1,
      back: Pt = [mix(dx / l, 0, sq), mix(dy / l, 1, sq)];
    const lain = (p.lie * PI) / 2,
      norm = (a: number) => {
        const v = a - lain + 0.9;
        return v - Math.floor(v / (2 * PI)) * 2 * PI - 0.9 + lain;
      }; // over her back it can go as far forward as it likes, underneath her it cannot
    const set = norm(p.tail),
      spine = norm(atan2(-back[1], back[0])),
      rises = clamp01((spine - set) / 0.5) * 0.8; // it sits on top, at the very end of her back, and leaves the way it is going: up, not out
    const free = mix(mix(spine, set, rises), 1.5 * PI, sq);
    const first = this.root(),
      drop = Math.asin(min(0.94, max(0, -w - first[1]) / (6.5 * 3.1 * build.tail))),
      start = mix(free, PI + drop, rests); // sitting, it goes down to the floor first and then along it
    const now = this.time,
      slow = sin(now * 0.83) * sin(now * 0.31 + 1.7),
      beat = now * 0.62,
      n0 = Math.floor(beat),
      u = beat - n0,
      loud = abs(sin(n0 * 91.7)) > 0.3 ? 0.6 + 0.5 * abs(sin(n0 * 37)) : 0,
      slap = p.thump * loud * ease(u / 0.42) * (1 - ease((u - 0.5) / 0.09)); // up it goes, slowly. thump
    const sway = 0.7 + 1.5 * max(0, sin(now * 0.47 + 1) * sin(now * 1.1)),
      angles = Array.from({ length: n }, (_, i) => {
        const t = i / n,
          own =
            set -
            p.curl * t * t * 1.6 +
            p.hook * max(0, t - 0.5) ** 2 * 4 +
            (sin(now * 2.1 + sin(now * 0.7) * 1.3 - i * 0.3) * 1.7 * sway + slow * 2.6) *
              p.wave *
              t +
            p.lie * 0.24 * (1 - t) -
            slap * 1.7 * ease((t - 0.3) / 0.5);
        return mix(start, own, ease(rests > 0.5 ? (i - 4) / 8 : (i - 1) / 6));
      });
    return { first, angles, floor, rests };
  }
  /** Where it is joined on: one place on her pelvis, whatever the tail is doing. It only goes where her hips go, and they tip back when she sits. */
  private root(): Pt {
    const p = this.pose,
      sq = clamp01(p.square),
      l = hypot(p.hipX - p.chestX, p.hipY - p.chestY) || 1,
      bx = (p.hipX - p.chestX) / l,
      by = (p.hipY - p.chestY) / l,
      a = 0.62 - clamp01(p.haunch) * 0.6 - clamp01(p.tuck) * 1.05 * (1 - clamp01(p.over)),
      c = cos(a) * p.hipR * 0.84,
      s = sin(a) * p.hipR * 0.84;
    return [
      mix(p.hipX + bx * c - by * s, p.hipX, sq),
      mix(p.hipY + by * c + bx * s, p.hipY + p.hipR * 0.45, sq),
    ];
  }
  /**
   * A tail is not posed, it is dragged along. Every bit of it wants to be somewhere and gets there
   * late, the end latest of all. It swings on when she stops, streams out behind when she runs,
   * and now and then the tip has an idea of its own. The loose skin of her belly does the same.
   */
  private dangle() {
    const p = this.pose,
      { angles, first } = this.wish(),
      n = angles.length,
      dir = this.turn < 0 ? -1 : 1;
    let dt = this.time - this.seen;
    this.seen = this.time;
    this.step = dt > 0.6 || dt < 0 ? -1 : dt;
    if (this.theta.length !== n || dt > 0.6 || dt < 0) {
      this.theta = angles;
      this.swing = angles.map(() => 0);
      this.ox = this.vx * dir;
      this.oy = this.vy;
      this.slack = [0, 0];
      this.lain = p.lie;
      this.base = first;
      this.pull = [0, 0];
      return;
    }
    if (p.lie !== this.lain) {
      const by = ((p.lie - this.lain) * PI) / 2;
      this.lain = p.lie;
      for (let i = 0; i < n; i++) this.theta[i] += by;
    } // she tips over, her tail stays where it is
    if (dt <= 0) return;
    const lim = (v: number, m: number) => max(-m, min(m, v)),
      soft = min(1, dt * 40); // it hangs on her hips, and whatever they do it hears about last
    this.pull = [0, 1].map(
      (d) => this.pull[d] + (lim((first[d] - this.base[d]) / dt, 260) - this.pull[d]) * soft,
    ) as Pt;
    this.base = first;
    const ux = this.vx * dir + this.pull[0],
      uy = this.vy + this.pull[1],
      ax = lim((ux - this.ox) / dt, 3000),
      ay = lim((uy - this.oy) / dt, 3000),
      v = lim(ux, 900),
      u = lim(uy, 900);
    this.ox = ux;
    this.oy = uy;
    const drop = lim((this.vy - this.fell) / dt, 3000);
    this.fell = this.vy; // only a jump shakes her belly, no step does
    if ((this.flickIn -= dt) < 0) {
      this.flickIn = 1.2 + Math.random() * 4.5;
      const by = (Math.random() < 0.5 ? -1 : 1) * (5 + Math.random() * 8) * min(1, p.wave * 9);
      for (let i = 13; i < n; i++) this.swing[i] += by * ((i - 12) / 9);
    }
    for (dt = min(dt, 0.1); dt > 0; dt -= 1 / 120) {
      const h = min(dt, 1 / 120);
      for (let i = 0; i < n; i++) {
        const t = i / n,
          a = this.theta[i],
          s = sin(a),
          c = cos(a),
          stiff = mix(520, 88, t ** 0.7),
          pull = (c * ay + s * ax) * 0.02 * t + (c * u + s * v) * 0.085 * t,
          lag = i ? (this.theta[i - 1] - angles[i - 1]) * 0.55 : 0;
        this.swing[i] +=
          (stiff * (angles[i] + lag - a) +
            pull -
            this.swing[i] * 2 * mix(0.95, 0.36, t) * Math.sqrt(stiff)) *
          h;
        this.theta[i] += this.swing[i] * h;
      }
      for (let i = 0; i < n; i++) {
        const d = this.theta[i] - angles[i],
          most = 0.2 + 0.95 * (i / n);
        if (abs(d) > most) {
          this.theta[i] -= (d - lim(d, most)) * min(1, h * 22);
          if (this.swing[i] * d > 0) this.swing[i] *= 1 - min(1, h * 22);
        }
      } // and it is still attached to a cat
      for (let i = 1; i < n; i++) {
        const d = this.theta[i] - this.theta[i - 1];
        if (abs(d) > 0.5) this.theta[i] = this.theta[i - 1] + lim(d, 0.5);
      } // it has bones
      const y = this.slack[1],
        vy = this.slackV[1];
      this.slackV = [0, vy + (-y * 300 - vy * 24 + drop * this.build.loose) * h];
      this.slack = [0, lim(y + this.slackV[1] * h, 2.2)];
    }
  }
  private lain = 0;
  private fell = 0;
  private base: Pt = [0, 0];
  private pull: Pt = [0, 0];
  /** Somebody touched it. */
  poke(by: number) {
    for (let i = 8; i < this.swing.length; i++) this.swing[i] += by * (i / 22);
  }

  private laid?: { line: Pt[]; side: number; time: number };
  /** She is somewhere else all of a sudden, and nothing about her is still on its way there. */
  settle() {
    this.theta = [];
    this.laid = undefined;
  }
  /** The middle of it, from her rump to the tip. Off the floor and round her paws if need be. */
  private trail() {
    const { pose: p, build } = this,
      n = 22,
      { first, floor, rests } = this.wish(),
      w = build.tailWidth,
      step = 3.1 * build.tail * (p.puff > 0.2 ? 0.88 : 1),
      line: Pt[] = [first],
      now = this.time,
      a0 = (p.lie * PI) / 2,
      rolled = p.lie > 0.005 ? this.rolled() : 0,
      deep = ([x, y]: Pt) => x * sin(a0) + (y + 36 * p.lie) * cos(a0) + rolled + w;
    const tick = (late: number) => {
      const u = now * 1.35 - late,
        q = Math.floor(u),
        h = sin(q * 57.3),
        f = (u - q) / 1.35;
      return abs(h) < 0.35 ? 0 : Math.sign(h) * (f < 0.07 ? f / 0.07 : Math.exp((0.07 - f) * 6));
    }; // quick there, slow back
    const own = (i: number) => {
      const t = i / n;
      return (
        this.theta[i] +
        (t > 0.55 ? p.twitch * tick((t - 0.55) * 0.3) * ((t - 0.55) / 0.45) * 1.1 : 0) +
        p.quiver * sin(now * 58 - i * 0.8) * 0.1 * t
      );
    };
    let along = -1,
      flat = false;
    for (let i = 0; i < n; i++) {
      const a = rests > 0.5 ? min(own(i), 4.2) : own(i),
        y = line[i][1] - sin(a) * step,
        down = floor > 0.5 && y > -w && p.lie <= 0.005;
      if (!flat && abs(cos(a)) > 0.25) along = cos(a) < 0 ? -1 : 1;
      flat = down;
      if (p.lie > 0.005 && deep([line[i][0] + cos(a) * step, y]) > 0) {
        const down = max(-step, min(step, -deep(line[i]))),
          out = -Math.sqrt(step * step - down * down);
        line.push([
          line[i][0] + out * cos(a0) + down * sin(a0),
          line[i][1] - out * sin(a0) + down * cos(a0),
        ]);
        continue;
      }
      const q = down ? -w : y;
      line.push([
        line[i][0] +
          (down ? along * Math.sqrt(max(0, step * step - (q - line[i][1]) ** 2)) : cos(a) * step),
        q,
      ]);
    } // it lies on the ground, at full length
    // Wrapped: out of the rump, round the back, and along the floor in front of her paws.
    if (p.wrap > 0.002) {
      // it sweeps round on the floor, on your side of her, the root of it first and the tip last. It points at you on the way and never gets shorter
      const goal = Array.from({ length: n + 1 }, (_, i): Pt => {
        const t = i / n,
          R = p.hipR * (1 + 0.2 * clamp01(p.square)),
          u = min(1, t / 0.26),
          o = 1 - u,
          up = max(0, t - 0.6) / 0.4;
        return [
          t < 0.26
            ? o * o * (p.hipX - R * 0.46) +
              2 * o * u * (p.hipX - R * 0.98) +
              u * u * (p.hipX - R * 0.6)
            : mix(p.hipX - R * 0.6, p.hipX + mix(36, 21, clamp01(p.square)), (t - 0.26) / 0.74),
          mix(-5.6, first[1], o * o) -
            (max(0, sin(now * 1.3)) * 2.5 * up +
              p.twitch * abs(tick(up * 0.2)) * 6 * up +
              p.flick * 19 * up) *
              up,
        ];
      });
      const was = line.map(([x, y]): Pt => [x, y]),
        k = ease(p.wrap * 1.6);
      line[0] = [mix(was[0][0], goal[0][0], k), mix(was[0][1], goal[0][1], k)];
      for (let i = 1; i <= n; i++) {
        const a = ease(p.wrap * 1.9 - (i / n) * 0.9) * PI,
          c = cos(a),
          [from, f] = c > 0 ? [was, c] : [goal, -c],
          level = line[i - 1][1] + (from[i][1] - from[i - 1][1]) * f + sin(a) * step * 0.3;
        line[i] = [
          line[i - 1][0] + (from[i][0] - from[i - 1][0]) * f,
          min(level, max(line[i - 1][1] * 0.5, -1)),
        ];
      }
    }
    if (p.wrap > 0)
      for (let q = 0; q < 4; q++)
        for (let i = 1; i < n; i++)
          line[i] = [
            (line[i - 1][0] + line[i][0] * 2 + line[i + 1][0]) / 4,
            (line[i - 1][1] + line[i][1] * 2 + line[i + 1][1]) / 4,
          ];
    if (p.stow > 0.002)
      for (let i = 1; i <= n; i++) {
        const a = ease(clamp01(p.stow * 1.7 - (i / n) * 0.7)),
          c = cos(a * PI);
        line[i] = [
          line[0][0] + (line[i][0] - line[0][0]) * (c > 0 ? c : c * 0.62),
          mix(line[i][1], min(line[0][1], -w - 1), a),
        ];
      } // round the back of her, where nobody sees it
    const f = max(abs(this.turn), this.away ? 0.82 : 0);
    if (f < 0.995 && p.lie < 0.1)
      for (let i = 1; i < line.length; i++)
        line[i] = [line[0][0] + (line[i][0] - line[0][0]) * f, line[i][1]]; // she turns, and it comes round behind her: shorter and shorter, and longer again on the other side
    const side = this.turn < 0 ? -1 : 1,
      was = this.laid;
    if (was && this.step >= 0 && was.line.length === line.length) {
      // whatever it runs into, it never gets anywhere faster than a tail can
      if (was.time === this.time) return { line: was.line, rests };
      const flip = was.side === side ? 1 : -1,
        dt = min(0.06, this.time - was.time) * 60;
      for (let i = 1; i < line.length; i++) {
        const x = was.line[i][0] * flip + line[0][0] - was.line[0][0] * flip,
          y = was.line[i][1] + line[0][1] - was.line[0][1],
          dx = line[i][0] - x,
          dy = line[i][1] - y,
          d = hypot(dx, dy),
          most = (3 + i * 0.62) * dt;
        if (d > most) line[i] = [x + (dx / d) * most, y + (dy / d) * most];
      }
    }
    this.laid = { line, side, time: this.time };
    {
      const q = line[n - 1],
        d = this.turn < 0 ? -1 : 1;
      this.tip = [q[0] * d, q[1]];
    }
    return { line, rests };
  }
  /** It carries on where the spine stops: in the same direction, and just as wide as the rump lets it be. */
  private tail(k: Pencil): Part {
    const { pose: p, build, ink } = this,
      n = 22,
      { line, rests } = this.trail(),
      w = build.tailWidth,
      c = k.c;
    const radii = line.map((_, i) => {
      const t = i / n;
      return (
        w *
        (1 + build.brush * (t - 0.3)) *
        (0.84 +
          0.28 * sin(t * PI * 0.9) +
          (1 - min(1, p.wrap * 2)) * mix(0.6, 0.5, rests) * max(0, 1 - t * 3.6) ** 2) *
        (1 + p.puff * 0.75 * sin(min(1, t * 1.4) * PI * 0.62)) *
        (i < 4 ? [0.4, 0.68, 0.86, 0.96][i] : 1) *
        (p.lie < 0.1 && !this.away ? mix(0.66, 1, clamp01(abs(this.turn) * 1.5)) : 1)
      );
    }); // it starts inside her, so no corner of it ever shows
    const q = around(line, radii);
    let edge = [...q.out, ...q.back];
    if (p.puff > 0.2) edge = tufted(edge, 4.2 * p.puff, () => true);
    const skin = new Skin(line, radii, false),
      drawn = this.live(k, edge),
      cut = p.wrap >= 0.5 ? 4 : 0;
    return {
      path: solid(drawn),
      edge: drawn.slice(cut, drawn.length - cut),
      color: ink.base,
      marks: () => {
        if (this.coat === "calico") {
          for (const [s, width, warm] of [
            [0.16, 2.6, 0],
            [0.24, 5.4, 1],
            [0.32, 2.6, 0],
            [0.41, 6, 1],
            [0.49, 3, 0],
            [0.57, 5, 1],
            [0.66, 6, 1],
            [0.74, 2.8, 0],
            [0.81, 4.6, 1],
          ])
            skin.ring(c, s, width, warm ? ink.warm : ink.deep);
          skin.hairs(c, 30, 24, ink.base, { long: 9, width: 1, alpha: 0.75 });
          skin.hairs(c, 16, 25, ink.hint, { long: 9 });
          return;
        } // and a black tip
        skin.zone(
          c,
          0.1,
          1.1,
          (t) => (t < 0.25 ? -0.2 - t * 5 : -1.3),
          () => 1.3,
          ink.back,
          0.05,
        );
        for (const s of [0.2, 0.34, 0.48]) skin.ring(c, s, 5, ink.dark);
        skin.dip(c, 0.6, ink.dark);
        skin.streak(c, [0.8, -0.72], [1.04, -0.5], 0.42, ink.white);
        skin.hairs(c, 26, 24, ink.dark, { long: 9, alpha: 0.45 }); // one side of the tip only. You have to know her.
      },
    };
  }

  // --------------------------------------------------------------- fur on her face
  private fur(k: Pencil, path: Path2D, color: string) {
    k.c.fillStyle = color;
    k.c.fill(path);
  }
  /** A tapered lick of fur. */
  private lick(k: Pencil, pts: Pt[], width: number, color: string) {
    const line: Pt[] = [];
    for (let i = 0; i <= 8; i++) {
      const t = i / 8,
        v = 1 - t,
        [a, b, c] =
          pts.length > 2
            ? pts
            : [pts[0], [(pts[0][0] + pts[1][0]) / 2, (pts[0][1] + pts[1][1]) / 2] as Pt, pts[1]];
      line.push([
        v * v * a[0] + 2 * v * t * b[0] + t * t * c[0],
        v * v * a[1] + 2 * v * t * b[1] + t * t * c[1],
      ]);
    }
    const { out, back } = sleeve(
      line,
      (t) => 0.2 + width * 0.5 * sin(PI * min(1, 0.12 + t * 0.88)),
    );
    k.c.fillStyle = color;
    k.c.fill(poly([...out, ...back]));
  }

  // --------------------------------------------------------------- head
  private head(k: Pencil, x: number, y: number, dir: number, halo = false) {
    const { pose: p, look, build, coat, ink } = this,
      [RX, RY] = build.head,
      calico = coat === "calico",
      ctx = k.c;
    const round = this.round,
      yaw = round ? p.yaw : max(-1.05, min(1.05, p.yaw)),
      rear = round && cos(yaw) < 0,
      [cy, sy] = [cos(yaw), sin(yaw)],
      [cp, sp] = [cos(p.pitch), sin(p.pitch)];
    const turn = (a: number, b: number, c: number) => {
      const y1 = b * cp + c * sp,
        z1 = c * cp - b * sp;
      return [a * cy + z1 * sy, y1, z1 * cy - a * sy];
    };
    const place = (lon: number, lat: number, r = 1): Pt => {
      // turn() written out, without the arrays: this runs thousands of times per drawing
      const la = lat * rad,
        lo = lon * rad,
        x = sin(lo) * cos(la) * r,
        y = sin(la) * r,
        z = cos(lo) * cos(la) * r,
        z1 = z * cp - y * sp;
      let a = x * cy + z1 * sy,
        b = y * cp + z * sp;
      if (z1 * cy - x * sy < 0 && r === 1) {
        const l = hypot(a, b) || 1;
        a /= l;
        b /= l;
      }
      return [a * RX, -b * RY];
    };
    const ring = (m: Spot, n = 22, jag = 0): Pt[] => {
      const c = cos(m.turn ?? 0),
        s = sin(m.turn ?? 0),
        out: Pt[] = [];
      for (let i = 0; i < n; i++) {
        const t = (i / n) * PI * 2,
          j = 1 + (i % 2 ? jag : -jag * 0.5),
          u = cos(t) * m.a * j,
          v = sin(t) * m.b * j;
        out.push(place(m.lon + u * c - v * s, m.lat + u * s + v * c));
      }
      return out;
    };
    const gone = (lon: number, lat: number) =>
      round &&
      turn(sin(lon * rad) * cos(lat * rad), sin(lat * rad), cos(lon * rad) * cos(lat * rad))[2] <
        0.04; // round the other side of her head
    const spot = (
        lon: number,
        lat: number,
        a: number,
        b: number,
        color: string,
        turn = 0,
        jag = 0.09,
      ) => {
        if (gone(lon, lat)) return;
        ctx.fillStyle = color;
        ctx.fill(poly(ring({ lon, lat, a, b, turn }, 28, jag)));
      },
      brush = (pts: Pt[], w: number, color: string) =>
        pts.some(([a, b]) => gone(a, b))
          ? undefined
          : this.lick(
              k,
              pts.map(([a, b]) => place(a, b)),
              w,
              color,
            );
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(p.roll);

    // Ears are cups on the side of the head that open forwards and outwards. Turn her head and
    // the near one shows its inside in front of the skull, the far one slips behind it.
    const ear = (side: number, front: boolean) => {
      const back = side < 0 ? p.earL : p.earR,
        w = side < 0 ? p.swL : p.swR,
        cw = cos(w * 0.75),
        sw = sin(w * 0.75),
        [out, tall] = build.ear,
        at = (a: Pt, b: Pt, v: number): Pt => [mix(a[0], b[0], v), mix(a[1], b[1], v)],
        put = (a: number, b: number, c: number): Pt => {
          const [u, v] = turn(a * side, b, c);
          return [u * RX, -v * RY];
        },
        cup = (a: number, b: number, c: number) => {
          const x = a - 0.53,
            z = c + 0.06;
          return put(0.53 + x * cw + z * sw, b - max(0, w) * 0.05, z * cw - x * sw - 0.06);
        }; // the cup turns on its foot
      const inner = cup(0.1, 0.9, 0.42),
        outer = cup(0.93, 0.3, -0.1),
        behind = cup(0.56, 0.66, -0.5),
        tip = put(
          out + back * 0.36 + w * 0.42 + p.sway * side * 0.4,
          tall - back * 0.8 - max(0, w) * 0.46,
          -0.06 - back * 0.5 - w * 0.1,
        );
      /** From a to b with a belly: cats' ears are leaves, not triangles. */
      const curve = (a: Pt, b: Pt, belly: number, lean = 0.4): Pt[] => {
        const m = at(a, b, lean),
          l = hypot(b[0] - a[0], b[1] - a[1]) || 1,
          q: Pt = [m[0] + ((b[1] - a[1]) / l) * belly, m[1] - ((b[0] - a[0]) / l) * belly];
        return Array.from({ length: 8 }, (_, i): Pt => {
          const t = i / 7,
            v = 1 - t;
          return [
            v * v * a[0] + 2 * v * t * q[0] + t * t * b[0],
            v * v * a[1] + 2 * v * t * q[1] + t * t * b[1],
          ];
        });
      };
      const slope = (q: Pt) => atan2(q[0] - tip[0], q[1] - tip[1]),
        base = [inner, outer, behind].sort((a, b) => slope(a) - slope(b)),
        [l, r] = [base[0], base[2]],
        wide = hypot(r[0] - l[0], r[1] - l[1]),
        fat = wide * -0.17,
        foot = at(l, r, 0.5),
        top = at(tip, foot, 0.05),
        edge = [
          ...curve(l, at(tip, l, 0.07), -fat).slice(0, 7),
          at(tip, l, 0.07),
          [top[0], top[1] - 1] as Pt,
          at(tip, r, 0.07),
          ...curve(at(tip, r, 0.07), r, -fat, 0.6).slice(1),
        ];
      const path = poly(
        front
          ? [...edge, ...curve(r, l, wide * -0.14, 0.5).slice(1, 7)]
          : [at(l, [0, 0], 0.4), ...edge, at(r, [0, 0], 0.4)],
      );
      if (halo) return k.fill(path, 6.4);
      const open =
          side *
          ((tip[0] - inner[0]) * (outer[1] - inner[1]) -
            (tip[1] - inner[1]) * (outer[0] - inner[0])),
        fur = calico ? ink.base : ink.back;
      this.fur(k, path, fur);
      if (open > 90 && !behind) {
        // the inside stays inside: it starts above the fur at the foot of the ear and follows its edges
        const [a, b] = side > 0 ? [inner, outer] : [outer, inner],
          low = front ? 0.2 : 0.1,
          p = at(at(a, b, 0.2), tip, low),
          q = at(at(a, b, 0.82), tip, low),
          head = at(tip, at(a, b, 0.5), 0.2),
          w = hypot(q[0] - p[0], q[1] - p[1]);
        const inside = poly([
          ...(side > 0
            ? [...curve(p, head, w * 0.15), ...curve(head, q, w * 0.15, 0.6)]
            : [...curve(p, head, -w * 0.15), ...curve(head, q, -w * 0.15, 0.6)]),
        ]);
        ctx.save();
        ctx.clip(path);
        ctx.fillStyle = ink.ear;
        ctx.fill(inside);
        ctx.clip(inside);
        k.shade(
          inside,
          [min(p[0], q[0], head[0]), head[1], w * 1.4, abs(p[1] - head[1]) + w * 0.4],
          -1.2,
          2.6,
          0.8,
          ink.deep,
          0.4,
        );
        ctx.restore();
        if (open > 240)
          for (const [u, v, h, color] of [
            [0.16, 0.3, 0.44, calico ? ink.glow : ink.white],
            [0.34, 0.42, 0.34, calico ? ink.glow : ink.white],
            [0.58, 0.55, 0.3, fur],
            [0.8, 0.68, 0.34, fur],
          ] as const) {
            const s = side > 0 ? u : 1 - u,
              e = side > 0 ? v : 1 - v;
            this.lick(
              k,
              [
                at(at(a, b, s), tip, 0.05),
                at(at(a, b, (s + e) / 2), tip, h * 0.6),
                at(at(a, b, e), tip, h),
              ],
              2.3,
              color,
            );
          } // tufts
      }
      k.line(edge, 1.5, look.lead, { wobble: 0.3 });
    };
    const behind = this.reversed,
      near = behind || rear ? 0 : yaw < -0.22 ? 1 : yaw > 0.22 ? -1 : 0;
    if ((!behind && !rear) || halo)
      for (const side of [-1, 1]) if (side !== near || halo) ear(side, false);
    const skull: Pt[] = Array.from({ length: 48 }, (_, i) => {
        const t = (i / 48) * PI * 2,
          s = sin(t),
          c = cos(t),
          fluff =
            (s > 0.1 && s < 0.66 && i % 2 ? 1.05 : 1) *
            (p.cheek > 0.02
              ? 1 +
                p.cheek *
                  (10.5 / RX) *
                  Math.exp(
                    -((((t > PI * 1.5 ? t - PI * 2 : t) - PI / 2 + p.side * 1.24) / 0.5) ** 4),
                  )
              : 1);
        return [c * RX * (1 + build.cheek * s) * fluff, s * RY * (s > 0 ? 0.95 : 1)];
      }),
      path = poly(skull);
    if (halo) {
      k.fill(path, 6.4);
      ctx.restore();
      return;
    }
    this.fur(k, path, ink.base);
    ctx.save();
    ctx.clip(path);
    if (behind) {
      // the back of a head. nothing to see here
      if (calico) {
        const r = seeded(4);
        for (let i = 0; i < 84; i++) {
          const x = (r() * 1.9 - 1.04) * RX * 0.82,
            y = RY * (mix(-0.16, 1, r()) + (x / RX) ** 2 * 0.3),
            dark = i % 5 === 4 || (x < -RX * 0.45 && y > RY * 0.5);
          this.lick(
            k,
            [
              [x * 0.95, y - 6 - r() * 3],
              [x, y - 1],
              [x * 1.03 + r() * 2 - 1, y + 5],
            ],
            2.8 + r() * 1.6,
            dark ? ink.base : [ink.warm, ink.deep, ink.warm, ink.soft][i % 4],
          );
        }
      } // black on top. from between her ears down to her neck it is ginger with black running through it
      else
        for (const x of [-9, -3, 3, 9])
          this.lick(
            k,
            [
              [x * 0.8, -RY * 0.9],
              [x, -RY * 0.2],
              [x * 1.3, RY * 0.5],
            ],
            3.4,
            ink.dark,
          );
      ctx.beginPath();
      const r = seeded(9);
      for (let i = 0; i < 26; i++) {
        const a = (r() - 0.5) * RX * 1.6,
          q = (r() - 0.6) * RY * 1.4;
        ctx.moveTo(a, q);
        ctx.lineTo(a * 1.06, q + 5 + r() * 4);
      }
      ctx.strokeStyle = calico ? ink.hint : ink.dark;
      ctx.lineWidth = 0.8;
      ctx.globalAlpha = 0.5;
      ctx.stroke();
      ctx.globalAlpha = 1;
      ctx.restore();
      k.line(skull, calico ? 1 : 1.6, look.lead, { closed: true, wobble: 0.45, passes: 2 });
      for (const side of [-1, 1]) ear(side, true);
      ctx.restore();
      return;
    }
    if (calico) {
      // black cap, apricot round one eye, a pale stripe down the nose, white chin
      spot(0, -56, 58, 30 + p.pads * 3, ink.white);
      spot(26, -22 + p.pads, 20 + p.pads * 2, 13 + p.pads * 2, ink.white, 0.5);
      spot(-20, -26, 20, 10, ink.white, -0.4);
      spot(-35, 4, 25, 30, ink.warm, 0.12);
      spot(-58, -22, 13, 15, ink.base);
      spot(-44, 36, 14, 8, ink.base, 0.5);
      spot(-1, 10, 4.5, 33, ink.glow, 0.05);
      spot(1, -14, 7, 11, ink.glow);
      brush(
        [
          [16, 52],
          [15, 36],
          [20, 24],
        ],
        3.2,
        ink.warm,
      );
      brush(
        [
          [-12, 62],
          [-15, 46],
          [-12, 34],
        ],
        3,
        ink.warm,
      );
      brush(
        [
          [58, 0],
          [54, -12],
          [44, -24],
        ],
        3,
        ink.warm,
      );
      spot(28, -58, 10, 7, ink.warm);
      spot(0, -24, 10, 9, ink.white, 0, 0.04);
      spot(-19, -22, 7, 7.5, ink.base, 0.35, 0.05); // the smudge, beside her nose and not on it
    } else {
      spot(0, 62, 70, 26, ink.back);
      spot(-42, -18, 17, 11, ink.soft, 0.3);
      spot(42, -18, 17, 11, ink.soft, -0.3);
      spot(0, -2, 8, 22, ink.warm);
      spot(0, -55, 46, 24, ink.white);
      for (const s of [-12, 12])
        spot(
          s * (1 + p.pads * 0.12),
          -33,
          13 * (1 + p.pads * 0.22),
          9 * (1 + p.pads * 0.3),
          ink.white,
        );
      for (const s of [-1, 1]) {
        brush(
          [
            [s * 6, 78],
            [s * 5, 52],
            [s * 9, 26],
          ],
          4,
          ink.dark,
        );
        brush(
          [
            [s * 17, 72],
            [s * 19, 50],
            [s * 27, 34],
          ],
          4,
          ink.dark,
        );
        brush(
          [
            [s * 40, 2],
            [s * 58, -2],
            [s * 80, 8],
          ],
          3.6,
          ink.dark,
        );
        brush(
          [
            [s * 44, -18],
            [s * 60, -20],
            [s * 78, -10],
          ],
          3.2,
          ink.dark,
        );
        spot(s * 25, 18, 15, 5, ink.soft, s * -0.12);
      }
    }
    if (round) {
      /* the back of her: ginger with black running through it, the same as from straight behind */ if (
        calico
      ) {
        const r = seeded(4);
        for (let i = 0; i < 64; i++) {
          const lon = 180 + (r() * 2 - 1) * 62,
            lat = mix(-62, 30, r()) - ((lon - 180) / 62) ** 2 * 14;
          brush(
            [
              [lon, lat + 13],
              [lon + r() * 4 - 2, lat],
              [lon + r() * 6 - 3, lat - 11],
            ],
            2.6 + r() * 1.4,
            i % 5 === 4 ? ink.base : [ink.warm, ink.deep, ink.warm, ink.soft][i % 4],
          );
        }
      } else
        for (const lon of [120, 145, 168, -168, -145, -120])
          brush(
            [
              [lon, 62],
              [lon, 30],
              [lon, -18],
            ],
            3.6,
            ink.dark,
          );
    }
    const comb = (n: number, seed: number, color: string, lon: Pt, lat: Pt, alpha: number) => {
      const r = seeded(seed);
      ctx.beginPath();
      for (let i = 0; i < n; i++) {
        const a = mix(lon[0], lon[1], r()) * (round ? 2 : 1),
          b = mix(lat[0], lat[1], r());
        if (gone(a, b)) continue;
        const l = hypot(a, b + 24) || 1,
          q = 7 + r() * 8;
        ctx.moveTo(...place(a, b));
        ctx.lineTo(...place(a + (a / l) * q, b + ((b + 24) / l) * q));
      }
      ctx.strokeStyle = color;
      ctx.lineWidth = 0.8;
      ctx.globalAlpha = alpha;
      ctx.stroke();
      ctx.globalAlpha = 1;
    }; // away from the nose, the way it grows
    comb(26, 3, calico ? ink.hint : ink.dark, [-88, 88], [14, 76], calico ? 0.65 : 0.4);
    if (calico) {
      comb(13, 5, ink.deep, [-54, -18], [-14, 32], 0.8);
      comb(8, 6, ink.soft, [-30, 30], [-62, -40], 0.8);
    } else comb(10, 5, ink.dark, [-70, 70], [-30, 6], 0.3);
    ctx.restore();
    if (calico) k.line(skull.slice(2, 23), 1.5, ink.seam, { wobble: 0.2, passes: 1 });
    k.line(skull, calico ? 1 : 1.6, look.lead, { closed: true, wobble: 0.45, passes: 2 });
    if (near) ear(near, true);
    if (rear) for (const side of [-1, 1]) ear(side, true);

    // Eyes. Lids only ever come down evenly, so nobody looks cross.
    for (const side of [-1, 1]) {
      if (round && cos(yaw + side * build.gap * rad) < 0.16) continue;
      const peeking = p.one > 0.3 && side === (yaw >= 0 ? 1 : -1),
        lon = side * build.gap,
        lat = 1,
        hot = p.glare,
        big = 1 + p.wide * 0.34 + p.awe * 0.2,
        open = max(
          hot > 0.3 ? hot * build.lid : 0,
          peeking
            ? max(p.open * (1 - p.happy), p.one * 0.75) * build.lid
            : p.open * (1 - p.happy) * build.lid,
        ),
        onDark = calico && side > 0,
        lid = onDark ? ink.glow : look.lead;
      if (open > 0.16) {
        const a = build.eye[0] * big,
          b = build.eye[1] * big,
          tall = b * mix(0.4, 1, open),
          e = ring({ lon, lat, a, b: tall }, 22),
          q = poly(e);
        if (onDark) {
          ctx.strokeStyle = ink.glow;
          ctx.lineWidth = 2.8;
          ctx.stroke(q);
        }
        if (hot > 0.05) {
          ctx.globalAlpha = hot * 0.5;
          ctx.fillStyle = LASER;
          ctx.fill(poly(ring({ lon, lat, a: a * 1.9, b: tall * 1.7 }, 18)));
          ctx.globalAlpha = 1;
        } // it glows through the fur
        ctx.fillStyle = p.wide > 0.5 ? look.paper : ink.eye;
        ctx.fill(q);
        if (hot > 0.05) {
          ctx.globalAlpha = hot;
          ctx.fillStyle = LASER;
          ctx.fill(q);
          ctx.fillStyle = "#fff4d8";
          ctx.fill(poly(ring({ lon, lat, a: a * 0.5, b: tall * 0.5 }, 14)));
          ctx.globalAlpha = 1;
        }
        const slit = clamp01((0.62 - p.pupil) * 5) * clamp01(1 - p.wide * 3),
          u = p.pupil * (1 - hot) * (1 - p.wide * 0.66),
          gx = lon + p.gazeX * 4.2,
          gy = lat + p.gazeY * 4.2;
        ctx.save();
        ctx.clip(q);
        ctx.fillStyle = look.lead;
        ctx.fill(
          poly(
            ring(
              {
                lon: gx,
                lat: gy,
                a: a * 0.8 * u * (1 - slit * 0.55),
                b: b * 0.92 * mix(u, 0.8, slit),
              },
              18,
            ),
          ),
        );
        const shine = min(1, u / 0.55);
        if (shine > 0.1) {
          ctx.fillStyle = look.paper;
          ctx.fill(
            poly(
              ring(
                {
                  lon: gx - 3.8,
                  lat: gy + tall * 0.36 * u,
                  a: 3.2 * shine * (1 + p.awe * 0.5),
                  b: 4.2 * shine * (1 + p.awe * 0.5),
                },
                10,
              ),
            ),
          );
          if (p.awe > 0.3)
            ctx.fill(poly(ring({ lon: gx + 4.6, lat: gy - tall * 0.34 * u, a: 2.4, b: 3 }, 8)));
        }
        const shade = max(p.sly, p.lid);
        if (p.lock > 0.05) {
          const low = p.lock * b * 0.78,
            inner = side > 0 ? lon - a - 4 : lon + a + 4,
            outer = side > 0 ? lon + a + 4 : lon - a - 4,
            w = [
              place(outer, lat + b + 8),
              place(outer, lat + b - low * 0.5),
              place(inner, lat + b - low * 1.15),
              place(inner, lat + b + 8),
            ];
          ctx.fillStyle = calico ? (side > 0 ? ink.base : ink.warm) : ink.base;
          ctx.fill(poly(w));
          k.line(w.slice(1, 3), 2.4, look.lead, { passes: 1, wobble: 0.12 });
        }
        /* locked in */ if (p.wink > 0.05) {
          const up = p.wink * b * 0.62,
            w = [
              place(lon - a - 3, lat - b - 5),
              place(lon - a - 3, lat - b + up * 0.7),
              place(lon, lat - b + up * 1.25),
              place(lon + a + 3, lat - b + up * 0.7),
              place(lon + a + 3, lat - b - 5),
            ];
          ctx.fillStyle = calico ? (side > 0 ? ink.base : ink.warm) : ink.base;
          ctx.fill(poly(w));
          k.line(w.slice(1, 4), 2, look.lead, { passes: 1, wobble: 0.15 });
        }
        if (shade > 0.05) {
          const cut = [
            place(lon - a - 3, lat + b + 5),
            place(lon + a + 3, lat + b + 5),
            place(lon + a + 3, lat + b - shade * b * 1.02),
            place(lon - a - 3, lat + b - shade * b * 1.02),
          ];
          ctx.fillStyle = calico ? (side > 0 ? ink.base : ink.warm) : ink.base;
          ctx.fill(poly(cut));
          k.line(cut.slice(2), 2.2, look.lead, { passes: 1, wobble: 0.15 });
        }
        ctx.restore();
        k.line(e, 1.4, look.lead, { closed: true, wobble: 0.2 });
      } else {
        const up = p.happy > 0.5 ? 1 : -1;
        k.line(
          [
            place(lon - 12, lat - 4 * up),
            place(lon - 6, lat + 3.6 * up),
            place(lon, lat + 5.6 * up),
            place(lon + 6, lat + 3.6 * up),
            place(lon + 12, lat - 4 * up),
          ],
          1.9,
          lid,
          { wobble: 0.25 },
        );
      }
    }
    // Whiskers: hers are famously long and white, so they get an edge to show on paper
    for (const s of [-1, 1])
      if (cos(yaw + s * 0.6) > 0.04)
        for (const [i, l] of [-20, -27, -34].entries()) {
          const f = p.fan,
            shut = max(0, -f),
            a = place(s * (34 + p.pads * 3), l),
            b = place(
              s * (70 - f * (f > 0 ? 12 : 34)) + p.sway * 46,
              l + 6 - i * 7 * (1 + f * 0.55) + max(0, f) * 14 - p.droop * 15,
              (calico ? 1.85 : 1.5) * (1 - shut * 0.24),
            ),
            w: Pt[] = [
              a,
              [
                (a[0] + b[0]) / 2 - s * shut * 2,
                (a[1] + b[1]) / 2 - 3 - max(0, f) * 2 - p.droop * 2,
              ],
              b,
            ];
          k.line(w, calico ? 1.9 : 0.9, look.lead, {
            passes: 1,
            alpha: calico ? 0.42 : 0.6,
            wobble: 0.2,
          });
          if (calico) k.line(w, 1, "#fffdf6", { passes: 1, alpha: 1, wobble: 0.2 });
        }

    if (round && cos(yaw) < 0.12) {
      ctx.restore();
      return;
    }
    if (this.carrying) this.mouthful(k, place, dir);
    // Nose, and a mouth that turns up at the ends
    const up = p.nose * 2.2,
      nose = [
        place(-6 - up * 0.4, -18.6 + up),
        place(0, -17.4 + up * 0.6),
        place(6 + up * 0.4, -18.6 + up),
        place(1.8, -25.6 + up * 0.5),
        place(-1.8, -25.6 + up * 0.5),
      ],
      m = 1 + p.pads * 0.22;
    ctx.fillStyle = ink.nose;
    ctx.fill(poly(nose));
    k.line(nose, 1.1, look.lead, { closed: true, passes: 1, wobble: 0.15 });
    if (p.jaw > 0.08) {
      const m = ring({ lon: 0, lat: -40 - p.jaw * 7, a: 7 + p.jaw * 5, b: 11 * p.jaw }, 18),
        q = poly(m);
      ctx.fillStyle = "#5b2a28";
      ctx.fill(q);
      ctx.save();
      ctx.clip(q);
      ctx.fillStyle = look.blush;
      ctx.fill(poly(ring({ lon: 0, lat: -49 - p.jaw * 9, a: 8, b: 7 * p.jaw })));
      if (p.puff > 0.5 && p.jaw > 0.4) {
        ctx.fillStyle = ink.white;
        for (const s of [-1, 1])
          ctx.fill(
            poly([
              place(s * 8.5, -32 - p.jaw * 3),
              place(s * 3, -32 - p.jaw * 3),
              place(s * 5.8, -44 - p.jaw * 5),
            ]),
          );
      }
      ctx.restore();
      k.line(m, 1.2, look.lead, { closed: true, passes: 1, wobble: 0.2 });
    } else {
      if (p.tongue > 0.1) {
        const l = 6 + p.tongue * 9,
          o = p.lap * 11,
          y = -35 + abs(p.lap) * 5,
          e = [
            place(o - 4, y),
            place(o * 1.3 - 4.4, y - l * 0.7),
            place(o * 1.4, y - 1 - l),
            place(o * 1.3 + 4.4, y - l * 0.7),
            place(o + 4, y),
          ];
        ctx.fillStyle = look.blush;
        ctx.fill(poly(e));
        k.line(e, 1, look.lead, { passes: 1, wobble: 0.15 });
      } // comes out from under the lip and goes back in
      if (p.wink > 0.4) {
        k.line([place(0, -25), place(0, -32)], 1.2, look.lead, { passes: 1, wobble: 0.15 });
        k.line(
          [place(-10, -33), place(-3, -36), place(5, -35), place(13, -29), place(16, -24)],
          1.6,
          look.lead,
          { wobble: 0.2 },
        );
        k.line([place(14, -22), place(18, -25)], 1.2, look.lead, { passes: 1, wobble: 0.1 });
        ctx.restore();
        return;
      } // she has a plan
      if (p.lock > 0.5) {
        k.line([place(0, -25), place(0, -32)], 1.2, look.lead, { passes: 1, wobble: 0.15 });
        k.line([place(-8, -35), place(0, -33), place(8, -35)], 1.5, look.lead, { wobble: 0.15 });
        ctx.restore();
        return;
      }
      if (p.sly > 0.4 || p.fan < -0.22) {
        k.line([place(0, -25), place(0, -33)], 1.2, look.lead, { passes: 1, wobble: 0.15 });
        k.line([place(-9, -36), place(0, -33.5), place(9, -35.5)], 1.4, look.lead, { wobble: 0.2 });
        ctx.restore();
        return;
      } // not amused
      k.line([place(0, -25), place(0, -32)], 1.2, look.lead, { passes: 1, wobble: 0.15 });
      k.line(
        [
          place(0, -32),
          place(4.5 * m, -37 * m + 37 * (m - 1) * 0.8),
          place(9.5 * m, -36),
          place(14 * m, -30.5),
        ],
        1.3,
        look.lead,
        { wobble: 0.2 },
      );
      k.line(
        [
          place(0, -32),
          place(-4.5 * m, -37 * m + 37 * (m - 1) * 0.8),
          place(-9.5 * m, -36),
          place(-14 * m, -30.5),
        ],
        1.3,
        look.lead,
        { wobble: 0.2 },
      );
    }
    ctx.restore();
  }
  /** Fishy hangs across her mouth, gripped in the middle. Her lip closes over him. */
  private mouthful(k: Pencil, place: (lon: number, lat: number, r?: number) => Pt, dir: number) {
    const at = place(0, -46, 1.06),
      ctx = k.c;
    ctx.save();
    ctx.translate(at[0], at[1] + 9);
    ctx.rotate(sin(this.time * 3) * 0.05);
    ctx.scale(dir < 0 ? -1 : 1, 1);
    fish(k, FISH, this.look, this.time, 1);
    ctx.restore();
    const lip = [
      place(-20, -24),
      place(-20, -38),
      place(-9, -44),
      place(0, -38),
      place(9, -44),
      place(20, -38),
      place(20, -24),
    ];
    k.fill(poly(lip));
    k.line(
      [
        place(-21, -34),
        place(-15, -42),
        place(-7, -43),
        place(0, -37),
        place(7, -43),
        place(15, -42),
        place(21, -34),
      ],
      1.4,
      this.look.lead,
    );
  }

  /**
   * A fight, as everybody knows it: a cloud, and things sticking out of it. Redrawn twelve
   * times a second from a fresh seed, so nobody can say for sure what is going on in there.
   */
  brawl(ctx: CanvasRenderingContext2D, t: number) {
    const k = new Pencil(ctx, this.look.paper),
      c = ctx,
      beat = Math.floor(t * 12),
      { ink, look } = this;
    k.seed(beat * 13 + 5);
    c.save();
    c.lineJoin = c.lineCap = "round";
    const r = 44 * min(1, t * 7) * (1 + 0.07 * sin(t * 31)),
      hop = abs(sin(t * 9)) * 7,
      cx = sin(t * 6) * 9,
      cy = -r * 0.82 - hop,
      around = (n: number) => {
        const a = k.r() * PI * 2;
        return { a, x: cx + cos(a) * r * n * 1.12, y: min(-4, cy + sin(a) * r * n * 0.86) };
      };
    for (let i = 0; i < 4; i++) {
      const { a, x, y } = around(0.98),
        from: Pt = [cx + cos(a) * r * 0.5, cy + sin(a) * r * 0.4],
        path = new Path2D();
      path.moveTo(...from);
      path.lineTo(x, y);
      c.strokeStyle = look.lead;
      c.lineWidth = 14;
      c.stroke(path);
      c.strokeStyle = i % 2 ? ink.base : ink.far;
      c.lineWidth = 10.5;
      c.stroke(path);
      const q = this.paw(
        k,
        x + cos(a) * 3,
        y + sin(a) * 3,
        a,
        7,
        5.4,
        i === 1 ? ink.white : ink.paw,
      );
      c.strokeStyle = look.lead;
      c.lineWidth = 3;
      c.stroke(q.path);
      q.paint?.();
      q.crease?.();
    }
    if (beat % 5 < 2) {
      const { a, x, y } = around(1.02);
      c.save();
      c.translate(x, y);
      c.rotate(a);
      fish(k, FISH, look, t, 0);
      c.restore();
    }
    if (beat % 7 < 3) {
      const side = beat % 2 ? 1 : -1;
      c.save();
      c.translate(cx + side * r * 0.75, cy - r * 0.55);
      c.scale(0.8, 0.8);
      this.pose = {
        ...rest,
        yaw: side * 0.5,
        roll: side * 0.5,
        open: 1,
        pupil: 0.4,
        jaw: 0.9,
        earL: 0.5,
        earR: 0.5,
      };
      this.head(k, 0, 0, side);
      c.restore();
    }
    const n = 11,
      puffs = Array.from({ length: n }, (_, i): [number, number, number] => {
        const a = (i / n) * PI * 2 + t * 2.4,
          w = r * (0.3 + k.r() * 0.16);
        return [cx + cos(a) * r * 0.74, min(-w * 0.8, cy + sin(a) * r * 0.58), w];
      });
    puffs.push([cx, cy, r * 0.74]);
    const cloud = new Path2D();
    for (const [x, y, w] of puffs) {
      const q = new Path2D();
      q.arc(x, y, w, 0, 7);
      cloud.addPath(q);
    }
    c.strokeStyle = look.lead;
    c.lineWidth = 4.4;
    c.stroke(cloud);
    c.fillStyle = look.paper;
    for (const [x, y, w] of puffs) {
      c.beginPath();
      c.arc(x, y, w, 0, 7);
      c.fill();
    }
    c.strokeStyle = look.lead;
    c.lineWidth = 1.8;
    for (let i = 0; i < 5; i++) {
      const x = cx + (k.r() - 0.5) * r * 1.1,
        y = cy + (k.r() - 0.5) * r * 0.8,
        w = r * (0.12 + k.r() * 0.12),
        a = k.r() * 6;
      c.beginPath();
      c.arc(x, y, w, a, a + 3.6);
      c.stroke();
    }
    for (let i = 0; i < 3; i++) {
      const { x, y } = around(1.34),
        s = 5 + k.r() * 6;
      c.fillStyle = i ? look.lead : look.ginger;
      c.beginPath();
      for (let q = 0; q < 8; q++) {
        const a = (q / 8) * PI * 2 + i,
          w = q % 2 ? s * 0.34 : s;
        c.lineTo(x + cos(a) * w, y + sin(a) * w);
      }
      c.fill();
    }
    c.restore();
  }

  /** A small doodle that pops up above her and leaves again. */
  private bubble(k: Pencil) {
    const { kind, age } = this.emote!,
      { pose: p, look } = this,
      c = k.c,
      pop = min(1, age * 5),
      x = p.headX * this.turn + 34,
      y = p.headY - 34 - age * 5;
    c.save();
    c.globalAlpha = 1;
    c.translate(x, y);
    c.scale(pop, pop);
    c.rotate(sin(age * 3) * 0.1);
    const l = (pts: Pt[], w = 2.2) => k.line(pts, w, look.lead);
    if (kind === "heart") {
      const h: Pt[] = Array.from({ length: 20 }, (_, i) => {
        const t = (i / 20) * PI * 2;
        return [
          0.62 * 16 * sin(t) ** 3,
          -0.62 * (13 * cos(t) - 5 * cos(2 * t) - 2 * cos(3 * t) - cos(4 * t)),
        ];
      });
      k.fill(poly(h), 4);
      k.shade(poly(h), box(h), 0.9, 1.8, 1.6, look.ginger);
      k.line(h, 1.6, look.lead, { closed: true });
    }
    if (kind === "what") {
      l([
        [-5, -6],
        [-3, -11],
        [3, -11],
        [5, -6],
        [0, -1],
        [0, 3],
      ]);
      l(
        [
          [0, 8],
          [0.4, 8.6],
        ],
        3,
      );
    }
    if (kind === "wow") {
      l(
        [
          [0, -13],
          [0, 2],
        ],
        3,
      );
      l(
        [
          [0, 8],
          [0.4, 8.6],
        ],
        3.4,
      );
    }
    if (kind === "note") {
      l([
        [-4, 6],
        [-4, -9],
        [6, -12],
        [6, 3],
      ]);
      l(
        [
          [-7, 6],
          [-4, 5],
        ],
        4,
      );
      l(
        [
          [3, 3],
          [6, 2],
        ],
        4,
      );
    }
    c.restore();
  }
}
/** Something between two outlines, seen from a point inside both. */
function between(a: Pt[], b: Pt[], t: number, [x, y]: Pt): Pt[] {
  const ray = (e: Pt[], c: number, s: number) => {
    let far = 0;
    for (let i = 0; i < e.length; i++) {
      const p = e[i],
        q = e[(i + 1) % e.length],
        ex = q[0] - p[0],
        ey = q[1] - p[1],
        d = c * ey - s * ex;
      if (abs(d) < 1e-6) continue;
      const u = ((p[0] - x) * ey - (p[1] - y) * ex) / d,
        v = ((p[0] - x) * s - (p[1] - y) * c) / d;
      if (v >= 0 && v <= 1 && u > far) far = u;
    }
    return far;
  };
  return Array.from({ length: 56 }, (_, i): Pt => {
    const g = (i / 56) * PI * 2,
      c = cos(g),
      s = sin(g),
      r = mix(ray(a, c, s), ray(b, c, s), t);
    return [x + c * r, y + s * r];
  });
}
/** Fur standing on end: soft tufts that all lean the same way. */
function tufted(edge: Pt[], by: number, where: (x: number, y: number) => boolean): Pt[] {
  const out: Pt[] = [],
    gap = 6.5,
    o =
      edge.reduce((a, [x, y], i) => {
        const q = edge[(i + 1) % edge.length];
        return a + x * q[1] - q[0] * y;
      }, 0) > 0
        ? 1
        : -1;
  let left = 0,
    n = 0;
  edge.forEach((p, i) => {
    const q = edge[(i + 1) % edge.length],
      l = hypot(q[0] - p[0], q[1] - p[1]) || 1,
      tx = (q[0] - p[0]) / l,
      ty = (q[1] - p[1]) / l;
    if (!where(p[0], p[1])) {
      out.push(p);
      left = 0;
      return;
    }
    for (; left < l; left += gap) {
      const x = p[0] + tx * left,
        y = p[1] + ty * left,
        h = by * (n++ % 3 ? 1 : 1.5);
      out.push(
        [x, y],
        [x + tx * gap * 0.42 + ty * o * h * 0.8, y + ty * gap * 0.42 - tx * o * h * 0.8],
        [x + tx * gap * 0.82 + ty * o * h, y + ty * gap * 0.82 - tx * o * h],
      );
    }
    left -= l;
  });
  return out;
}
