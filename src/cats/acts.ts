/** What the cats can do, and how each act behaves: which pose it starts from, how fast it is drawn, how much it winds her up, how it feels. */
import { type Pose, type PoseName, poses, type Shape } from "./rig/poses";

const { sin, max } = Math;

export type Mode = "away" | "ground" | "air" | "held" | "drop" | "swing";

export type Act =
  | PoseName
  | "walk"
  | "run"
  | "rub"
  | "wiggle"
  | "tail"
  | "yawn"
  | "wash"
  | "claw"
  | "emerge"
  | "duck"
  | "nap"
  | "brawl"
  | "nudge"
  | "strut"
  | "patter"
  | "brood"
  | "rev"
  | "cupped"
  | "chomp"
  | "buzzed"
  | "spin"
  | "laser"
  | "dab"
  | "await"
  | "heave"
  | "phew"
  | "circle"
  | "stargaze"
  | "shake"
  | "shunt"
  | "sniff"
  | "fish";

/** Which drawn pose each act is built on. */
export const base: Record<Exclude<Act, PoseName>, PoseName> = {
  walk: "stand",
  run: "stand",
  rub: "stand",
  wiggle: "crouch",
  tail: "sit",
  brawl: "crouch",
  yawn: "sit",
  wash: "sit",
  claw: "stretch",
  emerge: "front",
  duck: "front",
  nap: "flop",
  nudge: "push",
  strut: "stand",
  patter: "sit",
  brood: "loaf",
  rev: "stand",
  cupped: "bow",
  dab: "sit",
  await: "sit",
  heave: "stand",
  phew: "front",
  circle: "stand",
  stargaze: "sit",
  shake: "front",
  shunt: "push",
  sniff: "peer",
  chomp: "front",
  buzzed: "front",
  spin: "stand",
  laser: "stand",
  fish: "crouch",
};

/** A fly in a belly rings twice, and then once more when everybody has relaxed. */
export const ringing = (t: number) =>
  (t > 0.15 && t < 1.1) || (t > 1.7 && t < 2.7) || (t > 3.15 && t < 3.4);

/** Acts that are drawn every frame, acts that move a little, and everything else, which only breathes. */
export const brisk = new Set<Act>([
    "fish",
    "walk",
    "strut",
    "flop",
    "run",
    "rub",
    "sneak",
    "hero",
    "swing",
    "emerge",
    "duck",
    "peek",
    "rear",
    "stretch",
    "scratch",
    "claw",
    "tail",
    "hug",
    "brawl",
    "insist",
    "bat",
    "big",
    "pick",
    "push",
    "crouch",
    "wiggle",
    "reach",
    "nudge",
    "patter",
    "brood",
    "rev",
    "kick",
    "cupped",
    "chomp",
    "buzzed",
    "spin",
    "laser",
    "groom",
    "wash",
    "knead",
    "dab",
    "await",
    "heave",
    "phew",
    "circle",
    "stargaze",
    "shake",
    "shunt",
    "sniff",
  ]),
  still = new Set<Act>(["sleep", "drape", "loaf", "nap"]);

/** How much each act winds her up, per act. Everything wears off again, and nobody falls asleep in the middle of it. */
export const thrill: Partial<Record<Act, number>> = {
  big: 1,
  brawl: 1,
  hero: 0.75,
  swing: 0.8,
  rear: 0.7,
  run: 0.75,
  hug: 0.5,
  kick: 0.6,
  patter: 0.6,
  tail: 0.6,
  scratch: 0.55,
  claw: 0.5,
  bat: 0.5,
  sneak: 0.45,
  held: 0.6,
  fall: 0.6,
  push: 0.4,
  hang: 0.6,
  spin: 0.8,
  nudge: 0.4,
  rev: 0.8,
  buzzed: 0.7,
  laser: 1,
};

/** Small steps on the spot, crosswise: near fore with far hind. */
export const patterSteps = (q: Pose, k: number, wide: number, high: number) => {
  const a = sin(k) * wide,
    b = -max(0, Math.cos(k)) * high,
    c = -max(0, -Math.cos(k)) * high;
  q.fnX += a;
  q.ffX -= a;
  q.hnX -= a;
  q.hfX += a;
  q.fnY = q.hfY = b;
  q.ffY = q.hnY = c;
};

/** The big moments. They share one clock, so they stay special. */
export const lively = new Set([
  "star",
  "swing",
  "scratch",
  "claw",
  "sneak",
  "tail",
  "zoom",
  "fishy",
  "hide",
  "letter",
  "spin",
]);

/** Acts that set the head themselves. */
export const own = new Set<Act>([
  "groom",
  "wash",
  "knead",
  "scratch",
  "claw",
  "push",
  "reach",
  "wiggle",
  "tail",
  "hug",
  "brawl",
  "yawn",
  "big",
  "pick",
  "hang",
  "bat",
  "rear",
  "insist",
  "flop",
  "nap",
  "peer",
  "emerge",
  "duck",
  "peek",
  "hero",
  "swing",
  "nudge",
  "patter",
  "brood",
  "rev",
  "kick",
  "cupped",
  "chomp",
  "buzzed",
  "spin",
  "loaf",
  "dab",
  "await",
  "heave",
  "phew",
  "circle",
  "stargaze",
  "shake",
  "shunt",
  "sniff",
]);

/** How quickly each part of her gets where it is going, where that is not up to the act. Faces are quick, weight is slow. */
export const rates: Partial<Record<keyof Pose, number>> = {
  open: 40,
  jaw: 30,
  happy: 40,
  tongue: 40,
  sly: 13,
  lock: 14,
  awe: 16,
  lie: 8.5,
  square: 5,
  haunch: 12,
  tuck: 10,
  over: 13,
  wrap: 2.6,
  thump: 5,
  quiver: 6,
  twitch: 14,
  fore: 40,
  back: 60,
  blur: 30,
  one: 30,
  cheek: 38,
  side: 38,
  lump: 38,
  down: 38,
  hum: 38,
  tail: 7,
  curl: 6,
  hook: 6,
  puff: 20,
  rub: 14,
  rubX: 30,
  rubY: 30,
  pupil: 9,
  lid: 8,
  pads: 10,
  droop: 4,
  nose: 40,
  lap: 30,
  neat: 9,
  stow: 2.8,
  bow: 12,
};

export const late: Partial<Record<keyof Pose, number>> = {
  hipX: 1.1,
  hipY: 1.1,
  chestX: 0.95,
  chestY: 0.95,
  headX: 0.8,
  headY: 0.8,
  fnX: 1.15,
  fnY: 1.3,
  ffX: 0.8,
  ffY: 1,
  hnX: 0.95,
  hnY: 1.1,
  hfX: 0.7,
  hfY: 0.9,
  pX: 0.9,
  pY: 0.9,
  pA: 0.8,
};

/** Changes of posture where her weight counts, and when each part of her sets off: on the way down, on the way up. Down: hips, chest, head, and the paws wherever there is room. Up: the head has the idea, the behind comes last. */
export const weighty = new Set<Act>([
  "stand",
  "sit",
  "front",
  "loaf",
  "sleep",
  "drape",
  "crouch",
  "peer",
  "groom",
  "wash",
  "yawn",
  "tail",
  "stargaze",
  "knead",
  "hug",
  "dab",
  "brood",
  "flop",
  "nap",
  "kick",
  "circle",
  "stretch",
]);

export const turns: Partial<Record<keyof Pose, [down: number, up: number]>> = {
  hipX: [0, 0.13],
  hipY: [0, 0.15],
  hipR: [0, 0.15],
  haunch: [0.02, 0.15],
  chestX: [0.07, 0.03],
  chestY: [0.1, 0.04],
  chestR: [0.1, 0.04],
  headX: [0.12, 0],
  headY: [0.16, 0],
  square: [0.02, 0.02],
  tuck: [0.26, 0],
  wrap: [0.3, 0],
  hnX: [0.04, 0.16],
  hnY: [0.04, 0.16],
  hfX: [0.15, 0.27],
  hfY: [0.15, 0.27],
  fnX: [0.2, 0.04],
  fnY: [0.2, 0.04],
  ffX: [0.3, 0.14],
  ffY: [0.3, 0.14],
};

export const limbs = [
  "hipX",
  "hipY",
  "chestX",
  "chestY",
  "headX",
  "headY",
  "fnX",
  "fnY",
  "ffX",
  "ffY",
  "hnX",
  "hnY",
  "hfX",
  "hfY",
] as const;

export const limbSet = new Set<string>(limbs);

/** Caught by the paws, this far below the edge: the same figure as when she hangs there, seen from where her feet would be. */
export const GRAB = 70,
  heights = ["hipY", "chestY", "headY", "fnY", "ffY", "hnY", "hfY"] as const,
  reachUp = Object.fromEntries(heights.map((k) => [k, poses.hang[k] - GRAB])) as Shape;

/**
 * What a face looks like, all of it at once, and it is not the same face on the two of them: Manuka
 * first, then Marla. Manuka plays everything to the back row. Marla has one ear somewhere else and
 * her mouth a little open. In this order: ears back and outwards, whiskers forwards, pupils, upper
 * lids, whisker pads, whiskers hanging, mouth, one ear by itself, tongue, head down, head to one side.
 */
export const moods = {
  curious: [
    [-0.2, -0.1, 0.85, 0.95, 0, 0.8, 0, 0, 0, 0, -3, 0],
    [-0.08, 0.1, 0.5, 0.95, 0, 0.5, 0, 0.24, 0.7, 0, 0, 0.13],
  ],
  hunting: [
    [-0.24, -0.2, 1, 1.05, 0.4, 1, 0, 0, 0, 0, 4, 0],
    [-0.12, 0.1, 0.8, 1.1, 0, 0.8, 0, 0, 0.25, 0.5, 3, 0],
  ],
  playful: [
    [0.1, 0.5, 0.8, 1.05, 0, 0.6, 0, 0.6, 0, 0, 0, 0],
    [0.05, 0.45, 0.6, 1, 0, 0.5, 0, 0, 0.4, 0.45, 0, 0.06],
  ],
  proud: [
    [-0.12, 0.12, 0.35, 0.72, 0.38, 0.4, 0.05, 0, 0, 0, -2, 0],
    [-0.05, 0.3, 0.3, 0.7, 0.44, 0.4, 0.1, 0, 0, 0, 0, 0],
  ],
  content: [
    [0.04, 0.3, 0, 0.68, 0.34, 0.3, 0.15, 0, 0, 0, 0, 0],
    [0.12, 0.45, 0, 0.74, 0.48, 0.3, 0.35, 0, 0.2, 0, 1, 0.04],
  ],
  sleepy: [
    [0.1, 0.5, -0.12, 0.6, 0.5, 0, 1, 0, 0, 0, 0, 0],
    [0.02, 0.4, -0.15, 0.66, 0.6, 0, 1.2, 0, 0.25, 0.35, 2, 0.05],
  ],
  unsure: [
    [0.42, 0.85, -0.6, 1, 0, 0, 0, 0, 0, 0, 4, 0],
    [0.1, 0.6, -0.3, 0.95, 0, 0, 0, 0.22, 0.8, 0, 0, 0.1],
  ],
  annoyed: [
    [0.35, 1.1, -0.5, 0.42, 0.42, 0, 0, 0, 0, 0, 0, 0],
    [0.12, 0.6, -0.28, 0.64, 0.3, 0, 0.3, 0, 0.2, 0, 1, 0],
  ],
  embarrassed: [
    [0.45, 0.7, -0.5, 0.8, 0.22, 0, 0.5, 0, 0, 0, 3, 0],
    [0.1, 0.6, 0, 0.9, 0.1, 0.2, 0.2, 0, 0.3, 0.4, 0, 0.12],
  ],
  startled: [
    [0.7, 0.3, -1, 0.36, 0, 0, 0, 0, 0, 0, 0, 0],
    [0.55, 0.5, -1, 0.36, 0, 0, 0, 0.45, 0, 0, 0, 0],
  ],
} satisfies Record<string, number[][]>;

/** That, on her. */
export function faceOf(mood: Mood, marla: boolean): Shape {
  const [back, out, fan, pupil, lid, pads, droop, jaw, askew, tongue] = moods[mood][+marla];
  return {
    earL: back,
    earR: back + askew * 0.12,
    swL: out,
    swR: out + askew,
    fan,
    pupil,
    lid,
    pads,
    droop,
    jaw,
    tongue,
  };
}

export type Mood = keyof typeof moods;

/**
 * And what her tail says about it: how far it swings, how much the tip twitches, how hard it comes
 * down on the floor, how much it quivers, and whether it goes round her feet. The boss lashes when
 * something annoys her and gives everything away before she pounces. Marla's pats along, whatever happens.
 */
export const tails: Record<Mood, [number[], number[]]> = {
  curious: [[0.1, 1, 0, 0, 0], [0.3, 0.5, 0.35, 0, 0]],
  hunting: [[0.08, 1.4, 0, 0, 0], [0.34, 0.8, 0, 0, 0]],
  playful: [[0.5, 1.1, 0.9, 0, 0], [0.42, 0.7, 0.7, 0.2, 0]],
  proud: [[0.3, 0.6, 0.3, 0.5, 0], [0.2, 0.3, 0.3, 0.3, 0]],
  content: [[0.18, 0.5, 0.3, 0.2, 0], [0.12, 0.2, 0.5, 0.35, 0]],
  sleepy: [[0.03, 0.45, 0, 0, 0], [0.02, 0.15, 0.35, 0, 0]],
  unsure: [[0.05, 1, 0, 0, 1], [0.1, 0.5, 0, 0, 1]],
  annoyed: [[0.95, 1.2, 1.7, 0, 0], [0.16, 0.4, 0.9, 0, 0]],
  embarrassed: [[0.05, 1, 0, 0, 1], [0.3, 0.5, 0.3, 0, 0]],
  startled: [[0.1, 0, 0, 0.6, 0], [0.1, 0, 0, 0.6, 0]],
};

/** What she feels while she does it, where nothing else is going on. Just sitting there is no mood. */
export const feels: Partial<Record<Act, Mood>> = {
  sneak: "hunting",
  leap: "hunting", // eyes on where she lands, ears forward
  brawl: "hunting",
  wiggle: "hunting",
  crouch: "hunting",
  fish: "hunting",
  bat: "hunting",
  rev: "hunting",
  pick: "hunting",
  run: "playful",
  patter: "playful",
  kick: "playful",
  rear: "playful",
  tail: "playful",
  scratch: "playful",
  claw: "playful",
  spin: "playful",
  swing: "playful",
  shunt: "playful",
  push: "playful",
  bow: "playful",
  dab: "playful",
  peer: "curious",
  reach: "curious",
  sniff: "curious",
  cupped: "curious",
  await: "curious",
  stargaze: "curious",
  nudge: "curious",
  peek: "curious",
  emerge: "curious",
  hero: "proud",
  strut: "proud",
  brood: "content",
  held: "unsure",
  hang: "unsure",
  duck: "unsure",
  fall: "unsure",
  insist: "annoyed",
  laser: "annoyed",
  loaf: "content",
  groom: "content",
  wash: "content",
  knead: "content",
  hug: "content",
  rub: "content",
  flop: "content",
  stretch: "content",
  sleep: "sleepy",
  drape: "sleepy",
  nap: "sleepy",
  phew: "embarrassed",
  big: "startled",
};

/** Her head is being shaken, chased round or chewed with. It is not looking at anything. */
export const adrift = new Set<Act>(["shake", "spin", "circle", "chomp", "brawl", "held", "swing"]);

/** Eyes lead, ears flick, heads overshoot a little and settle. How quickly, and how much they are held back. */
export const springy = new Set<keyof Pose>([
  "yaw",
  "pitch",
  "roll",
  "earL",
  "earR",
  "swL",
  "swR",
  "sway",
  "fan",
]);

/** Acts nobody should be called away from. */
export const occupied = new Set<Act>([
  "fish",
  "crouch",
  "wiggle",
  "tail",
  "hug",
  "brawl",
  "hang",
  "pick",
  "insist",
  "big",
  "wash",
  "scratch",
  "claw",
  "push",
  "stretch",
  "reach",
  "rear",
  "emerge",
  "duck",
  "peek",
  "hero",
  "swing",
  "sneak",
  "nudge",
  "patter",
  "brood",
  "rev",
  "kick",
  "cupped",
  "chomp",
  "buzzed",
  "spin",
  "laser",
  "dab",
  "await",
  "heave",
  "phew",
  "circle",
  "stargaze",
  "shake",
  "shunt",
  "sniff",
]);
