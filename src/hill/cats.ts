/**
 * Marla and Manuka on a page, and Fishy.
 *
 * What they do depends on where they are: a branch is for hanging over and for batting at
 * the star, a project is for looking at, warm letters are for biscuits. They do not repeat
 * themselves and they keep changing places. Manuka is the hero of her own film: she sneaks,
 * she swings on things, she lands on one paw and checks that you saw it. Marla wants to be near the pointer and would do
 * anything for Fishy. Manuka also keeps an eye on the call to action.
 *
 * They never fall in or out of the page. While you scroll they are already waiting on the
 * next ledge; if you stop somewhere empty, one of them looks over an edge and climbs up.
 *
 * Cats live in document space. Attributes on the page:
 *   data-perch="4"   a surface to stand on, with an optional offset in pixels
 *   data-kind        branch, project, text or ground. Guessed if it is missing
 *   data-scratch     something upright that is nice to scratch
 *   data-cue="#id"   a spot beside a call to action; data-wait is how long to let people look first
 */
import {
  Cat,
  gait,
  GRIP,
  RIDE,
  poses,
  rest,
  strideOf,
  theme,
  type Coat,
  type Emote,
  type Pose,
  type PoseName,
  type Shape,
  type Theme,
} from "./cat";
import { drag } from "./drag";
import { fish, FISH } from "./fishy";
import { Fly, Fx, type Mark } from "./fx";
import { look, view } from "./view";
import { Impact, type Actor } from "./impact";
import { Pencil } from "./pencil";
import { slopes } from "./slopes";
import type { Star } from "./star";

type Options = {
  /** Everything they add goes in here and disappears with `signal`. */ host: HTMLElement;
  signal: AbortSignal;
  size?: number;
  theme?: Partial<Theme>;
  /** Where in the document cats need a light edge. */ halo?: (y: number) => boolean;
  /** The drawn landscape, and the tree in it that one can hide behind. */ scenery?: {
    canvas: HTMLCanvasElement;
    trunk: HTMLElement;
  };
};
/** Something a laser can knock over, where it is in the document. */
type Target = {
  l: number;
  t: number;
  r: number;
  b: number;
  hit: (d: number) => void;
  done?: boolean;
};
type Mode = "away" | "ground" | "air" | "held" | "drop" | "swing";
type Kind = "branch" | "project" | "text" | "ground" | "cue";
type Act =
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
  | "coyote"
  | "sniff";
export type Name = "Marla" | "Manuka";

const BOX = 340,
  OX = 170,
  OY = 205;
const { sin, cos, sign, abs, PI, random, hypot, max, min, atan2 } = Math;
const clamp = (v: number, a: number, b: number) => max(a, min(b, v));
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const toward = (dt: number, rate: number) => 1 - Math.exp(-dt * rate);
const between = (a: number, b: number) => a + random() * (b - a);
const ease = (t: number) => {
  const k = clamp(t, 0, 1);
  return k * k * (3 - 2 * k);
};
/** A value with stops on the way: when, how much, when, how much. It eases from one to the next. */
const track = (t: number, ...k: number[]) => {
  let v = k[1];
  for (let i = 2; i < k.length; i += 2)
    v = mix(v, k[i + 1], ease((t - k[i - 2]) / (k[i] - k[i - 2])));
  return v;
};
/** Something between two poses. */
const blend = (a: Shape, b: Shape, t: number) => {
  const q: Pose = { ...rest, ...a },
    w: Pose = { ...rest, ...b };
  for (const k in q) q[k as keyof Pose] = mix(q[k as keyof Pose], w[k as keyof Pose], t);
  return q;
};

/** A paw has something to do at a certain moment: it draws back, gets there fast, gives a little, and takes its time coming home. 0 is home, 1 is there. */
const stroke = (t: number, at: number, hold = 0.07, back = 0.3) => {
  const u = t - at,
    k = (u - hold) / back;
  return u < 0
    ? 1.22 * clamp(u / 0.1 + 1, 0, 1) ** 2 - 0.22 * ease((u + 0.28) / 0.16)
    : u < hold
      ? 1 + 0.08 * sin((u / hold) * PI)
      : 1 - ease(k) - 0.07 * sin(clamp((k - 0.75) / 0.9, 0, 1) * PI);
};
const calm = matchMedia("(prefers-reduced-motion: reduce)");
/** Phones and small windows: draw the cats less often, at a lower resolution. */
const small = matchMedia("(max-width: 700px), (pointer: coarse)").matches;

/** Which drawn pose each act is built on. */
const base: Record<Exclude<Act, PoseName>, PoseName> = {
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
  coyote: "front",
  sniff: "peer",
  chomp: "front",
  buzzed: "front",
  spin: "stand",
  laser: "stand",
};
/** Acts that are drawn every frame, acts that move a little, and everything else, which only breathes. */
/** A fly in a belly rings twice, and then once more when everybody has relaxed. */
const ringing = (t: number) =>
  (t > 0.15 && t < 1.1) || (t > 1.7 && t < 2.7) || (t > 3.15 && t < 3.4);
const brisk = new Set<Act>([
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
    "lift",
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
    "coyote",
    "sniff",
  ]),
  still = new Set<Act>(["sleep", "drape", "loaf", "nap"]);
/** How much each act winds her up, per act. Everything wears off again, and nobody falls asleep in the middle of it. */
const thrill: Partial<Record<Act, number>> = {
  big: 1,
  brawl: 1,
  hero: 0.75,
  swing: 0.8,
  rear: 0.7,
  run: 0.75,
  hug: 0.5,
  kick: 0.6,
  lift: 0.5,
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
/** The big moments. They share one clock, so they stay special. */
/** Small steps on the spot, crosswise: near fore with far hind. */
const patter = (q: Pose, k: number, wide: number, high: number) => {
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
const lively = new Set([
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
const own = new Set<Act>([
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
  "lift",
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
  "coyote",
  "sniff",
]);

/** How she gets a letter over the edge, second by second: her paw on it or not, her eyes on you or not, and how many degrees that makes. */
const SHOVE = 6.9,
  CHARGE = 0.6;
const shove = (t: number) => {
  const on = (a: number, b: number, w = 0.25) => ease((t - a) / w) * (1 - ease((t - b) / w)),
    tap = t > 6.4 ? ease((t - 6.4) / 0.22) : 0;
  return {
    hold: on(1.2, 3.1) + on(3.9, 5.5) + ease((t - 6.3) / 0.15),
    you: on(2.1, 3.2, 0.42) + on(4.7, 6.3, 0.42),
    a:
      6 * ease((t - 1.4) / 0.8) * (1 - ease((t - 3.1) / 0.35)) +
      11 * ease((t - 4.1) / 0.8) * (1 - 0.35 * on(5.5, 6.3, 0.12)) +
      tap * 5,
  };
};
/** How quickly each part of her gets where it is going, where that is not up to the act. Faces are quick, weight is slow. */
const rates: Partial<Record<keyof Pose, number>> = {
  open: 40,
  jaw: 30,
  happy: 40,
  tongue: 40,
  sly: 13,
  lock: 14,
  awe: 16,
  lie: 8.5,
  square: 13,
  haunch: 12,
  tuck: 10,
  over: 13,
  wrap: 4.5,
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
  lick: 9,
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
const late: Partial<Record<keyof Pose, number>> = {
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
const weighty = new Set<Act>([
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
  "lift",
  "circle",
  "stretch",
]);
const turns: Partial<Record<keyof Pose, [down: number, up: number]>> = {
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
const limbs = [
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
const limbSet = new Set<string>(limbs);
/** Caught by the paws, this far below the edge: the same figure as when she hangs there, seen from where her feet would be. */
const GRAB = 70,
  heights = ["hipY", "chestY", "headY", "fnY", "ffY", "hnY", "hfY"] as const,
  reachUp = Object.fromEntries(heights.map((k) => [k, poses.hang[k] - GRAB])) as Shape;
/** Pictures that hang crooked at the moment: how far, in degrees, how fast that changes, where it is going, and how long it stays. */
const crooked = new Map<HTMLElement, { a: number; v: number; to: number; t: number }>();
const dip = (el: HTMLElement, along: number) => {
  const q = crooked.get(el);
  if (q) {
    const a = (q.a * PI) / 180,
      h = el.offsetHeight / 2;
    return (along - el.offsetWidth / 2) * Math.tan(a) + h - h / Math.cos(a);
  }
  return slopes.get(el)?.(along) ?? 0;
};
/** `inset`: how far the first letter that still stands is from the left end of the word. */
type Ledge = { left: number; width: number; y: number; at: number; inset: number };
const ledges = new WeakMap<HTMLElement, Ledge>();
/** The word somebody is running across at the moment. Whoever runs fast enough does not notice what is missing. */
let course: HTMLElement | undefined;
/** Where a ledge is in the document. Measured a few times a second at most, and only as wide as its text really is. */
function ledge(el: HTMLElement): Ledge {
  const now = performance.now(),
    known = ledges.get(el);
  if (known && now - known.at < 400) return known;
  let r = el.getBoundingClientRect();
  if (crooked.has(el)) {
    const w = el.offsetWidth,
      h = el.offsetHeight;
    r = new DOMRect(r.left + (r.width - w) / 2, r.top + (r.height - h) / 2, w, h);
  }
  /* where it would hang if it hung straight */ let left = r.left,
    width = r.width;
  const drop = parseFloat(el.dataset.perch || "0") || 0;
  if (kindOf(el) === "text" && el.querySelector(".glyph")) {
    // only as far as the letters that are still standing
    const up = [...el.querySelectorAll<HTMLElement>(".glyph")].filter(
        (g) => el === course || !g.dataset.down,
      ),
      pad = r.height * 0.2; // from the layout, not from where a letter happens to be swinging
    if (up.length) {
      const a = up[0],
        b = up[up.length - 1];
      left = r.left + a.offsetLeft + pad;
      width = max(0, b.offsetLeft + b.offsetWidth - a.offsetLeft - pad * 2);
    } else width = 0;
  } else if (kindOf(el) === "text" && !el.querySelector("svg") && el.firstChild) {
    const range = document.createRange();
    range.selectNodeContents(el);
    const line = [...range.getClientRects()].filter(
      (q, _, all) => abs(q.top - all[0].top) < q.height * 0.5,
    );
    if (line.length) {
      left = min(...line.map((q) => q.left));
      width = max(...line.map((q) => q.right)) - left;
    }
  }
  const l = {
    left: left + view.x,
    width,
    y: r.top + view.y + drop,
    at: now + random() * 120,
    inset: left - r.left,
  };
  ledges.set(el, l);
  return l;
}
const spots = new WeakMap<HTMLElement, { x: number; y: number; at: number }>();
/** Where a letter or a sign stands: its middle and its foot, in the document. Good for half a second, unless somebody knocks it over. */
function spot(el: HTMLElement) {
  const now = performance.now(),
    known = spots.get(el);
  if (known && now - known.at < 500) return known;
  const r = el.getBoundingClientRect(),
    s = { x: r.left + view.x + r.width / 2, y: r.bottom + view.y, at: now };
  spots.set(el, s);
  return s;
}
const kindOf = (el: HTMLElement): Kind =>
  (el.dataset.kind as Kind) ??
  (el.dataset.cue
    ? "cue"
    : el.matches("h1,h2,h3,p")
      ? "text"
      : el.matches(".shot")
        ? "project"
        : "ground");
/** How high a ledge is, halfway along if it is curved. */
const level = (el: HTMLElement) => {
  const l = ledge(el);
  return l.y + dip(el, l.width / 2);
};
const inView = (el: HTMLElement, head = 96) => {
  const y = level(el) - view.y;
  return y > head && y < view.h - 6;
};
/** What a face looks like, all of it at once. Ears back and outwards, whiskers forwards, pupils, upper lids, whisker pads, whiskers hanging. */
const moods = {
  curious: [-0.14, 0, 0.75, 0.93, 0, 0.7, 0],
  hunting: [-0.2, -0.12, 1, 1.02, 0, 0.9, 0],
  playful: [-0.06, 0.2, 0.7, 0.98, 0, 0.5, 0],
  proud: [-0.12, 0, 0.35, 0.46, 0.26, 0.3, 0],
  content: [0.04, 0.3, 0, 0.7, 0.32, 0.2, 0.15],
  sleepy: [0.1, 0.55, -0.15, 0.6, 0.5, 0, 1],
  unsure: [0.1, 0.8, -0.35, 0.92, 0, 0, 0],
  annoyed: [0.22, 1.05, -0.45, 0.48, 0.4, 0, 0],
  embarrassed: [0.3, 0.6, -0.5, 0.8, 0.22, 0, 0.5],
  startled: [0.95, 0.3, -1, 0.36, 0, 0, 0],
} satisfies Record<string, number[]>;
type Mood = keyof typeof moods;
/** What she feels while she does it, where nothing else is going on. Just sitting there is no mood. */
const feels: Partial<Record<Act, Mood>> = {
  sneak: "hunting",
  wiggle: "hunting",
  crouch: "hunting",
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
  peer: "curious",
  sniff: "curious",
  cupped: "curious",
  await: "curious",
  stargaze: "curious",
  nudge: "curious",
  peek: "curious",
  emerge: "curious",
  lift: "proud",
  hero: "proud",
  strut: "proud",
  brood: "unsure",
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
  coyote: "startled",
  big: "startled",
};
/** Her head is being shaken, chased round or chewed with. It is not looking at anything. */
const adrift = new Set<Act>(["shake", "spin", "circle", "chomp", "brawl", "held", "swing"]);
/** Eyes lead, ears flick, heads overshoot a little and settle. How quickly, and how much they are held back. */
const springy = new Set<keyof Pose>([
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
const occupied = new Set<Act>([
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
  "lift",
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
  "coyote",
  "sniff",
]);

export class Resident {
  readonly cat: Cat;
  readonly canvas = document.createElement("canvas");
  readonly handle = document.createElement("div");
  x = 0;
  y = -999;
  mode: Mode = "away";
  act: Act = "sit";
  perch?: HTMLElement;
  /** Position along the perch, so a moving element carries its cat. */
  along = 0;
  clock = 0;
  until = 1;
  /** Seconds left of meowing, being fond of someone, perking up and staring at nothing. */
  yell = 0;
  fond = 0;
  perk = 0;
  stare = 0;
  blep = 0;
  smirk = 0;
  /** Somebody is being loud. */
  irked = 0;
  /** How wound up she is, 0 to 1. Decides what makes sense next. */
  energy = 0.35;
  /** What she did and where she was lately, so she does something else. */
  readonly recent: string[] = [];
  readonly places: HTMLElement[] = [];
  /** How much of her is hidden behind the ledge, 0 to 1. */
  sink = 0;
  /** The tree she is behind, and the side she comes out on. */
  veil?: { x: number; half: number; side: number; out?: boolean };
  /** The edges of the post she is scratching. */
  post?: { left: number; right: number };
  vx = 0;
  vy = 0;
  /** She is jumping for him right now. */
  prize = false;
  /** Seconds of zoomies left, of chattering at a fly, and whether she is off fetching Fishy from below the page. */
  zoomies = 0;
  chatter = 0;
  fetching = false;
  /** Sliding, in pixels a second: what is left of her speed when her legs have already stopped. */
  glide = 0;
  private slid = 0;
  /** One eye open, seconds left. Something she is keeping an eye on. Seconds of being dizzy. Paws held together over something. */
  eye = 0;
  watch?: { x: number; y: number; t: number };
  dizzy = 0;
  clap = 0;
  /** Seconds left of not believing what she just saw, of being very impressed, of mouth wide open, and until she can be startled again. */
  aghast = 0;
  struck = 0;
  bite = 0;
  spook = 0;
  reachy = 0;
  /** How far below the ledge she stands, beside a letter that fell down. And whether she may step off the end of it. */
  low = 0;
  loose = false;
  /** Faster than she has any right to be: the direction, how many times round the page, and where she stops. */
  bolt?: { d: number; laps: number; home: number; wait: number };
  /** The letter she is working on. */
  target?: HTMLElement;
  private diving = false;
  private dashed = 0;
  private purred = 0;
  private ghosted = 0;
  private fizz = 0;
  goal?: number;
  private phase = 0;
  private pace = 0;
  /** Braking, after somebody, just arrived. */ private brake = 0;
  private keen = 0;
  private came = 0;
  private treads = false;
  private hush = 0;
  private tread0: Partial<Record<keyof Pose, number>> = {};
  private after?: () => void;
  errand?: () => void;
  flight?: {
    x: number;
    y: number;
    to: HTMLElement;
    along: number;
    t: number;
    time: number;
    lift: number;
    then?: Act;
    short?: boolean;
    /** Seconds of pushing off before she leaves the ground, how far it is in her own units, and whether it ends on top of somebody. */ push: number;
    far: number;
    pounce?: boolean;
    /** Down beside the word instead of on top of it. */ low?: number;
    /** Where she was going to come down when last looked at. */ aim?: number;
    /** She will only just catch the edge: 1 if she has been reaching for it all along, 2 if she finds out on the way. */ grab?:
      1 | 2;
  };
  /** Seconds since she came down, and how hard. */
  private landed = 9;
  private hit = 0;
  private from = { x: 0, y: 0 };
  private squash = 0;
  private squashV = 0;
  private spin = 0;
  private swing = 0;
  private lag = 0;
  private lagV = 0;
  private late = 0;
  private gripV = 0;
  private petting = 0;
  private folded = 0;
  private pulls = 0;
  private blink = 2;
  private shut = 0;
  private slow = 0;
  private gone = 0;
  private dpr = 1;
  private frame = 1;
  private high = 0;
  private reachOf = 0;
  private ctx = this.canvas.getContext("2d")!;
  /** The pose she is heading for this frame. One object, filled again every frame. */
  private readonly heading: Pose = { ...rest };
  /** How fast every part of the pose is changing. Nothing on her starts or stops moving from one picture to the next. */
  private readonly pace2 = Object.fromEntries(Object.keys(rest).map((k) => [k, 0])) as Pose;
  private readonly looseV = [0, 0];
  /** Which way she is turned, as an angle: 0 is to the right, half a turn is to the left, and on the way she faces you. */
  private phi = 0;
  private phiV = 0;
  private was = { x: 0, y: 0 };
  /** Seconds since she began to sit down, lie down or get up, how much of her that moves, and whether it goes down. */
  private since = 9;
  private weight = 0;
  private sinks = false;
  private going: 0 | 1 = 0;
  /** Seconds since her weight arrived, and how much of it. Seconds until she has to shift it a little. On her side, all of her. */
  private thud = 9;
  private heft = 0;
  private fidget = 4;
  private flat = false;

  /** Where her head is pointed and whether it is still on its way there. It waits for `t`: the eyes go first. */
  private nod = { yaw: 0, pitch: 0, tilt: 0, t: 0, on: false };
  /** Something crossed her mind: a place to look at, and how long until it is gone, or until the next one. */
  private mull?: { x: number; y: number; you: boolean };
  private musing = 2;
  /** One ear is listening to something else. Which one, how far back, how long. */
  private ear = { s: 1, v: 0, w: 0, t: 1 };
  /** Seconds left of licking her lips. */
  private lips = 0;
  /** Which version of an act this is. */
  variant = 0;

  constructor(
    readonly world: Household,
    readonly name: Name,
    coat: Coat,
    readonly size: number,
  ) {
    this.cat = new Cat(coat, world.theme);
    this.canvas.style.cssText = `position:absolute;left:0;top:0;width:${BOX * size}px;height:${BOX * size}px;pointer-events:none;will-change:transform`;
    this.handle.style.cssText = `position:absolute;left:0;top:0;width:${78 * size}px;height:${88 * size}px;border-radius:40%;pointer-events:auto;cursor:grab;touch-action:pan-y;will-change:transform;-webkit-tap-highlight-color:transparent;user-select:none`;
    this.handle.title = name;
    this.resize();
    this.handle.addEventListener("pointermove", (e) => {
      if (this.mode !== "ground" || e.buttons) return;
      if (this.petting < 0.05 && this.ear.t < 5)
        Object.assign(this.ear, {
          s: sign(world.pointer.x + view.x - this.x) || 1,
          v: 0.6,
          w: 0.3,
          t: 0.07,
        });
      this.petting = min(1.8, this.petting + hypot(e.movementX, e.movementY) / 200);
      if (this.petting > 1.5 && this.act === "flop" && !this.marla) this.trap();
    });
    drag(
      this.handle,
      {
        start: () => {
          this.letGo();
          this.mode = "held";
          this.sink = 0;
          this.perch = this.flight = this.goal = this.errand = this.veil = this.bolt = undefined;
          this.low = 0;
          this.loose = this.diving = this.fetching = this.prize = false;
          this.gripV = this.swing = this.lagV = 0;
          this.lag = this.late = this.spin;
          this.squashV = 4;
          this.do("held", 1e9);
        },
        end: (vx, vy) => {
          this.vx = vx;
          this.vy = vy;
          if (!this.handed(vx, vy)) this.release();
        },
        tap: () => {
          if (this.mode !== "ground" || this.sink) return;
          this.squashV = -5;
          if (this.act === "flop" && !this.marla) this.trap();
          else if (this.asleep) this.bigStretch();
          else {
            this.petting = 1.8;
            this.emote("heart");
          }
        },
      },
      world.options.signal,
    );
  }
  /** Where her feet are on her canvas. When her tail hangs down a long way they move up, so that it always fits. */
  oy = OY;
  resize() {
    this.dpr = min(small ? 1.5 : 2, devicePixelRatio || 1);
    this.canvas.width = this.canvas.height = Math.round(BOX * this.size * this.dpr);
  }
  get marla() {
    return this.name === "Marla";
  }
  get asleep() {
    return this.act === "sleep" || this.act === "drape" || this.act === "nap";
  }
  get moving() {
    return this.goal !== undefined || this.mode === "air";
  }
  get busy() {
    return (
      this.mode !== "ground" ||
      this.goal !== undefined ||
      this.sink > 0 ||
      this.fond > 0 ||
      occupied.has(this.act)
    );
  }
  get other() {
    return this.marla ? this.world.manuka : this.world.marla;
  }
  get visible() {
    const s = this.y - view.y;
    return this.mode !== "away" && s > 20 * this.size && s < view.h + 70 * this.size;
  }
  /** Where she is, or will be in a moment. */
  get spot() {
    if (!this.flight) return { x: this.x, y: this.y };
    const l = ledge(this.flight.to);
    return { x: l.left + this.flight.along, y: l.y + dip(this.flight.to, this.flight.along) };
  }

  /** A small push from above, or from below. */
  dent(by: number) {
    this.squashV = by;
  }
  emote(kind: Emote) {
    this.cat.emote = { kind, age: 0 };
  }
  /** No two of them alike: how fast she does it this time, the dice for it, and how she happens to hold herself. */
  private tempo = 1;
  private luck = 0;
  private step = 0;
  private gait = 1;
  private quirk: Shape = {};
  /** The same answer for the same number, until she starts something else. */
  private dice(n: number) {
    const v = sin(n * 127.1 + this.luck * 311.7) * 43758.5453;
    return v - Math.floor(v);
  }
  /** Counts up about every `pace` seconds, but never like a clock. */
  private turn(t: number, pace: number) {
    const n = Math.floor(t / pace);
    return max(0, t - n * pace < (this.dice(n) - 0.15) * 0.62 * pace ? n - 1 : n);
  }
  do(act: Act, seconds: number, after?: () => void) {
    if (act !== this.act) {
      this.variant = random();
      this.pulls = 0;
      this.since = 0;
    }
    this.luck = random();
    this.tempo = act === "big" ? 1 : between(0.9, 1.1);
    const a = (v: number) => between(-v, v);
    this.quirk = {
      tail: a(0.16),
      curl: a(0.26),
      hook: a(0.9),
      headX: a(1.3),
      headY: a(1.1),
      chestX: a(0.8),
      chestY: a(0.7),
      roll: a(0.045),
      fnX: a(1.1),
      ffX: a(1.1),
      hnX: a(1),
      hfX: a(1),
      hipR: a(0.35),
    };
    this.act = act;
    this.clock = 0;
    this.until = seconds;
    this.after = after;
    this.energy = max(this.energy, thrill[act] ?? 0);
    this.world.changed?.(this);
  }
  note(what: string) {
    this.recent.unshift(what);
    this.recent.length = min(this.recent.length, 6);
  }
  face(dir: number) {
    const to = dir < 0 ? -1 : 1;
    if (!dir || to === this.cat.facing) return;
    this.cat.facing = to;
    if (!this.moving) this.blink = min(this.blink, 0.12);
  } // the eyes are there first, then nobody turns their head with them open
  walk(
    along: number,
    act: "walk" | "run" | "rub" | "sneak" | "strut" = "walk",
    after?: () => void,
  ) {
    if (!this.perch) return;
    const edge = 30 * this.size;
    this.goal = clamp(along, edge, max(edge + 1, ledge(this.perch).width - edge));
    this.face(this.goal - this.along);
    this.pace = this.brake = 0;
    this.gait = between(0.93, 1.08);
    this.phase = act === "run" ? 0.07 : this.marla ? 0.9 : 0.84;
    this.do(act, 40, after);
  }
  /** After something that will not hold still. She keeps her speed, and turning round at that speed takes some doing. */
  race(along: number) {
    if (!this.perch) return;
    if (this.act !== "run" || this.goal === undefined)
      return this.walk(along, "run", () => this.do("crouch", 3));
    this.keen = 0.15;
    const edge = 30 * this.size,
      to = clamp(along, edge, max(edge + 1, ledge(this.perch).width - edge)),
      d = sign(to - this.along);
    this.clock = min(this.clock, 1);
    this.goal = to;
    if (d && d !== this.cat.facing) {
      if (this.pace > 420) {
        this.glide = -d * this.pace * 0.6 * this.size;
        this.dent(-6);
      }
      this.pace *= 0.1;
      this.face(d);
    }
  }
  leap(to: HTMLElement, then?: Act, along?: number, exact = false, now = false, lift = 1) {
    const l = ledge(to),
      edge = min(40 * this.size, l.width / 2),
      kind = kindOf(to);
    let spot =
      along ?? clamp(this.x - l.left + (random() - 0.5) * 320, edge, max(edge, l.width - edge));
    if (kind === "cue") spot = l.width / 2;
    else if (!exact && abs(this.other.spot.y - l.y - dip(to, l.width / 2)) < 70 * this.size) {
      const taken = this.other.spot.x - l.left,
        gap = 150 * this.size;
      if (abs(spot - taken) < gap)
        spot = taken + gap < l.width - edge ? taken + gap : taken - gap > edge ? taken - gap : spot;
    }
    const dx = l.left + spot - this.x,
      dy = l.y + dip(to, spot) - this.y;
    const short =
      this.marla &&
      !now &&
      !this.cat.carrying &&
      dy < -60 &&
      l.width > 160 &&
      kind !== "text" &&
      this.mode === "ground" &&
      random() < 0.14; // she misjudges it and has to climb
    const go = () => {
      const { marla, size } = this,
        g = 2200 * size,
        far = hypot(dx, dy) / size,
        high =
          max(0, -dy) +
          min((22 + abs(dx / size) * 0.15) * (marla ? 0.88 : 1.15), 110) *
            size *
            lift *
            (short ? 0.35 : exact ? 1 : between(0.9, 1.14)),
        time = max(0.3, Math.sqrt((2 * high) / g) + Math.sqrt((2 * max(0, high + dy)) / g)),
        push =
          this.perch && this.mode === "ground" ? (then === "big" ? 0.03 : marla ? 0.13 : 0.09) : 0; // how high decides how long. the same gravity for everybody
      this.flight = {
        x: this.x,
        y: this.y,
        to,
        along: spot,
        t: -push / time,
        time,
        lift: (g * time * time) / 8,
        then,
        short,
        push,
        far,
        ...(short ? { grab: 2 as const, low: GRAB * size } : {}),
      };
      this.reachOf = far;
      this.mode = "air";
      this.act = "leap";
      this.perch = this.veil = this.bolt = undefined;
      this.goal = undefined;
      if (!push) this.squashV = 3;
      this.loose = false;
      this.low = 0;
    };
    if (!now) this.face(dx);
    if (this.mode !== "ground" || now) go();
    else this.do("wiggle", this.marla ? 0.62 : 0.5, go);
  }
  /** Put her somewhere nobody is looking. */
  place(el: HTMLElement) {
    const l = ledge(el),
      edge = min(52 * this.size, l.width / 2),
      o = this.other;
    let along = between(edge, l.width - edge);
    if (o.perch === el && abs(o.along - along) < 160 * this.size)
      along = o.along > l.width / 2 ? edge : l.width - edge;
    this.mode = "ground";
    this.perch = el;
    this.along = along;
    this.goal = this.errand = this.after = this.flight = this.veil = this.bolt = undefined;
    this.loose = false;
    this.low = this.sink = this.vx = this.vy = this.spin = 0;
    this.face(along > l.width / 2 ? -1 : 1);
    this.remember(el);
    Object.assign(this.cat.pose, rest, poses.front);
    this.snap();
    this.cat.turn = this.cat.facing; // whatever she was doing elsewhere, the tail does not get here first
  }
  /** No time to turn round: she is already facing that way, and nothing about her is still in motion. */
  private snap() {
    this.cat.settle();
    this.frame = 1;
    for (const k in this.pace2) this.pace2[k as keyof Pose] = 0;
    this.phi = this.cat.facing > 0 ? 0 : PI;
    this.phiV = 0;
    this.cat.turn = this.cat.facing;
    const { yaw, pitch } = this.cat.pose;
    this.nod = { yaw, pitch, tilt: 0, t: 0, on: false };
  }
  remember(el: HTMLElement) {
    if (this.places[0] !== el) {
      this.places.unshift(el);
      this.places.length = min(this.places.length, 4);
    }
  }
  /** She has been behind it all along: two ears, two eyes, then the rest of her. */
  emerge(el: HTMLElement, then: () => void = () => this.do("front", between(1.5, 3))) {
    this.place(el);
    this.sink = 1;
    this.do("emerge", 2.1, then);
  }
  /** A third way to turn up: two paws on the edge, a lot of kicking, and up. */
  scramble(el: HTMLElement, then: () => void = () => this.do("front", between(1.5, 3))) {
    // from below the window, paws first, and she only just gets hold of it
    this.place(el);
    Object.assign(this.cat.pose, poses.hang, reachUp);
    const l = ledge(el),
      { along } = this;
    this.x = l.left + along - this.cat.facing * between(10, 60) * this.size;
    this.y = view.y + view.h + 150 * this.size;
    this.was = { x: this.x, y: this.y };
    this.errand = then;
    this.leap(el, "front", along, true, true, 0.5);
    if (this.flight) Object.assign(this.flight, { short: true, grab: 1, low: GRAB * this.size });
  }
  /** Further down the page, where nobody has looked yet: she is already hanging there when you arrive, and has been for a while. */
  cling(el: HTMLElement) {
    this.place(el);
    Object.assign(this.cat.pose, poses.hang);
    this.climbUp(() => this.do("front", between(1.5, 3)));
    this.clings = true;
  }
  private clings = false;
  /** She comes up with her back to you, turns round, and needs a moment. */
  private climbUp(then: () => void) {
    this.do("hang", 2.5, () => {
      this.phi = -PI / 2 + this.cat.facing * 0.06;
      this.dent(-4);
      this.do("sit", 1.1, () => this.do("phew", 2.1, then));
    });
  }
  /** The other way to turn up: behind the tree. One eye first, then nothing, then all of her. */
  peek(on: HTMLElement, side: number, then: () => void = () => this.do("front", between(2, 3.5))) {
    const tree = this.world.tree();
    if (!tree) return this.emerge(on, then);
    const l = ledge(on),
      was = this.recent.length;
    this.place(on);
    if (!was) this.note("peek");
    this.veil = { ...tree, side };
    this.along = tree.x - l.left - side * 11 * this.size;
    this.cat.facing = side;
    this.snap();
    this.do("peek", 3.5, () => {
      if (this.veil) this.veil.out = true;
      this.walk(tree.x - l.left + side * between(135, 190) * this.size, "walk", then);
    });
  }
  /** Behind the tree and out again, on whichever side nobody expects. */
  hide() {
    const tree = this.world.tree(),
      on = this.perch;
    if (!tree || !on) return false;
    const l = ledge(on),
      at = tree.x - l.left,
      s = sign(this.along - at) || 1,
      o = this.other,
      gap = 82 * this.size;
    if (
      at < 260 * this.size ||
      at > l.width - 260 * this.size ||
      (abs(o.y - this.y) < 60 && abs(o.x - tree.x) < 250 * this.size)
    )
      return false;
    this.walk(at + s * gap, "walk", () => {
      this.veil = { ...tree, side: s };
      this.walk(at - s * gap, "sneak", () => {
        const side = random() < 0.65 ? -s : s;
        this.do("front", between(0.8, 1.6), () =>
          this.peek(on, side, () => {
            this.smirk = 2.4;
            this.do("front", 3);
          }),
        );
      });
    });
    return true;
  }
  duck(then: () => void) {
    this.goal = undefined;
    this.do("duck", 0.5, () => {
      this.sink = 1;
      this.mode = "away";
      then();
    });
  }
  go(x: number, y: number, hurry: boolean, then: () => void, on?: HTMLElement) {
    const best = on ?? this.world.nearest(x, y);
    if (!best || this.mode !== "ground") return false;
    const l = ledge(best),
      along = clamp(x - l.left, 34 * this.size, max(35 * this.size, l.width - 34 * this.size));
    if (best !== this.perch) {
      this.errand = then;
      this.leap(best, "front", along, true);
    } else if (abs(along - this.along) < 3) this.do("stand", 0.1, then);
    else this.walk(along, hurry ? "run" : "walk", then);
    return true;
  }
  /** A fright: straight up, and twice the size when she comes down. */
  fright(from: number) {
    if (!this.perch) return;
    const away = sign(this.x - from) || 1;
    this.spook = 16;
    this.face(-away);
    this.emote("wow");
    this.world.fx.pop(this.x, this.y - 70 * this.size, this.size);
    this.leap(
      this.perch,
      "big",
      clamp(this.along + away * 46 * this.size, 30, ledge(this.perch).width - 30),
      true,
      true,
      3,
    );
  }
  /** The belly was never for you. */
  private trap() {
    this.petting = 0;
    this.world.slam(this, 125);
    this.emote("what");
    this.do("big", 3.9, () => this.do("shake", 0.9, () => this.do("groom", 3)));
  }
  /** First the front half, then the back half. It takes as long as it takes. */
  bigStretch(then: () => void = () => this.world.decide(this)) {
    this.do("stretch", 3.4, () => this.do("reach", 1.9, then));
  }
  /** Full speed to both ends of the ledge, then sit down as if nothing happened. On a ledge as wide as the window there is nothing to stop her at the end of it. */
  zoom(mach = random() < 0.5) {
    const { world } = this,
      l = ledge(this.perch!),
      wide = l.width,
      home = this.along,
      stop = min(120 * this.size, wide * 0.2),
      far = home < wide / 2 ? wide - stop : stop,
      d = sign(far - home) || 1;
    this.zoomies = 12;
    this.face(d);
    if (
      mach &&
      (this.perch!.id === "crest" || (l.left < view.x + 20 && l.left + wide > view.x + view.w - 20))
    )
      return this.do("rev", 1.1, () => {
        world.gust(this, d);
        this.do("run", 1e9);
        this.bolt = { d, laps: 3, home, wait: 0 };
      });
    this.do("rev", 0.8, () =>
      this.walk(far, "run", () => {
        world.skid(this);
        this.walk(wide - far, "run", () => {
          world.skid(this);
          this.walk(home, "run", () => this.halt());
        });
      }),
    );
  }
  /** And stop. And nothing happened. */
  private halt() {
    this.world.skid(this);
    this.zoomies = 0;
    this.loose = false;
    this.do("crouch", 0.5, () =>
      this.do("shake", 0.9, () => this.do("front", 1.1, () => this.do("groom", 3.4))),
    );
  }
  /** Out on one side of the page, in again on the other, three times. */
  private hurtle(dt: number, left: number) {
    const b = this.bolt!,
      s = this.size,
      out = 190 * s;
    this.zoomies = 3;
    if (b.wait > 0) {
      if ((b.wait -= dt) > 0) return;
      this.along = (b.d > 0 ? view.x - out : view.x + view.w + out) - left;
      this.snap();
      if (--b.laps <= 0) {
        const { home } = b;
        this.bolt = undefined;
        this.loose = true;
        this.walk(home, "run", () => this.halt());
        this.pace = 900;
        return;
      }
      this.world.gust(this, b.d);
    }
    this.along += b.d * 3500 * s * dt;
    this.phase += dt * 5;
    const x = left + this.along;
    if (b.d > 0 ? x > view.x + view.w + out : x < view.x - out)
      b.wait = b.laps > 1 ? between(0.18, 0.5) : 0.8;
  }
  /** Fishy went over the edge. So does she, head first, after him. */
  dive(x: number) {
    if (!this.perch) return;
    this.goal = this.errand = undefined;
    this.emote("wow");
    this.face(x - this.x);
    this.do("crouch", 0.3, () => {
      this.perch = this.veil = undefined;
      this.mode = "drop";
      this.diving = this.fetching = true;
      this.high = this.y;
      this.vx = clamp((x - this.x) * 1.6, -760, 760);
      this.vy = -640;
      this.world.fx.puff(this.x, this.y, this.size);
      this.do("fall", 1e9);
    });
  }
  /** Whatever is in her mouth falls out. */
  letGo() {
    if (!this.cat.carrying) return;
    this.cat.carrying = false;
    this.world.toy.fall(
      this.x + this.cat.facing * 30 * this.size,
      this.y - 30 * this.size,
      this.cat.facing * 60,
      -60,
    );
  }
  /** Where you let go of her matters: on the star, on Fishy, or next to the other one. */
  private handed(vx: number, vy: number): boolean {
    const { world, size, other: o } = this,
      { star, toy } = world,
      at = (x: number, y: number) =>
        min(
          hypot(x - this.x, y - this.y + 34 * size),
          hypot(x - world.pointer.x - view.x, y - world.pointer.y - view.y),
        ),
      slow = hypot(vx, vy) < 900;
    if (star && o.mode !== "swing" && at(star.at().x, star.at().y) < 62 * size) {
      this.climb(vx);
      return true;
    }
    if (
      slow &&
      toy.mode === "lie" &&
      toy.visible &&
      toy.perch &&
      at(toy.x, toy.y - 20 * size) < 70 * size
    ) {
      const on = toy.perch,
        l = ledge(on);
      this.leap(
        on,
        "sit",
        clamp(toy.along - this.cat.facing * 34 * size, 30, max(31, l.width - 30)),
        true,
        true,
        0.2,
      );
      this.errand = () => {
        this.face(toy.x - this.x);
        if (toy.mode !== "lie") this.do("front", 2);
        else if (this.marla) world.grab(this, random() < 0.5 ? "hug" : "lift");
        else world.patter(this, 1);
      };
      return true;
    }
    if (slow && o.perch && o.mode === "ground" && !o.busy && at(o.x, o.y - 34 * size) < 95 * size) {
      // put down next to her. they know what to do
      const l = ledge(o.perch),
        side = sign(this.x - o.x) || 1,
        fits = (s: number) =>
          o.along + s * 88 * size > 30 && o.along + s * 88 * size < l.width - 30,
        s = fits(side) ? side : fits(-side) ? -side : 0;
      if (!s) return false;
      o.do("sit", 8);
      this.leap(o.perch, "sit", o.along + s * 88 * size, true, true, 0.2);
      this.errand = () => {
        this.face(-s);
        o.face(s);
        this.do("sit", 4);
        o.do("sit", 4.4);
        this.fond = o.fond = 3;
        o.emote("heart");
      };
      return true;
    }
    return false;
  }
  /** On the star, feet first. */
  climb(push: number) {
    const star = this.world.star!;
    this.perch = this.veil = this.goal = this.errand = undefined;
    this.mode = "swing";
    this.from = { x: this.x, y: this.y };
    this.face(push || this.cat.facing);
    this.emote("note");
    this.do("swing", 1e9);
    star.hit(clamp(push / 260, -3, 3) || this.cat.facing * 1.6);
  }
  /** Let go of her. If there is nothing below, she twists in the air and makes it to the nearest ledge. Cats do. */
  private release() {
    const under = this.world.perches.some((el) => {
      const l = ledge(el),
        y = l.y + dip(el, this.x - l.left);
      return (
        kindOf(el) !== "cue" &&
        this.x > l.left &&
        this.x < l.left + l.width &&
        y > this.y - 6 &&
        y < view.y + view.h
      );
    });
    this.high = this.y;
    this.mode = "drop";
    this.do("fall", 1e9);
    if (!under) this.rescue();
  }
  private rescue() {
    const to = this.world.refuge(this.x, this.y);
    if (to) this.leap(to, "front", undefined, false, true, 0.9);
  }

  update(dt: number) {
    const { world } = this;
    this.treads = false;
    this.keen -= dt;
    this.came -= dt;
    this.tick = dt;
    this.step =
      dt *
      this.tempo *
      (this.act === "big" ? 1 : 1 + 0.13 * sin(this.cat.time * 1.1 + this.luck * 9));
    this.clock += this.step;
    this.landed += dt;
    this.energy *= Math.exp(-dt / (this.act === "groom" || this.act === "loaf" ? 11 : 20));
    this.cat.time += dt * (this.asleep ? 0.5 : 1);
    if (this.cat.emote) {
      this.cat.emote.age += dt;
      if (this.cat.emote.age > (this.asleep ? 3 : 1.7)) this.cat.emote = undefined;
    }
    this.zoomies -= dt;
    this.chatter -= dt;
    this.eye -= dt;
    this.dizzy -= dt;
    this.clap -= dt;
    this.aghast -= dt;
    this.struck -= dt;
    this.bite -= dt;
    this.spook -= dt;
    if (this.act === "sleep" && (this.fizz -= dt) < 0) {
      this.fizz = between(3.4, 5);
      world.fx.snooze(
        this.x + (this.cat.pose.headX * this.cat.facing + 10) * this.size,
        this.y - 48 * this.size,
        this.size,
      );
    }
    if (this.watch) {
      this.watch.t -= dt;
      if (this.watch.t < 0) this.watch = undefined;
    }
    if (this.act === "buzzed" && ringing(this.clock) && (this.fizz -= dt) < 0) {
      this.fizz = between(0.2, 0.3);
      world.fx.bzz(this.x - this.cat.facing * 4 * this.size, this.y - 26 * this.size, this.size);
    }
    if (
      this.zoomies > 0 &&
      this.act === "run" &&
      this.goal !== undefined &&
      this.perch &&
      world.hunt?.c !== this
    )
      world.rush(this, this.x - this.vx * dt);
    if (
      this.zoomies > 0 &&
      this.act === "run" &&
      this.goal !== undefined &&
      (this.dashed -= dt) < 0
    ) {
      this.dashed = 0.06;
      world.fx.dash(
        this.x - this.cat.facing * 34 * this.size,
        this.y - 34 * this.size,
        this.cat.facing,
        this.size,
      );
    }
    const drawn = (): Shape =>
      poses[this.act in base ? base[this.act as keyof typeof base] : (this.act as PoseName)];
    let target = drawn(),
      rate = 11,
      lean = 0;
    if (this.mode === "ground" && this.perch) {
      const l = ledge(this.perch);
      if (this.clings) {
        const s = this.y - view.y;
        if (this.act !== "hang") this.clings = false;
        else if (s > 70 && s < view.h - 130 * this.size) {
          this.clings = false;
        } else this.clock = min(this.clock, 0.4);
      }
      if (!this.perch.isConnected || !l.width) this.rescue();
      else {
        if (this.goal !== undefined) {
          target = this.stride(this.cat.pose.lie > 0.08 || this.cat.pose.tuck > 0.4 ? 0 : dt);
          rate = this.brake
            ? 15
            : this.act === "run"
              ? min(70, 12 + this.clock * 110)
              : min(36, 8 + this.clock * 40);
        }
        if (abs(this.glide) > 20) {
          this.along += this.glide * dt;
          this.glide *= Math.exp(-dt * 6);
          if (abs(this.glide) > 160 * this.size && (this.slid -= dt) < 0) {
            this.slid = 0.07;
            world.fx.puff(
              this.x + sign(this.glide) * 16 * this.size,
              this.y,
              this.size * 0.7,
              -sign(this.glide),
            );
          }
        } else this.glide = 0;
        if (this.act === "emerge") {
          const t = this.clock;
          this.sink = track(
            t,
            0,
            1,
            0.26,
            0.46,
            0.4,
            0.51,
            1.08,
            0.51,
            1.22,
            0.66,
            1.48,
            0.29,
            1.64,
            0.36,
            1.86,
            0,
          );
          if (t > 1.86 && t - this.step <= 1.86) {
            this.squashV = -5;
            world.bump(this.perch, this.x, 0.5, 0, this);
          } // a look, a run-up, two elbows, a leg, and over
        } else this.sink = this.act === "duck" ? ease(this.clock / 0.42) : 0;
        if (this.bolt) {
          this.hurtle(dt, l.left);
          target = {
            ...gait(this.phase, 1),
            blur: 1,
            sx: 1.4,
            sy: 0.8,
            headX: 42,
            headY: -47,
            tail: 3.1,
            curl: -0.1,
            hook: 0,
            wave: 0.7,
            lock: 1,
          };
          rate = 60;
        } else if (!this.low && !this.loose)
          this.along += clamp(
            clamp(this.along, 12, max(12, l.width - 12)) - this.along,
            -1100 * dt,
            1100 * dt,
          );
        const was = this.x;
        this.x = l.left + this.along;
        this.vx = (this.x - was) / max(dt, 0.001);
        this.y = l.y + this.low + dip(this.perch, clamp(this.along, 0, l.width));
        if (!this.bolt) this.follow(dt);
      }
      if (this.clock > this.until && this.mode === "ground") {
        const next = this.after;
        this.after = undefined;
        if (next) next();
        else if (calm.matches) this.do("loaf", 1e9);
        else world.decide(this);
        target = drawn();
        rate = 11;
        this.treads = false;
      } // what comes next starts now, not with one more picture of what is over
    } else if (this.mode === "air" && this.flight) {
      const f = this.flight,
        l = ledge(f.to);
      f.t += dt / f.time;
      const aim = l.left + f.along,
        before = f.t - dt / f.time;
      if (before > 0 && f.aim !== undefined && abs(aim - f.aim) > 3) {
        if (before < 0.75) f.x = (this.x - aim * before) / (1 - before);
        else
          Object.assign(f, { x: this.x, y: this.y, lift: 26 * this.size, time: 0.3, t: dt / 0.3 });
      }
      f.aim = aim; // the letter she was aiming for fell over: from here on she flies somewhere else, with a small hop if need be
      if (before < 0 && f.t >= 0) this.squashV = f.then === "big" ? 7 : 2 + min(4, f.far / 90);
      const s = clamp(f.t, 0, 1);
      const y =
          f.y +
          (l.y + (f.low ?? 0) + dip(f.to, clamp(f.along, 0, l.width)) - f.y) * s -
          4 * f.lift * s * (1 - s),
        x = f.x + (l.left + f.along - f.x) * s,
        big = f.then === "big";
      this.vx = (x - this.x) / max(dt, 0.001);
      this.vy = (y - this.y) / max(dt, 0.001);
      this.x = x;
      this.y = y;
      target = this.soar(f);
      if (f.grab === 1) this.spin = 0;
      rate = f.t < 0 ? (this.marla ? 22 : 30) : 20;
      if (this.clap > 0)
        target = {
          ...target,
          fnX: 26,
          fnY: -66,
          ffX: 29,
          ffY: -63,
          wrist: -0.5,
          pupil: 1,
          open: 1,
        };
      /* CLAP */ if (!big && !(f.grab && f.t > 0.4) && f.grab !== 1)
        lean =
          (f.t < 0
            ? -0.12
            : clamp(
                Math.atan2(this.vy, max(abs(this.vx), 230 * this.size)) * 0.6,
                -0.72,
                f.pounce ? 0.62 : 0.46,
              )) * this.cat.facing; // nose along the curve
      if (this.prize && !this.cat.carrying && s > 0.5) {
        world.toy.mode = "mouth";
        this.cat.carrying = true;
        world.slam(this, 160);
      }
      if (s >= 1 && !f.short) {
        this.land(f.to, f.along, f.then);
        this.low = f.low ?? 0;
      } else if (s >= 1) {
        // not quite
        this.mode = "ground";
        this.perch = f.to;
        this.along = f.along;
        this.flight = undefined;
        if (f.grab) {
          for (const k of heights) this.cat.pose[k] += GRAB;
          this.y -= f.low ?? 0;
          this.was.y = this.y;
          this.frame = 1;
        }
        world.bump(f.to, this.x, 0.5, 0, this); // the very same picture, measured from the edge
        const next = this.errand ?? (() => this.do("front", 1.6));
        this.errand = undefined;
        this.climbUp(next);
      }
    } else if (this.mode === "held") target = this.dangle(dt);
    else if (this.mode === "swing") target = this.vine(dt);
    else if (this.mode === "drop") {
      this.plunge(dt);
      const k = this.clock * 21,
        w = this.marla ? 4 : 7;
      target = {
        ...poses.fall,
        fnX: 27 + sin(k) * w,
        ffX: 34 - sin(k) * w,
        fnY: -5 + Math.cos(k) * w,
        ffY: -9 - Math.cos(k) * w,
        hnY: -20 + sin(k + 1) * w,
        hfY: -15 - sin(k + 1) * w,
        wide: 0.5,
      };
      rate = 18;
      if (!this.diving) lean = 0.16 * this.cat.facing;
    } // running on nothing
    else this.follow(dt);
    // On a slope she leans with it, from the feet, so both paws and the tail stay on the branch
    const on = this.mode === "ground" && this.perch && !this.sink ? this.perch : undefined,
      slope = on ? Math.atan2(dip(on, this.along + 8) - dip(on, this.along - 8), 16) : 0;
    const sitting = [
      "sit",
      "front",
      "loaf",
      "groom",
      "wash",
      "peer",
      "insist",
      "bat",
      "yawn",
      "knead",
      "tail",
      "hero",
      "push",
    ].includes(this.act)
      ? 0.45
      : 0.9; // sitting, she keeps her head level
    this.cat.tilt +=
      (clamp(slope * sitting, -0.42, 0.42) - this.cat.tilt) *
      toward(dt, on && !crooked.has(on) && !this.moving ? 5 : 14);
    this.animate(target, rate, dt, lean);
  }
  /** A stroll, a trot if it is far, or a run. Her feet decide how far she gets, so they never slide. */
  private stride(dt: number): Shape {
    const { size, marla, act } = this,
      heavy = marla ? 1 : 0,
      left = this.goal! - this.along,
      far = abs(left) / size,
      running = act === "run",
      mad = running && this.zoomies > 0,
      run = running ? 1 : act === "walk" ? clamp((far - 110) / 500, 0, 0.3) : 0,
      t = this.clock;
    const top =
        act === "strut"
          ? marla
            ? 50
            : 66
          : act === "sneak"
            ? marla
              ? 46
              : 56
            : (running ? (marla ? 290 : 380) : (marla ? 54 : 78) + run * 170) *
              (mad ? 3 : this.gait),
      grip = marla ? 640 : 1100;
    const set = mad ? 0 : running ? (marla ? 0.27 : 0.2) : marla ? 0.3 : 0.2,
      waits = t < set || this.cat.turn * this.cat.facing < (running ? -0.2 : 0.5); // mind made up, right way round, go
    const halts =
      running &&
      !mad &&
      this.keen < 0 &&
      far < (this.pace * this.pace) / (2 * grip) &&
      this.pace > 90;
    if (halts) this.brake = min(1, this.brake + dt * 9);
    else if (this.keen > 0) this.brake = 0;
    const sneaks = act === "sneak";
    if (sneaks && (this.hush -= dt) < -1.1 && abs((this.phase % 1) - 0.05) < 0.04)
      this.hush = marla ? 0.85 : 0.65;
    const frozen = sneaks && this.hush > 0,
      pulse = act === "strut" ? (marla ? 0.45 : 0.75) : sneaks ? 0.5 : marla ? 0.2 : 0.1; // step, step, step, freeze, one paw in the air
    if (this.brake) this.pace = min(this.pace, max(16, Math.sqrt(2 * grip * far)));
    else
      this.pace +=
        ((waits || frozen ? 0 : top * min(1, (running ? 0.4 : 0.3) + far / 60)) - this.pace) *
        toward(dt, frozen ? 16 : running ? (mad ? 13 : marla ? 5 : 8) : marla ? 6 : 8);
    const amp = running
        ? mix(0.5, 1, min(1, this.pace / (top * 0.8)))
        : mix(0.45, 1, min(1, this.pace / (marla ? 50 : 70))) * (sneaks ? 1.15 : 1),
      k = this.cat.build.long * size,
      step =
        sign(left) *
        min(abs(left), this.pace * (1 - pulse * cos((this.phase - 0.07) * PI * 4)) * size * dt),
      on = this.brake ? 0 : abs(step) / (strideOf(run, heavy, amp) * k);
    this.along += step;
    this.phase += on;
    if (abs(left) < 1) {
      this.goal = undefined;
      this.until = 0;
      this.came = 0.4;
      const v = this.pace2,
        hard = running ? 1.7 : 1;
      v.headX += 70 * hard;
      v.headY += 30 * hard;
      v.chestX += 30 * hard;
      if (running) {
        v.chestY += 50;
        v.hipY -= 90;
      }
    } // the rest of her has not stopped yet
    const g = gait(this.phase, run, heavy, amp);
    if (mad && this.pace > 300)
      return {
        ...g,
        blur: 1,
        sx: 1.16,
        sy: 0.9,
        headX: 40,
        headY: -50,
        tail: 3.0,
        curl: -0.1,
        hook: 0,
        wave: 0.9,
        lock: 0.9,
      }; // legs: a blur. ears: gone
    if (this.brake) {
      // heels in, behind down, and the rest of her wants to go on
      const b = min(1, this.brake * 1.6),
        tips = ease(1 - this.pace / (marla ? 130 : 190)),
        shake = sin(t * 60) * 0.8 * min(1, this.pace / 200);
      if ((this.slid -= dt) < 0 && this.pace > 70) {
        this.slid = 0.06;
        this.world.fx.puff(
          this.x + this.cat.facing * 30 * size,
          this.y,
          size * 0.6,
          this.cat.facing,
        );
      }
      return {
        hipX: mix(-20, -19, b),
        hipY: mix(-32, -22, b) + shake - tips * (marla ? 8 : 14),
        chestX: mix(17, 9, b) + tips * 10,
        chestY: -33 + shake + tips * 4,
        headX: mix(34, 25, b) + tips * 11,
        headY: -55 + tips * 5,
        pitch: -0.1 - tips * 0.12,
        fnX: 31 + shake,
        ffX: 38,
        hnX: -6,
        hfX: 2,
        arch: 5 * b,
        tail: 2.2,
        curl: 0.5,
        hook: 2,
        yaw: 0.78,
        pupil: 1,
        earL: 0.25,
        earR: 0.25,
      };
    }
    if (act === "strut" || sneaks)
      for (const y of ["fnY", "ffY", "hnY", "hfY"] as const)
        g[y] *= y[0] === "f" ? (sneaks ? 1.7 : marla ? 2.6 : 3) : 1.5;
    this.treads = !(this.reachy > 0);
    if (this.treads) this.tread(g, step ? abs(step) / k : 0, on, dt);
    if (running && (waits || this.pace < 40))
      return {
        ...g,
        hipX: -21,
        hipY: -25,
        chestX: 10,
        chestY: -24,
        headX: 27,
        headY: -42,
        arch: 7,
        tail: 2.5,
        curl: 0.3,
        hook: 2,
        yaw: 0.78,
        pupil: 1,
      }; // rolled up like a spring
    if (sneaks) {
      const s = frozen ? sin(t * 19) : 0;
      return {
        ...g,
        ...poses.sneak,
        fnX: g.fnX,
        ffX: g.ffX,
        hipX: g.hipX - 2 + s * 2.2,
        hipY: g.hipY + (frozen ? 3 : 6) - (marla ? 2 : 0),
        chestX: g.chestX - 1,
        chestY: (marla ? -24 : -21) + (g.chestY + 34.5) * 0.7 + (frozen ? 2 : 0),
        headY: frozen ? -29 : -32,
        yaw: 0.72,
        pitch: -0.06,
        lock: 0.75,
        wave: frozen ? 0.7 : 0.14,
      };
    } // eyes on whatever it is, and when she stops her behind does not
    if (act === "strut")
      return {
        ...g,
        chestY: g.chestY - 2.5,
        headX: g.headX - 3,
        headY: g.headY - 7,
        pitch: 0.2,
        tail: (marla ? 1.5 : 1.62) + sin(this.phase * PI * 2) * 0.12,
        curl: marla ? 0.4 : -0.12,
        hook: marla ? 2 : -0.7,
        wave: 0.3,
        yaw: 0.5,
        open: 0,
        happy: 1,
      }; // look what she has
    return {
      ...g,
      ...(waits
        ? { hipX: g.hipX + 2, chestX: g.chestX + 2, headX: g.headX + 3, headY: g.headY + 3 }
        : undefined),
      ...(act === "rub"
        ? { wave: 0.3, tail: 1.7 }
        : !running
          ? { tail: marla ? 1.95 : 2, wave: 0.3 }
          : { wave: 0.7, lock: mad ? 0.9 : 0 }),
    };
  }
  /** A paw on the ground stays exactly where it is until it is its turn. Mistakes are put right in the air. */
  private tread(g: ReturnType<typeof gait>, moved: number, on: number, dt: number) {
    const p = this.cat.pose,
      was = this.tread0,
      fresh = this.clock <= dt * 1.5;
    for (const [x, y, quick] of [
      ["fnX", "fnY", 17],
      ["hfX", "hfY", 14],
      ["ffX", "ffY", 12],
      ["hnX", "hnY", 10],
    ] as const) {
      const gx = g[x],
        gy = g[y],
        down = gy === 0,
        off = p[x] - (fresh ? gx : (was[x] ?? gx)),
        lost = p[x] - moved - gx,
        much = abs(lost) - 11;
      was[x] = gx;
      g[x] = down
        ? p[x] -
          moved -
          (much > 0 ? sign(lost) * much * toward(dt, quick * min(1, 0.15 + this.clock * 5)) : 0)
        : gx + off * Math.exp(-on * 14 - dt * 3);
      const lift = down ? -min(5, max(0, much) * 0.6) : gy;
      g[y] = lift + (fresh ? p[y] : p[y] - (was[y] ?? 0)) * Math.exp(-dt * 26);
      was[y] = lift;
    }
  }
  /** A jump from its first moment to its last: pushed out of the hind legs, long, gathered at the top if there is time for it, and then two paws out for the ground. */
  private soar(f: NonNullable<Resident["flight"]>): Shape {
    if (f.then === "big") {
      const k = sin(this.clock * 50) * 5,
        down = ease((f.t - 0.72) / 0.28),
        w = 1 - down;
      return {
        ...poses.big,
        fnX: 20 + 17 * w,
        fnY: (k - 17) * w,
        ffX: 28 + 18 * w,
        ffY: -(k + 24) * w,
        hnX: -27 - 17 * w,
        hnY: (k - 12) * w,
        hfX: -19 - 18 * w,
        hfY: -(k + 17) * w,
        wide: 0.7,
        jaw: 0.4,
        tail: 1.75,
      };
    } // in every direction at once
    if (f.grab === 1) {
      const k = sin(this.clock * 19);
      return {
        ...poses.hang,
        ...reachUp,
        hnY: poses.hang.hnY - GRAB + k * 5,
        hfY: poses.hang.hfY - GRAB - k * 5,
        fnY: -GRAB + (1 - ease(f.t * 1.4)) * 26,
        ffY: -GRAB + (1 - ease(f.t * 1.4 - 0.15)) * 26,
      };
    }
    if (f.t < 0) return poses.launch;
    if (f.grab && f.t > 0.45) return { ...poses.hang, ...reachUp };
    const since = f.t * f.time,
      left = f.time - since,
      top = ease((f.t - 0.36) / 0.2) * ease((f.time - 0.4) / 0.15),
      down = ease((0.2 - left) / 0.13),
      l = ledge(f.to),
      gap = clamp((l.y + (f.low ?? 0) + dip(f.to, f.along) - this.y) / this.size, 0, 13);
    const q = blend(
      blend(
        blend(poses.tucked, poses.leap, clamp(0.45 + f.far / 420, 0, 1)),
        poses.tucked,
        top * (f.pounce ? 1 : this.marla ? 0.5 : 0.75),
      ),
      poses.fall,
      down,
    );
    if (f.pounce) {
      q.fnX -= 6 * top;
      q.fnY -= 30 * top * (1 - down);
      q.ffY -= 30 * top * (1 - down);
    } // the mouse jump: up, and straight down on it with both paws
    q.fnY = mix(q.fnY, gap, down);
    q.ffY = mix(q.ffY, gap - 4, down);
    this.cat.level = f.t < 0.4 ? max(0, this.cat.level - this.tick * 9) : down;
    return q;
  }
  private plunge(dt: number) {
    const { world } = this,
      before = this.y,
      wide = document.documentElement.clientWidth;
    this.vy = min(this.vy + 2700 * dt, 2200);
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    this.vx *= 0.985;
    this.high = min(this.high, this.y);
    if (this.x < 40 || this.x > wide - 40) {
      this.vx *= -0.5;
      this.x = clamp(this.x, 40, wide - 40);
    }
    if (this.diving) {
      this.spin += dt * 9 * this.cat.facing;
      if (this.y > view.y + view.h + 140) {
        this.diving = false;
        this.mode = "away";
        this.spin = 0;
        world.retrieve(this);
      }
      return;
    } // through everything, out of sight
    if (this.vy > 0)
      for (const el of world.perches) {
        if (kindOf(el) === "cue") continue;
        const l = ledge(el),
          y = l.y + dip(el, this.x - l.left);
        if (before > y + 4 || this.y < y || this.x < l.left || this.x > l.left + l.width) continue;
        const hard = y - this.high > 330 && this.vy > 1150;
        this.y = y;
        this.land(el, this.x - l.left, "front");
        if (hard) {
          world.fx.pop(this.x, this.y - 20 * this.size, this.size * 1.3);
          this.emote("what");
        }
        return;
      }
    if (this.y > view.y + view.h - 8) this.rescue();
  }
  /** Held by the scruff: she hangs from your hand like a wet towel with opinions. */
  private dangle(dt: number): Shape {
    const { world, size, marla } = this,
      k = toward(dt, min(34, 10 + this.clock * 60)),
      x = world.pointer.x + view.x,
      y = world.pointer.y + view.y + (GRIP - 6) * size,
      was = this.x;
    this.x += (x - this.x) * k;
    this.y += (y - this.y) * k;
    const v = (this.x - was) / max(dt, 0.004),
      pull = clamp((v - this.gripV) / max(dt, 0.004), -9000, 9000);
    this.gripV = v;
    // The body is a pendulum, the legs are the next one, the tail is the last.
    this.swing += (pull / (150 * size) - this.spin * 46 - this.swing * 4.2) * dt;
    this.spin = clamp(this.spin + this.swing * dt, -1.05, 1.05);
    this.lagV += ((this.spin - this.lag) * 95 - this.lagV * 7) * dt;
    this.lag += this.lagV * dt;
    this.late += (this.lag - this.late) * toward(dt, 5);
    const hind = clamp(this.lag - this.spin, -0.8, 0.8),
      tail = clamp(this.late - this.spin, -1, 1),
      t = this.clock,
      fuss = marla ? 0 : max(0, sin(t * 0.9)) ** 3,
      kick = t * 11,
      b = sin(t * 2.1); // Marla has accepted her fate
    return {
      ...poses.held,
      hipX: -hind * 12,
      hnX: -10 - hind * 34 + sin(kick) * 5 * fuss,
      hfX: 10 - hind * 34 - sin(kick) * 5 * fuss,
      hnY: 25 - abs(hind) * 5 - max(0, sin(kick)) * 7 * fuss,
      hfY: 25 - abs(hind) * 5 - max(0, -sin(kick)) * 7 * fuss,
      fnX: -21 - hind * 9 + b,
      ffX: 21 - hind * 9 - b,
      fnY: -27 + b * 1.2 + sin(kick + 1) * 2.5 * fuss,
      ffY: -27 - b * 0.8 - sin(kick + 1) * 2.5 * fuss,
      tail: 4.68 - tail * 1.1 + (marla ? 0 : sin(t * 3.4) * 0.16),
      curl: marla ? 0 : -0.4,
      open: marla ? 0.8 : 1,
    };
  }
  /** The star is a vine and she is in a jungle. */
  private vine(dt: number): Shape {
    const star = this.world.star!,
      s = star.at(),
      u = min(1, this.clock / 0.4),
      k = ease(u);
    star.pump(dt);
    const dir = this.cat.facing,
      seat = RIDE * this.size * dir;
    this.x = mix(this.from.x, s.x - seat, u);
    this.y = mix(this.from.y, s.y, u) - 4 * 34 * this.size * u * (1 - u);
    this.spin = star.angle * k;
    const a = star.angle;
    if (u < 1)
      return {
        ...blend(poses.launch, poses.swing, ease((u - 0.35) / 0.5)),
        fnX: 34 - 12 * k,
        fnY: -72 + 22 * k,
        ffX: 37 - 15 * k,
        ffY: -66 + 28 * k,
      }; // paws first, then the rest of her
    if (
      this.clock > 3.2 &&
      abs(a) > 0.3 &&
      abs(a) < 0.62 &&
      star.speed > 1 &&
      star.heading === -sign(a)
    ) {
      // at the end of the upswing, with everything she has
      const d = -sign(a),
        on = this.world.perches
          .filter((el) => kindOf(el) !== "cue" && ledge(el).width > 120 && inView(el))
          .sort((p, q) => abs(level(p) - this.y - 80) - abs(level(q) - this.y - 80))[0];
      star.hit(d * 2.5);
      this.mode = "air";
      this.face(d);
      if (on) {
        const l = ledge(on),
          o = this.other,
          gap = 170 * this.size;
        let x = this.x + d * 210 * this.size;
        if (abs(o.y - level(on)) < 90 * this.size && abs(o.x - x) < gap) x = o.x - d * gap;
        this.leap(on, "hero", clamp(x - l.left, 50, l.width - 50), true, true, 1.35);
        this.squashV = 2;
      } else this.rescue();
      return poses.leap;
    }
    const lean = clamp(-a * dir, -0.7, 0.7) * 5,
      low = 1 - min(1, abs(a) / 0.45),
      sag = 5 * low;
    return {
      ...poses.swing,
      hipX: -13 - lean - sag,
      hipY: -25 + sag,
      chestX: -3 - lean * 0.5 - sag * 0.8,
      chestY: -47 + sag * 1.2,
      headX: -7 - lean * 0.6 - sag * 0.5,
      headY: -74 + sag * 1.3,
      tail: 3.5 - a * dir * 0.8,
      jaw: abs(a) > 0.4 ? 0.8 : 0,
    }; // weeeee
  }
  private land(el: HTMLElement, along: number, then?: Act) {
    const force = clamp(abs(this.vy) / 600, 0.4, 3.2) + (this.zoomies > 0 ? 0.8 : 0),
      d = sign(this.vx);
    this.mode = "ground";
    this.perch = el;
    this.along = along;
    this.flight = undefined;
    this.landed = 0;
    this.hit = clamp(abs(this.vy) / (700 * this.size), 0.45, 1.5) * (this.marla ? 1.15 : 0.9);
    this.squashV = -clamp(abs(this.vy) / 90, 3, 10) * (this.marla ? 1.1 : 0.9);
    this.vx = this.vy = 0;
    this.remember(el);
    this.world.bump(el, this.x, force, d, this);
    const next = this.errand,
      far = this.reachOf;
    this.errand = undefined;
    if (this.prize) {
      this.prize = false;
      return this.do("hero", 1.9, () => this.world.putDown(() => this.do("front", 3)));
    }
    if (then === "hero" || (!this.marla && !next && far > 300 && random() < 0.35))
      return this.pose();
    if (then === "brawl") return this.world.fight(this);
    if (then === "big")
      return this.do("big", 3.6, () =>
        this.do("shake", 0.9, () => this.do("sit", 1.8, () => this.do("groom", 4))),
      ); // nothing happened. nobody saw that.
    this.do(
      "crouch",
      this.marla ? 0.32 : 0.22,
      next ??
        (this.marla && this.hit > 1 && random() < 0.5
          ? () => this.do("shake", 0.75, () => this.do(then ?? "front", between(1.4, 3)))
          : undefined) ??
        (() => (then ? this.do(then, between(1.4, 3)) : this.world.decide(this))),
    );
  }
  /** Landed. Did you see that? */
  private pose() {
    this.squashV = -7;
    this.do("hero", 1.5, () => {
      this.smirk = 2.4;
      this.do("front", 2.2);
    });
  }
  /** Keep up with the reader: be on the next ledge before they are, or climb up where they stopped. */
  private follow(dt: number) {
    if (this.fetching) return;
    if (this.visible) {
      this.gone = 0;
      return;
    }
    this.gone += dt;
    if (this.gone < (this.marla ? 0.25 : 0.4)) return;
    const { world } = this,
      { toy } = world;
    if (calm.matches) {
      const to = world.choose(this, this.other.perch);
      if (to) {
        this.place(to);
        this.along = ledge(to).width * (this.marla ? 0.4 : 0.68);
        this.do("loaf", 1e9);
      }
      return;
    }
    const bring = () => {
      if (
        this.marla &&
        !this.cat.carrying &&
        toy.reachable &&
        !toy.visible &&
        (toy.mode === "away" || random() < 0.35)
      ) {
        toy.mode = "mouth";
        this.cat.carrying = true;
      }
    }; // she went back for him
    if (world.scrolled < 1.3) {
      const s = this.y - view.y;
      if (
        this.mode !== "away" &&
        (world.heading > 0 ? s > view.h && s < view.h * 2.1 : s < 0 && s > -view.h * 1.1)
      )
        return; // already waiting there
      const to = world.ahead(this);
      if (to) {
        bring();
        if (
          world.heading > 0 &&
          !this.cat.carrying &&
          ["project", "text"].includes(kindOf(to)) &&
          ledge(to).width > 160 * this.size &&
          random() < 0.3
        )
          this.cling(to);
        else {
          this.place(to);
          world.settle(this);
        }
      }
      return;
    }
    if (this.gone < (this.marla ? 1 : 1.8)) return;
    const seen = world.appeared;
    if (performance.now() - seen.at < between(900, 1600)) return; // never both at once
    const to = world.choose(this);
    if (!to) return;
    bring();
    this.gone = 0;
    const tree = world.tree(),
      l = ledge(to);
    const can = {
      peek:
        !!tree &&
        kindOf(to) === "ground" &&
        abs(level(to) - tree.y) < 80 &&
        tree.x > l.left + 200 &&
        tree.x < l.left + l.width - 200 &&
        abs(this.other.x - tree.x) > 230 * this.size,
      climb: ["project", "text"].includes(kindOf(to)) && l.width > 160 * this.size,
      emerge: kindOf(to) !== "text" || l.width <= 160 * this.size,
    }; // letters have gaps: nobody can hide behind them
    const ways = (Object.keys(can) as (keyof typeof can)[]).filter(
        (k) => can[k] && k !== seen.kind,
      ),
      way = ways[Math.floor(random() * ways.length)] ?? "emerge";
    world.appeared = { at: performance.now(), kind: way }; // and not the same way twice
    if (way === "peek") this.peek(to, this.other.x > tree!.x ? -1 : 1);
    else if (way === "climb") this.scramble(to);
    else this.emerge(to);
  }

  /** What she is aiming at. She made up her mind when she drew back. */
  private aim = { x: 30, y: -40 };
  /** One paw, from where it waits to what it wants: out over the top, home underneath. Her shoulder goes first, her head last and out of the way, and whatever her arm is too short for she has to lean. */
  private strike(
    q: Pose,
    near: boolean,
    hx: number,
    hy: number,
    tx: number,
    ty: number,
    f: (t: number) => number,
    high = 7,
  ) {
    const t = this.clock,
      r = f(t),
      k = clamp(r, 0, 1),
      x = tx - q.chestX,
      y = ty - q.chestY + this.cat.build.rise,
      l = hypot(x, y) || 1,
      dx = tx - (x / l) * 6 - hx,
      dy = ty - (y / l) * 6 - hy,
      arc = (4 * k * (1 - k) * (f(t + 0.02) > r ? high : high * -0.6)) / (hypot(dx, dy) || 1);
    q[near ? "fnX" : "ffX"] = hx + dx * r + dy * arc;
    q[near ? "fnY" : "ffY"] = hy + dy * r - dx * arc;
    const lean = (max(0, l - (y > 0 ? 47 : 40)) + 3) / l,
      a = f(t + 0.06) * lean,
      b = f(t - 0.02) * lean;
    q.headX += x * b * clamp((ty - q.headY) / 18 + 0.3, -1, 1);
    q.headY += y * b * 0.6;
    q.chestX += x * a;
    q.chestY += y * a * (y > 0 ? 0.2 : 0.8);
    q.hipX += x * a * 0.3;
    return atan2(y, x);
  }

  private punch = 0;
  private starX = 0;
  /** Boxing a star is waiting for it. When it is about to come by she makes up her mind, and after a while she hits out anyway. Returns the moment of the next punch. */
  private await(lead: number, pause: number, force: number) {
    const t = this.clock,
      { star } = this.world,
      s = star?.at(),
      d = this.cat.facing,
      x = s ? ((s.x - this.x) * d) / this.size : 30,
      y = s ? (s.y - this.y) / this.size : -96,
      soon = x + ((x - this.starX) / max(this.tick, 0.004)) * lead;
    this.starX = x;
    if (!this.pulls) this.punch = 0;
    const aim = this.aim;
    if (t > this.punch + pause && ((soon > 16 && soon < 50) || t > this.punch + pause + 0.9)) {
      this.punch = t + lead;
      this.pulls = Math.floor(this.pulls) + 1;
      this.aim = { x: clamp(soon, 20, 46), y: clamp(y, -122, -72) };
    } else if (this.pulls % 1 === 0 && this.pulls && t >= this.punch) {
      this.pulls += 0.5;
      if (hypot(x - aim.x, y - aim.y) < 24) star?.hit(force * d);
    }
    return this.punch;
  }

  /** The moving part of each act, laid over its pose. */
  private perform(q: Pose) {
    const t = this.clock,
      dir = this.cat.facing,
      { size, world } = this;
    switch (this.act) {
      case "loaf":
        if (this.other.act !== "wash")
          q.neat = this.variant > 0.78 ? 1 : this.variant > 0.45 ? 0.5 : 0;
        if (this.variant > 0.78 && t > 0.7) q.stow = 1;
        break; // they are not all ten out of ten
      case "insist": {
        // you. the button. you. the button. tap tap. well?
        const s = t % 6.4,
          on = (a: number, b: number, q = 0.13) => ease((s - a) / q) * (1 - ease((s - b) / q)),
          look = min(1, on(0.7, 1.3) + on(2.15, 2.65) + on(4.15, 4.5)),
          lift = on(1.6, 5.2, 0.3),
          out = on(1.95, 5.05, 0.16),
          jab = [2.4, 2.75, 3.5, 3.82].reduce((v, a) => v + stroke(s, a, 0.04, 0.16), 0),
          aim = clamp(world.slant(this), -0.45, 0.5),
          stare = on(2.95, 4.1),
          done = ease((s - 5.3) / 0.35);
        q.fnX = 8 + lift * 10 + out * (18 + jab * 5);
        q.fnY =
          lift < 0.04
            ? 0
            : -lift * 24 -
              out * 16 * (1 - max(0, jab)) +
              out * (sin(aim) * 26 - 9 * max(0, jab)) +
              min(0, jab) * 14;
        q.wrist = 1.1 * (1 - out) + out * (aim - 0.35 + jab * 0.6);
        q.chestX += out * 3 - lift * 1.5 + jab * 1.6;
        q.hipX -= lift;
        q.headX += out * 1.5 - jab * 0.8 + stare * 2.5;
        q.headY += stare * 1.5;
        q.yaw = (look * 0.95 - 0.05) * dir;
        q.gazeX = look * 0.9 * dir;
        q.gazeY = 0;
        q.sly = 0.5 + min(1, t / 7) * 0.14 + stare * 0.12 - look * 0.28;
        q.roll = (stare * -0.1 + done * 0.16) * dir;
        q.pitch = -0.04 + stare * 0.1 + done * 0.06;
        q.tail += (s < 1.6 || done ? max(0, sin(s * 9)) : 0) * 0.3;
        q.wave = 0.05;
        break;
      }
      case "bat": {
        // one, two, three, and then the paw stays up there and thinks about it
        const s = t % 1.75,
          round = Math.floor(t / 1.75),
          hits = [0.36, 0.64, 0.98, 1.22]
            .slice(0, 1 + Math.floor(this.dice(round) * 3.4))
            .map((h, i) => h + this.dice(round * 5 + i) * 0.08),
          j = (v: number) => hits.reduce((sum, a) => sum + stroke(v - t + s, a, 0.05, 0.2), 0),
          up = ease(s / 0.2) * (1 - ease((s - 1.45) / 0.3) * 0.6),
          m = world.prey(this),
          n = hits.filter((a) => s > a).length + round * 4;
        if (j(t) < 0.05) this.aim = { x: clamp(m.x, 24, 52), y: clamp(m.y, -84, -8) };
        const { x: dx, y: dy } = this.aim,
          a = this.strike(
            q,
            true,
            mix(9, 23, up),
            mix(0, clamp(dy + 6, -44, -26), up),
            dx,
            dy,
            j,
            4 + (n % 3) * 3,
          );
        q.fore = 1;
        q.wrist = mix(mix(0.3, 1, up), a + 0.25, clamp(j(t), 0, 1));
        q.chestX -= up * 1.5;
        q.hipX -= up * 1.5;
        q.lock = 0.5;
        q.yaw = 0.62 * dir;
        q.gazeX = 0.7 * dir;
        q.gazeY = clamp((-64 - dy) * -0.02, -1, 1);
        q.pitch = clamp((-60 - dy) * 0.012, -0.5, 0.35);
        q.wave = 0.5;
        if (n !== this.pulls) {
          this.pulls = n;
          world.swat(this, this.x + dx * dir * size, this.y + dy * size);
        }
        break;
      }
      case "nudge": {
        // the letter. you. the letter. you. it goes a little. you. it goes a little more.
        const q0 = world.teeter;
        if (q0?.c !== this) break;
        const { hold, you } = shove(t),
          at = world.corner(q0);
        this.strike(
          q,
          true,
          9,
          0,
          clamp(at.x + 4, 18, 55),
          min(1, at.y + 8),
          (v) => shove(v).hold - 0.16 * sin(clamp((v - 0.95) / 0.35, 0, 1) * PI),
          15,
        );
        q.fnY = min(q.fnY, -0.1);
        q.wrist = mix(1, 0.15, hold);
        if (you > 0.1 && you < 0.5 && this.shut < -0.5) this.shut = 0.13;
        q.headX += hold * 2 - you * 3;
        q.hipX -= hold;
        q.yaw = mix(0.72, 0.05, you) * dir;
        q.gazeX = mix(0.8, 0, you) * dir;
        q.gazeY = mix(-0.5, 0.1, you);
        q.pitch = mix(-0.22, 0.02, you);
        q.sly = you * 0.4;
        q.pupil = mix(0.95, 0.82, you);
        q.wave = 0.34;
        break;
      }
      case "patter": {
        // one, two, one, two. he never gets away from between them, and he feels every single one
        const P = 0.6,
          jab = (late: number) => (v: number) => stroke((v + late) % P, 0.3, 0.05, 0.2),
          near = jab(0),
          far = jab(P / 2),
          a = clamp(near(t), 0, 1),
          b = clamp(far(t), 0, 1),
          n = Math.floor(t / (P / 2)),
          u = t / (P / 2) - n,
          go = 1 - (1 - u) ** 3,
          out = n === 0 ? 0 : n % 2 ? go : 1 - go,
          hop = n ? sin(min(1, u * 1.6) * PI) : 0;
        this.grasp = "under";
        q.fore = 2;
        q.pX = mix(37, 44 + this.dice(n - (n % 2)) * 5, out);
        q.pY = -9 - hop * (3 + this.dice(n) * 4);
        q.pA = out * 0.9 - 0.3 + hop * 0.35;
        q.headX += 7;
        q.headY += 8;
        q.chestX += 3;
        q.chestY += 2;
        this.strike(q, true, 20, -29, q.pX - 2, -13, near, 5);
        this.strike(q, false, 31, -32, q.pX + 8, -14, far, 5);
        q.wrist = mix(1, 0.55, max(a, b));
        q.hipX += (b - a) * 2;
        q.hipY += max(a, b) * 1.6;
        q.roll = (b - a) * 0.08 * dir;
        q.pitch = -0.34;
        q.yaw = 0.66 * dir;
        q.gazeX = mix(0.2, 0.9, out) * dir;
        q.gazeY = -0.8;
        q.lock = 0.35;
        q.wave = 0.5;
        break;
      }
      case "brood": {
        // nothing to see here. is anything moving? nothing is moving
        const c = t % 2.9,
          b = ease((c - 1.7) / 0.28) * (1 - ease((c - 2.35) / 0.35)),
          look = Math.floor(this.dice(this.turn(t, 1.4)) * 3.99);
        this.grasp = "under";
        q.pX = 25 + b * 3;
        q.pY = -6;
        q.pA = 0.12 + sin((c - 1.7) * 9) * 0.16 * b;
        /* he tries to get out, once, and she sits down a little harder */ q.hipY -= 2.5 + b * 1.5;
        q.chestY -= 2.5 + b * 2;
        q.headY -= 3 + b * 2.5;
        q.neat = 1;
        q.yaw = [0.15, 0.7, 0, -0.65][look] * dir;
        q.gazeX = [0, 1, 0, -1][look] * dir;
        q.gazeY = b > 0.5 ? -0.9 : 0.15;
        q.open = 1;
        q.pupil = mix(0.75, 1, b);
        break;
      }
      case "lift": {
        // everybody look
        const k = ease((t - 0.2) / 0.5) * (1 - ease((t - this.until + 0.45) / 0.4)),
          shake = sin(t * 27) * 0.5 * ease((t - 0.8) / 0.3) * k;
        this.grasp = "front";
        q.pX = shake;
        q.pY = mix(-25, -108, k);
        q.pA = shake * 0.04;
        const wide = sin(k * PI) * 13;
        q.fnX = mix(-11, -23, k) - wide + shake;
        q.ffX = mix(11, 23, k) + wide + shake;
        q.fnY = q.ffY = mix(-22, -98, k);
        q.bow = k * 1.1;
        q.wrist = 0.15;
        q.fore = k > 0.08 ? 2 : 1;
        q.chestY -= k * 7;
        q.pitch = k * 0.3;
        q.awe = k * 0.8;
        q.pupil = mix(q.pupil, 1.02, k);
        q.jaw = t > 0.6 && t < 1.7 ? 0.35 : 0;
        q.gazeY = k;
        q.headY += (1 - k) * 3;
        q.open = t < this.until - 0.7 ? 1 : 0;
        q.happy = 1 - q.open;
        break;
      }
      case "kick": {
        // got him. the front two hold him under her chin, the back two do the rest. that is love
        const n = Math.floor(max(0, t - 0.8) / 2.2),
          c = max(0, t - 0.8) % 2.2,
          last = 1.15 + this.dice(n) * 0.45,
          beat = 3.3 + this.dice(n + 20) * 1,
          go = ease((c - 0.45) / 0.08) * (1 - ease((c - last) / 0.15)),
          cock = ease((c - 0.2) / 0.2) * (1 - go) * (c < 1 ? 1 : 0),
          bite = ease((c - 1.65) / 0.15) * (1 - ease((c - 2.05) / 0.15)),
          leg = (late: number) => {
            const w = (c * beat + late) % 1;
            return go * (w < 0.35 ? ease(w / 0.35) : 1 - ease((w - 0.35) / 0.65));
          },
          a = leg(0),
          b = leg(0.5),
          sway = sin(t * 2.3);
        this.grasp = "front";
        q.pX = -34 - (a + b) * 1.5 + bite * 2;
        q.pY = -27 - (a - b) * 1.2 - bite * 3;
        q.pA = -1.35 - (a - b) * 0.1 + sway * 0.05;
        q.fnX = -26 + bite * 2;
        q.fnY = -46 - bite * 2;
        q.ffX = -39 + bite * 2;
        q.ffY = -45 - bite * 2;
        q.bow = 0.1;
        q.wrist = 0;
        q.hnX = -23 - a * 4 + cock * 3;
        q.hnY = -3 - a * 15 + cock * 6;
        q.hfX = -33 - b * 5 + cock * 4;
        q.hfY = -1 - b * 15 + cock * 6;
        q.hipY += (a + b) * 1.5 - cock * 2;
        q.lie = 1 + sway * 0.02 + (a - b) * 0.01;
        q.headX -= bite * 4;
        q.headY += bite * 3;
        q.roll -= bite * 0.2 * dir;
        q.gazeX = -0.6 * dir;
        q.gazeY = 0.6;
        q.open = bite > 0.5 ? 0 : 1;
        q.happy = 1 - q.open;
        q.lock = go * 0.45;
        q.wave = 0.4;
        break;
      }
      case "rev": {
        // lean back. the legs start, slowly, then faster than legs can go. the rest of her has not left yet
        const w = min(1, t / 0.5),
          fast = w > 0.8;
        this.phase += this.tick * mix(1.2, 5.5, w * w);
        const g = gait(this.phase, mix(0.5, 1, w));
        for (const k of ["fnX", "fnY", "ffX", "ffY", "hnX", "hnY", "hfX", "hfY"] as const)
          q[k] = g[k]!;
        q.blur = fast ? 1 : 0;
        q.hipX = mix(-20, -27, w);
        q.chestX = mix(17, 12, w);
        q.hipY = mix(-33, -27, w) + (fast ? sin(t * 70) * 1.1 : 0);
        q.chestY = mix(-35, -30, w) + (fast ? sin(t * 63) * 1.1 : 0);
        q.headX = mix(30, 27, w);
        q.headY = mix(-58, -49, w);
        q.pupil = 1;
        q.lock = w;
        q.earL = q.earR = w * 0.6;
        q.yaw = 0.78 * dir;
        q.tail = 2.6;
        q.curl = -0.2;
        q.wave = 0.7;
        q.sx = 1 + w * 0.05;
        q.sy = 1 - w * 0.05;
        const n = Math.floor(t / 0.09);
        if (fast && n !== this.pulls) {
          this.pulls = n;
          world.fx.puff(this.x - dir * 34 * size, this.y, size * 0.6, -dir);
        }
        break;
      }
      case "cupped": {
        // got it, under both paws, flat on the ground. let us have a little look
        const look = ease((t - 0.75) / 0.25) * (1 - ease((t - 1.25) / 0.15)),
          open = ease((t - 1.75) / 0.14),
          press = 1 - ease(t / 0.16);
        q.hipY -= 3 + press * 3;
        q.fnX = 35 - open * 12;
        q.fnY = -look * 6 - open * 15;
        q.ffX = 40 + open * 3;
        q.ffY = -look * 2;
        q.wrist = 0.5;
        q.chestX += 3;
        q.headX += 5 + look * 2 - open * 9;
        q.headY += 4 + look * 7 - open * 14;
        q.pitch = mix(-0.42 - look * 0.12, 0.3, open);
        q.roll = look * 0.22 * dir;
        q.yaw = mix(0.6, 0.35, open) * dir;
        q.gazeX = 0.5 * dir;
        q.gazeY = open > 0.5 ? 1 : -1;
        q.open = 1;
        q.awe = look * 0.6 + open * 0.8;
        q.hipX += sin(t * 20) * 1.5 * (1 - open);
        q.wave = 0.5;
        break;
      }
      case "chomp": {
        // it is in there. it is not happy. left, right, left. GULP
        const beat = min(6, Math.floor(t / 0.27)),
          side = [1, -1, 0.8, -1, 0.2, 1, 0][beat],
          rattle = t < 1.75,
          g = ease((t - 1.95) / 0.42);
        if (beat !== this.pulls && rattle) {
          this.pulls = beat;
          world.fx.bzz(this.x + side * 40 * size, this.y - 66 * size, size * 0.8, "bz");
        }
        if (t > 1.95 && this.pulls < 50) {
          this.pulls = 50;
          this.squashV = -5;
          world.fx.bzz(this.x + dir * 34 * size, this.y - 82 * size, size, "gulp");
        }
        q.cheek = rattle ? 1 : 0;
        q.side = side;
        q.lump = t > 1.95 && t < 2.45 ? 1 : 0;
        q.down = g;
        q.open = 1;
        q.pupil = 0.5;
        q.wide = rattle ? 0.3 : 0;
        if (rattle) {
          q.fan = -0.8;
          q.headX += side * dir * 5 + sin(t * 90) * 0.8;
          q.roll = side * 0.16;
          q.gazeX = side;
          q.gazeY = -0.5;
          q[side > 0 ? "swR" : "swL"] = 0.8;
        } else if (t < 2.45) {
          q.pitch = 0.4 - g * 0.7;
          q.headY += -6 + g * 10;
          q.open = 0;
          q.happy = 0;
          q.earL = q.earR = 0.4;
        } else {
          q.happy = 1;
          q.open = 0;
          if (t < 3 && this.lips < -0.5) this.lips = 0.7;
          q.roll = -0.07 * dir;
        }
        break; // delicious
      }
      case "buzzed": {
        // ...hello? somebody is ringing
        const on = ringing(t);
        q.hum = on ? 1 : 0;
        q.lump = 0;
        q.open = 1;
        if (on) {
          q.hipX += sin(t * 131) * 1.6;
          q.chestX += sin(t * 117) * 1.4;
          q.headX += sin(t * 103) * 1.5;
          q.chestY += sin(t * 97);
          q.headY += 3 + sin(t * 121) * 1.2;
          q.pitch = 0.45;
          q.gazeY = -1;
          q.pupil = 0.4;
          q.wide = 0.45;
          q.tail += sin(t * 60) * 0.1;
          q.fnX += sin(t * 88) * 1.2;
          q.ffX -= sin(t * 79) * 1.2;
        } else {
          q.pitch = 0;
          q.gazeX = t < 1.5 ? 0 : sign(sin(t * 4)) * 0.9;
          q.gazeY = 0;
          q.pupil = 0.85;
          q.swR = 0.5;
        }
        break; // that was not me
      }
      case "spin": {
        // something moved back there. she looks. she snaps at it. it is always just ahead of her. and then the world goes round without her
        const go = 0.52,
          end = this.until - 0.46,
          laps = max(2, Math.round((end - go) * 1.6)) * PI * 2,
          u = clamp((t - go) / (end - go), 0, 1),
          w = t - end,
          sees = ease((t - 0.06) / 0.1),
          jump = ease((t - go + 0.16) / 0.14),
          v0 = (laps * 1.7) / (end - go),
          over = w > 0 ? (v0 / 8.5) * sin(w * 8.5) * Math.exp(-w * 6) : 0;
        const turned = laps * u ** 1.7 + over,
          n = Math.floor(turned / PI),
          k = turned * 2.5,
          bend = jump * (1 - ease(w / 0.32)),
          runs = jump * (1 - ease(w / 0.2)),
          loose = ease(w / 0.2); // faster and faster, too far, and back again
        this.phi = dir > 0 ? 0 : PI;
        this.cat.whirl = bend > 0.01 ? { bend, phi: turned } : undefined;
        const sway = (o: number) => loose * sin(t * 11 + o);
        q.hipY = mix(-31, -29, jump) + loose * 4;
        q.hipX += sway(0) * 3;
        q.chestX = 14 - jump + sway(1) * 3.5;
        q.chestY = -29 + jump * 2 + loose * 2;
        q.headX = mix(24, 30, jump) + sway(1.8) * 5;
        q.headY = mix(-54, -40, jump) + sin(k) * 2 * runs - loose * 6;
        patter(q, k, 9 * runs, 8 * runs);
        q.fnX += 4 + loose * 8;
        q.ffX += loose * 5;
        q.hnX -= loose * 5;
        q.tail = mix(2.3, 2.9, loose);
        q.curl = 0.5;
        q.hook = 3.6;
        q.wave = 0.2;
        q.twitch = 1.3 * (1 - jump);
        q.yaw = mix(mix(0.3, -0.95, sees), 0.5, loose) * dir;
        q.pitch = mix(-0.3 * sees, -0.1, jump);
        q.gazeX = -0.8 * dir * (1 - jump);
        q.gazeY = -0.5;
        q.pupil = mix(1, 0.4, loose);
        q.open = 1;
        q.lock = 0.35 * (1 - loose);
        q.roll = sway(2) * 0.22;
        q.jaw = max(0, 1 - abs(t - go + 0.02) / 0.1) + max(0, sin(k * 0.8 + 1) - 0.6) * 1.6 * runs; // snap
        if (n !== this.pulls && u > 0) {
          this.pulls = n;
          if (n % 2 || w > 0) world.fx.puff(this.x, this.y, size * 0.7);
        }
        if (w > 0 && this.dizzy < 1) {
          this.glide = dir * 190 * size;
          this.squashV -= 4;
          this.dizzy = 2.6;
          world.fx.daze(this.x, this.y - 92 * size, size);
        }
        break;
      }
      case "circle": {
        // round once, round twice, and then it is the right place. nobody knows why it was not before
        const k = this.goRound(t, 0.72, 0.8) * 3;
        q.hipY = -29;
        q.chestY = -30;
        q.headX = 28;
        q.headY = -42;
        q.pitch = -0.36;
        q.yaw = 0.72 * dir;
        q.gazeY = -0.8;
        q.open = 0.8;
        patter(q, k, 5, 5);
        q.tail = 2.7;
        break;
      }
      case "laser": {
        // feet apart, ears back, and her eyes are not eyes any more
        const z = world.zap,
          k = z?.c === this ? z.glare : 0,
          firing = !!z?.firing && z.c === this;
        q.glare = k;
        q.open = 1;
        q.lock = 0.5 * k;
        q.earL = q.earR = 0.8 * k;
        q.puff = firing ? 0.9 : 0.35 * k;
        q.hipY += 3 * k;
        q.chestY += 4 * k;
        q.fnX += 6;
        q.ffX += 3;
        q.hnX -= 6;
        q.tail = 1.8;
        q.curl = 0.15;
        q.hook = 1;
        q.wave = 0.05;
        q.hipX += firing ? sin(t * 70) * 1.4 - 3 : sin(t * 45) * k * 0.9;
        q.chestX += firing ? sin(t * 63) * 1.1 - 3 : 0;
        q.headX -= firing ? 3 : 0;
        break;
      }
      case "rear": {
        // left, right, left. from the shoulder, with the hips behind it. the star always comes back
        const at = this.await(0.2, 0.3, 1.7),
          up = ease(t / 0.35),
          jab = (mine: boolean) => (v: number) =>
            (Math.floor(this.pulls) % 2 === 1) === mine ? stroke(v, at, 0.07, 0.26) : 0,
          a = jab(true)(t),
          b = jab(false)(t),
          lean = a - b;
        const tx = this.aim.x - 5,
          ty = this.aim.y + 9,
          hy = mix(-40, -60, up) + sin(t * 9) * 1.5,
          c = this.strike(q, true, 21, hy, tx, ty, jab(true), 6);
        this.strike(q, false, 27, hy + 5 - sin(t * 9) * 3, tx + 3, ty + 2, jab(false), 6);
        q.wrist = mix(0.5, c + 0.2, clamp(max(a, b), 0, 1));
        q.fore = 1;
        q.hipX -= lean * 1.8;
        q.headX += lean * 2.2;
        q.roll = lean * 0.07;
        q.hnX -= lean;
        q.lock = 0.4;
        q.wave = 0.5;
        q.yaw = 0.6 * dir;
        q.gazeX = 0.4 * dir;
        q.gazeY = 0.9;
        break;
      }
      case "dab": {
        // the same star, on a slow day. one paw. tap. ... tap
        const at = this.await(0.3, 0.75, 0.75),
          up = ease(t / 0.6) * (1 - ease((t - this.until + 0.5) / 0.5)),
          tap = (v: number) => stroke(v, at, 0.12, 0.42) * up;
        q.chestY -= 5 * up;
        q.headY -= 3 * up;
        q.headX -= 4 * up;
        const a = this.strike(
          q,
          true,
          mix(8, 25, up),
          -36 * up,
          this.aim.x - 2,
          this.aim.y + 11,
          tap,
          5,
        );
        q.wrist = mix(0.4, mix(1, a + 0.2, clamp(tap(t), 0, 1)), up);
        q.fore = up > 0.2 ? 1 : 0;
        q.pitch = 0.3 * up;
        q.yaw = 0.5 * dir;
        q.gazeX = 0.4 * dir;
        q.gazeY = up;
        q.open = 0.72;
        q.pupil = 0.8;
        q.wave = 0.2;
        break;
      }
      case "hero": {
        const up = ease((t - 0.45) / 0.3);
        q.headY += (1 - up) * 13;
        q.headX -= (1 - up) * 2;
        q.pitch = -0.4 + up * 0.5;
        q.yaw = (0.6 - up * 0.45) * dir;
        q.wink = up * 0.64;
        q.hipY += (1 - up) * 3;
        q.tail = mix(2.75, 2.2, up);
        q.curl = 0.75;
        q.hook = 3.4;
        q.wave = 0.2;
        break;
      } // head down. wait for it. head up.
      case "swing":
        q.yaw = 0.5 * dir;
        q.gazeX = 0.3 * dir;
        break;
      case "peer": {
        const n = this.turn(t, this.marla ? 1.25 : 0.95),
          to =
            [0.6, 1, 0, 0.45, 0.8, 0.2][
              (n * (this.luck < 0.5 ? 1 : 5) + Math.floor(this.luck * 12)) % 6
            ] +
            (this.dice(n + 40) - 0.5) * 0.2;
        q.headX += to * 10 - 5;
        q.headY += abs(to - 0.5) * 3;
        q.yaw = (0.12 + to * 0.62) * dir;
        q.pitch = -0.52;
        q.gazeX = (to - 0.5) * dir;
        q.gazeY = -0.8;
        q.roll = (t > 1.5 ? 0.17 * ease((t - 1.5) / 0.4) : 0) * dir;
        q.wave = 0.26;
        break;
      } // there. no, there. or under there
      case "flop":
      case "nap": {
        // down on one elbow, over the shoulder, and then there is a lot of cat on the floor
        const nap = this.act === "nap",
          from = 1.5 + this.dice(1) * 0.9,
          w = nap
            ? 0
            : ease((t - from) / 0.5) * (1 - ease((t - from - 1.7 - this.dice(2) * 1.1) / 0.7)),
          k = sin((t - from) * (3.1 + this.dice(3))) * w,
          slow = sin(t * 1.3) * (nap ? 0.5 : 1);
        q.lie += k * 0.05;
        q.hipX += k * 2;
        q.chestX -= k * 2.5;
        q.headX += k * 4;
        q.roll -= k * 0.22 * dir;
        q.fnX += slow * 1.2 - w * (9 + k * 8);
        q.fnY += w * 8;
        q.ffX -= slow + max(0, k) * 10;
        q.ffY += w * 7;
        q.ffY -= max(0, k) * 5;
        q.hnX += slow * 1.2 - w - max(0, -k) * 2.5;
        q.hnY -= w * (2 + k * 3);
        q.hfX -= max(0, k) * 3;
        q.hfY -= w * (1 - k * 3);
        q.wave = 0.3;
        if (nap) {
          q.happy = q.open = 0;
          if (t % 5 > 3.4 && t % 5 < 3.9) {
            q.fnX -= sin(t * 40) * 2;
            q.earL = 0.4;
          }
        } else if (t > 4.7 && t < 6.6) {
          q.open = 1;
          q.happy = 0;
          q.pupil = 1;
          q.tongue = 0.45;
        }
        break;
      }
      case "emerge": {
        // who is there. nobody. nnngh. one leg over the edge, then the other one
        const deep = this.sink * 108,
          pull = track(t, 1.1, 0, 1.3, 1, 1.62, 1, 1.86, 0),
          over = track(t, 1.3, 0, 1.5, 1, 1.9, 1, 2.1, 0),
          leg = ease((t - 1.44) / 0.12),
          leg2 = ease((t - 1.72) / 0.12),
          home = ease((t - 1.84) / 0.12),
          shake = sin(t * 44) * pull * (t > 1.46 ? 0.9 : 0);
        q.open = pull > 0.5 ? 0 : 1;
        q.happy = 1 - q.open;
        q.pupil = 1;
        q.yaw = t < 1.1 ? sin(clamp((t - 0.4) / 0.7, 0, 1) * PI * 2) * 0.5 : 0;
        q.gazeX = q.yaw * 1.6;
        q.earL = q.earR = -0.08 + pull * 0.5;
        q.roll = (track(t, 0.4, 0, 0.6, 0.1, 0.9, -0.1, 1.1, 0) + (leg - leg2) * 0.14) * dir;
        q.fnX = mix(-19, -7, home);
        q.ffX = mix(19, 7, home);
        q.fnY = q.ffY = -deep;
        q.bow = over;
        q.hipY += over * 4;
        q.hipX = shake - (leg - leg2) * 4;
        q.chestY += over * 9;
        q.chestX = shake * 0.7;
        q.headY += over * 15 + shake * 0.5;
        q.headX = shake;
        q.over = deep > 2 && t > 1.3 ? 0.6 : 0;
        q.hnX = mix(-14, mix(-27, -15.5, home), leg);
        q.hnY = mix(8, -deep, leg) - sin(leg * PI) * 9;
        q.hfX = mix(14, mix(27, 15.5, home), leg2);
        q.hfY = mix(8, -deep, leg2) - sin(leg2 * PI) * 9;
        if (t > 1.9) q.hnY = q.hfY = 0;
        q.tail = 2.4;
        break;
      }
      case "peek": {
        // one eye. gone. both eyes. oh, it is you
        const how = Math.floor(this.variant * 4),
          one = ease((t - 0.4) / 0.35) * (1 - ease((t - 1.5) / 0.13)),
          all = ease((t - 2) / (how === 3 ? 0.09 : 0.24)),
          o = one * 27 + all * 43;
        if (how === 1) {
          q.hipY += 4;
          q.chestY += 14;
          q.headY += 24 + sin(t * 2) * 1.2;
        } else if (how === 2) {
          q.chestY -= 13 * one + 5 * all;
          q.headY -= 22 * one - all * 2;
        } // from the side, from right down by the roots, from far too high up, or BOO
        q.headX = o - 12 * (1 - min(1, o / 20));
        q.headY += o * 0.16;
        q.roll = (o / 43) * (how === 1 ? 0.16 : how === 2 ? 0.5 : 0.36) * dir;
        q.yaw = (one * 0.35 - all * 0.12) * dir;
        q.gazeX = (one * (t > 1 ? -0.5 : 0.8) - all * 0.2) * dir;
        q.gazeY = 0;
        q.open = 1;
        q.pupil = t > 2.6 ? 0.8 : 1;
        q.awe = how === 3 ? all * 0.7 : 0;
        q.jaw = how === 3 && t > 2 && t < 2.5 ? 0.6 : 0;
        break;
      }
      case "duck":
        q.open = 1;
        break;
      case "groom": {
        // a paw, then the face with it. or the chest. or that one spot on her side
        const turn = Math.floor(t / 4.6),
          u = t % 4.6,
          kind = turn ? this.dice(turn) : this.variant,
          stop =
            this.dice(turn + 9) < 0.6 ? ease((u - 3.5) / 0.15) * (1 - ease((u - 4.35) / 0.2)) : 0,
          k = sin(t * 7.2) * (1 - stop),
          l = max(0, k);
        q.tongue = l > 0.1 ? 0.3 + l * 0.5 : 0;
        q.happy = q.open = 0;
        if (kind < 0.5) {
          const s = t % 3.4,
            wipe = ease((s - 2) / 0.22) * (1 - ease((s - 3.15) / 0.25)),
            w = sin((s - 2) * 8.5),
            o = Math.cos((s - 2) * 8.5);
          q.lick = 1 - wipe;
          q.fnX = 25 - wipe * 2 + o * 6 * wipe;
          q.fnY = -66 + w * 11;
          q.wrist = -2.2 + o * 0.35;
          q.chestX += wipe * 2;
          q.fore = 1;
          q.pitch = -0.1 + k * 0.1 * (1 - wipe) - wipe * (0.16 + w * 0.1);
          q.headY += l * 2 * (1 - wipe) + wipe * (3 + w * 2);
          q.roll = (0.06 - wipe * 0.24 - wipe * w * 0.07) * dir;
          q.yaw = 0.42 * dir;
          if (wipe > 0.4) {
            q.tongue = 0;
            q.earR = wipe * 0.4;
          }
        } else if (kind < 0.75) {
          q.fnX = 8;
          q.fnY = 0;
          q.wrist = 0;
          q.fore = 0;
          q.chestY -= 2;
          q.headX -= 1;
          q.headY += 13 + k * 3;
          q.pitch = -0.72 + k * 0.1;
          q.yaw = 0.34 * dir;
        } else {
          q.fnX = 8;
          q.fnY = 0;
          q.wrist = 0;
          q.fore = 0;
          q.chestX -= 1;
          q.headX = 1 - k * 1.5;
          q.headY = -45 + k * 3.6;
          q.pitch = -0.42 + k * 0.1;
          q.yaw = -0.95 * dir;
          q.roll = -0.24 * dir;
          q.hfX += 6;
        }
        if (stop) {
          q.open = stop > 0.5 ? 1 : 0;
          q.tongue = 0.42;
          q.headY -= stop * 7;
          q.pitch = mix(q.pitch, 0.04, stop);
          q.yaw = mix(q.yaw, (this.dice(turn + 5) - 0.3) * dir, stop);
          q.roll *= 1 - stop;
        } // what was that. and her tongue is still out
        break;
      }
      case "wash": {
        const k = sin(t * 7);
        q.headX += 8 + k * 2;
        q.headY += k * 3 - 2;
        q.pitch = -0.2 + k * 0.14;
        q.open = 0;
        q.tongue = k > 0.1 ? k * 0.7 : 0;
        break;
      }
      case "knead": {
        // one, and two, and press. the letter feels it
        const w = t * 1.15,
          n = Math.floor(w * 2 - 0.8) + 1,
          near = n % 2 === 1,
          paw = (v: number) => {
            const c = v % 1;
            return {
              lift: c < 0.42 ? sin((c / 0.42) ** 0.8 * PI) : 0,
              out: ease(c / 0.4) * (1 - ease((c - 0.45) / 0.55)),
              press: ease((c - 0.36) / 0.16) * (1 - ease((c - 0.6) / 0.4)),
            };
          },
          a = paw(w),
          b = paw(w + 0.5),
          late = paw(w - 0.07 + 1),
          lag = paw(w + 0.43);
        q.fnX = 14 + a.out * 8;
        q.fnY = -a.lift * 10;
        q.ffX = 22 + b.out * 8;
        q.ffY = -b.lift * 10;
        q.wrist = 1.2;
        q.chestX += (a.press + b.press) * 2.5 - 1;
        q.chestY += (a.press + b.press) * 3 - 1.5;
        q.hipX -= (a.lift + b.lift) * 1.2;
        q.hipY += (a.lift + b.lift) * 0.8;
        q.headX += (late.press - lag.press) * 1.8 + 1;
        q.headY += (late.press + lag.press) * 3 - 1;
        q.roll = (late.press - lag.press) * 0.1 * dir;
        if (n !== this.pulls) {
          this.pulls = n;
          world.dough(this, this.x + (near ? 21 : 29) * dir * size, near ? 1 : -1);
        }
        break;
      }
      case "stretch": {
        // biiiiiiig. she gets longer, not larger
        const k = ease(t / 0.9) * (1 - ease((t - this.until + 0.5) / 0.5)),
          shake = k > 0.95 ? sin(t * 44) * 0.5 : 0;
        const more = ease((t - 1.1) / 0.6) * k;
        q.hipX = mix(-20, -31, k) - more * 3;
        q.hipY = mix(-33, -45, k) - more * 2;
        q.chestX = mix(16, 25, k) + more * 3;
        q.chestY = mix(-34, -12, k);
        q.fnX = mix(14, 60 + shake, k) + more * 5;
        q.ffX = mix(22, 69 - shake, k) + more * 5;
        q.chestR += more;
        q.wave = 0.5;
        q.hnX = mix(-22, -34, k);
        q.hfX = mix(-14, -25, k);
        q.headX = mix(28, 40, k) + more * 3;
        q.headY = mix(-56, -25, k);
        q.pitch = 0.1 + k * 0.3;
        q.jaw = t > 1.3 && t < 2.6 ? sin(((t - 1.3) / 1.3) * PI) * 1.3 : 0;
        q.tail = mix(2.4, 1.75, k);
        q.curl = 0.5;
        q.hook = 3.5;
        break;
      }
      case "reach": {
        const k = sin(clamp(t / this.until, 0, 1) * PI) ** 0.5,
          shake = k > 0.9 ? sin(t * 42) * 1.1 : 0;
        q.hnX = -22 - k * 42;
        q.hnY = -k * 17 + shake;
        q.hipX += k * 5;
        q.hipY -= k * 2;
        q.chestX += k * 7;
        q.chestY -= k * 3;
        q.headX += k * 8;
        q.headY -= k * 6;
        q.fnX += k * 7;
        q.ffX += k * 7;
        q.pitch = 0.1 + k * 0.35;
        q.tail = mix(2.5, 3.0, k);
        break;
      }
      case "scratch":
      case "claw": {
        // all the way up, and then the whole cat hangs off it and pulls. Every pull leaves a mark.
        const k = sin(t * 6.4),
          up = this.act === "scratch",
          w = t * 1.02,
          n = Math.floor((w - 0.32) * 2),
          paw = (v: number) => {
            const c = v % 1;
            return {
              off: c < 0.3 ? sin((c / 0.3) * PI) : 0,
              down: c < 0.3 ? 1 - ease(c / 0.3) : ((c - 0.3) / 0.7) ** 1.5,
            };
          },
          a = paw(w),
          b = paw(w + 0.5),
          hang = a.down + b.down - 1;
        q.happy = 0;
        q.open = 0.85;
        q.wave = 0.5;
        const long = ease(t / 0.5);
        if (up) {
          q.hipX = -13 - long * 2;
          q.hipY = -24 + hang * 2;
          q.hipX -= hang * 2;
          q.chestX = 15 + (a.down - b.down) * 1.5;
          q.chestY = mix(-51, -62, long) + hang * 5;
          q.headX = 9 + (a.off - b.off) * 1.5;
          q.headY = mix(-79, -90, long) + hang * 5;
          q.fnX -= a.off * 9;
          q.ffX -= b.off * 9;
          q.fnY = -107 + a.down * 36;
          q.ffY = -107 + b.down * 36;
          q.roll = (b.off - a.off) * 0.07 * dir;
          q.wrist = -1.1;
          q.hnX = -22;
          q.hfX = -11;
          q.pitch = 0.22;
        } else {
          q.hipY -= 3;
          q.fnX = 52 - a.down * 20;
          q.ffX = 57 - b.down * 20;
          q.fnY = -a.off * 6;
          q.ffY = -b.off * 6;
          q.hipX -= hang * 2;
          q.headX += k * 1.5;
          q.yaw = 0.6 * dir;
        }
        if (n === this.pulls || t < 0.5 || this.mode !== "ground") break;
        this.pulls = n;
        if (!up)
          world.claw(
            this.x + dir * (44 + (n % 3) * 4) * size,
            this.y + 7 * size,
            dir * 0.1 + PI / 2,
            size * 0.62,
          );
        else if (this.post)
          world.claw(
            clamp(
              this.x + dir * 56 * size,
              this.post.left + 13 * size,
              this.post.right - 13 * size,
            ),
            this.y - (74 + (n % 3) * 7) * size,
            PI / 2,
            size * 0.9,
          );
        break;
      }
      case "shunt": {
        // knock. look at Marla. knock. look at Marla. and the last one is not even a knock, Marla
        const z = world.shunt;
        if (z?.c !== this) break;
        const { look, last } = z.beat(t),
          hit = (v: number) => {
            const b = z.beat(max(0, v));
            return b.last ? ease(b.u / 0.35) : stroke(b.u, 0.3, 0.2, 0.4);
          },
          m = this.other,
          at = m.visible ? sign(m.x - this.x) : 0,
          paw = ((world.toy.x - this.x) * dir) / size - 11;
        this.strike(q, true, 17, -19, paw, -9, hit, last ? 3 : 8);
        q.wrist = mix(0.9, last ? 0.45 : 0.1, clamp(hit(t), 0, 1));
        q.yaw = mix(0.7 * dir, at * 0.75, look);
        q.gazeX = mix(0.6 * dir, at, look);
        q.gazeY = mix(-0.6, 0, look);
        q.pitch = mix(-0.28, 0.04, look);
        q.wink = look * 0.62;
        q.wave = 0.45;
        break;
      }
      case "wiggle": {
        const back = ease((t - this.until + 0.17) / 0.13),
          k = sin(t * (this.marla ? 12 : 18)) * (1 - back) * (this.marla ? 1.35 : 1),
          slow = ease(t / 0.3);
        q.hipX += k * 2.8 - slow * 2 - back * 5;
        q.hipY += -5 * slow - abs(k) * 1.6 + back * 8;
        q.chestX -= slow * 2 + back * 4;
        q.headX -= slow * 2 + back * 4;
        q.headY += back * 2;
        q.hnX += k * 1.6;
        q.hfX -= k * 1.6;
        q.hnY = -max(0, k) * 2.4;
        q.hfY = -max(0, -k) * 2.4;
        q.chestY += 2 * slow;
        q.headY += 6 * slow;
        q.headX += 2;
        q.yaw = 0.8 * dir;
        q.pupil = mix(0.8, 1.06, ease((t - 0.1) / 0.3));
        q.lock = slow * 0.8;
        q.pitch = -0.1;
        q.gazeX = 0.6 * dir;
        q.wave = 0.75;
        q.tail = 2.8;
        break;
      } // locked in. left, right, left, and then all of her weight goes back for a moment
      case "tail": {
        // a twitch. a look. a slap. it gets away twice, and then it does not
        const hits = [
            2.1 + this.dice(1) * 0.35,
            3 + this.dice(2) * 0.25,
            3.82 + this.dice(3) * 0.12,
          ],
          last = t > 4.1,
          next = hits.find((h) => t < h + 0.25) ?? 9,
          hit = (v: number) =>
            last ? 0 : hits.reduce((sum, h) => sum + stroke(v, h, 0.1, 0.34), 0),
          slap = clamp(hit(t), 0, 1),
          tip = last
            ? 0.1 + (t > 4.8 ? max(0, sin(t * 9)) * 0.4 : 0)
            : t < 0.7
              ? 0
              : ease((t - next + 0.75) / 0.3) * (1 - slap) * (t < next ? 1 : 1.3),
          sees = ease((t - 1) / 0.35);
        q.wrap = 1;
        q.flick = tip * (0.8 + sin(t * 9) * 0.2);
        q.yaw = mix(0.85, 0.6, sees) * dir;
        q[dir > 0 ? "swL" : "swR"] += ease((t - 0.72) / 0.1) * (1 - sees) * 0.7;
        q.pitch = -0.5 * sees;
        q.gazeX = sees * 0.6 * dir;
        q.gazeY = -0.9 * sees;
        q.lock = sees * (last ? 0 : 0.5);
        q.headX += sees * 5;
        q.headY += sees * 4 + (last ? 9 : slap * 2);
        const up = ease((t - 1.45) / 0.35),
          itch = sin(t * 11) * up;
        q.fore = 1;
        this.strike(
          q,
          true,
          mix(8, 25, up) + itch * 1.2,
          -30 * up - sin(t * 5.5) * 2.5 * up,
          34,
          -6,
          hit,
          8,
        );
        q.wrist = last ? 0.35 : mix(1, 0.45, slap);
        q.chestY += slap * 3;
        if (last) {
          q.fnX = 21;
          q.fnY = -12;
          q.ffX = 30;
          q.ffY = -10;
        }
        if (last) {
          q.happy = t > 4.5 ? 1 : 0;
          q.open = 1 - q.happy;
          q.chestX += 3;
          q.chestY += 3;
        }
        break;
      }
      case "hug": {
        // both arms all the way round him, her cheek on his head, and everything rocks together
        const s = sin(t * 1.5) * 1.4,
          squeeze = max(0, sin(t * 2.2 - 0.6)) ** 4,
          wash = t > 2.4 && t < 3.6 ? max(0, sin(t * 8)) : 0,
          up = ease((t - 0.2) / 0.35);
        this.grasp = "front";
        q.pX = mix(26, 9 + s, up);
        q.pY = mix(-9, -35 + squeeze, up);
        q.pA = mix(-0.2, -1.15 + s * 0.02, up);
        q.fnX = mix(20, 17 + s - squeeze * 2, up);
        q.fnY = mix(-6, -28, up);
        q.ffX = mix(26, s + squeeze * 2, up);
        q.ffY = mix(-5, -27, up);
        q.bow = 0.3;
        q.wrist = 0;
        q.hipX += s * 0.3;
        q.chestX += s * 0.8;
        q.chestY += squeeze * 1.5;
        q.headX = -8 + s;
        q.headY += 4 + squeeze * 2;
        q.roll = (0.2 + squeeze * 0.04) * dir;
        q.yaw = 0.16 * dir;
        q.sy = 1 - squeeze * 0.025;
        q.fore = 2;
        if (t < 0.55) {
          q.open = 1;
          q.happy = 0;
          q.gazeY = -1;
          q.pitch = -0.34;
          q.awe = 0.35;
          q.pupil = 1.05;
          q.lid = 0;
        } // him
        q.tongue = wash * 0.7;
        break;
      }
      case "yawn": {
        const k = ease(t / 0.8) * (1 - ease((t - this.until + 0.55) / 0.4));
        q.jaw = k * 2.2;
        q.open = 1 - min(1, k * 1.6);
        q.happy = k > 0.5 ? 1 : 0;
        q.pitch = k * 0.62;
        q.headY -= k * 3;
        q.headX -= k * 3;
        q.chestY -= k * 3;
        q.earL = q.earR = k * 0.85;
        q.fnX += k * 4;
        if (t > this.until - 0.35) q.tongue = 0.6;
        break;
      } // all the way
      case "hang": {
        // from behind: two paws on the edge, the rest of her kicking at nothing. one paw slips. a pull that is not enough. and then everything she has
        const slip = track(t, 0.62, 0, 0.72, 1, 0.98, 1, 1.1, 0),
          dy = track(
            t,
            0,
            6,
            0.25,
            -5,
            0.6,
            -2,
            0.76,
            13,
            1.1,
            8,
            1.36,
            -26,
            1.56,
            -13,
            1.66,
            -10,
            1.95,
            -55,
            2.1,
            -50,
            2.34,
            -78,
          ),
          busy = track(t, 0, 1, 1.5, 1, 1.9, 0.5, 2.1, 0),
          k = sin(t * 23) * busy,
          leg = ease((t - 1.76) / 0.16),
          leg2 = ease((t - 2.1) / 0.16),
          home = ease((t - 2.24) / 0.14),
          swing = slip * 9 + sin(t * 5) * 2 * busy;
        q.hipY += dy - abs(k) * 2;
        q.chestY += dy;
        q.headY += dy * 0.94 + slip * 3;
        q.hipX += k * 3.4 - swing + (leg - leg2) * 5;
        q.chestX -= swing * 0.6;
        q.headX -= swing * 0.4;
        q.roll = (k * 0.04 - slip * 0.16 - (leg - leg2) * 0.12) * dir;
        q.hnX += -swing * 1.5 + k * 3;
        q.hfX += -swing * 1.5 + k * 3;
        q.hnY += dy + k * 13;
        q.hfY += dy - k * 13;
        q.hnX = mix(q.hnX, -14, leg2);
        q.hnY = mix(q.hnY, 0, leg2) - sin(leg2 * PI) * 8;
        q.hfX = mix(q.hfX, mix(36, 14, home), leg);
        q.hfY = mix(q.hfY, 0, leg) - sin(leg * PI) * 8;
        q.ffX += -slip * 5;
        const tight = ease((t - 1.68) / 0.22),
          hard = sin(t * 46) * ease((t - 1.9) / 0.08) * (1 - home);
        q.hipX += hard * 1.6;
        q.headX += hard;
        q.headY += abs(hard) * 1.5;
        q.fnY = -9 * tight * (1 - home);
        q.ffY = mix(slip * (24 + sin(t * 30) * 4), -9, tight) * (1 - home);
        q.fnX = mix(mix(q.fnX, -20, tight), -8, home);
        q.ffX = mix(mix(q.ffX, 15, tight), 8, home);
        q.earL = q.earR = slip * 0.7 + (dy < -8 ? 0.25 : 0);
        q.bow = clamp(-dy / 50, 0, 1.4) * (1 - home);
        q.wave = 0.9;
        q.tail = track(t, 1.95, 4.95, 2.08, 2.9);
        q.over = dy < -66 ? 0 : 1;
        if (slip > 0.5 && this.pulls !== 9) {
          this.pulls = 9;
          world.fx.puff(this.x + 30 * dir * size, this.y + 14 * size, size * 0.5);
        }
        break;
      }
      case "phew": {
        // that was nothing. she does this all the time
        const wipe = ease((t - 0.5) / 0.25) * (1 - ease((t - 1.5) / 0.3)),
          k = ease((t - 0.7) / 0.6),
          b = sin(t * 9) * (1 - ease((t - 0.8) / 0.8));
        q.chestY += b * 1.6;
        q.headY += 3 + b * 1.6 - wipe * 3;
        q.fore = 1;
        q.fnX = mix(-6, mix(-16, 14, k), wipe);
        q.fnY = mix(0, -74 + k * 5, wipe);
        q.wrist = 0.9;
        q.bow = wipe;
        q.roll = wipe * 0.1 * dir;
        q.open = wipe > 0.4 ? 0 : 1;
        q.happy = 1 - q.open;
        q.jaw = t < 0.6 ? 0.4 : t > 1.5 && t < 2 ? 0.3 : 0;
        if (t > 1.55 && this.pulls !== 1) {
          this.pulls = 1;
          this.lips = 0.7;
          world.fx.puff(this.x + 8 * size, this.y - 52 * size, size * 0.5, -dir);
        }
        break;
      }
      case "await": {
        // he has to come down at some point
        const dx = clamp((world.toy.x - this.x) / size, -60, 60);
        q.chestY -= 3;
        q.headY -= 2;
        q.pitch = 0.42;
        q.yaw = clamp(dx / 60, -0.6, 0.6);
        q.gazeX = dx / 60;
        q.gazeY = 1;
        q.awe = 0.8;
        q.open = 1;
        q.wave = 0.5;
        q.hipX += sin(t * 16);
        break;
      }
      case "sniff": {
        // sniff. sniff sniff. yes. that is him
        const n = sin(t * 11) * (t % 1.3 < 0.8 ? 1 : 0);
        q.headX += 3 + n * 1.2;
        q.headY += 3 + abs(n);
        q.nose = abs(n);
        q.pitch = -0.4 + n * 0.04;
        q.yaw = 0.62 * dir;
        q.gazeX = 0.6 * dir;
        q.gazeY = -0.8;
        break;
      }
      case "shake": {
        // brrrrr. where was she
        const k = ease(t / 0.1) * (1 - ease((t - 0.55) / 0.3)),
          w = sin(t * 34) * k;
        q.yaw = w * 0.55;
        q.roll = w * 0.2;
        q.earL = k * (0.5 + w * 0.5);
        q.earR = k * (0.5 - w * 0.5);
        q.headX += w * 2;
        q.chestX += sin(t * 34 - 0.9) * k * 1.2;
        q.hipX += sin(t * 34 - 1.8) * k * 0.8;
        q.open = k > 0.3 ? 0 : 1;
        q.puff = k * 0.4;
        q.wave = 0.4;
        break;
      }
      case "stargaze": {
        // there are a lot of them. somebody should count
        const slow = [0, 0.8, -0.7, 0.3, -0.35, 0.95][
          (this.turn(t, 1.9) * (this.luck < 0.5 ? 1 : 5) + Math.floor(this.luck * 12)) % 6
        ];
        q.chestY -= 2;
        q.headX -= 2;
        q.headY -= 2;
        q.pitch = 0.44;
        q.yaw = (0.36 + slow * 0.42) * dir;
        q.gazeX = slow * 0.7 * dir;
        q.gazeY = 1;
        q.awe = 0.45;
        q.open = 1;
        q.wave = 0.22;
        break;
      }
      case "heave": {
        // her back against it, both feet dug in. like somebody moving a wardrobe
        const l = world.lift;
        if (l?.c !== this) break;
        const { strain, under, step } = l,
          shake = sin(t * 46) * strain * 0.7;
        q.hipX = -5 + strain * 2;
        q.hipY = mix(-31, -16, under) + shake;
        q.chestX = -11 - under;
        q.chestY = mix(-58, -36, under) + shake;
        q.headX = -9;
        q.headY = mix(-86, -60, under) - strain * 2;
        q.pitch = strain * 0.34 - 0.05;
        q.yaw = 0.42 * dir;
        q.hnX = 15 + strain * 3 + step * 4;
        q.hfX = 24 + strain * 3 - step * 4;
        q.hnY = -max(0, step) * 5;
        q.hfY = -max(0, -step) * 5;
        q.fnX = 11 - strain * 3;
        q.fnY = mix(-56, -32, under) - strain * 4;
        q.ffX = 17 - strain * 3;
        q.ffY = q.fnY - 2;
        q.wrist = mix(0.9, -0.7, strain);
        q.over = 0.4;
        q.tail = 3.2;
        q.open = strain > 0.4 ? 0 : 1;
        q.happy = strain > 0.4 ? 1 : 0;
        q.jaw = strain * 0.45;
        q.earL = q.earR = strain * 0.7;
        break;
      }
      case "coyote": {
        // do not look down
        const look = t > 0.35 && t < 0.8;
        q.wide = 0.9;
        q.open = 1;
        q.pitch = look ? -0.45 : 0;
        q.gazeY = look ? -1 : 0;
        q.hnY = -4 - sin(t * 40) * 4;
        q.hfY = -4 + sin(t * 40) * 4;
        q.fnY = -4 + sin(t * 37) * 4;
        q.ffY = -4 - sin(t * 37) * 4;
        q.tail = 1.7;
        q.puff = 0.5;
        break;
      }
      case "big": {
        const flew = this.landed < t + 0.1;
        for (const at of [0.85, 1.3]) {
          const h = sin(clamp((t - at) / 0.22, 0, 1) * PI) * 13;
          if (h > 0 && flew && t < 2) {
            for (const key of ["hipY", "chestY", "headY", "fnY", "ffY", "hnY", "hfY"] as const)
              q[key] -= h;
            q.fnX += h * 0.6;
            q.hnX -= h * 0.6;
            this.along -= dir * 95 * size * this.tick;
          }
          if (t >= at + 0.22 && t - this.step < at + 0.22 && flew) this.squashV = -4;
        } // two hops backwards, on four stiff legs // once, all the way up. then she stands there, very large, and hopes it was convincing.
        const up = max(flew ? 0.7 : 0, ease(t / 0.16)),
          down = 1 - ease((t - 2.5) / 1),
          k = up * down * (1 + Math.exp(-t * 6) * sin(t * 20) * 0.25);
        q.puff = 1.5 * k;
        q.arch *= 0.1 + 0.9 * k;
        q.hipY += (1 - min(1, k)) * 12;
        q.chestY += (1 - min(1, k)) * 7;
        q.hipX += t < 2.5 ? sin(t * 44) * 0.5 : 0;
        const scared = ease(t / 0.08) * (1 - ease((t - 3.7) / 0.6)),
          hiss = ease((t - 0.2) / 0.1) * (1 - ease((t - 2.1) / 0.4));
        q.wide = 0.5 * scared;
        q.pupil = mix(0.85, 0.34, scared);
        q.open = 1;
        q.jaw = max(0.12 * scared, hiss * (0.88 + sin(t * 50) * 0.06));
        q.pitch = mix(0, 0.04, scared);
        q.yaw = 0.42 * dir;
        q.gazeX = 0.2 * dir; // not a cute face. this is the last face a vacuum cleaner ever saw. it outlasts the fur
        if (hiss > 0.5 && this.pulls !== -3) {
          this.pulls = -3;
          world.fx.bzz(this.x + dir * 66 * size, this.y - 62 * size, size, "hsss");
        }
        break;
      }
    }
  }
  /** What her tail has to say about it. It usually knows before she does. */
  private wag(q: Pose, moving: boolean) {
    const t = this.clock,
      { world, size, act } = this,
      w = this.phase * PI * 2,
      sits = act === "sit" || act === "front";
    if (this.mode !== "ground") return;
    const prey = world.fly.alive && world.fly.from(this.x, this.y - 50 * size) < 300 * size,
      rests =
        sits &&
        !prey &&
        this.petting < 0.3 &&
        this.fond <= 0 &&
        this.dizzy <= 0 &&
        world.tease?.n !== this;
    if (act === "walk" || act === "rub") {
      q.tail += sin(w) * 0.2;
      q.curl += sin(w - 1) * 0.35;
      q.hook += sin(w - 1.6) * 1.6;
    } // it walks along
    else if (act === "run") {
      q.tail += sin(w + 2.4) * 0.16;
      q.curl += sin(w + 1.2) * 0.45;
    }
    if (q.lock > 0.25 || (prey && !moving)) {
      q.twitch = max(q.twitch, 1);
      if (!moving) q.wave = min(q.wave, 0.16);
    } // a hunter keeps still. all but the last ten centimetres
    if (rests && t > 2 && this.variant > 0.2) {
      q.wrap = 1;
      q.twitch = 0.6;
    } else if (sits) {
      q.wave = max(q.wave, 0.2);
      q.thump = prey ? 0 : 0.55;
      q.twitch = max(q.twitch, 0.35);
    }
    if (act === "flop" || act === "loaf" || act === "peer" || act === "groom") {
      q.thump = act === "flop" ? 1 : 0.45;
      q.twitch = max(q.twitch, 0.6);
    } else if (act === "nap") q.thump = 0.35;
    else if (act === "insist") {
      q.thump = 0.8;
      q.twitch = 0.6;
    } else if (act === "drape") {
      q.wave = 0.26;
      q.twitch = 0.5;
    }
    if (act === "strut" || act === "hero" || act === "rub" || (this.fond > 0 && !sits))
      q.quiver = 0.8;
    else if (q.puff > 0.6) {
      q.quiver = 1;
      q.tail += sin(t * 2.6) * 0.12;
      q.hook += sin(t * 2.6 - 1.2) * 2;
    } // so happy. or the opposite
  }

  /** Nobody would mix them up in the dark. Manuka stands tall and thinks she is the boss. Marla is a soft heap and forgets what she was doing. */
  private manner(q: Pose, moving: boolean) {
    const { cat, marla, act } = this,
      t = cat.time,
      dir = cat.facing,
      w = this.phase * PI * 2,
      idle = act === "sit" || act === "front";
    if (moving) {
      if (act !== "walk") return;
      if (marla) {
        q.roll += sin(w) * 0.035 * dir;
        q.headY += 2;
      } else {
        q.headY -= 3;
        q.chestY -= 1.5;
        q.pitch -= 0.09;
      }
      return;
    }
    if (
      !idle ||
      max(this.perk, this.struck, this.aghast, this.irked, this.smirk) > 0 ||
      q.lock > 0.2
    )
      return;
    if (marla) {
      const lost = ease((t % 14) - 9.5) * (1 - ease(((t % 14) - 13.4) * 3));
      q.chestY += 2;
      q.hipR += 1.2;
      q.headY += 3 + lost;
      q.roll += lost * 0.13 * dir;
      q.lid = max(q.lid, 0.16 + lost * 0.14);
      if (lost > 0.5) {
        q.gazeX = 0.25 * dir;
        q.gazeY = -0.55;
        q.tongue = 0.35;
      }
    } // nobody home
    else {
      const s = t % 11,
        side = s > 6 && s < 8.6;
      q.chestY -= 2;
      q.headY -= 3.5;
      q.pitch -= 0.06;
      q.roll += [0, 0.14, 0, -0.1, 0.07][Math.floor(this.dice(this.turn(t, 2.9)) * 4.99)] * dir;
      if (side) {
        q.sly = 0.5;
        q.gazeX = sign(this.other.x - this.x) * 0.9;
      }
    } // yes, you
  }
  private get mood(): Mood | undefined {
    const t = this.clock,
      act = this.act,
      busy = own.has(act) && act !== "loaf";
    if (this.aghast > 0 || this.spook > 15 || (act === "buzzed" && ringing(t))) return "startled";
    if (this.eye > 0 || this.struck > 0) return "curious";
    if (this.asleep) return "sleepy";
    if (this.chatter > 0) return "hunting";
    if (this.fond > 0 || this.petting > 0.3) return "content";
    if (act === "big" && t > 3.7) return "embarrassed";
    if (act === "held" && this.marla) return "content";
    if (act === "tail" && t < 1) return "content";
    if (act === "sneak" || busy) return feels[act];
    return this.irked > 0
      ? "annoyed"
      : this.smirk > 0
        ? "proud"
        : this.perk > 0
          ? "curious"
          : this.mull
            ? this.mull.you
              ? "content"
              : "curious"
            : feels[act];
  }
  private animate(target: Shape, rate: number, dt: number, lean: number) {
    const { cat, world, size, marla, other } = this,
      p = cat.pose,
      q = Object.assign(this.heading, rest, target),
      dir = cat.facing,
      self = own.has(this.act),
      held = this.mode === "held",
      nod = this.nod;
    const watching = world.still < 3.5 || held,
      moving = this.moving;
    let tx = watching ? world.pointer.x + view.x : this.x + dir * 240,
      ty = watching ? world.pointer.y + view.y : this.y - 60 * size;
    if (this.watch) {
      tx = this.watch.x;
      ty = this.watch.y;
    } else if (this.irked > 0 && other.visible) {
      tx = other.x;
      ty = other.y - 50 * size;
    } else if (this.stare > 0) {
      tx = this.x + dir * 190;
      ty = this.y - 330;
    } else if (world.star?.held) {
      const s = world.star.at();
      tx = s.x;
      ty = s.y;
    } else if (world.fly.alive && world.fly.from(this.x, this.y - 60 * size) < 520) {
      tx = world.fly.x;
      ty = world.fly.y;
    } // that. what is that
    else if (world.toy.mode === "held" || world.toy.mode === "fly") {
      tx = world.toy.x;
      ty = world.toy.y;
    } // both watch Fishy
    else if (this.mull) {
      tx = this.mull.x;
      ty = this.mull.y;
    } else if (moving && this.mode === "ground") {
      const { toy } = world,
        d = (toy.x - this.x) * dir,
        him = toy.mode === "lie" && d > 0 && d < 300 * size && abs(toy.y - this.y) < 60;
      tx = him ? toy.x : this.x + dir * 300;
      ty = him ? toy.y + 200 * size : this.y - 40 * size;
    } // where she is going, or who is lying there
    else if (other.mode !== "away" && !watching && other.moving) {
      tx = other.x;
      ty = other.y - 50 * size;
    } else if (this.act === "front" && !watching) {
      tx = this.x;
      ty = this.y - 60 * size;
    } // you
    const dx = (tx - this.x) / size,
      dy = (ty - (this.y - 64 * size)) / size;
    q.roll *= dir;
    if (held) {
      q.yaw = clamp(-this.spin * 0.6, -0.5, 0.5);
      q.roll = -this.spin * 0.35;
      q.gazeX = marla ? 0 : clamp(-this.spin, -0.6, 0.6);
      q.pitch = 0.05;
    } else if (
      this.asleep ||
      (self && !(this.act === "loaf" && this.mull)) ||
      this.act === "stretch"
    )
      q.yaw *= dir;
    else {
      const ahead = moving ? q.yaw * dir : q.square ? 0 : 0.3 * dir;
      q.yaw = clamp(
        ahead + clamp(dx / 230, -1, 1) * (moving ? (this.mull ? 0.5 : 0.12) : 0.6),
        -0.95,
        0.95,
      );
      q.pitch = clamp(-dy / 420, -0.42, 0.38) * (moving ? 0.4 : 1);
      q.gazeX = clamp(dx / 180, -0.7, 0.7);
      q.gazeY = clamp(-dy / 180, -0.7, 0.7);
      if (!moving) {
        q.pupil =
          this.perk > 0 ? 0.94 : watching ? clamp(0.9 - hypot(dx, dy) / 1800, 0.7, 0.9) : 0.8;
        q.roll = nod.tilt;
      }
    }
    const level = self || this.asleep ? undefined : q.pitch;
    const mood = this.mood,
      quick = brisk.has(this.act) && !moving;
    if (mood) {
      const [back, out, fan, pupil, lid, pads, droop] = moods[mood];
      q.earL = q.earR = back;
      q.swL = q.swR = out * (marla ? 1 : 0.85);
      q.fan = fan * (marla ? 0.8 : 1.1);
      Object.assign(q, { pupil, lid: marla && lid ? lid + 0.08 : lid, pads, droop });
      if (mood === "hunting") q.fan += sin(cat.time * 50) * 0.12;
      if (mood === "startled") q.wide = 0.4;
      if (mood === "embarrassed") {
        q.gazeY = -0.8;
        q.pitch -= 0.14;
      }
    }
    if (this.mode !== "held") {
      const on = cat.vx * dir,
        drag = clamp(max(0, on - 120) / 900 - cat.vy / 1500, -0.25, 0.9);
      q.earL += drag;
      q.earR += drag;
      q.fan -= clamp(on - 160, 0, 500) / 400;
    }
    q.sway = clamp(this.pace2.yaw * -0.05, -0.6, 0.6); // the wind, and everything that is only attached at one end
    this.lips -= dt;
    this.yell -= dt;
    this.fond -= dt;
    this.perk -= dt;
    this.stare -= dt;
    this.irked -= dt;
    this.blep -= dt;
    this.petting = max(0, this.petting - dt * 0.5);
    if (this.perk > 0 && !this.asleep && !self) {
      q.headY -= 4;
    }
    if (this.zoomies > 0 && (moving || this.act === "run" || this.act === "crouch")) {
      q.open = 1;
      q.lock = 0.95;
      q.gazeX = dir * 0.6;
    } // locked in
    if ((this.reachy -= dt) > 0) {
      q.fnY = min(q.fnY, -18 - sin(this.clock * 13) * 8);
      q.fnX = max(q.fnX, 38);
      q.wrist = 0.1;
    } // nearly
    if (this.struck > 0 && !occupied.has(this.act) && !moving) {
      q.awe = 1;
      q.pupil = 1;
      q.open = 1;
      q.happy = q.sly = q.wink = 0;
      q.jaw = max(q.jaw, 0.26);
    } // woah
    if (this.eye > 0) {
      q.one = 1;
      q.gazeX = clamp(dx / 130, -1, 1);
      q.gazeY = clamp(-dy / 130, -1, 1);
    } // one eye. what was that
    if (this.aghast > 0) {
      q.wide = 1;
      q.open = 1;
      q.happy = q.sly = q.wink = 0;
      q.jaw = max(q.jaw, 0.3);
      q.puff = max(q.puff, 0.5);
    } // what. WHAT
    if (this.dizzy > 0 && !moving) {
      q.roll = sin(cat.time * 5) * 0.26;
      q.headX += sin(cat.time * 5) * 3;
      q.pupil = 0.45;
      q.gazeX = sin(cat.time * 9) * 0.9;
      q.gazeY = Math.cos(cat.time * 9) * 0.9;
      q.happy = 0;
      q.open = 1;
    }
    if (this.chatter > 0 && !this.asleep && !self) {
      q.jaw = 0.16 + max(0, sin(cat.time * 46)) * 0.32;
      q.fan += sin(cat.time * 60) * 0.35;
      q.open = 1;
    } // ek ek ek
    const purr =
      !this.low &&
      this.mode === "ground" &&
      !this.asleep &&
      (this.act === "rub" ||
        this.act === "knead" ||
        this.act === "hug" ||
        (max(this.petting - 0.5, this.fond) > 0 &&
          !moving &&
          (!self || this.act === "flop" || this.act === "loaf")));
    if (purr) {
      if (!self || this.act === "loaf") {
        q.happy = 1;
        q.roll = sin(cat.time * 3) * 0.07;
        if (!moving) q.headY += 2;
      }
      if (marla) {
        q.purr = 0.16;
        if (!self) {
          q.headY += 2;
          q.roll *= 0.6;
        }
        if ((this.purred -= dt) < 0) {
          this.purred = between(2.6, 4.4);
          world.fx.bzz(this.x + dir * 36 * size, this.y - 52 * size, size * 0.55, "prr");
        }
      } else {
        q.purr = 0.42;
        if ((this.purred -= dt) < 0) {
          this.purred = 0.55;
          world.rumble(this);
        }
      }
    } // you have to be very close to hear Marla. you do not have to be in the same house to hear Manuka
    if (this.fond > 0 && !moving && !self) {
      const side = sign(other.x - this.x) || 1;
      q.yaw = side * 0.85;
      q.pitch = -0.05;
      q.roll = side * (0.08 + sin(cat.time * 3.4) * 0.05);
      q.happy = 1;
      q.headX = side * dir * 18;
    }
    if (this.yell > 0) {
      q.jaw = 0.7 + sin(this.yell * 24) * 0.2;
      q.pitch = 0.2;
    }
    this.blink -= dt;
    this.shut -= dt;
    this.slow -= dt;
    if (this.blink < 0) {
      if (this.act === "loaf" && random() < 0.5) this.slow = between(1.6, 4);
      else this.shut = 0.12;
      this.blink = random() < 0.15 ? 0.3 : between(2.6, 8);
    }
    const keen =
      this.asleep ||
      this.act === "crouch" ||
      this.act === "sneak" ||
      this.act === "run" ||
      max(this.perk, this.smirk, this.aghast, this.struck, this.fond) > 0;
    if (keen) {
      this.mull = undefined;
      this.musing = max(this.musing, 0.8);
    }
    if ((this.musing -= dt) < 0 && this.mode === "ground" && (!self || this.act === "loaf")) {
      // a thought, and then back to nothing
      const other = this.other,
        r = random(),
        you = this.act !== "front" && r > 0.86,
        far = between(130, 330) * (random() < 0.7 ? dir : -dir);
      if (this.mull) {
        this.mull = undefined;
        this.musing = marla ? between(1.5, 3.8) : between(0.7, 2.2);
      } else {
        this.mull = {
          you,
          ...(you
            ? { x: this.x, y: this.y - 60 * size }
            : r < 0.28 && other.visible
              ? { x: other.x, y: other.y - 50 * size }
              : r < 0.42 && world.toy.visible
                ? { x: world.toy.x, y: world.toy.y }
                : r < 0.6
                  ? { x: this.x + dir * 60, y: this.y + 30 }
                  : { x: this.x + far, y: this.y - between(0, 300) }),
        };
        this.musing = marla ? between(1.1, 2.4) : between(0.6, 1.5);
        if (you) this.musing = 2.5;
      } // you get a slow blink
    }
    const ear = this.ear;
    if (
      world.fly.alive &&
      ear.v < 0.5 &&
      ear.t < 5 &&
      world.fly.from(this.x, this.y - 74 * size) < 60 * size
    )
      Object.assign(ear, { s: sign(world.fly.x - this.x) || 1, v: 0.6, w: 0.3, t: 0.07 });
    if ((ear.t -= dt) < 0) {
      if (ear.v) {
        ear.v = ear.w = 0;
        ear.t = marla ? between(2, 6) : between(1.2, 4.5);
      } else {
        const flick = random() < 0.45;
        Object.assign(ear, {
          s: sign(random() - 0.5),
          ...(flick
            ? { v: 0.6, w: 0.2, t: 0.07 }
            : this.asleep
              ? { v: -0.2, w: -0.6, t: between(1, 2) }
              : { v: 0.1, w: 0.75, t: between(0.5, 1.4) }),
        });
      }
    }
    if (!moving && !held) {
      const breath = sin(cat.time * (this.asleep ? 3 : 2.2));
      q.chestY -= breath * 0.6;
      q.headY -= breath * 0.8;
      q.hipR += breath * (this.asleep || this.act === "loaf" ? 0.7 : 0.25);
      if (q.lie) q.chestR += breath * 0.6;
      const sway = sin(cat.time * 0.43) * sin(cat.time * 0.29 + 1);
      q.hipX -= sway * 0.5;
      q.chestX += sway;
      q.headX += sway * 1.7; // nobody is ever quite still
      if (this.mode === "ground" && (this.fidget -= dt) < 0) {
        this.fidget = between(4, 9);
        if (
          this.since > 2 &&
          (still.has(this.act) || this.act === "sit" || this.act === "front" || this.act === "flop")
        ) {
          this.thud = 0;
          this.heft = 0.55;
          this.squashV -= 1.3;
        }
      }
    }
    this.smirk -= dt;
    if (this.smirk > 0 && !self && !moving) {
      q.wink = 0.62;
      q.roll = -0.08 * dir;
      q.yaw = clamp(q.yaw, -0.3, 0.3);
    }
    if (this.bite > 0) {
      q.jaw = this.bite > 0.07 ? 1.05 : 0;
      q.pitch = 0.22;
      q.open = 1;
      q.lock = 0.6;
    }
    if (this.world.mouthful === this) {
      q.cheek = 1;
      q.side = sin(cat.time * 22);
      q.open = 1;
    }
    this.perform(q);
    if (this.mode === "ground" && !moving && !this.sink && q.over < 0.5)
      for (const k in this.quirk) q[k as keyof Pose] += this.quirk[k as keyof Pose]!;
    this.wag(q, moving);
    if (!self && !held && !purr && this.mode === "ground") this.manner(q, moving);
    if (!self && !moving && !purr && this.blep > 0) q.tongue = 0.35;
    if (cat.carrying) q.tongue = q.jaw = 0; // her mouth is full
    q[ear.s < 0 ? "earL" : "earR"] += ear.v;
    q[ear.s < 0 ? "swL" : "swR"] += ear.w;
    q.earL = min(q.earL, 1);
    q.earR = min(q.earR, 1);
    if (this.lips > 0) {
      q.tongue = 0.55;
      q.lap = sin((0.7 - this.lips) * 9);
    }
    if (adrift.has(this.act) || this.mode !== "ground")
      Object.assign(nod, { yaw: q.yaw, pitch: level ?? q.pitch, on: false, t: 0 });
    else {
      // eyes, ear, head, and the body after that. Anything small the eyes can do alone
      const off = abs(q.yaw - nod.yaw) + abs((level ?? nod.pitch) - nod.pitch) * 0.8,
        up = level === undefined ? 0 : level - p.pitch;
      if (!nod.on && off > 0.2) {
        nod.on = true;
        nod.t = (marla ? 0.15 : 0.09) * (quick ? 0.6 : 1);
        nod.tilt = random() < 0.35 ? (random() - 0.5) * 0.3 : 0;
        if (!this.asleep)
          Object.assign(ear, { s: sign(q.yaw - nod.yaw) || 1, v: -0.2, w: -0.1, t: nod.t + 0.12 });
        if (off > 0.5 && q.lock < 0.3 && this.shut < -0.3) this.blink = nod.t;
      }
      nod.t -= dt;
      q.gazeX = clamp(q.gazeX + (q.yaw - p.yaw) * 2.2, -1.6, 1.6);
      q.gazeY = clamp(q.gazeY + up * 2.2, -1.4, 1.4);
      if (nod.on && nod.t <= 0) {
        nod.yaw = q.yaw;
        nod.pitch = level ?? q.pitch;
        if (abs(p.yaw - q.yaw) + abs(up) < 0.06) nod.on = false;
      }
      q.yaw = nod.yaw;
      if (level !== undefined) q.pitch += nod.pitch - level;
      const v = this.pace2.yaw,
        dip = abs(v) * (1 - p.lie);
      q.headY += min(marla ? 5 : 4, dip * 0.7);
      q.pitch -= min(0.15, dip * 0.022);
      q.roll += clamp(v * 0.018, -0.12, 0.12); // down and round, not straight across
    }
    if (max(q.lock, q.wide, q.awe) > 0.3) this.blink = max(this.blink, 0.4);
    if (this.shut > 0 && !this.asleep) q.open = 0;
    else if (this.slow > 0 && this.act === "loaf" && !watching) {
      q.open = 0;
      q.happy = 1;
    } else if (this.mull?.you && abs(this.musing - 1.15) < 0.55) q.open = 0; // nobody blinks at prey, or at what just happened
    const lies = q.lie > 0.5,
      hasty = this.act === "big" || this.zoomies > 0;
    if (this.mode === "ground" && (lies || p.lie > 0.02)) {
      // over onto her side, and up again: by way of sitting down, and everything on her is where it has to be for how far over she is
      const u = ease(p.lie),
        up: Pose = {
          ...rest,
          ...poses.front,
          hipY: -19,
          chestY: -33,
          headY: -57,
          ...(this.act === "kick"
            ? { fnX: 12, fnY: -18, ffX: 13, ffY: -24, pX: 5, pY: -27, pA: -0.4 }
            : {}),
        },
        low: Shape = lies ? q : poses.flop;
      for (const k of limbs) q[k] = mix(up[k], low[k]!, u);
      const half = 4 * u * (1 - u);
      q.hfX -= 11 * half;
      q.hfY -= 6 * half;
      if (this.act === "kick")
        for (const k of ["pX", "pY", "pA"] as const) q[k] = mix(up[k], q[k], u); // he is already in her arms
      q.roll = (lies ? q.roll : poses.flop.roll * dir) * u;
      q.over = u;
      q.square = 1;
      q.haunch = q.tuck = q.wrap = 0;
      if (lies && !this.flat) {
        q.happy = 0;
        q.open = this.act === "nap" ? 0.5 : 1;
      }
      if (!lies) {
        q.fore = 0;
        q.lie = -0.05;
      }
      if (lies && p.lie < 0.05 && !(this.since > 0.46 && p.square > 0.9 && p.hipY > -22))
        q.lie = -0.08 * ease((this.since - 0.2) / 0.2); // a little the other way first
    } else if (this.asleep && this.since < 1.1) q.open = 0.6 * (1 - ease((this.since - 0.6) / 0.5)); // not before she is down
    if (this.since === 0) {
      const sink = q.hipY - p.hipY + q.chestY - p.chestY;
      this.sinks = sink > 0;
      this.going = sink > 0 ? 0 : 1;
      this.weight =
        this.mode === "ground" && !moving && !hasty && weighty.has(this.act)
          ? min(
              1,
              max(
                abs(q.hipY - p.hipY),
                abs(q.chestY - p.chestY),
                abs(q.square - p.square) * 13,
                abs(q.tuck - p.tuck) * 10,
              ) / 11,
            ) * clamp((this.until - 0.25) / 0.6, 0, 1)
          : 0;
    }
    this.since += dt;
    this.thud += dt;
    const heavy = marla ? 1.12 : 0.88,
      load = moving ? 0 : this.weight;
    if (this.sinks && load && this.since > 0.2 && q.hipY - p.hipY + q.chestY - p.chestY < 2.5) {
      this.sinks = false;
      this.thud = 0;
      this.heft = load;
      this.squashV -= (marla ? 3 : 2) * load;
    } // there. and then the rest of her arrives
    if (this.thud < 1) {
      const k = this.heft * (this.thud / 0.12) * Math.exp(1 - this.thud / 0.12);
      q.hipX -= 0.9 * k;
      q.headY += 1.4 * k;
    } // it settles once. she is a cat, not a pudding
    const u = this.landed;
    if (this.mode !== "ground") {
      if (this.mode !== "air") cat.level = 0;
      else q.roll -= this.spin * 0.6;
    } else {
      cat.level += (1 - cat.level) * toward(dt, 30);
      if (u < 0.5 && this.act !== "big" && q.square < 0.5) {
        // down: front paws, then everything folds over them, then the hind legs, and only then she comes up again
        const fold = ease(u / 0.07) * (1 - ease((u - (marla ? 0.16 : 0.1)) / 0.2)) * this.hit,
          behind = 1 - ease((u - 0.02) / 0.11);
        q.chestY += fold * 5;
        q.chestX += fold * 4;
        q.headY = min(-25, q.headY + fold * 12);
        q.headX += fold * 6;
        q.hipX += fold * 4;
        q.hipY += fold * 3 - behind * 17;
        q.hnX -= behind * 18 - fold * 5;
        q.hfX -= behind * 14 - fold * 5;
        q.hnY -= behind * 15;
        q.hfY -= behind * 11;
        q.haunch *= 1 - behind;
        q.earL += fold * 0.4;
        q.earR += fold * 0.4;
      }
    }
    if (!held) this.spin += (lean - this.spin) * toward(dt, this.mode === "air" ? 13 : 16);
    const fresh =
      this.mode === "ground" && !moving && u > 0.2
        ? 1 - ease((this.clock - 0.2 - load * 0.35) / 0.5)
        : 0;
    if (fresh > 0)
      for (const [x, y] of [
        ["fnX", "fnY"],
        ["ffX", "ffY"],
        ["hnX", "hnY"],
        ["hfX", "hfY"],
      ] as const) {
        const d = abs(q[x] - p[x]) * (1 - load * 0.35);
        if (q[y] > -3 && q[y] < 3 && q.over < 0.5 && q.tuck < 0.5)
          q[y] -= min(7, max(0, d - 3) * 0.6 * fresh);
      } // a paw that has to be somewhere else is picked up and put down there, it does not slide

    if (this.came > 0.2 && !quick && !moving)
      Object.assign(q, {
        hipX: -20,
        hipY: -33,
        hipR: 15,
        chestX: 16,
        chestY: -35,
        chestR: 14,
        headX: 30,
        headY: -58,
        yaw: 0.6 * dir,
        square: 0,
        haunch: 0,
        tuck: 0,
        fnX: 13,
        ffX: 22,
        hnX: -23,
        hfX: -14,
        tail: 2.2,
      }); // first she stands
    const over = this.mode === "ground" && p.lie > 0.02;
    for (const k in q) {
      const key = k as keyof Pose,
        aim = key === "yaw" || key === "pitch" || key === "roll";
      let r = rates[key] ?? (held ? 24 : quick ? 26 : rate);
      if (this.treads && key in this.tread0) {
        this.pace2[key] = clamp((q[key] - p[key]) / max(dt, 0.004), -300, 300);
        p[key] = q[key];
        continue;
      }
      if (aim) r = quick ? 13 : marla ? 8 : 11;
      else if (key === "gazeX" || key === "gazeY") r = marla ? 24 : 34;
      else if (springy.has(key))
        r =
          (key === "fan" ? 15 : marla ? (key[2] === "L" || key[3] === "L" ? 8 : 12) : 18) *
          (key !== "fan" && abs(q[key]) < abs(p[key]) ? 0.6 : 1);
      else if (key === "open" && this.mull?.you && this.shut < 0) r = 6;
      else if (held && (key === "tail" || key === "curl")) r = 16;
      if (
        !quick &&
        nod.on &&
        nod.t > -0.06 &&
        !moving &&
        (key === "square" || (late[key] && !key.startsWith("head")))
      )
        r *= 0.3; // the body hears about it last
      if (over && limbSet.has(key)) r = 24;
      const turn = load > 0 && !over ? turns[key] : undefined;
      if (turn) {
        const t = this.since / heavy - turn[this.going];
        r = mix(
          r,
          ((key[2] === "Y" ? 13 : 8) * ease(t / 0.16) + 0.4) / heavy,
          load * (1 - ease((t - 0.5) / 0.3)),
        );
        if (r < 4) this.pace2[key] *= Math.exp(-30 * dt);
      } // whatever waits for its turn stands still
      else if (!over && fresh > 0 && r > 12 && late[key]) r = mix(r, 12 * late[key]!, fresh); // one after the other: hips, chest, head, and the paws take turns
      if (key === "lie" && this.mode === "ground") {
        if (q.lie < 0.5) {
          this.flat = false;
          r = hasty ? 14 : 4 / heavy;
          if (p.lie > 0.02 && p.lie + this.pace2.lie * dt < 0.04) this.since = 0;
        } else if (!this.flat) {
          this.pace2.lie += (marla ? 4 + 28 * max(0, p.lie) : 5.5 + 36 * max(0, p.lie)) * dt;
          p.lie += this.pace2.lie * dt;
          if (p.lie > 1) {
            p.lie = 1;
            this.pace2.lie = -1.5;
            this.flat = true;
            this.thud = 0;
            this.heft = 1;
            this.squashV = marla ? -7 : -5;
            world.fx.puff(this.x, this.y, size * 0.8);
          }
          continue;
        } // and over she goes, slowly and then all at once
      }
      if (springy.has(key)) {
        const z = aim ? 0.7 : 0.5,
          w = r * 2,
          d = w * Math.sqrt(1 - z * z),
          x = p[key] - q[key],
          v = this.pace2[key],
          e = Math.exp(-z * w * dt),
          c = Math.cos(d * dt),
          s = sin(d * dt) / d;
        p[key] = q[key] + e * (x * c + (v + z * w * x) * s);
        this.pace2[key] = e * (v * c - (w * w * x + z * w * v) * s);
        continue;
      } // a little too far, and back
      const w = r * 2,
        v = this.pace2[key],
        x = p[key] - q[key],
        e = Math.exp(-w * dt),
        m = (v + w * x) * dt;
      p[key] = q[key] + (x + m) * e;
      this.pace2[key] = (v - w * m) * e;
    }
    for (const [i, x, y] of [
      [0, "fnX", "fnY"],
      [1, "ffX", "ffY"],
    ] as const) {
      const a = atan2(p[y] - p.chestY, p[x] - p.chestX),
        to =
          this.goal === undefined
            ? clamp((sin(a) * this.pace2[x] - Math.cos(a) * this.pace2[y]) * 0.0045, -0.8, 0.8)
            : 0,
        h = min(dt, 0.03);
      this.looseV[i] += ((to - cat.loose[i]) * 1100 - this.looseV[i] * 24) * h;
      cat.loose[i] += this.looseV[i] * h;
    }
    const fold = p.tuck > 0.5 ? 1 : 0;
    if (fold !== this.folded) {
      this.folded = fold;
      this.squashV -= 1.6;
    }
    this.squashV += (-this.squash * 420 - this.squashV * 31) * dt;
    this.squash += this.squashV * dt;
    p.sy = q.sy * (1 + this.squash);
    p.sx = q.sx * (1 - this.squash * 0.7);
    p.spin = this.spin;
    if (this.act !== "spin" && this.act !== "circle") {
      this.cat.whirl = undefined;
      this.phi = Math.atan2(sin(this.phi), Math.cos(this.phi));
      const looks =
          this.mode === "ground" &&
          this.act !== "run" &&
          cos(this.phi) * dir < -0.98 &&
          q.yaw * dir > 0.35 &&
          p.yaw * dir < 0.25,
        to =
          looks || (nod.on && nod.t > -0.06 && !moving)
            ? this.phi
            : dir > 0
              ? 0
              : this.phi < -0.1
                ? -PI
                : PI,
        w = this.mode !== "ground" ? 22 : this.act === "run" ? 24 : marla ? 7.5 : 9.5,
        x = this.phi - to,
        m = (this.phiV + w * x) * dt,
        e = Math.exp(-w * dt);
      this.phi = to + (x + m) * e;
      this.phiV = (this.phiV - w * m) * e;
    } else this.phiV = 0; // her head goes first
    cat.turn = Math.cos(this.phi);
    if (abs(cat.turn) > 0.999) cat.turn = sign(cat.turn);
    cat.away = sin(this.phi) < -0.03;
    const head =
      this.phi +
      clamp((dir > 0 ? 0 : this.phi < 0 ? -PI : PI) - this.phi, -0.65, 0.65) *
        min(1, abs(this.phiV) / 2);
    cat.nape = sin(head) < -0.03 && abs(Math.cos(head)) < 0.86;
    const vx = (this.x - this.was.x) / max(dt, 0.004) / size,
      vy = (this.y - this.was.y) / max(dt, 0.004) / size,
      jump = abs(this.x - this.was.x) + abs(this.y - this.was.y) > 260;
    this.was = { x: this.x, y: this.y };
    cat.vx += ((jump ? 0 : vx) - cat.vx) * toward(dt, 26);
    cat.vy += ((jump ? 0 : vy) - cat.vy) * toward(dt, 26);
  }
  /** How long she can wait for the next picture, in milliseconds. */
  get beat() {
    if (!this.visible) return 30;
    if (this.mode !== "ground" || this.act === "run" || this.act === "spin" || this.glide)
      return 7.6;
    return this.goal !== undefined ||
      this.sink > 0 ||
      this.petting > 0 ||
      abs(this.squash) > 0.004 ||
      this.since < 1.4 ||
      brisk.has(this.act)
      ? 15
      : 30;
  }
  private grasp: Cat["prop"] = "front";
  private tick = 0;
  /** Her paws close on him exactly where he is. From there on he goes where they go. */
  seize(x: number, y: number, a: number) {
    const p = this.cat.pose,
      d = this.cat.facing;
    p.pX = ((x - this.x) * d) / this.size;
    p.pY = (y - this.y) / this.size;
    p.pA = a * d;
    this.pace2.pX = this.pace2.pY = this.pace2.pA = 0;
    this.grasp = "front";
  }
  /** Where he is in the document while she has him. */
  get hands() {
    const p = this.cat.pose,
      d = this.cat.facing,
      s = this.size;
    if (p.lie < 0.5) return { x: this.x + p.pX * d * s, y: this.y + p.pY * s, a: p.pA * d };
    return {
      x: this.x - (p.pY + 36) * d * s,
      y: this.y + (p.pX - p.hipR * 0.94) * s,
      a: (p.pA + PI / 2) * d,
    };
  }
  /** Round on the spot, a whole number of times. Returns how far she has come. */
  private goRound(t: number, pace: number, bend: number) {
    const from = 0.26,
      T = this.until - from - 0.12,
      u = clamp((t - from) / T, 0, 1),
      total = max(1, Math.round(T * pace)) * PI * 2,
      a = 0.3,
      v = 1 / (1 - a); // gets going, goes round, slows down, and ends up facing the way she started
    const s =
      u < a
        ? (v * u * u) / (2 * a)
        : u > 1 - a
          ? 1 - (v * (1 - u) ** 2) / (2 * a)
          : v * (u - a / 2);
    this.phi = this.cat.facing > 0 ? 0 : PI;
    this.cat.whirl =
      u > 0 && u < 1
        ? { bend: bend * ease(u / 0.2) * (1 - ease((u - 0.8) / 0.2)), phi: s * total }
        : undefined;
    return s * total;
  }
  /** It was there the whole time. It moves. It must be caught. */
  tailPlay() {
    this.pulls = 0;
    this.do("tail", 5.6, () => {
      this.do("front", 2.6);
      this.emote("what");
    });
  }

  /** Whatever the landscape covers is gone, down to the last twig. Between two lines, or everywhere. */
  private carve(c: CanvasRenderingContext2D, from = -1e5, to = 1e5) {
    const land = this.world.options.scenery?.canvas;
    if (!land) return;
    const { dpr, size } = this,
      r = land.getBoundingClientRect(),
      x = this.x - OX * size,
      y = this.y - this.oy * size;
    c.save();
    c.setTransform(dpr, 0, 0, dpr, -x * dpr, -y * dpr);
    c.beginPath();
    c.rect(from, y, to - from, BOX * size);
    c.clip();
    c.globalCompositeOperation = "destination-out";
    for (let i = 0; i < 2; i++)
      c.drawImage(land, r.left + view.x, r.top + view.y, r.width, r.height);
    c.restore(); // twice, for the soft edge
  }

  draw(dt: number) {
    const { ctx, size, dpr, cat } = this,
      sy = this.y - view.y,
      shown = this.mode !== "away" && this.sink < 0.995 && sy > -150 && sy < view.h + 200,
      loose = this.mode !== "ground";
    this.canvas.style.visibility = shown ? "visible" : "hidden";
    this.handle.style.visibility = shown && this.sink < 0.1 && !this.veil ? "visible" : "hidden";
    if (!shown) return;
    // She is drawn as often as she needs it: every frame when she moves, a few times a second when she sleeps.
    // Where she is changes every frame; how she looks is drawn as often as the device can afford.
    this.canvas.style.transform = `translate3d(${this.x - OX * size}px,${this.y - this.oy * size}px,0)`;
    this.handle.style.transform = `translate3d(${this.x - 39 * size}px,${this.y - (this.asleep || this.act === "loaf" || this.act === "flop" || this.act === "kick" ? 66 : this.act === "hang" ? 40 : 92) * size}px,0)`;
    if (this.zoomies > 0 && this.cat.pose.blur > 0.5 && (this.ghosted -= dt) < 0) {
      this.ghosted = small ? 0.09 : 0.05;
      this.world.fx.ghost(this.canvas, this.canvas.style.transform);
    } // too fast for one picture
    this.frame +=
      dt *
      (calm.matches
        ? 2
        : this.cat.pose.blur > 0.5
          ? small
            ? 24
            : 30
          : loose ||
              brisk.has(this.act) ||
              cat.pose.purr > 0.5 ||
              abs(this.squash) > 0.015 ||
              this.since < 1.4 ||
              this.thud < 1
            ? small
              ? 30
              : 40
            : still.has(this.act)
              ? 10
              : small
                ? 12
                : 18);
    if (this.frame < 1) return;
    this.frame %= 1;
    const oy = min(OY, BOX - 26 - cat.below);
    if (oy !== this.oy) {
      this.oy = oy;
      this.canvas.style.transform = `translate3d(${this.x - OX * size}px,${this.y - oy * size}px,0)`;
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    ctx.setTransform(size * dpr, 0, 0, size * dpr, OX * size * dpr, this.oy * size * dpr);
    const halo =
        this.perch?.dataset.halo !== undefined || (this.world.options.halo?.(this.y) ?? false),
      over = this.sink > 0;
    ctx.save();
    if (over) {
      ctx.beginPath();
      ctx.rect(-OX, -this.oy, BOX, this.oy + 1);
      ctx.clip();
    }
    const v = this.veil;
    if (v) {
      const x = (v.x - this.x) / size;
      ctx.beginPath();
      if (v.side > 0) ctx.rect(x, -this.oy, BOX, BOX);
      else ctx.rect(x - BOX, -this.oy, BOX, BOX);
      ctx.clip();
    }
    this.cat.cover =
      this.mode === "ground" && this.act === "drape" && this.perch
        ? kindOf(this.perch) === "branch"
          ? (c) => this.carve(c)
          : (c) => c.clearRect(-OX, 0, BOX, BOX)
        : undefined;
    ctx.translate(0, this.sink * 108);
    this.cat.riding = this.mode === "swing";
    this.cat.prop =
      this.world.toy.mode === "lap" && this.world.toy.holder === this
        ? this.grasp === "front" && this.clock < 0.6 && cat.pose.headY > -50 && cat.pose.lie < 0.1
          ? "mid"
          : this.grasp
        : undefined; // picking him up, her head is still in front of him
    if (this.act === "brawl" && this.clock > 0.07) this.cat.brawl(ctx, this.clock + 0.1);
    else this.cat.draw(ctx, halo);
    ctx.restore();
    if (v) this.carve(ctx, v.x - v.half * 2, v.x + v.half * 2);
    if (over && this.sink < 0.75) this.cat.clutch(ctx);
    if (v?.out && (this.x - v.x) * v.side > 80 * size) this.veil = undefined;
  }
}

/** Fishy is a thing, so he is always somewhere: on a ledge, in your hand, in the air or in Marla's mouth. */
export class Toy {
  readonly canvas = document.createElement("canvas");
  readonly handle = document.createElement("div");
  x = 0;
  y = 0;
  vx = 0;
  vy = 0; /** Whose paws he is in, while he is in somebody's. */
  holder?: Resident;
  mode: "away" | "lie" | "held" | "fly" | "mouth" | "lap" = "away";
  perch?: HTMLElement;
  along = 0;
  rested = 0;
  thrown = false;
  /** Still a little above the ground. */ drop = 0;
  angle = 0;
  /** Where he is being shuffled to, and how fast. */ private want?: number;
  private push = 0;
  private va = 0;
  private frame = 1;
  private boil = 0;
  private dpr = 1;
  constructor(
    readonly world: Household,
    readonly size: number,
  ) {
    const w = 64 * size;
    this.dpr = min(2, devicePixelRatio || 1);
    this.canvas.width = this.canvas.height = Math.round(w * this.dpr);
    this.canvas.style.cssText = `position:absolute;left:0;top:0;width:${w}px;height:${w}px;pointer-events:none;will-change:transform`;
    this.handle.style.cssText = `position:absolute;left:0;top:0;width:44px;height:44px;border-radius:50%;pointer-events:auto;cursor:grab;touch-action:none;-webkit-tap-highlight-color:transparent;user-select:none`;
    this.handle.title = "Fishy";
    this.handle.style.zIndex = "1";
    drag(
      this.handle,
      {
        start: () => {
          this.mode = "held";
          this.perch = undefined;
          for (const c of world.cats) if (!c.asleep) c.perk = 3;
        },
        end: (vx, vy) => {
          this.thrown = true;
          this.fall(this.x, this.y, vx, vy);
        },
        tap: () => {
          const duel = this.mode === "lie" && world.duel();
          if (duel) return;
          this.thrown = true;
          this.fall(this.x, this.y - 8, between(-120, 120), -520);
        },
      },
      world.options.signal,
    );
  }
  get visible() {
    const s = this.y - view.y;
    return (
      this.mode !== "away" && this.mode !== "mouth" && this.mode !== "lap" && s > 30 && s < view.h
    );
  }
  get reachable() {
    return this.mode === "lie" || this.mode === "away";
  }
  put(perch: HTMLElement, along: number) {
    const l = ledge(perch);
    this.mode = "lie";
    this.perch = perch;
    this.want = undefined;
    this.push = 0;
    this.along = clamp(along, 14, max(14, l.width - 14));
    this.rested = 0;
  }
  fall(x: number, y: number, vx: number, vy: number) {
    this.mode = "fly";
    this.perch = undefined;
    this.x = x;
    this.y = y;
    this.vx = vx;
    this.vy = vy;
    this.va = clamp(vx / 120, -9, 9);
  }
  update(dt: number) {
    const { world, size } = this;
    this.rested += dt;
    if (this.mode === "lie" && this.perch) {
      const l = ledge(this.perch),
        near = 46 * size,
        low = 14,
        high = max(low, l.width - low),
        taken = world.shunt
          ? []
          : world.cats
              .filter(
                (c) =>
                  c.perch === this.perch &&
                  c.mode === "ground" &&
                  !c.moving &&
                  ![
                    "pick",
                    "bat",
                    "shunt",
                    "crouch",
                    "wiggle",
                    "nudge",
                    "sniff",
                    "front",
                    "circle",
                  ].includes(c.act),
              )
              .map((c) => c.along),
        free = (x: number) => x >= low && x <= high && taken.every((c) => abs(x - c) >= near - 1);
      if (this.want !== undefined ? !free(this.want) : !free(this.along)) {
        // nobody sits on him. he picks one spot and rolls there. if there is none, he stays where he is and puts up with it
        this.want = taken
          .flatMap((c) => [c - near - 4, c + near + 4])
          .filter(free)
          .sort((a, b) => abs(a - this.along) - abs(b - this.along))[0];
      }
      if (this.want !== undefined) {
        const w = 7,
          x = this.along - this.want,
          m = (this.push + w * x) * dt,
          e = Math.exp(-w * dt);
        this.along = this.want + (x + m) * e;
        this.push = (this.push - w * m) * e;
        this.angle += clamp(this.push / (260 * size), -0.5, 0.5) * dt * 9;
        if (abs(x) < 0.5 && abs(this.push) < 4) {
          this.want = undefined;
          this.push = 0;
        }
      } else this.push = 0;
      this.angle = Math.atan2(sin(this.angle), Math.cos(this.angle));
      this.drop += -this.drop * toward(dt, 14);
      this.x = l.left + this.along;
      this.y = l.y + dip(this.perch, clamp(this.along, 0, l.width)) - this.drop;
      if (world.shunt?.c.act !== "shunt") this.angle += -this.angle * toward(dt, 10);
    } else if (this.mode === "held") {
      const k = min(1, dt * 24),
        nx = world.pointer.x + view.x;
      this.angle += (clamp((nx - this.x) / 60, -1, 1) - this.angle) * toward(dt, 12);
      this.x += (nx - this.x) * k;
      this.y += (world.pointer.y + view.y + 10 * size - this.y) * k;
    } else if (this.mode === "fly") {
      const before = this.y,
        wide = document.documentElement.clientWidth;
      this.vy = min(this.vy + 2400 * dt, 2000);
      this.x += this.vx * dt;
      this.y += this.vy * dt;
      this.vx *= 0.99;
      this.angle += this.va * dt;
      if (this.x < 24 || this.x > wide - 24) {
        this.vx *= -0.6;
        this.va *= -1;
        this.x = clamp(this.x, 24, wide - 24);
      }
      if (this.vy > 0)
        for (const el of world.perches) {
          if (kindOf(el) === "cue") continue;
          const l = ledge(el),
            y = l.y + dip(el, this.x - l.left);
          if (before > y + 4 || this.y < y || this.x < l.left || this.x > l.left + l.width)
            continue;
          this.y = y;
          if (this.vy > 1050 && this.visible) world.fx.puff(this.x, this.y, size * 0.7);
          if (this.vy > 320) {
            this.vy *= -0.36;
            this.vx *= 0.7;
            this.va *= 0.5;
          } else {
            this.angle = ((this.angle + PI) % (2 * PI)) - PI;
            this.put(el, this.x - l.left);
            if (this.thrown) {
              this.thrown = false;
              world.fetch();
            }
          }
          break;
        }
      if (this.y > view.y + view.h + 160) {
        this.mode = "away";
        this.thrown = false;
        world.lost();
      }
    }
    if (this.mode === "lap") {
      const c = this.holder ?? world.marla;
      const h = c.hands;
      this.x = h.x;
      this.y = h.y + 10 * size;
      this.angle = h.a;
      if (!["hug", "kick", "lift", "brood", "patter", "brawl"].includes(c.act)) {
        if (c.mode === "ground" && c.perch && this.y > c.y - 46 * size) {
          const p = c.perch,
            y = this.y;
          this.put(p, h.x - ledge(p).left);
          this.drop = c.y - y;
        } else this.fall(this.x, this.y, c.cat.facing * 60, -60);
      }
    } // whatever happened, he is back, and he is exactly where she let go of him
    const shown = this.visible || this.mode === "held" || this.mode === "fly";
    this.canvas.style.visibility = this.handle.style.visibility = shown ? "visible" : "hidden";
    if (!shown) return;
    const w = 64 * size;
    this.canvas.style.transform = `translate3d(${this.x - w / 2}px,${this.y - w / 2 - 10 * size}px,0) rotate(${this.angle}rad)`;
    this.handle.style.transform = `translate3d(${this.x - 22}px,${this.y - 32}px,0)`;
    if ((this.frame += dt * 5) < 1) return;
    this.frame = 0;
    const c = this.canvas.getContext("2d")!,
      k = new Pencil(c, world.theme.paper);
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, 9999, 9999);
    c.setTransform(
      size * this.dpr,
      0,
      0,
      size * this.dpr,
      this.canvas.width / 2,
      this.canvas.height / 2,
    );
    c.lineJoin = c.lineCap = "round";
    k.seed(40 + (calm.matches ? 0 : (this.boil = (this.boil + 1) % 3)));
    fish(k, FISH, world.theme, 0, this.mode === "held" ? 0.7 : 0);
  }
}

export class Household {
  readonly theme: Theme;
  readonly marla: Resident;
  readonly manuka: Resident;
  readonly cats: Resident[];
  readonly toy: Toy;
  readonly impact: Impact;
  readonly layer = document.createElement("div");
  readonly perches: HTMLElement[];
  readonly fx: Fx;
  readonly fly: Fly;
  /** Who turned up last and how, so the next one does it differently. */
  appeared = { at: 0, kind: "" };
  private mouse = false;
  private readonly restore = new WeakMap<HTMLElement, () => void>();
  pointer = { x: view.w / 2, y: view.h / 2 };
  /** Seconds since the pointer moved, since anything happened, and since the page was scrolled, and in which direction. */
  still = 99;
  idle = 0;
  scrolled = 99;
  heading = 1;
  /** The star on its thread, if this page has one within reach. */
  star?: Star;
  /** For dev/board.html: how fast time runs, and somebody else who decides what comes next. */
  rate = 1;
  debug?: { rest(cat: Resident): void };
  /** Called whenever a cat starts doing something else. */
  changed?: (cat: Resident) => void;
  private speed = 0;
  private wary = 0;
  private together = between(22, 30);
  private spark = between(9, 14);
  private waited = new Map<HTMLElement, number>();
  private wanted = false;
  private last = "";

  constructor(readonly options: Options) {
    this.theme = { ...theme, ...options.theme };
    this.layer.setAttribute("aria-hidden", "true");
    this.layer.style.cssText =
      "position:absolute;inset:0;overflow:clip;pointer-events:none;z-index:40";
    options.host.append(this.layer);
    this.perches = [...options.host.querySelectorAll<HTMLElement>("[data-perch]")];
    const size = (options.size ?? 1) * clamp(view.w / 1300, 0.74, 1.12);
    this.marla = new Resident(this, "Marla", "tabby", size);
    this.manuka = new Resident(this, "Manuka", "calico", size);
    this.cats = [this.marla, this.manuka];
    this.toy = new Toy(this, size);
    this.impact = new Impact(options.host, this.theme);
    const { signal } = options;
    for (const c of [this.toy, ...this.cats]) this.layer.append(c.canvas, c.handle);
    this.fx = new Fx(this.layer, this.theme, () => calm.matches);
    this.fly = new Fly(this.layer, this.theme, signal);
    let moved = 0,
      top = view.y;
    for (const type of ["pointermove", "pointerdown"] as const)
      addEventListener(
        type,
        (e) => {
          this.speed =
            hypot(e.clientX - this.pointer.x, e.clientY - this.pointer.y) /
            max(1, e.timeStamp - moved);
          moved = e.timeStamp;
          this.pointer.x = e.clientX;
          this.pointer.y = e.clientY;
          this.still = this.idle = 0;
          this.mouse = e.pointerType === "mouse";
          if (this.mouse) this.startle();
        },
        { passive: true, signal },
      );
    addEventListener(
      "scroll",
      () => {
        look();
        this.idle = this.scrolled = 0;
        if (abs(view.y - top) > 3) {
          this.heading = view.y > top ? 1 : -1;
          top = view.y;
        }
      },
      { passive: true, signal },
    );
    addEventListener(
      "keydown",
      () => {
        this.idle = 0;
      },
      { signal },
    );
    addEventListener(
      "resize",
      () => {
        look();
        for (const c of this.cats) c.resize();
      },
      { signal },
    );
    for (const el of this.perches) {
      if (kindOf(el) === "project")
        el.addEventListener(
          "pointerenter",
          () => {
            const c = this.cats.find((q) => q.perch === el && !q.busy && q.act !== "peer");
            if (c && c.energy < 0.6) this.admire(c);
          },
          { signal },
        );
      if (!el.dataset.cue) continue;
      this.waited.set(el, 0);
      document.querySelector<HTMLElement>(el.dataset.cue)!.addEventListener(
        "click",
        () => {
          // finally
          this.waited.set(el, -90);
          const m = this.manuka;
          if (!m.visible || m.mode !== "ground") return;
          this.slam(m, 170);
          m.do("front", 3);
          m.perk = 3;
          m.emote("heart");
        },
        { signal },
      );
    }
  }
  /** Manuka is already there when you arrive. Marla turns up a moment later, with Fishy. */
  start(marla: HTMLElement | null, manuka: HTMLElement | null, delay = 0) {
    if (marla) this.toy.put(marla, ledge(marla).width * (view.w < 700 ? 0.2 : 0.3));
    const begun = performance.now();
    let last = begun,
      met = false;
    if (manuka && !calm.matches && inView(manuka)) {
      this.manuka.place(manuka);
      this.settle(this.manuka);
    }
    let gear = 30;
    const loop = (now: number) => {
      if (this.options.signal.aborted) return;
      requestAnimationFrame(loop);
      const beat = this.impact.running ? 7.6 : this.beat;
      if (now - last < beat) return;
      if (beat < gear) last = max(last, now - 17);
      gear = beat;
      /* no leap starts with a jolt */ const dt = clamp((now - last) / 1000, 0, 0.05) * this.rate;
      if (dt <= 0) return;
      last = now;
      if (this.impact.running) return this.impact.update(dt); // time stands still
      this.still += dt;
      this.idle += dt;
      this.scrolled += dt;
      this.wary -= dt;
      this.star?.update(dt);
      if (!met && now - begun > delay) {
        met = true;
        if (marla && !calm.matches && inView(marla)) this.marla.peek(marla, -1);
      }
      for (const c of this.cats) {
        if (!met && c === this.marla) continue;
        c.update(dt);
        c.draw(dt);
      }
      this.toy.update(dt);
      if (!calm.matches) {
        this.direct(dt);
        this.shunting(dt);
        this.lifting(dt);
        this.tagging(dt);
        this.teasing(dt);
        this.fly.update(dt);
        this.buzz(dt);
        this.hunting(dt);
        this.zapping(dt);
        this.teetering(dt);
        this.swaying(dt);
      }
    };
    requestAnimationFrame(loop);
    return this;
  }
  /** Milliseconds between two looks. Whatever crosses the page gets every picture the screen can show up to 120 a second, a paw gets 60, and a sleeping cat 30. */
  private get beat() {
    const ms = min(...this.cats.map((c) => c.beat));
    if (
      ms < 10 ||
      this.hunt ||
      this.zap ||
      this.toy.mode === "fly" ||
      this.toy.mode === "held" ||
      this.star?.held
    )
      return 7.6;
    return min(
      ms,
      this.teeter ||
        (this.star && !this.star.quiet) ||
        (this.fly.mode !== "off" && this.fly.mode !== "gone")
        ? 15
        : 30,
    );
  }
  /** The trunk, if it is in view. */
  tree() {
    const r = this.options.scenery?.trunk.getBoundingClientRect();
    return r && r.width && r.bottom > 160 && r.bottom < view.h + 10
      ? { x: r.left + view.x + r.width / 2, y: r.bottom + view.y, half: r.width / 2 }
      : undefined;
  }
  leave() {
    this.layer.remove();
    this.impact.remove();
  }
  /** Impact frames around something. Small, short, and not often: there is a page to read. */
  slam(at: Resident | Toy, reach = 130) {
    if (calm.matches) return;
    this.disturb(at.x, at.y, reach > 180);
    const s = (at as Resident).size,
      x = at.x - view.x,
      y = at.y - view.y - (at instanceof Toy ? 8 : 46) * s,
      cast: Actor[] = this.cats
        .filter((c) => c.visible && (c === at || hypot(c.x - at.x, c.y - at.y) < reach * 0.9))
        .map((c) => ({
          canvas: c.canvas,
          x: c.x - view.x,
          y: c.y - view.y - 46 * s,
          left: c.x - OX * s - view.x,
          top: c.y - c.oy * s - view.y,
        }));
    if (at instanceof Toy)
      cast.push({ canvas: at.canvas, x, y, left: x - 32 * s, top: y - 32 * s });
    this.impact.hit(x, y, cast, reach * s);
  }

  // ---------------------------------------------------------------- showing the way
  private rects = new WeakMap<HTMLElement, { at: number; r: DOMRect; y: number }>();
  /** Where the call to action is in the window. Measured a few times a second, not every frame. */
  private button(cue: HTMLElement) {
    const known = this.rects.get(cue),
      now = performance.now();
    if (known && now - known.at < 300) {
      const dy = known.y - view.y;
      return new DOMRect(known.r.x, known.r.y + dy, known.r.width, known.r.height);
    }
    const r = document.querySelector(cue.dataset.cue!)!.getBoundingClientRect();
    this.rects.set(cue, { at: now, r, y: view.y });
    return r;
  }
  /** The direction from a cue to its call to action. */
  aim(cue: HTMLElement) {
    const a = cue.getBoundingClientRect(),
      b = this.button(cue);
    return b.left + b.width / 2 > a.left + a.width / 2 ? 1 : -1;
  }
  /** How far up or down the button is from her shoulder. */
  slant(c: Resident) {
    const cue = c.perch?.dataset.cue ? c.perch : this.cue;
    if (!cue) return 0;
    const b = this.button(cue);
    return Math.atan2(
      b.top + b.height / 2 - (c.y - view.y - 38 * c.size),
      max(30, c.cat.facing > 0 ? b.left + 20 - c.x : c.x - b.right + 20),
    );
  }
  private cue?: HTMLElement;
  private dangled = false;
  private lured = 0;
  private asked = 0;
  /** Most of the time they are cats on a hill. Something big happens, and then nothing does for a while. */
  private calmFor(seconds: number) {
    this.spark = max(this.spark, seconds);
    this.together = max(this.together, seconds * 0.8);
  }
  private direct(dt: number) {
    if (import.meta.env.DEV && this.debug) return;
    const { manuka: m, marla: a } = this;
    this.spark -= dt;
    for (const [cue, t] of this.waited) {
      const r = this.button(cue),
        seen = r.top > 60 && r.bottom < view.h;
      this.waited.set(cue, seen ? t + dt : min(t, 0));
      if (
        seen &&
        t > parseFloat(cue.dataset.wait ?? "14") &&
        ledge(cue).width &&
        !m.busy &&
        m.perch &&
        m.visible &&
        this.toy.mode !== "held"
      ) {
        this.waited.set(cue, -min(120, 30 + 30 * this.asked++));
        this.show(cue);
        return;
      }
    }
    if (this.star?.held && !this.dangled) {
      this.dangled = true;
      for (const c of this.cats) if (!c.asleep) c.perk = 2;
    } else if (this.dangled && !this.star?.held) {
      // somebody is playing. that is an invitation
      this.dangled = false;
      if (
        m.mode === "ground" &&
        !m.busy &&
        this.star!.speed > 1 &&
        performance.now() > this.lured &&
        this.playStar(m)
      )
        this.lured = performance.now() + 14000;
    }
    if (this.wanted && !a.busy) this.fetch();
    this.stalk(dt);
    const gap = m.x - a.x;
    if (
      m.mode === "ground" &&
      a.mode === "ground" &&
      !m.moving &&
      !a.moving &&
      !m.sink &&
      !a.sink &&
      m.fond < 0 &&
      a.fond < 0 &&
      m.zoomies <= 0 &&
      a.zoomies <= 0 &&
      !this.hunt &&
      abs(m.y - a.y) < 40 &&
      abs(gap) < 84 * m.size &&
      ![m.act, a.act].some((x) => ["wash", "big", "sleep", "nap", "push", "insist"].includes(x))
    ) {
      // a little room, please
      const c = a.busy || a.act === "knead" ? m : a,
        l = ledge(c.perch!),
        away = (c === m ? sign(gap) : -sign(gap)) || 1,
        to = c.along + away * 110 * c.size;
      if (c.busy) {
        /* she is about to leave anyway */
      } else if (to > 30 && to < l.width - 30) c.walk(to);
      else {
        const on = this.choose(c, c.perch);
        if (on) c.leap(on);
        else c.walk(c.along - away * 200 * c.size);
      }
    }
    this.together -= dt;
    if (this.together < 0) {
      this.together = 4;
      if (this.duet()) {
        this.together = between(34, 52);
        this.spark = max(this.spark, between(16, 24));
      }
    }
  }
  /** You have read all of it. There is one thing left to do, and she cannot believe she has to tell you. */
  show(cue: HTMLElement) {
    const m = this.manuka,
      spot = ledge(cue),
      { marla: a } = this;
    this.cue = cue;
    if (
      a.mode !== "away" &&
      abs(a.spot.y - spot.y) < 60 &&
      abs(a.spot.x - spot.left - spot.width / 2) < 115 * a.size
    ) {
      // Marla is lying exactly there. of course she is
      this.waited.set(cue, parseFloat(cue.dataset.wait ?? "14") - 3);
      if (!a.busy && !a.asleep && a.perch) {
        const w = ledge(a.perch).width,
          d = 190 * a.size * (spot.left + spot.width / 2 > a.x ? -1 : 1);
        a.walk(a.along + d > 40 && a.along + d < w - 40 ? a.along + d : a.along - d);
      }
      return;
    }
    const point = () => {
      m.face(this.aim(cue));
      m.do("insist", 12.7, () =>
        m.do("front", 1.6, () => {
          m.emote("what");
          m.do("flop", 6, () => this.decide(m));
        }),
      ); // twelve seconds is a lot to ask of her
    };
    if (m.perch === cue) return point();
    const l = ledge(cue),
      here = ledge(m.perch!),
      x = l.left + l.width / 2;
    if (
      abs(l.y - m.y) < 30 &&
      kindOf(m.perch!) !== "text" &&
      x > here.left &&
      x < here.left + here.width
    )
      return m.walk(x - here.left, "walk", point);
    m.go(x, l.y, false, point, cue);
  }

  // ---------------------------------------------------------------- Fishy
  private lastDuel = -1e9;
  /** Their eyes meet. The wind drops. One of them is made of felt. */
  duel(): boolean {
    const { marla: m, toy } = this,
      on = toy.perch;
    if (
      calm.matches ||
      !on ||
      toy.mode !== "lie" ||
      !toy.visible ||
      m.mode !== "ground" ||
      m.busy ||
      m.cat.carrying ||
      performance.now() - this.lastDuel < 9000
    )
      return false;
    const l = ledge(on),
      z = m.size,
      gap = 190 * z,
      fits = (s: number) => toy.along + s * gap > 34 * z && toy.along + s * gap < l.width - 34 * z,
      near = sign(m.x - toy.x) || 1,
      side = fits(near) ? near : fits(-near) ? -near : 0;
    if (!side || l.width < 380 * z) return false;
    const go = m.go(
      toy.x + side * gap,
      toy.y,
      true,
      () => {
        if (toy.mode !== "lie") return m.do("front", 2);
        this.lastDuel = performance.now();
        m.face(-side);
        m.do("crouch", 0.7, () => {
          if (toy.mode !== "lie") return m.do("front", 2);
          this.impact.versus(m.y - view.y - 60 * z);
          const n = this.manuka;
          if (n.mode === "ground" && !n.busy && n.visible) {
            n.face(m.x - n.x);
            n.do("sit", 12);
          } // popcorn, please
          m.do("wiggle", 1.1, () => {
            if (toy.mode !== "lie") return m.do("front", 2);
            m.leap(on, "brawl", toy.along, true, true, 1.2);
          });
        });
      },
      on,
    );
    if (go) this.calmFor(between(30, 44));
    return go;
  }
  /** She has landed on him. Nobody can see anything from here on. */
  fight(m: Resident) {
    const { toy } = this;
    if (toy.mode !== "lie" || abs(toy.x - m.x) > 90 * m.size) return m.do("front", 2);
    this.take(m);
    this.slam(m, 170);
    m.do("brawl", 2.7, () => {
      if (toy.mode !== "lap") return m.do("front", 2);
      if (random() < 0.3) {
        // he wins sometimes
        toy.fall(m.x, m.y - 70 * m.size, -m.cat.facing * 130, -720);
        this.fx.pop(m.x, m.y - 50 * m.size, m.size * 1.4);
        m.emote("what");
        m.do("flop", 4.5, () => m.do("front", 2.6));
        return;
      }
      const { perch } = m;
      if (!perch) return m.do("front", 2);
      toy.mode = "fly";
      toy.perch = undefined;
      toy.x = m.x;
      toy.y = m.y - 60 * m.size;
      toy.vx = m.cat.facing * 40;
      toy.vy = -1080;
      m.do("crouch", 0.16, () => {
        m.prize = true;
        m.leap(
          perch,
          "hero",
          clamp(m.along + m.cat.facing * 70 * m.size, 40, ledge(perch).width - 40),
          true,
          true,
          6,
        );
      });
    });
  }
  /** A run-up, a jump, and both front paws on him. `then` is what she does with him. */
  private pounce(m: Resident, hurry: boolean, then: () => void): boolean {
    const { toy } = this,
      on = toy.perch;
    if (!on || toy.mode !== "lie") return false;
    const l = ledge(on),
      z = m.size,
      far = 175 * z,
      dir = sign(toy.x - m.x) || 1,
      side =
        toy.along - dir * far > 30 * z && toy.along - dir * far < l.width - 30 * z ? -dir : dir;
    const miss = () => toy.mode !== "lie" || toy.perch !== on,
      near = () => {
        if (miss()) return m.do("front", 1.5);
        m.face(toy.x - m.x);
        m.do("pick", 0.3, then);
      };
    if (toy.along + side * far < 30 * z || toy.along + side * far > l.width - 30 * z)
      return m.go(toy.x + side * 42 * z, toy.y, hurry, near, on); // no room for a run-up
    const jump = () => {
      if (miss()) return m.do("front", 1.5);
      m.face(toy.x - m.x);
      const fly = () => {
        m.errand = () => {
          if (miss()) return m.do("front", 1.5);
          m.dent(-6);
          m.face(toy.x - m.x);
          m.do("crouch", 0.35, near);
        };
        m.leap(on, "sit", toy.along + side * 34 * z, true, true, 1.5);
        if (m.flight) m.flight.pounce = true;
      };
      if (hurry && random() < 0.6) fly();
      else m.do("wiggle", 0.6, fly);
    };
    if (
      m.perch === on &&
      abs(m.along - toy.along) < far * 1.15 &&
      abs(m.along - toy.along) > far * 0.5
    ) {
      jump();
      return true;
    }
    return m.go(toy.x + side * far, toy.y, true, jump, on);
  }
  /** You threw him. Marla has been training for this her whole life. */
  fetch() {
    const { marla: m, toy } = this;
    if (calm.matches || toy.mode !== "lie" || !toy.perch || !toy.visible) return;
    if (m.mode !== "ground" || m.busy || m.cat.carrying) {
      this.wanted = toy.rested < 9;
      return;
    }
    this.wanted = false;
    const take = () => {
      if (toy.mode !== "lie") return m.do("front", 1);
      toy.mode = "mouth";
      m.cat.carrying = true;
      m.do("stand", 0.35, () => this.deliver());
    };
    m.emote("wow");
    m.face(toy.x - m.x);
    m.do("wiggle", 0.45, () => {
      if (toy.mode !== "lie" || !this.pounce(m, true, take)) m.do("front", 1);
    });
  }
  /** Back to your hand, if she can find it. Otherwise Manuka gets him. */
  private deliver() {
    const { marla: m, manuka: n } = this,
      here = this.still < 12,
      x = here ? this.pointer.x + view.x : n.x,
      y = here ? this.pointer.y + view.y + 40 : n.y,
      to = this.nearest(x, y),
      drop = () =>
        this.putDown(() => {
          m.emote("heart");
          m.do("front", 4);
        });
    if (!to || !m.go(x - (sign(x - m.x) || 1) * 60 * m.size, y, false, drop, to)) drop();
  }
  putDown(then: () => void) {
    const m = this.marla;
    m.do("pick", 0.42, () => {
      if (m.cat.carrying && m.perch) {
        m.cat.carrying = false;
        this.toy.put(m.perch, m.along + m.cat.facing * 40 * m.size);
      }
      m.do("sit", 0.5, then);
    });
  }
  /** Fishy on his way to the edge: by whom, which way, from where, and how far with every push. */
  shunt?: {
    c: Resident;
    d: number;
    from: number;
    step: number;
    beat(t: number): { u: number; last: boolean; moved: number; look: number };
  };
  /** Classic. A bit further with every push, and after every push a look at Marla. */
  private knock() {
    const { manuka: n, toy } = this,
      perch = toy.perch,
      s = n.size;
    if (toy.mode !== "lie" || !toy.visible || !perch || n.busy) return false;
    const w = ledge(perch).width,
      d = toy.along < w / 2 ? -1 : 1,
      left = d < 0 ? toy.along : w - toy.along;
    if (
      left > 190 * s ||
      (this.marla.perch === perch && abs(this.marla.x - toy.x + d * 46 * s) < 105 * s)
    )
      return false;
    return n.go(
      toy.x - d * 40 * s,
      toy.y,
      false,
      () => {
        if (toy.mode !== "lie" || toy.perch !== perch || abs(toy.x - n.x) > 90 * s)
          return n.do("front", 2);
        const m = this.marla;
        n.face(d);
        if (m.mode === "ground" && !m.busy && m.visible) {
          m.face(toy.x - m.x);
          m.perk = 6;
          m.watch = { x: toy.x, y: toy.y - 20, t: 6 };
        }
        const times = left > 60 * s ? 4 : 3,
          C = 1.5,
          long = (times - 1) * C + 1.05;
        this.shunt = {
          c: n,
          d,
          from: toy.along,
          step: (left + 3) / times,
          beat: (t) => {
            const i = min(times - 1, Math.floor(t / C)),
              u = t - i * C,
              last = i === times - 1;
            return {
              u,
              last,
              moved:
                i + (last ? ease((u - 0.35) / 0.65) : 1 - (1 - clamp((u - 0.31) / 0.3, 0, 1)) ** 3),
              look: last
                ? ease((u - 0.3) / 0.2)
                : ease((u - 0.62) / 0.2) * (1 - ease((u - 1.26) / 0.2)),
            };
          },
        };
        n.do("shunt", long, () => {
          this.shunt = undefined;
          if (toy.mode === "lie") {
            toy.thrown = true;
            toy.fall(toy.x + d * 5, toy.y + 6, d * 70, 30);
          }
          n.do("peer", 1.6, () => {
            n.face(m.x - n.x);
            n.smirk = 3;
            n.do("front", 2.6, () => n.do("groom", 3));
          });
        });
      },
      perch,
    );
  }
  /** He goes as far as her paw does. Over the edge he tips. */
  private shunting(dt: number) {
    const z = this.shunt,
      { toy } = this;
    if (!z) return;
    const { c, d } = z;
    if (c.act !== "shunt" || toy.mode !== "lie" || !toy.perch) {
      this.shunt = undefined;
      return;
    }
    const { moved } = z.beat(c.clock),
      to = z.from + d * z.step * moved,
      over = (d > 0 ? to - ledge(toy.perch).width : -to) + 16 * c.size;
    toy.angle +=
      (d * clamp(over / (22 * c.size), 0, 0.9) + (to - toy.along) * 0.02 - toy.angle) *
      toward(dt, 14);
    toy.along = to;
    toy.rested = 0;
    c.along += (to - d * 40 * c.size - c.along) * toward(dt, 3);
  }
  /** Into her paws. */
  /** Manuka purrs. Whatever is near her joins in. */
  rumble(c: Resident) {
    if (calm.matches || !c.perch) return;
    const { toy, marla: m } = this,
      s = c.size;
    this.fx.rumble(c.x, c.y - 34 * s, s);
    if (
      toy.mode === "lie" &&
      toy.drop < 0.3 &&
      toy.perch === c.perch &&
      abs(toy.x - c.x) < 210 * s
    ) {
      const d = sign(toy.x - c.x) || 1;
      toy.drop = between(1, 3) * s;
      toy.angle += d * 0.05;
    }
    for (const g of c.perch.querySelectorAll<HTMLElement>(".glyph")) {
      const r = g.getBoundingClientRect();
      if (abs(r.left + r.width / 2 + view.x - c.x) < 170 * s)
        g.animate(
          [
            { translate: "0 0" },
            { translate: `${between(-0.8, 0.8)}px ${between(-0.7, 0)}px` },
            { translate: "0 0" },
          ],
          { duration: 120, iterations: 2 },
        );
    }
    if (
      c === this.manuka &&
      m.irked < -9 &&
      m.mode === "ground" &&
      m.visible &&
      !m.busy &&
      !m.asleep &&
      !m.moving &&
      abs(m.x - c.x) < 720 * s
    ) {
      m.face(c.x - m.x);
      m.irked = 3.2;
      m.do("sit", 3.4);
    } // really?
  }
  /** She is happy. One of them you can hear. */
  content(c: Resident, seconds: number) {
    c.fond = seconds;
    c.do(random() < 0.5 ? "loaf" : "front", seconds, () => this.decide(c));
  }
  private take(c: Resident) {
    const { toy } = this;
    c.seize(toy.x, toy.y - 10 * toy.size, toy.angle);
    toy.mode = "lap";
    toy.holder = c;
  }

  /** Claw marks. They heal. */
  claw(x: number, y: number, angle: number, size: number) {
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg"),
      w = 60 * size;
    svg.setAttribute("viewBox", "-30 -30 60 60");
    svg.style.cssText = `position:absolute;left:${x - w / 2}px;top:${y - w / 2}px;width:${w}px;height:${w}px;overflow:visible;rotate:${angle - PI / 2}rad;transition:opacity 2s`;
    svg.innerHTML = [-9, -3, 3, 9]
      .map((o, i) => {
        const a = -12 + random() * 5 + abs(i - 1.5) * 2,
          b = 9 + random() * 8 - abs(i - 1.5) * 3;
        return `<path d="M${o} ${a}Q${o + 2.2} ${(a + b) / 2} ${o - 1} ${b}Q${o - 1.2} ${(a + b) / 2} ${o} ${a}Z" fill="${this.theme.paper}" stroke="${this.theme.lead}" stroke-width=".9"/>`;
      })
      .join("");
    this.layer.prepend(svg);
    while (this.layer.querySelectorAll("svg").length > 14)
      this.layer.querySelector("svg:last-of-type")?.remove();
    setTimeout(() => {
      svg.style.opacity = "0";
    }, 9000);
    setTimeout(() => svg.remove(), 11200);
  }
  /** The nearest good thing to scratch. If there is none, the floor will do. */
  scratch(c: Resident) {
    const posts = [...document.querySelectorAll<HTMLElement>("[data-scratch]")]
      .map((el) => el.getBoundingClientRect())
      .filter((r) => r.width > 0 && r.bottom > 130 && r.top < view.h - 60)
      .sort((a, b) => abs(a.left + view.x - c.x) - abs(b.left + view.x - c.x));
    for (const r of posts) {
      const side = c.x < r.left + view.x + r.width / 2 ? -1 : 1;
      for (const s of [side, -side]) {
        const x = (s < 0 ? r.left : r.right) + view.x + s * 42 * c.size,
          on = this.perches.find((el) => {
            const l = ledge(el),
              y = l.y + dip(el, x - l.left) - view.y;
            return (
              ["ground", "branch"].includes(kindOf(el)) &&
              x > l.left + 26 * c.size &&
              x < l.left + l.width - 26 * c.size &&
              y > r.top + 78 * c.size &&
              y < min(view.h, r.bottom + 60)
            );
          });
        if (!on) continue;
        c.go(
          x,
          ledge(on).y,
          false,
          () => {
            if (abs(c.x - x) > 12) return c.do("sit", 2);
            c.post = { left: r.left + view.x, right: r.right + view.x };
            c.face(-s);
            c.do("scratch", 3.6, () => (random() < 0.5 ? c.bigStretch() : c.do("sit", 2)));
          },
          on,
        );
        return true;
      }
    }
    if (!["ground", "branch"].includes(kindOf(c.perch!))) return false;
    c.do("claw", 2.6, () => c.bigStretch());
    return true;
  }
  /** He is out of sight. She ducks behind the ledge and comes back up with him. */
  lost() {
    const m = this.marla,
      n = this.manuka,
      x = this.toy.x;
    if (
      m.mode !== "ground" ||
      m.sink ||
      !m.visible ||
      m.cat.carrying ||
      ["hug", "brawl", "hang"].includes(m.act)
    )
      return;
    if (calm.matches) return;
    if (n.mode === "ground" && n.visible && !n.busy) {
      n.face(x - n.x);
      n.do("peer", 2.4, () => {
        n.emote("what");
        n.do("sit", 3);
      });
    } // she will not be going after him
    m.dive(x);
  }
  /** A shooting star. Everybody looks up, and then it is gone. */
  shooting(x: number, y: number, tx: number, ty: number) {
    if (calm.matches) return;
    this.fx.streak(x, y, tx, ty);
    for (const c of this.cats)
      if (c.visible && !c.asleep && !this.hunt && !this.zap && !c.low) {
        c.watch = { x, y, t: 1.2 };
        c.struck = 1.9;
        if (!c.busy) c.do("sit", 3.2);
        setTimeout(() => {
          if (c.watch) c.watch = { x: tx, y: ty, t: 1.6 };
        }, 260);
      }
  }
  /** Somewhere down there she found him. Up she comes, from below the page, with him in her mouth. */
  retrieve(m: Resident) {
    setTimeout(
      () => {
        m.fetching = false;
        if (m.mode !== "away" || this.options.signal.aborted) return;
        const to = this.choose(m, m.other.perch) ?? this.choose(m);
        if (!to) return;
        if (this.toy.mode === "away") {
          this.toy.mode = "mouth";
          m.cat.carrying = true;
        }
        const l = ledge(to),
          along = clamp(l.width * between(0.25, 0.75), 40, max(41, l.width - 40));
        m.x = l.left + along + between(-140, 140);
        m.y = view.y + view.h + 120;
        m.face(l.left + along - m.x);
        m.prize = m.cat.carrying;
        m.leap(to, "hero", along, true, true, 2.4);
      },
      between(1100, 1900),
    );
  }

  // ---------------------------------------------------------------- things worth looking at
  /** Where to stand to reach the star, if it can be reached at all. */
  private below(): HTMLElement | undefined {
    const s = this.star?.rest,
      z = this.marla.size;
    return (
      s &&
      this.perches.find((el) => {
        const l = ledge(el),
          h = l.y + dip(el, s.x - l.left) - s.y;
        return (
          kindOf(el) !== "cue" &&
          kindOf(el) !== "text" &&
          s.x > l.left + 40 &&
          s.x < l.left + l.width - 40 &&
          h > 70 * z &&
          h < 128 * z &&
          inView(el)
        );
      })
    );
  }
  /** It dangles. That is enough of a reason. */
  playStar(c: Resident) {
    const star = this.star,
      on = this.below();
    if (!star || !on || (c.other.perch === on && abs(c.other.x - star.rest.x) < 110 * c.size))
      return false;
    const s = star.rest,
      side = sign(c.x - s.x) || 1;
    return c.go(
      s.x + side * 33 * c.size,
      ledge(on).y,
      false,
      () => {
        c.face(-side);
        if (c.energy < 0.35 ? random() < 0.7 : random() < 0.25)
          return c.do("dab", between(4, 6), () => c.do("sit", 2.5)); // not today
        c.do("crouch", 0.5, () =>
          c.do("rear", between(2.8, 4.2), () => {
            star.hit(-side * 4.4);
            c.do("sit", 0.95, () => {
              if (random() < 0.5 || c.mode !== "ground") return c.do("sit", 2);
              this.fx.pop(c.x - side * 20 * c.size, c.y - 70 * c.size, c.size);
              c.dent(-6);
              c.emote("what");
              c.do("shake", 0.9, () => c.do("front", 1.8, () => c.do("groom", 2.6)));
            }); // it came back. it always comes back.
          }),
        );
      },
      on,
    );
  }
  /** Oh. Wow. That is actually sort of interesting. */
  admire(c: Resident) {
    c.do("peer", between(2.2, 3), () => {
      c.emote("wow");
      c.struck = 2.1;
      c.do("front", 2, () => {
        c.do("peer", 1.8, () => {
          c.emote(c.marla ? "heart" : "note");
          c.do("sit", between(2, 4));
        });
        c.struck = 1.2;
      });
    });
  }

  // ---------------------------------------------------------------- the two of them
  /** Walk or jump to a spot beside Manuka. */
  private visit(gap: number, hurry: boolean, then: (side: number) => void, want = 0) {
    const { marla: m, manuka: n } = this,
      perch = n.perch;
    if (!perch) return false;
    const on = perch.dataset.cue ? this.nearest(n.x, n.y + 4) : perch;
    if (!on || abs(ledge(on).y - ledge(perch).y) > 30) return false;
    const l = ledge(on),
      g = gap * m.size,
      fits = (s: number) =>
        n.x + s * g > l.left + 34 * m.size && n.x + s * g < l.left + l.width - 34 * m.size,
      near = sign(m.x - n.x) || 1,
      side = want ? (fits(want) ? want : 0) : fits(near) ? near : fits(-near) ? -near : 0;
    if (!side) return false;
    return m.go(
      n.x + side * g,
      n.y,
      hurry,
      () => {
        if (n.mode !== "ground" || abs(abs(n.x - m.x) - g) > 40) return m.do("front", 2);
        then(side);
      },
      on,
    );
  }
  private duet() {
    const { marla: m, manuka: n, toy } = this;
    if (
      m.busy ||
      n.busy ||
      !m.visible ||
      !n.visible ||
      m.cat.carrying ||
      toy.mode === "held" ||
      this.still < 0.6
    )
      return false;
    const high = max(m.energy, n.energy),
      fishy = toy.mode === "lie" && toy.visible;
    if (high > 0.5 || m.asleep || n.asleep) return false; // one thing at a time
    const all = {
      boop: 3,
      wash: high < 0.3 ? 4 : 0,
      nap: high < 0.15 ? 4 : 0,
      surprise: 2.4,
      chase: 1,
      zoomies: 2.8,
      tail: 2,
      knock: fishy ? 3 : 0,
      gift: fishy ? 3 : 0,
    } as Record<string, number>;
    all[this.last] = 0;
    let roll = random() * Object.values(all).reduce((a, b) => a + b);
    const pick = Object.keys(all).find((k) => (roll -= all[k]) < 0) ?? "boop";
    const done = this.play(pick);
    if (done) this.last = pick;
    return done;
  }
  /** One of the things they do together. */
  play(kind: string): boolean {
    const { marla: m, manuka: n, toy } = this,
      meet = (side: number) => {
        m.face(-side);
        n.face(side);
      },
      part = (c: Resident) => () => this.decide(c);
    switch (kind) {
      case "boop":
        n.do("sit", 9);
        return this.visit(88, false, (s) => {
          meet(s);
          m.do("sit", 3, part(m));
          n.do("sit", 3.4, part(n));
          m.fond = n.fond = 2.6;
          n.emote("heart");
        });
      case "wash":
        n.do("sit", 9);
        return this.visit(80, false, (s) => {
          meet(s);
          m.do("loaf", 5.5);
          m.fond = 5;
          n.do("wash", 4.6, () => n.do("sit", 2));
        });
      case "nap":
        n.do("loaf", 12);
        return this.visit(96, false, (s) => {
          m.face(-s);
          n.face(s);
          m.do("yawn", 1.6, () => {
            m.do("sleep", 12);
          });
          n.do("yawn", 2.2, () => n.do("sleep", 12));
        });
      case "tail":
        n.do("sit", 14);
        return this.visit(
          152,
          false,
          (s) => {
            m.face(-s);
            n.do("sit", 9);
            this.tease = { m, n, next: 0.3, n0: 0 };
            m.do("peer", 1.5, () =>
              m.do("wiggle", 0.7, () =>
                m.do("bat", 3.5, () => {
                  // there is a tail here and nobody is using it
                  this.tease = undefined;
                  n.yell = 0.45;
                  n.face(s);
                  n.emote("what");
                  n.do("sit", 2.6);
                  m.emote("note");
                  m.face(s);
                  m.do("stargaze", 3);
                }),
              ),
            );
          },
          -n.cat.facing,
        );
      case "surprise":
        n.do("loaf", 14);
        return (
          this.visit(
            190,
            false,
            (s) => {
              n.face(-s);
              m.face(-s);
              m.walk(m.along - s * 40 * m.size, "sneak", () =>
                m.do("wiggle", 1.3, () =>
                  m.walk(m.along - s * 60 * m.size, "run", () => {
                    n.fright(m.x);
                    m.do("crouch", 0.5, () => {
                      m.do("front", 4, () => m.do("groom", 5));
                      m.emote("what");
                    });
                  }),
                ),
              );
            },
            -n.cat.facing,
          ) || this.chase()
        );
      case "chase":
        return this.chase();
      case "zoomies":
        return this.zoomies();
      case "knock":
        return this.knock();
      case "gift":
        return m.go(
          toy.x - (sign(toy.x - m.x) || 1) * 42 * m.size,
          toy.y,
          false,
          () => {
            if (toy.mode !== "lie") return m.do("front", 2);
            m.face(toy.x - m.x);
            m.do("pick", 0.5, () => {
              if (toy.mode !== "lie") return m.do("front", 1);
              toy.mode = "mouth";
              m.cat.carrying = true;
              n.do("sit", 14);
              const give = () =>
                this.putDown(() => {
                  // for you. really. have him. ... just for a bit
                  m.do("sit", 9);
                  m.perk = 2;
                  n.face(toy.x - n.x);
                  const near = () => {
                    n.face(toy.x - n.x);
                    n.do("sniff", 2.3, () => {
                      n.struck = 1;
                      n.emote("heart");
                      m.fond = 3;
                      n.do("sit", 1.2, () => {
                        n.fond = 2.6;
                        n.do("sit", 2.8, () => n.do("loaf", 8));
                        m.emote("heart");
                      });
                    });
                  };
                  if (
                    toy.mode !== "lie" ||
                    !n.go(
                      toy.x + (sign(n.x - toy.x) || 1) * 54 * n.size,
                      toy.y,
                      false,
                      near,
                      toy.perch,
                    )
                  )
                    n.do("front", 2);
                });
              if (
                !this.visit(150, false, (s) => {
                  m.face(-s);
                  give();
                })
              )
                give();
            });
          },
          toy.perch,
        );
    }
    return false;
  }
  /** Whose tail it is, and who has seen it. */
  tease?: { m: Resident; n: Resident; next: number; n0: number };
  private teasing(dt: number) {
    const q = this.tease;
    if (!q) return;
    if (q.n.act !== "sit" || q.n.moving || q.m.mode !== "ground") {
      this.tease = undefined;
      return;
    }
    if ((q.next -= dt) < 0) {
      q.next = between(0.5, 0.95);
      q.n.cat.poke((q.n0++ % 2 ? -1 : 1) * between(9, 15));
    }
  }
  /** What there is to hit, seen from her. */
  prey(c: Resident) {
    const t = c.clock,
      d = c.cat.facing,
      s = c.size,
      at = (x: number, y: number) => ({ x: ((x - c.x) * d) / s, y: (y - c.y) / s }),
      q = this.tease,
      f = this.fly,
      p = this.pointer;
    if (q?.m === c) return at(q.n.x + q.n.cat.tip[0] * s, q.n.y + q.n.cat.tip[1] * s);
    if (f.alive && f.from(c.x, c.y - 40 * s) < 170 * s) return at(f.x, f.y);
    if (this.still < 4 && hypot(p.x + view.x - c.x, p.y + view.y - c.y + 45 * s) < 130 * s)
      return at(p.x + view.x, p.y + view.y);
    return { x: 36 + sin(t * 2.1) * 6, y: -44 + sin(t * 3.3) * 12 };
  }
  /** And there goes the paw. */
  swat(c: Resident, x: number, y: number) {
    const q = this.tease,
      f = this.fly;
    if (q?.m === c) {
      const { cat, size } = q.n;
      if (hypot(q.n.x + cat.tip[0] * size - x, q.n.y + cat.tip[1] * size - y) < 46 * size) {
        cat.poke(-between(20, 30));
        q.next = 0.3;
      }
    } else if (f.alive && f.from(x, y) < 70 * c.size) f.dodge(c.x, c.size);
  }

  /** Who runs, who runs after her, and for how much longer. */
  private tag?: { a: Resident; b: Resident; t: number; laps: number; back: boolean };
  /** Marla after Manuka: from one end to the other, a nose behind her. Then Manuka has had enough, and it goes the other way round. */
  private chase() {
    const { marla: m, manuka: n } = this;
    if (
      !n.perch ||
      !m.perch ||
      n.perch !== m.perch ||
      ledge(n.perch).width < 460 * n.size ||
      kindOf(n.perch) === "text"
    )
      return false;
    const s = sign(n.x - m.x) || 1,
      l = ledge(n.perch),
      room = s > 0 ? l.width - n.along : n.along;
    n.face(m.x - n.x);
    n.do("sit", 3);
    m.face(n.x - m.x);
    m.emote("wow");
    m.do("wiggle", 1, () => {
      if (n.mode !== "ground" || n.perch !== m.perch) return m.do("front", 2);
      n.emote("note");
      n.dent(7);
      this.tag = { a: n, b: m, t: 0, laps: 2, back: false };
      n.walk(
        room > 200 * n.size
          ? s > 0
            ? l.width - 60 * n.size
            : 60 * n.size
          : s > 0
            ? 60 * n.size
            : l.width - 60 * n.size,
        "run",
      );
      m.walk(n.along - s * 120 * m.size, "run", () => m.do("crouch", 3));
    });
    return true;
  }
  private tagging(dt: number) {
    const q = this.tag;
    if (!q) return;
    const { a, b } = q,
      s = a.size;
    q.t += dt;
    if (
      a.mode !== "ground" ||
      b.mode !== "ground" ||
      !a.perch ||
      a.perch !== b.perch ||
      (a.act !== "run" && a.act !== "crouch") ||
      (b.act !== "run" && b.act !== "crouch")
    ) {
      this.tag = undefined;
      for (const c of [a, b]) if (c.act === "run" || c.act === "crouch") c.do("sit", 2);
      return;
    }
    const l = ledge(a.perch),
      gap = a.along - b.along,
      d = sign(gap) || 1,
      w = l.width,
      hi = min(w, view.x + view.w - l.left) - 70 * s,
      lo = max(0, view.x - l.left) + 70 * s;
    a.watch = undefined;
    b.watch = { x: a.x, y: a.y - 40 * s, t: 0.2 };
    if (a.goal === undefined || abs(a.goal - a.along) < 30 * s) {
      // the end of the ledge
      if (--q.laps >= 0) a.race(a.along > (lo + hi) / 2 ? lo : hi);
      else if (!q.back) {
        this.tag = undefined;
        a.goal = b.goal = undefined;
        this.skid(a);
        this.skid(b);
        a.face(b.x - a.x);
        b.face(a.x - b.x);
        a.emote("what");
        a.do("big", 1.9, () =>
          a.do("wiggle", 0.5, () => {
            b.emote("wow");
            this.tag = { a: b, b: a, t: 0, laps: 1, back: true };
            b.walk(b.along > (lo + hi) / 2 ? lo : hi, "run");
            a.walk(b.along, "run", () => a.do("crouch", 3));
          }),
        );
        b.struck = 1.5;
        b.do("crouch", 9);
        return;
      } // now it is her turn to run
      else {
        this.tag = undefined;
        for (const c of [a, b]) {
          c.goal = undefined;
          this.skid(c);
          c.do("crouch", 0.4, () => c.do("flop", between(3.5, 5), () => c.do("groom", 3)));
        }
        return;
      }
    }
    if (a.goal !== undefined && sign(a.goal - a.along) !== d) {
      if (abs(gap) < 260 * s) {
        b.race(b.along - d * 4);
        b.face(gap);
        b.struck = 0.2;
        return;
      }
    } // she has turned round and is coming straight at her. let her through, then after her
    b.race(clamp(a.along - d * 92 * s, lo, hi));
    if (abs(gap) < 120 * s && q.t > 0.8) b.reachy = 0.2;
    if (q.t > 14) q.laps = -1;
  }

  // ---------------------------------------------------------------- zoomies
  /** Out of nowhere, both of them, everywhere, for no reason. It ends the way it always ends. */
  private zoomies(): boolean {
    const { marla: m, manuka: n } = this;
    if (!m.perch || !n.perch || calm.matches) return false;
    const runner = random() < 0.6 ? n : m,
      chaser = runner.other,
      run = { on: true },
      z = runner.size;
    let legs = 3 + Math.floor(random() * 2);
    for (const c of this.cats) c.zoomies = 12;
    this.fx.puff(runner.x, runner.y, z);
    const calmDown = () => {
      run.on = false;
      for (const c of this.cats) {
        c.zoomies = 0;
        if (c.mode === "ground") c.do("sit", 1.2, () => c.do("groom", between(3, 5)));
      }
    };
    const finale = () => {
      // she stops. he does not.
      if (!run.on) return;
      run.on = false;
      if (runner.mode !== "ground" || chaser.mode !== "ground" || !runner.perch) return calmDown();
      runner.face(chaser.x - runner.x);
      runner.do("sit", 8);
      const s = sign(chaser.x - runner.x) || 1;
      const bonk = () => {
        for (const c of this.cats) c.zoomies = 0;
        if (abs(chaser.x - runner.x) > 150 * z) return calmDown();
        this.slam(chaser, 150);
        this.fx.daze(chaser.x, chaser.y - 96 * z, z);
        runner.dent(5);
        chaser.dent(-8);
        runner.emote("what");
        chaser.emote("what");
        chaser.do("flop", 2.6, () => chaser.do("shake", 0.9, () => chaser.do("groom", 4)));
        runner.do("shake", 0.9, () => runner.do("groom", 4.5)); // nothing happened. nobody saw that
      };
      if (!chaser.go(runner.x + s * 50 * z, runner.y, true, bonk, runner.perch)) calmDown();
    };
    const leg = () => {
      if (!run.on) return;
      if (runner.mode !== "ground" || !runner.perch) return calmDown();
      if (--legs < 0) return finale();
      const next = random() < 0.4 ? this.choose(runner, runner.perch) : undefined;
      if (next) {
        runner.errand = leg;
        runner.leap(next, undefined, undefined, false, false, 1.3);
        return;
      }
      const l = ledge(runner.perch),
        far = runner.along < l.width / 2 ? l.width - 110 * z : 110 * z;
      runner.walk(far, "run", () => {
        this.skid(runner);
        runner.do("crouch", 0.28, leg);
      });
    };
    const chase = () => {
      if (!run.on) return;
      const s = runner.spot,
        d = sign(chaser.x - s.x) || 1;
      if (
        !chaser.go(s.x + d * 140 * z, s.y, true, () => {
          this.skid(chaser);
          chaser.do("crouch", 0.12, chase);
        })
      )
        setTimeout(chase, 300);
    };
    runner.do("wiggle", 0.5, () => runner.do("rev", 0.75, leg));
    chaser.do("crouch", 0.6, () => chaser.do("rev", 0.7, chase));
    setTimeout(finale, 10000);
    return true;
  }
  /** Somebody just went past at a speed that moves the furniture. */
  gust(c: Resident, d: number) {
    const s = c.size;
    this.fx.boomlet(c.x, c.y - 34 * s, s);
    this.fx.puff(c.x, c.y, s * 1.6, d);
    this.star?.hit(d * 3.4);
    for (const el of this.props) if (!el.dataset.down) this.topple(el, d);
    const o = c.other;
    if (o.mode === "ground" && o.visible && abs(o.y - c.y) < 60 * s && !o.low) {
      o.glide = d * 300 * s;
      o.dent(-6);
      o.struck = 1.2;
      o.watch = { x: c.x + d * 900, y: c.y - 40, t: 0.8 };
      if (!o.busy) o.do("crouch", 0.9, () => o.do("front", 2.4));
    }
  }
  /** Brakes. Dust. And if it was the end of a word, maybe the end of the word. */
  skid(c: Resident) {
    this.fx.puff(c.x, c.y, c.size, c.cat.facing);
    c.dent(-5);
    if (c.zoomies > 0) c.glide = c.cat.facing * 560 * c.size;
    const on = c.perch;
    if (!on) return;
    if (kindOf(on) === "project" && c.zoomies > 0 && random() < 0.3)
      return this.crook(on, c.cat.facing);
    if (kindOf(on) !== "text") return;
    const l = ledge(on),
      d = c.along > l.width / 2 ? 1 : -1,
      gs = this.glyphs(on).filter((g) => !g.dataset.down),
      g = gs[d > 0 ? gs.length - 1 : 0],
      under = this.glyphAt(on, c.x); // brakes, hard, right at the end of the word
    if (g && abs(c.along - (d > 0 ? l.width : 0)) < 70 * c.size)
      this.hit(g, c.zoomies > 0 ? between(1.6, 3.2) : 1.2, d, c);
    else if (under) this.hit(under, 1.2, d);
  }

  // ---------------------------------------------------------------- letters, and other things that fall over
  private readonly letters = new WeakMap<HTMLElement, HTMLElement[]>();
  private glyphs(el: HTMLElement) {
    let g = this.letters.get(el);
    if (!g) this.letters.set(el, (g = [...el.querySelectorAll<HTMLElement>(".glyph")]));
    return g;
  }
  private glyphAt(el: HTMLElement, x: number) {
    return this.glyphs(el).find((q) => {
      const r = q.getBoundingClientRect();
      return x - view.x >= r.left && x - view.x <= r.right;
    });
  }
  /** A paw presses into a letter, and the letter gives. */
  dough(c: Resident, x: number, k: number) {
    if (!c.perch || kindOf(c.perch) !== "text") return;
    const g = this.glyphAt(c.perch, x);
    if (!g || g.dataset.down) return;
    g.style.transformOrigin = "50% 100%";
    g.animate(
      [
        { transform: "none" },
        { transform: `translateY(1.5px) scaleY(.955) rotate(${k * 1.1}deg)`, offset: 0.35 },
        { transform: "scaleY(1.012)", offset: 0.75 },
        { transform: "none" },
      ],
      { duration: 430, easing: "ease-out" },
    );
  }
  /** Something landed on a word: the letter under it takes the knock. */
  bump(el: HTMLElement, x: number, k = 1, d = 0, by?: Resident) {
    if (calm.matches) return;
    if (kindOf(el) === "project" && k > 2.2) return this.crook(el, d || (random() < 0.5 ? -1 : 1));
    if (kindOf(el) !== "text") return;
    const g = this.glyphAt(el, x);
    if (g) this.hit(g, k, d || (random() < 0.5 ? -1 : 1), by);
  }
  private shock = new WeakMap<HTMLElement, { e: number; at: number }>();
  /** A knock on a letter. Small ones rock it. A big one, or a few small ones in a row, and over it goes. */
  hit(g: HTMLElement, force: number, d: number, by?: Resident): boolean {
    if (calm.matches || g.dataset.down) return false;
    const now = performance.now(),
      was = this.shock.get(g),
      e = (was ? was.e * Math.exp(-(now - was.at) / 3500) : 0) + force;
    this.shock.set(g, { e, at: now });
    if (e < 2.5) {
      const a = clamp(2 + force * 3 + e * 2.4, 2, 15) * d;
      g.animate(
        [
          { rotate: "0deg" },
          { rotate: `${a}deg`, offset: 0.22 },
          { rotate: `${-a * 0.5}deg`, offset: 0.55 },
          { rotate: `${a * 0.2}deg`, offset: 0.8 },
          { rotate: "0deg" },
        ],
        { duration: 600 + e * 160, easing: "ease-out" },
      );
      return false;
    }
    this.shock.delete(g);
    const word = g.closest<HTMLElement>(".word")!,
      gs = this.glyphs(word),
      i = gs.indexOf(g),
      end = d > 0 ? i === gs.length - 1 : i === 0;
    if (end && this.free(word, d)) this.tip(g, d);
    else if (!end) this.lean(g, d, gs[i + d]);
    else return false;
    const r = g.getBoundingClientRect();
    this.disturb(r.left + view.x, r.bottom + view.y, false);
    if (by) setTimeout(() => this.knocked(by, g), 40);
    return true;
  }
  /** Room beside the word on that side for a letter to lie down. */
  private free(word: HTMLElement, d: number) {
    const r = word.getBoundingClientRect(),
      reach = r.height * 1.08;
    if (d > 0 ? r.right + reach > view.w - 8 : r.left - reach < 8) return false;
    return ![...this.options.host.querySelectorAll<HTMLElement>(".word")].some((w) => {
      if (w === word) return false;
      const q = w.getBoundingClientRect();
      return (
        abs(q.top - r.top) < r.height * 0.6 &&
        (d > 0
          ? q.left > r.right - 4 && q.left < r.right + reach
          : q.right < r.left + 4 && q.right > r.left - reach)
      );
    });
  }
  /** Over it goes, round its bottom corner. It gets up again after a while, when you tap it, or when Marla sees it. */
  tip(g: HTMLElement, d: number, from = 0) {
    g.dataset.flat = "1";
    const fall = this.fell(
      g,
      d,
      [
        { rotate: `${from}deg` },
        { rotate: `${d * max(12, abs(from) + 3)}deg`, offset: 0.28 },
        { rotate: `${d * 97}deg`, offset: 0.72 },
        { rotate: `${d * 85}deg`, offset: 0.86 },
        { rotate: `${d * 90}deg` },
      ],
      950,
      d * 90,
    );
    const r = g.getBoundingClientRect();
    setTimeout(
      () =>
        this.fx.puff(
          r.left + view.x + (d > 0 ? r.width + r.height * 0.5 : -r.height * 0.5),
          r.bottom + view.y,
          0.8,
        ),
      680,
    );
    return fall;
  }
  /** In the middle of a word there is no room to fall: it leans on the next one, which does not like it either. */
  private lean(g: HTMLElement, d: number, next?: HTMLElement, from = 0) {
    const a = d * between(14, 20);
    this.fell(
      g,
      d,
      [
        { rotate: `${from}deg` },
        { rotate: `${a * 1.3}deg`, offset: 0.55 },
        { rotate: `${a * 0.85}deg`, offset: 0.78 },
        { rotate: `${a}deg` },
      ],
      560,
      a,
    );
    if (next && !next.dataset.down) setTimeout(() => this.hit(next, 0.6, d), 300);
  }
  private readonly falls = new WeakMap<HTMLElement, Animation>();
  private fell(g: HTMLElement, d: number, frames: Keyframe[], duration: number, angle: number) {
    g.dataset.down = String(d);
    g.style.transformOrigin = d > 0 ? "100% 100%" : "0% 100%";
    const word = g.closest<HTMLElement>(".word")!;
    const fall = g.animate(frames, {
      duration,
      easing: "cubic-bezier(.55,0,.65,1)",
      fill: "forwards",
    });
    this.falls.set(g, fall);
    const up = () => {
      g.removeEventListener("pointerdown", up);
      if (this.restore.get(g) !== up || !g.dataset.down) return;
      this.restore.delete(g);
      delete g.dataset.down;
      delete g.dataset.flat;
      this.reshape(word);
      g.animate(
        [
          { rotate: `${angle}deg` },
          { rotate: `${-sign(angle) * 7}deg`, offset: 0.7 },
          { rotate: "0deg" },
        ],
        { duration: 620, easing: "cubic-bezier(.3,1.3,.5,1)" },
      );
      fall.cancel();
    };
    g.addEventListener("pointerdown", up);
    this.restore.set(g, up);
    this.reshape(word);
    setTimeout(up, between(16000, 26000));
    return fall;
  }
  /** It fell over. She did that. She cannot believe she did that. */
  private knocked(c: Resident, g: HTMLElement) {
    if (c.mode !== "ground" || !c.perch || this.hunt?.c === c) return;
    const r = g.getBoundingClientRect(),
      x = r.left + view.x + r.width / 2;
    c.watch = { x, y: r.top + view.y + r.height * 0.7, t: 1.6 };
    c.target = undefined;
    const d = sign(x - c.x) || 1;
    if (random() < 0.3)
      c.do("front", 0.35, () => c.fright(x)); // the halloween cat. it attacked first
    else
      c.do("peer", between(1, 1.4), () => {
        c.face(-d);
        c.emote("note");
        c.do("stargaze", between(2.4, 3.4), () => c.do("groom", 3));
      }); // what letter
  }
  /** The letter that is being helped along: how far it is over, by whom, and while she does what. */
  teeter?: { g: HTMLElement; c: Resident; d: number; a: number; act: Act; k: number };
  /** Where the top corner of that letter is, seen from her. */
  corner({ g, c, d, a }: { g: HTMLElement; c: Resident; d: number; a: number }) {
    const l = ledge(g.closest<HTMLElement>(".word")!),
      w = g.offsetWidth,
      h = g.offsetHeight,
      r = (a * PI) / 180,
      x = l.left - l.inset + g.offsetLeft + (d > 0 ? w : 0) + d * (h * sin(r) - w * Math.cos(r)),
      y = l.y + g.offsetTop + h - w * sin(r) - h * Math.cos(r);
    return { x: ((x - c.x) * d) / c.size, y: (y - c.y) / c.size };
  }
  /** Manuka does it on purpose, with eye contact. Marla just wanted to sit there. */
  private letter(c: Resident): boolean {
    const word = c.perch;
    if (!word || kindOf(word) !== "text" || this.teeter) return false;
    const gs = this.glyphs(word).filter((g) => !g.dataset.down);
    if (gs.length < 3) return false;
    const sides = [1, -1].filter((d) => this.free(word, d)),
      d = sides.length ? sides[Math.floor(random() * sides.length)] : random() < 0.5 ? 1 : -1,
      i = d > 0 ? gs.length - 1 : 0,
      g = sides.length ? gs[i] : gs[i - d],
      s = c.size;
    const l = ledge(word),
      from = l.left - l.inset,
      edge = from + g.offsetLeft + (d > 0 ? 0 : g.offsetWidth) - l.left,
      goal = edge - d * 33 * s;
    if (goal < 30 * s || goal > l.width - 30 * s) return false;
    if (
      c.other.perch === word &&
      (abs(c.other.along - goal) < 110 * s || c.other.along > c.along !== c.other.along > goal)
    )
      return false; // somebody is in the way
    const ready = () => !g.dataset.down && c.perch === word && c.mode === "ground",
      start = (act: Act) => {
        g.style.transformOrigin = d > 0 ? "100% 100%" : "0% 100%";
        this.teeter = { g, c, d, a: 0, act, k: sides.length ? 1 : 0.75 };
      };
    c.walk(goal, "walk", () => {
      if (!ready()) return c.do("sit", 2);
      c.face(d);
      if (!c.marla) {
        start("nudge");
        return c.do("nudge", SHOVE, () => this.over(c));
      }
      c.errand = () => {
        if (!ready()) return c.do("sit", 2);
        start("front");
        c.do("front", 3.1, () => {
          c.emote("wow");
          c.errand = () => {
            c.face(d);
            c.do("peer", 1.6, () => {
              c.emote("what");
              c.do("front", 2.2, () => c.do("groom", 3));
            });
          };
          c.leap(word, "crouch", goal, true, true, 0.8);
          setTimeout(() => this.over(), 120);
        });
      };
      c.leap(word, "front", edge + d * g.offsetWidth * 0.5, true, true, 0.6);
    });
    return true;
  }
  /** That was the last push. */
  private over(by?: Resident) {
    const q = this.teeter;
    if (!q) return;
    this.teeter = undefined;
    const { g, d } = q,
      word = g.closest<HTMLElement>(".word")!,
      gs = this.glyphs(word),
      i = gs.indexOf(g);
    g.style.rotate = "";
    if (g.dataset.down) return;
    if (!gs[i + d] && this.free(word, d)) this.tip(g, d, d * q.a);
    else this.lean(g, d, gs[i + d], d * q.a);
    const r = g.getBoundingClientRect();
    this.disturb(r.left + view.x, r.bottom + view.y, false);
    if (by) this.knocked(by, g);
  }
  /** It leans as far as she pushes it, and comes back when she stops. */
  private teetering(dt: number) {
    const q = this.teeter;
    if (!q) return;
    const { c, g } = q,
      on = c.act === q.act && c.mode === "ground",
      t = c.clock,
      want = !on
        ? 0
        : q.act === "nudge"
          ? shove(t).a * q.k
          : 7 * ease((t - 0.3) / 0.25) * 0.4 +
            7 * ease((t - 1.5) / 0.3) * 0.5 +
            sin(t * 9) * ease(t - 1.5) * 1.1;
    if (on && q.act === "front") {
      c.cat.tilt = ((q.d * q.a * PI) / 180) * 0.8;
      if (t > 1.5) {
        c.aghast = 0.2;
        c.watch = { x: c.x + q.d * 60, y: c.y + 80, t: 0.2 };
      }
    } // uh. oh no
    q.a += (want - q.a) * toward(dt, want < q.a ? 8 : 16);
    g.style.rotate = `${(q.d * q.a).toFixed(2)}deg`;
    if (!on && q.a < 0.2) {
      g.style.rotate = "";
      this.teeter = undefined;
    }
  }
  /** A picture got knocked crooked. It stays like that until somebody looks at it, or for a while. */
  private crook(el: HTMLElement, d: number) {
    if (crooked.has(el)) return;
    const q = { a: 0, v: d * between(34, 52), to: d * between(1.6, 3.2), t: between(9, 14) };
    crooked.set(el, q);
    ledges.delete(el);
    const fix = () => {
      q.t = min(q.t, 0);
    };
    for (const type of ["pointerenter", "focus"])
      el.addEventListener(type, fix, { once: true, signal: this.options.signal });
  }
  /** It swings there, and it swings back. Whoever lies on it comes along, and opens one eye. */
  private swaying(dt: number) {
    for (const [el, q] of crooked) {
      if (!el.isConnected) {
        crooked.delete(el);
        continue;
      }
      q.t -= dt;
      if (q.t <= 0 && q.to) {
        q.to = 0;
        for (const c of this.cats) if (c.perch === el && c.asleep) this.rouse(c, false);
      }
      for (let left = dt; left > 0; left -= 1 / 120) {
        const h = min(left, 1 / 120);
        q.v += ((q.to - q.a) * 110 - q.v * 7) * h;
        q.a += q.v * h;
      }
      if (!q.to && q.t < -1.2 && abs(q.a) < 0.02 && abs(q.v) < 0.1) {
        crooked.delete(el);
        el.style.rotate = "";
      } else el.style.rotate = `${q.a.toFixed(3)}deg`;
    }
  }
  /** Something went bang nearby. Whoever is asleep there opens an eye, or jumps out of her skin. */
  disturb(x: number, y: number, loud: boolean) {
    for (const c of this.cats) {
      if (!c.asleep || c.mode !== "ground" || hypot(c.x - x, c.y - y) > 420 * c.size) continue;
      if (loud && random() < 0.6) {
        c.fright(x);
        c.emote("what");
      } else this.rouse(c, false);
    }
  }
  /** One eye. Then, perhaps, the rest of her. */
  private rouse(c: Resident, sure: boolean) {
    if (c.eye > 0) return;
    c.eye = 1.7;
    c.cat.pose.earL += 0.6;
    setTimeout(() => {
      if (!c.asleep || c.mode !== "ground") return;
      const f = this.fly,
        near = f.alive && f.from(c.x, c.y - 60 * c.size) < 480 * c.size;
      if (near && (sure || random() < 0.75)) {
        c.eye = 0;
        c.emote("wow");
        c.dent(7);
        c.do("crouch", 0.3, () => {
          if (!this.chaseAfter(c, "fly", true)) c.do("front", 2);
        });
      } // up. UP. where is it
    }, 1400);
  }

  // ---------------------------------------------------------------- the fly
  private flyIn = between(12, 20);
  private flyBeat = 0;
  private readonly marks = new Map<Resident, Mark>();
  private mark(c: Resident): Mark {
    let m = this.marks.get(c);
    if (m) return m;
    m = {
      get x() {
        return c.x;
      },
      get y() {
        return c.y;
      },
      size: c.size,
      head: () => ({
        x: c.x + c.cat.pose.headX * c.cat.facing * c.size,
        y: c.y + (c.cat.pose.headY - 27) * c.size,
      }),
    };
    this.marks.set(c, m);
    return m;
  }
  /** Who can drop everything for a fly. Manuka can always. Marla, when she is not doing anything. */
  private huntable(c: Resident) {
    return (
      c.mode === "ground" &&
      !!c.perch &&
      !c.sink &&
      !c.cat.carrying &&
      !c.asleep &&
      !c.fetching &&
      ![
        "hang",
        "brawl",
        "emerge",
        "peek",
        "duck",
        "hug",
        "cupped",
        "chomp",
        "buzzed",
        "held",
        "big",
        "laser",
        "heave",
        "coyote",
      ].includes(c.act) &&
      !c.low &&
      (!c.marla || !c.busy || c.act === "crouch")
    );
  }
  /** Now and then a fly. They take it very seriously. */
  private buzz(dt: number) {
    const f = this.fly;
    if (import.meta.env.DEV && this.debug && !f.alive) return;
    if (!f.alive) {
      if (f.mode === "leave" || f.mode === "held" || f.mode === "stun") return;
      if ((this.flyIn -= dt) > 0) return;
      const near = this.cats.filter((c) => c.visible && c.mode === "ground" && !c.sink);
      if (!near.length || this.impact.running) {
        this.flyIn = 6;
        return;
      }
      this.flyIn = between(40, 75);
      f.start(this.mark(near[Math.floor(random() * near.length)]));
      return;
    }
    if ((this.flyBeat -= dt) > 0) return;
    this.flyBeat = 0.2;
    let best: Resident | undefined,
      bd = 1e9;
    for (const c of this.cats) {
      if (!c.visible || c.mode === "away") continue;
      const d = f.from(c.x, c.y - 60 * c.size);
      if (d < bd) {
        bd = d;
        best = c;
      }
    }
    if (best) f.near = this.mark(best);
    for (const c of this.cats) {
      if (c.mode !== "ground" || !c.visible || c.sink) continue;
      const me = this.mark(c),
        h = me.head(),
        d = f.from(h.x, h.y);
      if (f.mode === "sit" && f.on === me) {
        // on her head
        if (c.asleep) {
          if (random() < 0.3) this.rouse(c, true);
          else c.cat.pose.earL += 0.7;
          continue;
        }
        if (f.sitting > 1.1 && this.hunt?.c !== c && c.act !== "groom") {
          c.emote("what");
          c.do("groom", 0.9, () => {
            f.dodge(c.x, c.size);
            c.do("front", 1.6);
          });
        }
        continue;
      }
      if (
        f.mode === "buzz" &&
        d < 150 &&
        random() < 0.05 &&
        ["loaf", "sit", "sleep", "front", "drape", "nap"].includes(c.act) &&
        !c.moving
      ) {
        f.land(me);
        continue;
      }
      if (c.asleep) {
        if (d < 340 * c.size && random() < 0.1) this.rouse(c, false);
        continue;
      }
      if (!this.huntable(c)) continue;
      if (d < 420) c.chatter = max(c.chatter, 0.5);
      const above = c.y - f.y,
        side = abs(f.x - c.x);
      if (
        side < 520 * c.size &&
        above > -30 * c.size &&
        above < 340 * c.size &&
        random() < (c.marla ? 0.14 : 0.32) &&
        !this.hunt &&
        this.hunted < 0
      ) {
        this.chaseAfter(c, "fly");
        continue;
      } // that is it. that is the one
      if (
        !c.busy &&
        side < 100 * c.size &&
        above > 40 * c.size &&
        above < 230 * c.size &&
        random() < 0.4
      ) {
        c.face(f.x - c.x);
        c.chatter = 0;
        c.do("bat", 1.1);
        setTimeout(() => f.dodge(c.x, c.size), 300);
      }
    }
  }

  // ---------------------------------------------------------------- the hunt
  hunt?: {
    c: Resident;
    t: number;
    last: number;
    prey: "fly" | "hand";
    aim: number;
    to?: number;
    run: number;
    going: boolean;
    tries: number;
    hops: number;
    pin?: boolean;
  };
  private hunted = 3;
  private lured2 = 0;
  private caught?: { c: Resident; how: "eat" | "clap"; t: number };
  /** Seconds until the fly is given up for lost, if whoever has it gets called away in the middle of it. */
  private lostFor = 0;
  /** Who has something alive in her mouth. */
  get mouthful() {
    return this.caught?.how === "eat" ? this.caught.c : undefined;
  }
  /** Prey. Full speed after it, along the ledge and over to the next one, and whatever is in the way goes over. */
  private chaseAfter(c: Resident, prey: "fly" | "hand", force = false) {
    if (this.hunt || c.mode !== "ground" || !c.perch || (!force && !this.huntable(c))) return false;
    c.goal = c.errand = c.target = undefined;
    c.eye = 0;
    this.hunt = {
      c,
      t: 0,
      last: c.x,
      prey,
      aim: 0,
      run: between(2.4, 4.2),
      going: false,
      tries: 0,
      hops: 0,
    };
    c.chatter = 0;
    c.emote("wow");
    c.face((prey === "fly" ? this.fly.x : this.pointer.x + view.x) - c.x);
    c.do("wiggle", prey === "fly" ? 0.35 : 0.8, () => {
      if (this.hunt?.c === c)
        c.do("rev", 0.62, () => {
          if (this.hunt?.c === c) {
            this.hunt.going = true;
            c.zoomies = 12;
            c.do("crouch", 3);
          }
        });
    });
    return true;
  }
  private hunting(dt: number) {
    this.hunted -= dt;
    const got = this.caught;
    if (got) {
      // she has it. the hunt is over, and she eats as soon as she has her feet on the ground
      got.t += dt;
      if (
        got.t > 2 &&
        got.c.goal === undefined &&
        got.c.mode === "ground" &&
        got.c.perch &&
        got.c.visible
      )
        this.feast(got.c);
      else if (got.t > 4 && !got.c.visible) {
        this.caught = this.hunt = undefined;
        got.c.zoomies = 0;
        this.fly.vanish();
      }
      return;
    }
    if (this.fly.mode === "held" && (this.lostFor -= dt) < 0) this.fly.vanish();
    const h = this.hunt;
    if (!h) return;
    const { c } = h,
      s = c.size,
      f = this.fly;
    h.t += dt;
    if (!h.going) {
      if (c.act !== "wiggle" && c.act !== "rev") this.hunt = undefined;
      return;
    }
    if (c.mode === "air" || h.pin) return;
    if (c.perch && kindOf(c.perch) === "text" && course !== c.perch) {
      course = c.perch;
      ledges.delete(course!);
      this.reshape(course!);
    }
    if (c.mode !== "ground" || !c.perch || h.t > 13 || (h.prey === "fly" && !f.alive))
      return this.endHunt(false);
    if (c.act === "front" || c.act === "hero") return; // just landed from a jump
    const px = h.prey === "fly" ? f.x : this.pointer.x + view.x,
      py = h.prey === "fly" ? f.y : this.pointer.y + view.y,
      l = ledge(c.perch),
      edge = 30 * s,
      want = clamp(px - l.left, edge, max(edge + 1, l.width - edge)),
      dir = sign(px - c.x) || c.cat.facing;
    if (h.prey === "fly") {
      // from one end to the other, right over her head, and back again
      if (h.to === undefined || abs(px - h.to) < 70 * s) {
        const lo = max(l.left, view.x) + 50 * s,
          hi = min(l.left + l.width, view.x + view.w) - 50 * s,
          wide = hi - lo > 460 * s,
          d = px > (lo + hi) / 2 ? -1 : 1;
        h.to = clamp(
          wide ? (d < 0 ? lo : hi) : c.x + d * between(320, 560) * s,
          view.x + 40,
          view.x + view.w - 40,
        );
      }
      f.steer(h.to, c.y - (90 + sin(h.t * 6) * 40) * s);
    }
    this.wipe(c, h.last, c.x);
    h.last = c.x;
    if (!c.perch) return; // she wiped away what she stood on
    const tired = h.t > h.run,
      close =
        (tired || h.prey === "hand") &&
        abs(px - c.x) < 110 * s &&
        c.y - py > 10 * s &&
        c.y - py < 260 * s,
      stuck =
        (want <= edge + 1 || want >= l.width - edge - 1) &&
        abs(c.along - want) < 10 &&
        (tired || abs(px - c.x) > 190 * s);
    if (stuck && !close && h.hops < 3) {
      // it got away over the edge. so does she
      const to = this.perches
        .filter(
          (el) => el !== c.perch && kindOf(el) !== "cue" && ledge(el).width > 110 * s && inView(el),
        )
        .map((el) => {
          const q = ledge(el),
            x = clamp(px, q.left + 40 * s, q.left + q.width - 40 * s);
          return { el, x, d: hypot(x - px, level(el) - py - 140 * s) };
        })
        .sort((a, b) => a.d - b.d)[0];
      if (to && to.d < 420 * s && hypot(to.x - c.x, level(to.el) - c.y) < 760 * s) {
        h.hops++;
        c.errand = () => c.do("crouch", 3);
        c.leap(to.el, "crouch", to.x - ledge(to.el).left, true, true, 1.25);
        return;
      }
    }
    if (close || (stuck && tired) || h.t > 8) {
      // and jump
      if (h.prey === "fly" && h.tries < 3 && random() < 0.34 && this.pin(c)) return;
      const on = c.perch,
        v = c.act === "run" ? abs(c.vx) : 0,
        quick = v > 420 * s,
        way = quick ? sign(c.vx) : dir;
      c.goal = undefined;
      c.face(way);
      h.tries++;
      const last = h.tries >= 3 || h.t > 9,
        odds = [0.3, 0.45, 0.65][h.tries - 1] ?? 0.65;
      const then = () => {
        if (this.caught?.c === c) return this.feast(c);
        if (!last && f.alive && this.hunt === h) return c.do("crouch", 3);
        this.endHunt(false);
      };
      c.errand = () => {
        if (!quick) return then();
        c.glide = way * 520 * s;
        c.dent(-7);
        this.bump(on, c.x, 1.4, way);
        c.do("crouch", 0.42, then);
      }; // her speed comes along: through the air, and a good way past it
      c.leap(
        on,
        "front",
        clamp(
          c.along + way * (quick ? clamp(v * 0.5, 190 * s, 430 * s) : 60 * s),
          edge,
          max(edge + 1, l.width - edge),
        ),
        true,
        true,
        quick ? 1.5 : 2.4,
      );
      if (quick && c.flight) c.flight.time = 0.52;
      if (h.prey === "fly" && f.alive && c.flight) {
        // where her mouth, or her paws, will be at the top of the jump. the fly will be there too. for a moment
        const j = c.flight,
          T = j.time * (0.5 - j.t),
          eat = random() < (c.marla ? 0.45 : 0.6),
          win = random() < odds,
          jl = ledge(j.to),
          x = (j.x + jl.left + j.along) / 2 + way * (eat ? 47 : 32) * s,
          y = (j.y + jl.y + dip(j.to, j.along)) / 2 - j.lift - (eat ? 55 : 64) * s;
        c.watch = { x, y, t: T };
        if (eat) c.bite = T + 0.07;
        else
          setTimeout(() => {
            if (c.mode === "air") c.clap = j.time * 0.55;
          }, T * 620);
        f.lure(x, y, T, () => {
          if (!win || c.mode !== "air") {
            f.dodge(c.x, s);
            c.yell = 0.2;
            return;
          }
          this.caught = { c, how: eat ? "eat" : "clap", t: 0 };
          f.grab();
          c.dent(5);
          this.fx.pop(x, y, s);
          this.fx.bzz(x, y - 16 * s, s, eat ? "snap!" : "clap!");
        });
      }
      return;
    }
    if (abs(want - c.along) > 12) c.race(want);
  }
  /** It has sat down. On the ground. Right in front of her. Nobody move. */
  pin(c: Resident, sure = false) {
    const on = c.perch,
      f = this.fly,
      s = c.size;
    if (!on || !f.alive || kindOf(on) === "text") return false;
    const l = ledge(on),
      d = c.cat.facing,
      fits = (q: number) =>
        c.along + q * 175 * s > 40 * s && c.along + q * 175 * s < l.width - 40 * s,
      side = fits(d) ? d : fits(-d) ? -d : 0;
    if (!side) return false;
    const along = c.along + side * 165 * s,
      x = l.left + along,
      y = l.y + dip(on, along) - 5 * s,
      h = this.hunt;
    if (h) h.pin = true;
    c.goal = undefined;
    c.zoomies = 0;
    c.face(side);
    f.lure(x, y, 0.75, () => f.settle());
    c.watch = { x, y, t: 3.4 };
    const on2 = () => c.perch === on && c.mode === "ground",
      off = () => {
        if (h) {
          h.pin = false;
          h.tries++;
        }
        if (!f.alive || !this.hunt) return this.endHunt(false, c, "fly");
        c.zoomies = 12;
        c.do("crouch", 3);
      };
    c.do("crouch", 0.85, () =>
      c.do("wiggle", 1, () => {
        if (!on2() || !f.alive) return off();
        c.errand = () => {
          if (f.alive && f.from(x, y) < 40 * s && (sure || random() < 0.7)) {
            f.grab();
            c.dent(-7);
            this.fx.puff(x, y, s * 0.7);
            this.caught = { c, how: "clap", t: 0 };
            this.feast(c, true);
          } else {
            f.dodge(c.x, s);
            c.yell = 0.2;
            off();
          }
        };
        c.leap(on, "crouch", along - side * 37 * s, true, true, 1.5);
        if (c.flight) c.flight.pounce = true;
      }),
    );
    return true;
  }
  /** Got it. Now what. */
  private feast(c: Resident, seated = false) {
    c.zoomies = 0;
    if (c.mode !== "ground") return;
    if (this.caught && !seated && this.footing(c, () => this.feast(c, true))) {
      this.caught.t = -4;
      return;
    }
    this.ashore(c); // first somewhere to sit. it stays in her cheeks until then
    const f = this.fly,
      s = c.size,
      how = this.caught?.how;
    this.caught = undefined;
    this.lostFor = 10;
    c.goal = c.errand = undefined;
    this.hunt = undefined;
    this.hunted = between(10, 16);
    c.zoomies = 0;
    if (how === "clap") {
      // between two paws. a little look
      c.do("cupped", 2.5, () => {
        c.emote("what");
        c.do("front", 1.8, () => c.do("groom", 3));
      });
      setTimeout(() => {
        f.free(c.x + c.cat.facing * 24 * s, c.y - 72 * s, s);
        c.watch = { x: c.x, y: c.y - 340 * s, t: 1.4 };
      }, 1850);
    } else {
      // gulp
      c.do("chomp", 3.5, () =>
        c.do("front", 0.9, () => {
          c.emote("what");
          c.do("buzzed", 3.9, () => {
            if (random() < 0.6) {
              // hic
              this.fx.bzz(c.x + c.cat.facing * 30 * s, c.y - 84 * s, s * 1.3, "hic!");
              c.yell = 0.35;
              c.dent(9);
              f.free(c.x + c.cat.facing * 16 * s, c.y - 60 * s, s);
              c.watch = { x: c.x + c.cat.facing * 200 * s, y: c.y - 300 * s, t: 1.8 };
              c.do("front", 2.4, () => c.do("groom", 3));
            } else {
              f.mode = "gone";
              this.fx.bzz(c.x + c.cat.facing * 34 * s, c.y - 62 * s, s * 1.2, "burp");
              this.fx.puff(c.x + c.cat.facing * 26 * s, c.y - 48 * s, s * 0.6, -c.cat.facing);
              c.yell = 0.3;
              c.do("front", 0.7, () => {
                c.blep = 2.4;
                c.emote("heart");
                c.do("front", 2.8);
              });
            } // it stays down there. delicious
          });
        }),
      );
    }
  }
  private endHunt(got: boolean, c = this.hunt?.c, prey: "fly" | "hand" = this.hunt?.prey ?? "fly") {
    const tries = this.hunt?.tries ?? 0;
    if (this.hunt) {
      this.hunt.c.zoomies = 0;
      this.hunt.c.goal = undefined;
      this.hunt = undefined;
      this.hunted = between(10, 18);
    }
    if (!c) return;
    if (
      !got &&
      prey === "fly" &&
      !c.marla &&
      tries > 0 &&
      performance.now() > this.zapped &&
      random() < 0.4 &&
      this.laser(c)
    )
      return; // fine. FINE
    if (got || (prey === "hand" && abs(this.pointer.x + view.x - c.x) < 90 * c.size)) {
      this.slam(c, 140);
      c.smirk = 2.4;
      c.do("hero", 1.6, () =>
        c.do("front", 1.4, () => {
          c.emote("heart");
          c.do("groom", 3);
        }),
      );
    } else {
      c.emote("what");
      c.do("front", 1.4, () => c.do("groom", 3.2));
    } // nothing happened. nobody saw that
    if (!this.footing(c)) this.ashore(c);
  }
  /** The run is over: a word is only as wide again as the letters that are left of it. */
  private ashore(c: Resident) {
    if (!course || (this.hunt && this.hunt.c.perch === course)) return;
    const on = course;
    course = undefined;
    this.reshape(on);
    if (c.perch !== on) return;
  }
  // ---------------------------------------------------------------- the eyes
  /* How long it takes to get angry enough. */
  /** A laser, once in a while, when the fly got away once too often. Public for the console. */
  zap?: {
    c: Resident;
    t: number;
    glare: number;
    firing: boolean;
    beam?: ReturnType<Fx["beam"]>;
    a0: number;
    a1: number;
    beat: number;
    tick: number;
    boomed: boolean;
    hit: Set<object>;
    things: Target[];
    /** What it cuts out of the page. */ scar?: ReturnType<Fx["scar"]>;
  };
  private zapped = 0;
  /** She missed. She stands very still. Something starts to glow. */
  laser(c: Resident): boolean {
    const f = this.fly;
    if (this.zap || !f.alive || calm.matches || c.mode !== "ground" || !c.perch || !c.visible)
      return false;
    const wx = f.x - view.x,
      wy = f.y - view.y;
    if (wx < 30 || wx > view.w - 30 || wy < 90 || wy > view.h - 30) return false;
    f.stun();
    this.hunt = undefined;
    this.hunted = 30;
    this.zapped = performance.now() + 150000;
    this.calmFor(30);
    c.goal = c.errand = c.target = undefined;
    c.zoomies = 0;
    c.chatter = 0;
    c.face(f.x - c.x);
    c.watch = { x: f.x, y: f.y, t: 3 };
    this.zap = {
      c,
      t: 0,
      glare: 0,
      firing: false,
      a0: 0,
      a1: 0,
      beat: -1,
      tick: 0,
      boomed: false,
      hit: new Set(),
      things: [],
    };
    c.do("laser", 1e9);
    const m = c.other;
    if (m.visible && m.mode === "ground" && !m.asleep) {
      m.watch = { x: c.x, y: c.y - 60 * m.size, t: 1.4 };
      m.perk = 1.4;
    } // huh?
    return true;
  }
  /** Where the beam comes out. Roughly between her eyes, a little forward. */
  private eyes(c: Resident) {
    const p = c.cat.pose,
      s = c.size,
      d = c.cat.facing;
    return { x: c.x + (p.headX + 7) * d * s, y: c.y + (p.headY + 3) * s };
  }
  private zapping(dt: number) {
    const z = this.zap;
    if (!z) return;
    const { c } = z,
      f = this.fly,
      s = c.size,
      o = this.eyes(c),
      m = c.other;
    if (c.act !== "laser" || c.mode !== "ground") return this.unzap(false); // somebody picked her up. lucky fly
    if (!(z.firing && this.impact.running)) z.t += dt;
    const t = z.t; // time stops for the impact frames
    if (t < CHARGE) {
      // charging
      z.glare = ease(t / CHARGE);
      c.watch = { x: f.x, y: f.y, t: 0.3 };
      if ((z.tick -= dt) < 0) {
        z.tick = 0.09;
        this.fx.charge(o.x, o.y, s);
      }
      if (m.visible && t > 0.3 && m.watch) m.watch = { x: c.x, y: c.y - 60 * m.size, t: 0.4 };
      return;
    }
    if (!z.firing) {
      // and there it goes
      z.firing = true;
      z.glare = 1;
      const aim = Math.atan2(f.y - o.y, f.x - o.x),
        side = random() < 0.5 ? 1 : -1;
      z.a0 = aim - side * 0.1;
      z.a1 = aim + side * 0.05;
      z.beam = this.fx.beam(o.x, o.y, s);
      z.things = this.targets(c);
      this.slam(c, 150);
      c.dent(-9);
      c.yell = 0.4;
      z.scar = this.fx.scar(this.reach(o.x, o.y, Math.cos(aim), Math.sin(aim)) + 260, s);
      if (m.visible && m.mode !== "away") {
        m.aghast = 3;
        m.dent(-7);
        m.emote("wow");
        if (!m.busy) m.do("front", 4.6);
        setTimeout(() => {
          if (m.aghast > -0.6 && m.mode === "ground") {
            m.emote("what");
            m.watch = { x: c.x, y: c.y - 60 * s, t: 1.5 };
            m.perk = 2;
          }
        }, 3100);
      } // what. just. happened
    }
    const u = t - CHARGE,
      k = clamp(u / 0.75, 0, 1),
      a = mix(z.a0, z.a1, ease(k)),
      power = u < 0.06 ? u / 0.06 : u < 0.8 ? 1 : max(0, 1 - (u - 0.8) / 0.22),
      dx = Math.cos(a),
      dy = Math.sin(a),
      L = this.reach(o.x, o.y, dx, dy),
      pad = 13 * s * power + 6;
    z.beam!.aim(o.x, o.y, a, L, max(0.03, power), dt);
    c.watch = { x: o.x + dx * 300, y: o.y + dy * 300, t: 0.3 };
    if (m.aghast > 0) m.watch = { x: o.x + dx * min(L, 400), y: o.y + dy * min(L, 400), t: 0.3 };
    if (power > 0.4) {
      z.scar?.cut(o.x, o.y, a);
      const off = (x: number, y: number) => {
          const u = (x - o.x) * dx + (y - o.y) * dy;
          return u < 0 || u > L ? 1e9 : abs((x - o.x) * dy - (y - o.y) * dx);
        },
        d = sign(dx) || c.cat.facing,
        once = (key: object, then: () => void) => {
          if (!z.hit.has(key)) {
            z.hit.add(key);
            then();
          }
        };
      if (!z.boomed && (off(f.x, f.y) < pad + 12 || k > 0.85)) {
        z.boomed = true;
        this.fx.boom(f.x, f.y, s);
        f.vanish();
      } // gone
      for (const q of z.things)
        if (!q.done && this.crosses(q, o.x, o.y, dx, dy, L, pad)) {
          q.done = true;
          q.hit(d);
        }
      const toy = this.toy;
      if (toy.visible && off(toy.x, toy.y - 14) < pad + 24 * s)
        once(toy, () => {
          toy.thrown = false;
          toy.fall(toy.x, toy.y - 10, dx * 900, -520 + dy * 300);
        });
      const star = this.star;
      if (star) {
        const at = star.at();
        if (off(at.x, at.y) < pad + 30 * s) once(star, () => star.hit(d * 5));
      }
      if (m.mode === "ground" && off(m.x, m.y - 40 * m.size) < pad + 34 * m.size)
        once(m, () => m.fright(o.x)); // not her. NOT HER
    }
    if (u > 1.1) this.unzap(true);
  }
  /** Lights off. A little smoke. Did you see that. */
  private unzap(done: boolean) {
    const z = this.zap;
    if (!z) return;
    this.zap = undefined;
    z.beam?.remove();
    const { c } = z,
      s = c.size,
      o = this.eyes(c);
    z.scar?.heal();
    if (!done) {
      this.fly.wake();
      return;
    }
    if (!z.boomed) {
      this.fx.boom(this.fly.x, this.fly.y, s);
      this.fly.vanish();
    }
    this.fx.puff(o.x, o.y - 6 * s, s * 0.5, -c.cat.facing);
    setTimeout(() => this.fx.puff(o.x, o.y - 14 * s, s * 0.4), 260);
    c.do("shake", 0.8, () => {
      c.aghast = 1.5;
      c.do("front", 1.5, () => {
        c.emote("what");
        c.do("sit", 1.6, () => c.do("groom", 3.2, () => this.footing(c)));
      });
    }); // ...was that her
  }
  /** How far a beam goes from here before it leaves the window. */
  private reach(x: number, y: number, dx: number, dy: number) {
    let t = 4000;
    const l = view.x - 40,
      r = view.x + view.w + 40,
      top = view.y - 40,
      b = view.y + view.h + 40;
    if (dx > 1e-3) t = min(t, (r - x) / dx);
    else if (dx < -1e-3) t = min(t, (l - x) / dx);
    if (dy > 1e-3) t = min(t, (b - y) / dy);
    else if (dy < -1e-3) t = min(t, (top - y) / dy);
    return max(60, t);
  }
  /** Whether a beam crosses a box, padded by its width. */
  private crosses(
    q: Target,
    ox: number,
    oy: number,
    dx: number,
    dy: number,
    len: number,
    pad: number,
  ) {
    let t0 = 0,
      t1 = len;
    for (const [o, d, lo, hi] of [
      [ox, dx, q.l - pad, q.r + pad],
      [oy, dy, q.t - pad, q.b + pad],
    ]) {
      if (abs(d) < 1e-6) {
        if (o < lo || o > hi) return false;
        continue;
      }
      let a = (lo - o) / d,
        b = (hi - o) / d;
      if (a > b) [a, b] = [b, a];
      t0 = max(t0, a);
      t1 = min(t1, b);
      if (t0 > t1) return false;
    }
    return true;
  }
  /** Everything in the window that a beam could take with it, measured once. */
  private targets(c: Resident): Target[] {
    const out: Target[] = [],
      add = (el: Element, hit: (d: number) => void) => {
        const r = el.getBoundingClientRect();
        if (r.bottom < 0 || r.top > view.h || !r.width) return;
        out.push({
          l: r.left + view.x,
          t: r.top + view.y,
          r: r.right + view.x,
          b: r.bottom + view.y,
          hit,
        });
      };
    for (const g of this.options.host.querySelectorAll<HTMLElement>(".glyph"))
      if (!g.dataset.down && g.closest(".word") !== c.perch)
        add(g, (d) => {
          if (g.dataset.down) return;
          this.burn(g, d);
        });
    for (const el of this.props) if (!el.dataset.down) add(el, (d) => this.topple(el, d));
    for (const el of this.perches)
      if (kindOf(el) === "project" && el !== c.perch) add(el, (d) => this.crook(el, d));
    return out;
  }

  /** Everything between where she was and where she is now. */
  private wipe(c: Resident, from: number, to: number) {
    const on = c.perch!,
      s = c.size,
      lo = min(from, to) - 16 * s,
      hi = max(from, to) + 16 * s,
      d = sign(to - from) || c.cat.facing;
    if (abs(to - from) < 0.5) return;
    if (kindOf(on) === "text")
      for (const g of this.glyphs(on)) {
        if (g.dataset.down) continue;
        const gx = spot(g).x;
        if (gx > lo && gx < hi) this.sweep(g, d);
      }
    if (kindOf(on) === "project" && random() < 0.08) this.crook(on, d);
    const t = this.toy;
    if (t.mode === "lie" && t.perch === on && t.x > lo && t.x < hi) {
      t.thrown = false;
      t.fall(t.x, t.y - 8, d * 760, -480);
      this.fx.pop(t.x, t.y - 14, s * 0.7);
    }
    const o = c.other;
    if (
      o.perch === on &&
      o.mode === "ground" &&
      !o.sink &&
      o.x > lo - 24 * s &&
      o.x < hi + 24 * s &&
      o.act !== "big"
    ) {
      if (o.spook < 0 && !o.low) o.fright(c.x);
      else if (o.act !== "crouch" && !o.moving) {
        o.watch = { x: c.x + d * 500, y: c.y - 60, t: 1 };
        o.struck = 0.8;
        o.do("crouch", 1, () => o.do("sit", 3));
      }
    } // once is a fright. after that she keeps her head down
    for (const el of this.props) {
      if (el.dataset.down) continue;
      const { x, y } = spot(el);
      if (x > lo && x < hi && abs(y - c.y) < 40 * s) this.topple(el, d);
    }
    const star = this.star;
    if (star) {
      const a = star.at();
      if (a.x > lo && a.x < hi && c.y - a.y > 0 && c.y - a.y < 150 * s) star.hit(d * 3);
    }
  }
  /** Zoomies: not as thorough as a hunt, but signs and Fishy still go flying, and the letters jump. */
  rush(c: Resident, from: number) {
    const on = c.perch!,
      s = c.size,
      lo = min(from, c.x) - 14 * s,
      hi = max(from, c.x) + 14 * s,
      d = c.cat.facing;
    if (hi - lo < 1) return;
    for (const el of this.props) {
      if (el.dataset.down) continue;
      const { x, y } = spot(el);
      if (x > lo && x < hi && abs(y - c.y) < 40 * s) {
        this.topple(el, d);
        this.fx.puff(x, c.y, s, d);
      }
    }
    const t = this.toy;
    if (t.mode === "lie" && t.perch === on && t.x > lo && t.x < hi) {
      t.thrown = false;
      t.fall(t.x, t.y - 8, d * 620, -420);
    }
    if (kindOf(on) === "text")
      for (const g of this.glyphs(on)) {
        if (g.dataset.down) continue;
        const { x } = spot(g);
        if (x > lo && x < hi) this.hit(g, 0.7, d);
      }
  }
  /** Signs and posts standing about, that a cat in a hurry takes with her. */
  private signs?: HTMLElement[];
  private get props() {
    return (this.signs ??= [...this.options.host.querySelectorAll<HTMLElement>("#go, #post")]);
  }
  /** Knocked clean off. It comes back on its own, from above, a little later. */
  private sweep(g: HTMLElement, d: number) {
    const word = g.closest<HTMLElement>(".word")!;
    g.dataset.down = "gone";
    const off = g.animate(
      [
        { transform: "none", opacity: 1 },
        {
          transform: `translate(${d * between(50, 120)}px,${-between(30, 80)}px) rotate(${d * between(90, 200)}deg)`,
          opacity: 1,
          offset: 0.35,
        },
        {
          transform: `translate(${d * between(120, 260)}px,${between(170, 300)}px) rotate(${d * between(220, 380)}deg)`,
          opacity: 0,
        },
      ],
      { duration: 950, easing: "cubic-bezier(.3,.1,.7,1)", fill: "forwards" },
    );
    const back = () => {
      if (this.restore.get(g) !== back || g.dataset.down !== "gone") return;
      this.restore.delete(g);
      delete g.dataset.down;
      off.cancel();
      g.animate(
        [
          { transform: "translateY(-120px)", opacity: 0 },
          { transform: "translateY(5px)", opacity: 1, offset: 0.6 },
          { transform: "translateY(-3px)", offset: 0.8 },
          { transform: "none" },
        ],
        { duration: 650, easing: "ease-in" },
      );
      this.reshape(word);
    };
    this.restore.set(g, back);
    this.reshape(word);
    setTimeout(back, between(7000, 12000));
  }
  /** Not knocked over. Gone. A bit of ash. */
  private burn(g: HTMLElement, d: number) {
    const word = g.closest<HTMLElement>(".word")!,
      r = g.getBoundingClientRect();
    g.dataset.down = "gone";
    this.fx.ash(r.left + view.x + r.width / 2, r.top + view.y + r.height / 2, r.width, r.height, d);
    const off = g.animate(
      [
        { filter: "none", opacity: 1, transform: "none" },
        {
          filter: "invert(1) sepia(1) saturate(9) hue-rotate(-25deg)",
          opacity: 1,
          transform: "scale(1.04)",
          offset: 0.3,
        },
        { filter: "brightness(0)", opacity: 0.9, transform: "scale(.98)", offset: 0.55 },
        {
          filter: "brightness(0)",
          opacity: 0,
          transform: `translate(${d * 14}px,-16px) scaleY(.7)`,
        },
      ],
      { duration: 620, easing: "ease-in", fill: "forwards" },
    );
    const back = () => {
      if (this.restore.get(g) !== back || g.dataset.down !== "gone") return;
      this.restore.delete(g);
      delete g.dataset.down;
      off.cancel();
      g.animate(
        [
          { opacity: 0, transform: "translateY(-120px)" },
          { opacity: 1, transform: "translateY(5px)", offset: 0.6 },
          { transform: "translateY(-3px)", offset: 0.8 },
          { transform: "none" },
        ],
        { duration: 650, easing: "ease-in" },
      );
      this.reshape(word);
    };
    this.restore.set(g, back);
    this.reshape(word);
    setTimeout(back, between(6000, 9000));
  }
  /** It leans over. It straightens itself out again. */
  private topple(el: HTMLElement, d: number) {
    el.dataset.down = "1";
    const lean = el.animate(
      [
        { transform: "rotate(0deg)" },
        { transform: `rotate(${d * 34}deg)`, offset: 0.5 },
        { transform: `rotate(${d * 22}deg)` },
      ],
      { duration: 700, easing: "cubic-bezier(.3,1.4,.5,1)", fill: "forwards" },
    );
    setTimeout(
      () => {
        delete el.dataset.down;
        el.animate(
          [
            { transform: `rotate(${d * 22}deg)` },
            { transform: `rotate(${-d * 5}deg)`, offset: 0.7 },
            { transform: "rotate(0deg)" },
          ],
          { duration: 600, easing: "ease-out" },
        );
        lean.cancel();
      },
      between(6000, 9000),
    );
  }
  /** The letters moved: so does the ledge, and nobody is left standing on air. */
  private reshape(word: HTMLElement) {
    if (!word) return;
    const old = ledges.get(word);
    ledges.delete(word);
    const now = ledge(word),
      d = old ? old.inset - now.inset : 0; // everything on it is counted from its first letter
    if (this.toy.perch === word) this.toy.along += d;
    for (const c of this.cats) {
      if (c.flight?.to === word && !c.flight.low)
        c.flight.along = clamp(c.flight.along + d, 12, max(12, now.width - 12));
      if (c.perch !== word || c.mode !== "ground") continue;
      c.along += d;
      if (c.goal !== undefined)
        c.goal += c.loose ? d : clamp(c.goal + d, 12, max(12, now.width - 12)) - c.goal;
      if (word === course || c.low || c.act === "coyote" || c.loose) continue;
      const e = 10 * c.size;
      if (c.along < e || c.along > now.width - e) this.stumble(c);
    }
  }
  /** The letter under her is gone. She has not noticed yet. Now she has. Back to the nearest one that is still there, on nothing but speed, or down. */
  private stumble(c: Resident, then?: () => void) {
    const on = c.perch;
    if (!on) return;
    c.loose = true;
    c.goal = c.errand = undefined;
    c.zoomies = 0;
    if (["chomp", "buzzed", "cupped"].includes(c.act)) return; // not while she is eating
    c.emote("what");
    c.do("coyote", 1, () => {
      if (course === on) {
        course = undefined;
        this.reshape(on);
      }
      const l = ledge(on),
        best = this.glyphs(on)
          .filter((g) => !g.dataset.down)
          .map((g) => {
            const r = g.getBoundingClientRect();
            return r.left + view.x + r.width / 2 - l.left;
          })
          .sort((a, b) => abs(a - c.along) - abs(b - c.along))[0];
      if (best !== undefined && l.width > 70 * c.size && abs(best - c.along) < 420 * c.size) {
        c.face(best - c.along);
        c.do("rev", 0.3, () =>
          c.walk(best, "run", () => {
            c.loose = false;
            if (then) then();
            else c.do("phew", 2.1, () => c.do("front", 2));
          }),
        );
        return;
      }
      c.loose = false;
      c.perch = undefined;
      c.mode = "drop";
      c.vx = c.vy = 0;
      c.do("fall", 1e9); // gravity remembers
    });
  }
  /** A letter that fell over and can be put back, in view. */
  private fallen() {
    return [...this.options.host.querySelectorAll<HTMLElement>(".glyph[data-flat]")].find((q) => {
      const r = q.getBoundingClientRect();
      return r.top > 90 && r.bottom < view.h - 30;
    });
  }
  /** A letter on its way back up: whose back it is on, how far over it still is, and how hard that is. */
  lift?: {
    c: Resident;
    g: HTMLElement;
    d: number;
    a: number;
    px: number;
    base: number;
    h: number;
    strain: number;
    under: number;
    step: number;
    was: number;
  };
  /** Down beside the word, her back against the thing, and push. */
  private fix(c: Resident) {
    const g = this.fallen(),
      word = g?.closest<HTMLElement>(".word");
    if (!g || !word?.dataset.perch || this.lift) return false;
    const d = +g.dataset.down!,
      s = c.size;
    const spot = () => {
        const l = ledge(word),
          x = l.left - l.inset + g.offsetLeft;
        return {
          l,
          px: d > 0 ? x + g.offsetWidth : x,
          base: l.y + g.offsetTop + g.offsetHeight - (parseFloat(word.dataset.perch!) || 0),
          h: g.offsetHeight,
        };
      },
      at = spot(),
      x = at.px + d * (at.h + 20 * s);
    if (x < view.x + 20 || x > view.x + view.w - 20) return false;
    const down = () => {
      const { l, px, base, h } = spot();
      if (!g.dataset.flat || c.mode !== "ground") return c.do("sit", 2);
      c.errand = () => {
        if (!g.dataset.flat || this.lift) {
          c.low = 0;
          return this.up(c, word);
        }
        this.restore.delete(g);
        this.falls.get(g)?.cancel();
        g.style.rotate = `${d * 90}deg`;
        c.cat.facing = d;
        this.lift = { c, g, d, a: 90, px, base, h, strain: 0, under: 1, step: 0, was: 90 };
        c.do("heave", 6.4, () => this.stood(c, word));
      };
      c.face(d);
      c.leap(word, "crouch", px + d * (h + 20 * s) - l.left, true, true, 0.8);
      if (c.flight) c.flight.low = base - l.y;
    }; // beside it, not on it
    if (c.perch === word)
      return (
        c.walk(d > 0 ? at.l.width : 0, "walk", () => {
          c.face(d);
          c.do("peer", 1.1, down);
        }),
        true
      );
    return c.go(
      at.l.left + (d > 0 ? at.l.width : 0),
      at.l.y,
      false,
      () => {
        c.face(d);
        c.do("peer", 1.1, down);
      },
      word,
    );
  }
  /** Three goes. The first one hardly counts. */
  private lifting(dt: number) {
    const q = this.lift;
    if (!q) return;
    const { c, g, d, px, h } = q,
      t = c.clock,
      s = c.size,
      word = g.closest<HTMLElement>(".word")!;
    if (c.act !== "heave" || c.mode !== "ground") {
      this.lift = undefined;
      g.style.rotate = "";
      delete g.dataset.down;
      this.tip(g, d, d * q.a);
      return;
    } // she let go
    const go = (a: number, b: number) => ease((t - a) / (b - a)),
      tries: [number, number][] = [
        [0.7, 1.7],
        [2.2, 3.4],
        [3.9, 5.2],
        [5.5, 6],
      ];
    q.strain = max(...tries.map(([a, b]) => go(a, a + 0.25) * (1 - go(b, b + 0.3))));
    q.a =
      90 -
      15 * go(0.8, 1.6) +
      9 * go(1.75, 2) -
      34 * go(2.3, 3.3) +
      5 * go(3.45, 3.7) -
      31 * go(4, 5.1) -
      24 * go(5.55, 6) +
      sin(t * 40) * q.strain * 0.35;
    const a = (q.a * PI) / 180;
    q.under = clamp((q.a - 38) / 50, 0, 1);
    q.step = abs(q.a - q.was) > 0.12 ? sin(t * 9) : q.step * 0.9;
    q.was = q.a;
    g.style.rotate = `${(d * q.a).toFixed(2)}deg`;
    const l = ledge(word),
      x =
        px +
        d *
          (min(h * sin(a), mix(46, 22, q.under) * s * Math.tan(min(a, 1.5))) +
            mix(12, 23, q.under) * s);
    c.along += (x - l.left - c.along) * toward(dt, 18);
  }
  private stood(c: Resident, word: HTMLElement) {
    const q = this.lift;
    this.lift = undefined;
    if (!q) return;
    const { g, d } = q;
    g.style.rotate = "";
    delete g.dataset.down;
    delete g.dataset.flat;
    this.reshape(word);
    g.animate(
      [
        { rotate: `${d * 3}deg` },
        { rotate: `${-d * 5}deg`, offset: 0.35 },
        { rotate: `${d * 2}deg`, offset: 0.7 },
        { rotate: "0deg" },
      ],
      { duration: 620, easing: "ease-out" },
    );
    this.fx.puff(q.px, q.base, c.size);
    c.do("phew", 2.1, () => {
      c.emote("heart");
      this.up(c, word);
    });
  }
  /** Back on top of it. */
  private up(c: Resident, word: HTMLElement) {
    const l = ledge(word);
    c.leap(word, "front", clamp(c.x - l.left, 40 * c.size, l.width - 40 * c.size), true, true, 1);
  }
  /** A hand on the page, moving slowly, near Nuki. She has seen it. */
  private stalk(dt: number) {
    const n = this.manuka;
    if (
      (this.lured2 -= dt) > 0 ||
      !this.mouse ||
      this.still > 0.5 ||
      this.hunt ||
      this.hunted > 0 ||
      n.mode !== "ground" ||
      n.busy ||
      n.asleep ||
      !n.visible ||
      !n.perch
    )
      return;
    this.lured2 = 0.5;
    const px = this.pointer.x + view.x,
      py = this.pointer.y + view.y,
      l = ledge(n.perch);
    if (
      px < l.left ||
      px > l.left + l.width ||
      abs(px - n.x) > 420 * n.size ||
      n.y - py < 0 ||
      n.y - py > 200 * n.size ||
      abs(px - n.x) < 60 * n.size
    )
      return;
    if (random() < 0.3) this.chaseAfter(n, "hand");
  }

  // ---------------------------------------------------------------- games with Fishy
  private bag: string[] = [];
  /** A different game every time: each of them once, in no particular order, before any of them comes back. */
  fishy(kind?: string): boolean {
    if (kind) return this.game(kind);
    if (!this.bag.length)
      this.bag = ["hug", "kick", "lift", "brood", "patter", "parade", "miss", "toss", "duel"].sort(
        () => random() - 0.5,
      );
    const i = this.bag.findIndex((k) => this.game(k));
    if (i < 0) return false;
    this.bag.splice(i, 1);
    return true;
  }
  private game(kind: string): boolean {
    const { marla: m, toy } = this,
      on = toy.perch,
      s = m.size;
    if (
      calm.matches ||
      toy.mode !== "lie" ||
      !toy.visible ||
      !on ||
      m.mode !== "ground" ||
      m.cat.carrying
    )
      return false;
    const l = ledge(on);
    switch (kind) {
      case "patter":
        return l.width > 300 * s && this.patter(m, 1 + Math.floor(random() * 3));
      case "toss":
        return this.toss(m);
      case "duel":
        return this.duel();
      case "brood":
        return this.reachFor(m, () =>
          m.do("sniff", 1.1, () => {
            if (toy.mode !== "lie") return m.do("front", 2);
            const d = m.cat.facing;
            m.emote("note");
            this.grab(m, "brood");
            m.glide = d * 150 * s;
          }),
        ); // and she sits down, on him
      case "parade":
        return (
          l.width > 420 * s &&
          this.reachFor(m, () => {
            // round of honour
            if (toy.mode !== "lie") return m.do("front", 1);
            toy.mode = "mouth";
            m.cat.carrying = true;
            const d = m.along < l.width / 2 ? 1 : -1,
              span = min(l.width * 0.5 - 40 * s, 330 * s),
              mid = clamp(m.along, 40 * s + span * 0.5, l.width - 40 * s - span * 0.5);
            m.walk(mid + d * span * 0.5, "strut", () =>
              m.do("front", 1.1, () =>
                m.walk(mid - d * span * 0.5, "strut", () =>
                  this.putDown(() => {
                    m.emote("heart");
                    m.do("front", 3);
                  }),
                ),
              ),
            );
          })
        );
      case "miss": {
        // wiggle, wiggle, wiggle, and straight over the top of him
        const d = sign(toy.x - m.x) || 1,
          run = toy.along - d * 150 * s,
          end = toy.along + d * 120 * s;
        if (min(run, end) < 40 * s || max(run, end) > l.width - 40 * s) return false;
        return m.go(
          l.left + run,
          toy.y,
          false,
          () => {
            m.face(d);
            m.do("wiggle", 1.7, () => {
              if (toy.mode !== "lie") return m.do("front", 2);
              m.errand = () => {
                this.fx.puff(m.x, m.y, s, d);
                m.dent(-8);
                m.do("crouch", 0.4, () => {
                  m.emote("what");
                  m.do("front", 1.5, () => {
                    m.face(-d);
                    m.do("peer", 1, () => {
                      if (!this.patter(m, 1)) m.do("sit", 2);
                    });
                  });
                });
              };
              m.leap(on, "crouch", end, true, true, 1.5);
            });
          },
          on,
        );
      }
      default:
        return this.reachFor(m, () => this.grab(m, kind as Act));
    }
  }
  /** Over to him: sometimes at a stroll, sometimes through the air. */
  private reachFor(c: Resident, then: () => void, hurry = random() < 0.4, side = 0): boolean {
    const { toy } = this;
    if (toy.mode !== "lie" || !toy.perch) return false;
    if (hurry && !side) return this.pounce(c, true, then);
    const l = ledge(toy.perch),
      at = (d: number) => toy.along + d * 44 * c.size,
      fits = (d: number) => at(d) > 30 * c.size && at(d) < l.width - 30 * c.size,
      near = side || sign(c.x - toy.x) || 1,
      d = fits(near) ? near : -near;
    return c.go(
      l.left + at(d),
      toy.y,
      hurry,
      () => {
        if (toy.mode !== "lie" || abs(toy.x - c.x) > 100 * c.size) return c.do("front", 1.5);
        c.face(toy.x - c.x);
        then();
      },
      toy.perch,
    );
  }
  /** Into her paws, and what she does with him there. */
  grab(c: Resident, how: Act) {
    const { toy } = this,
      s = c.size;
    if (toy.mode !== "lie" && toy.mode !== "fly") return c.do("front", 1);
    this.take(c);
    const d = c.cat.facing;
    switch (how) {
      case "lift":
        this.fx.shine(c.x, c.y - 112 * s, s);
        if (c.other.visible && !c.other.busy && !c.other.asleep) {
          c.other.face(c.x - c.other.x);
          c.other.perk = 3;
          c.other.emote("wow");
        }
        return c.do("lift", 3.2, () => {
          c.emote("heart");
          c.do("hug", 3.4, () => c.do("loaf", between(5, 8)));
        });
      case "kick":
        return c.do("kick", between(3.6, 5), () => {
          // one kick too many. what goes up
          const h = c.hands;
          toy.fall(h.x, h.y, d * 60 * s, -1060);
          c.do("flop", 0.9, () => {
            if (toy.mode !== "fly") return this.decide(c);
            toy.fall(toy.x, toy.y, -d * 130, -330);
            c.dent(-7);
            this.fx.daze(c.x + d * 34 * s, c.y - 62 * s, s);
            c.emote("what");
            c.do("shake", 0.9, () => c.do("groom", 3));
          });
        });
      case "brood":
        return c.do("brood", between(6.5, 9), () => {
          c.emote("wow");
          toy.mode = "lie";
          toy.put(c.perch!, c.hands.x - ledge(c.perch!).left);
          c.walk(c.along - d * 34 * s, "walk", () => {
            c.face(d);
            c.do("sniff", 1.8, () => {
              c.emote("heart");
              c.do("sit", 3);
            });
          });
        }); // where is he. oh. THERE he is
      default:
        c.emote("heart");
        return c.do("hug", between(4.6, 6.4), () => c.do("loaf", between(8, 12)));
    }
  }
  /** Both paws, very fast, and then one a bit too hard. After him. */
  patter(c: Resident, n: number): boolean {
    const { toy } = this,
      on = toy.perch,
      s = c.size;
    if (toy.mode !== "lie" || !on) return false;
    const d = toy.along < ledge(on).width / 2 ? 1 : -1;
    return this.reachFor(
      c,
      () => {
        const go = c.cat.facing;
        this.take(c);
        c.do("patter", between(1.9, 2.8), () => {
          const h = c.hands;
          toy.thrown = false;
          toy.fall(h.x, h.y + 6 * s, go * between(260, 520), -between(220, 420));
          c.dent(-4);
          c.emote("wow");
          this.fx.puff(toy.x, c.y, s * 0.6, go);
          const next = () => {
            if (toy.mode === "fly") return c.do("crouch", 0.15, next);
            c.zoomies = 3;
            const end = () => {
              c.zoomies = 0;
              if (n > 1) {
                if (!this.patter(c, n - 1)) c.do("front", 2);
              } else if (c.marla) this.grab(c, random() < 0.5 ? "kick" : "hug");
              else c.do("groom", 3);
            };
            if (toy.mode !== "lie" || !this.reachFor(c, end, true, random() < 0.5 ? -go : 0)) {
              c.zoomies = 0;
              c.do("front", 2);
            }
          };
          c.do("wiggle", 0.35, next);
        });
      },
      c.zoomies > 0,
      -d,
    );
  }
  /** Picked up, flung over her head, and caught. More or less. */
  private toss(m: Resident): boolean {
    const { toy } = this;
    return this.reachFor(
      m,
      () =>
        m.do("pick", 0.4, () => {
          if (toy.mode !== "lie") return m.do("front", 1);
          toy.mode = "mouth";
          m.cat.carrying = true;
          m.do("crouch", 0.35, () => {
            m.cat.carrying = false;
            m.dent(7);
            toy.thrown = false;
            toy.fall(
              m.x + m.cat.facing * 24 * m.size,
              m.y - 76 * m.size,
              m.cat.facing * between(-30, 46),
              -between(960, 1120),
            );
            let n = 0; // up he goes, she sits down under him and waits
            const wait = () => {
              if (m.mode !== "ground") return;
              if (toy.mode === "fly" && toy.vy < 0) return m.do("await", 0.05, wait);
              m.glide = clamp((toy.x - m.x) * 5, -260, 260);
              if (
                toy.mode === "fly" &&
                toy.y > m.y - 128 * m.size &&
                abs(toy.x - m.x) < 46 * m.size
              ) {
                m.glide = 0;
                m.dent(-8);
                m.emote("heart");
                if (random() < 0.3) {
                  toy.fall(toy.x, toy.y, -m.cat.facing * 120, -300);
                  this.fx.daze(m.x, m.y - 92 * m.size, m.size);
                  m.emote("what");
                  return m.do("shake", 0.9, () => m.do("front", 2));
                }
                return this.grab(m, random() < 0.5 ? "lift" : "hug");
              } // got him. or he got her
              if (toy.mode === "fly" && n++ < 120) return m.do("await", 0.03, wait);
              if (
                toy.mode !== "lie" ||
                !this.reachFor(m, () => this.grab(m, random() < 0.5 ? "hug" : "lift"), true)
              )
                m.do("front", 2);
            };
            m.do("await", 0.2, wait);
          });
        }),
      false,
    );
  }

  // ---------------------------------------------------------------- where next?
  /** A word right under another word. Whoever sits there hides the line above. */
  private roofed(el: HTMLElement) {
    if (el.dataset.kind !== "text") return false;
    const b = el.getBoundingClientRect();
    return (
      this.perches.reduce((sum, q) => {
        if (q === el || q.dataset.kind !== "text") return sum;
        const r = q.getBoundingClientRect();
        return r.top < b.top - 8 && b.top - r.bottom < 60
          ? sum + Math.max(0, Math.min(r.right, b.right) - Math.max(r.left, b.left))
          : sum;
      }, 0) >
      b.width * 0.4
    );
  }
  /** There is one cat on it already and no room for a second one. */
  private full(cat: Resident, el: HTMLElement) {
    const l = ledge(el),
      s = cat.size,
      o = cat.other.spot;
    return (
      this.roofed(el) ||
      (cat.other.mode !== "away" &&
        l.width < 285 * s &&
        abs(o.y - level(el)) < 90 * s &&
        o.x > l.left - 60 * s &&
        o.x < l.left + l.width + 60 * s)
    );
  }
  private cost(cat: Resident, el: HTMLElement) {
    const l = ledge(el),
      s = cat.size,
      o = cat.other.spot,
      kind = kindOf(el),
      near =
        abs(o.y - level(el)) < 90 * s && o.x > l.left - 70 * s && o.x < l.left + l.width + 70 * s,
      been = cat.places.indexOf(el);
    return (
      (near ? 170 : 0) +
      (been < 0 ? 0 : [420, 300, 170, 80][been]) +
      (kind === "text" ? 70 : 0) +
      random() * 330
    );
  }
  /** A good place in view that she has not been to for a while. */
  choose(cat: Resident, except?: HTMLElement) {
    const mid = view.h * 0.55;
    return this.perches
      .filter(
        (el) =>
          el !== except &&
          kindOf(el) !== "cue" &&
          !this.full(cat, el) &&
          ledge(el).width > 40 &&
          inView(el, 112 * cat.size),
      )
      .map((el) => ({
        el,
        cost:
          this.cost(cat, el) +
          abs(level(el) - view.y - mid) * 0.25 +
          abs(clamp(cat.x, ledge(el).left, ledge(el).left + ledge(el).width) - cat.x) * 0.12,
      }))
      .sort((a, b) => a.cost - b.cost)[0]?.el;
  }
  /** Somewhere the reader is about to be. */
  ahead(cat: Resident) {
    const h = view.h,
      down = this.heading > 0;
    return this.perches
      .filter((el) => {
        const y = level(el) - view.y;
        return (
          kindOf(el) !== "cue" &&
          !this.full(cat, el) &&
          ledge(el).width > 60 &&
          (down ? y > h + 100 * cat.size && y < h * 2 : y < -6 && y > -h)
        );
      })
      .map((el) => {
        const y = level(el) - view.y;
        return { el, cost: this.cost(cat, el) + (down ? y - h : -y) * 0.3 };
      })
      .sort((a, b) => a.cost - b.cost)[0]?.el;
  }
  nearest(x: number, y: number) {
    let best: HTMLElement | undefined,
      cost = Infinity;
    for (const el of this.perches) {
      const l = ledge(el),
        kind = kindOf(el);
      if (l.width < 80 || kind === "cue" || !inView(el)) continue;
      const d = hypot(
        max(l.left - x, 0, x - l.left - l.width),
        (level(el) - y) * (level(el) < y - 30 ? 1.7 : 1),
      );
      if (d < cost) {
        cost = d;
        best = el;
      }
    }
    return best;
  }
  /** The nearest place in view. If there is none, because everything has been knocked over, the letters get up for her. */
  refuge(x: number, y: number) {
    const there = this.nearest(x, y);
    if (there) return there;
    for (const el of this.perches)
      if (kindOf(el) === "text" && inView(el))
        for (const g of this.glyphs(el)) if (g.dataset.down) this.restore.get(g)?.();
    return this.nearest(x, y) ?? this.closest(y);
  }
  closest(y: number) {
    return this.perches
      .filter((el) => kindOf(el) !== "cue" && ledge(el).width > 80)
      .sort((a, b) => abs(level(a) - y) - abs(level(b) - y))[0];
  }

  // ---------------------------------------------------------------- what next?
  /** How much she feels like doing each thing, here. Nobody loafs on a branch. */
  private menu(c: Resident): Record<string, number> {
    const m = c.marla,
      star = this.below() ? 1 : 0,
      fishy = m && this.toy.mode === "lie" && this.toy.visible ? 1 : 0,
      broken = this.fallen() ? (m ? 9 : 1.5) : 0;
    return { ...this.by(c, m, star, fishy), fix: broken }; // whatever got knocked over, Marla puts back
  }
  private by(c: Resident, m: boolean, star: number, fishy: number): Record<string, number> {
    switch (kindOf(c.perch!)) {
      case "branch":
        return {
          drape: 5,
          peer: 3,
          sit: 2,
          groom: 2,
          walk: 1.4,
          move: 2,
          stretch: 1,
          claw: m ? 0 : 2,
          star: star * 4,
          swing: m ? 0 : star * 4,
        };
      case "project":
        return { admire: 7, sit: 2, drape: 2, groom: 1.4, walk: 1.6, move: 2.4 };
      case "text":
        return {
          knead: m ? 5 : 0.6,
          loaf: 3,
          sit: 2,
          groom: 2,
          peer: 1,
          walk: 1.4,
          move: 2.4,
          sleep: 2,
          stretch: 1,
          letter: m ? 1.6 : 4,
          fishy: fishy * 5,
        };
      case "cue":
        return { loaf: 2, groom: 2, sit: 1, move: 2 };
      default:
        return {
          purr: 1.6,
          forget: m ? 2 : 0,
          loaf: 3,
          sit: 2,
          stargaze: 1.8,
          groom: 2,
          front: 2,
          walk: 2.2,
          move: 1.6,
          flop: 2,
          knead: m ? 2.4 : 0.3,
          stare: m ? 1.2 : 0.3,
          sleep: 2.4,
          stretch: 1,
          star: star * 5,
          swing: m ? 0 : star * 4,
          scratch: m ? 1 : 4,
          sneak: m ? 0 : 2.4,
          tail: 1.6,
          hide: m ? 1 : 3,
          zoom: m ? 0.8 : 1.8,
          fishy: fishy * 9,
          spin: m ? 0.5 : 1.4,
        };
    }
  }
  /**
   * What makes sense after what she just did. Fun comes out of the blue and only now and then.
   * After it she sits, washes as if nothing had happened, lies down, and only then sleeps.
   */
  private sense(c: Resident, what: string) {
    const e = c.energy,
      last = c.recent[0],
      settled = ["loaf", "knead", "drape", "flop", "groom"].includes(last);
    if (lively.has(what)) return this.spark < 0 && e < 0.5 ? 2 : 0;
    switch (what) {
      case "sleep":
        return e < 0.16 && settled ? 1.6 : 0;
      case "purr":
      case "loaf":
      case "drape":
      case "flop":
      case "knead":
        return clamp(1.25 - e * 2.6, 0, 1);
      case "groom":
        return last === "groom" ? 0 : e > 0.3 ? 2.6 : 0.6;
      case "stretch":
        return last === "sleep" || last === "loaf" || last === "drape" ? 1.6 : 0;
      case "walk":
      case "move":
        return e > 0.6 ? 0.2 : 0.8;
      default:
        return 1;
    }
  }
  private begin(c: Resident, what: string): boolean {
    const l = ledge(c.perch!),
      doze = () => {
        const lie = () => c.do("sleep", between(14, 24));
        if (l.width > 190 * c.size && kindOf(c.perch!) !== "branch")
          c.do("circle", between(1.7, 2.5), lie);
        else lie();
      };
    switch (what) {
      case "fishy":
        return c.marla && this.fishy();
      case "purr":
        this.content(c, between(6, 10));
        return true;
      case "forget": {
        if (l.width < 260 * c.size) return false;
        const d = c.along < l.width / 2 ? 1 : -1;
        c.walk(c.along + d * between(90, 170) * c.size, "walk", () => {
          c.stare = 1.6;
          c.do("stand", 1.7, () => {
            c.emote("what");
            c.do("sit", between(3, 5), () => {
              c.blep = 3;
              c.do("front", 3);
            });
          });
        });
        return true;
      } // she was on her way to
      case "drape":
        if (l.width < 150 * c.size) return false;
        c.do("drape", between(11, 18));
        return true;
      case "peer":
        c.do("peer", between(4, 6));
        return true;
      case "flop":
        if (l.width < 170 * c.size) return false;
        c.do("flop", between(6, 10), () => {
          if (c.energy < 0.2 && random() < 0.4) {
            c.do("nap", between(6, 10));
          } else this.decide(c);
        });
        return true;
      case "admire":
        this.admire(c);
        return true;
      case "claw":
        c.do("claw", 2.6, () => c.bigStretch());
        return true;
      case "scratch":
        return this.scratch(c);
      case "star":
        return this.playStar(c);
      case "tail":
        c.tailPlay();
        return true;
      case "hide":
        return c.hide();
      case "swing": {
        if (c.other.mode === "swing") return false;
        const s = this.star?.rest,
          on = this.below();
        if (!s || !on || (c.other.perch === on && abs(c.other.x - s.x) < 130 * c.size))
          return false;
        return c.go(
          s.x - (sign(s.x - c.x) || 1) * 46 * c.size,
          level(on),
          false,
          () => {
            c.face(s.x - c.x);
            c.do("wiggle", 0.9, () => c.climb(c.cat.facing * 680));
          },
          on,
        );
      }
      case "sneak": {
        if (l.width < 330 * c.size) return false;
        const d = c.along < l.width / 2 ? 1 : -1;
        c.walk(clamp(c.along + d * between(150, 260) * c.size, 40, l.width - 40), "sneak", () =>
          c.do("wiggle", 1.1, () => {
            const to = c.along + d * 120 * c.size;
            if (!c.perch || to < 40 || to > ledge(c.perch).width - 40) return c.do("front", 2);
            c.errand = () =>
              c.do("cupped", 1.7, () => {
                c.emote("what");
                c.smirk = 2;
                c.do("front", 2.4);
              });
            c.leap(c.perch, "crouch", to, true, true, 0.9);
          }),
        );
        return true;
      } // there was something there. there was
      case "zoom":
        if (l.width < 440 * c.size || this.still > 40) return false;
        c.zoom();
        return true;
      case "letter":
        return this.letter(c);
      case "spin":
        c.do("spin", between(2.6, 3.4), () => c.do("sit", 2.6, () => c.do("groom", 3)));
        return true;
      case "fix":
        return this.fix(c);
      case "stargaze":
        c.do("stargaze", between(6, 10));
        if (random() < 0.3 && c.perch?.id === "crest")
          setTimeout(() => {
            if (c.act === "stargaze")
              this.shooting(
                view.x + view.w * between(0.15, 0.4),
                view.y + between(80, 140),
                view.x + view.w * between(0.5, 0.75),
                view.y + between(170, 260),
              );
          }, 2600);
        return true;
      case "loaf":
        c.do("loaf", between(10, 18));
        if (random() < 0.45) this.judge(c);
        return true;
      case "stretch":
        c.bigStretch();
        return true;
      case "knead":
        c.do("knead", between(6, 10));
        this.bump(c.perch!, c.x, 0.6);
        return true;
      case "sleep":
        c.do("yawn", 2.3, doze);
        return true;
      case "stare":
        c.stare = 4.5;
        c.do("sit", 4.5);
        return true;
      case "front":
        if (!c.marla && random() < 0.6) c.smirk = 3;
        if (c.marla && random() < 0.5) c.blep = 3;
        c.do("front", between(4, 7));
        return true;
      case "walk": {
        if (l.width < 260 * c.size) return false;
        let to = c.along,
          ok = false;
        const o = c.other,
          met = o.perch === c.perch && o.mode === "ground";
        for (let i = 0; i < 12 && !ok; i++) {
          to = between(50, l.width - 50);
          ok =
            abs(to - c.along) > 110 * c.size &&
            (!met ||
              (abs(o.along - to) > 130 * c.size &&
                (l.width > 900 * c.size || o.along > c.along === o.along > to)));
        }
        if (!ok && met) return false;
        c.walk(clamp(to, c.along - 520, c.along + 520));
        return true;
      }
      case "move": {
        const to = this.choose(c, c.perch);
        if (!to) return false;
        c.leap(to);
        return true;
      }
    }
    c.do(what as Act, between(5, 10));
    return true;
  }
  /** Somebody is keeping score. Paws in, tail in: that is a ten. */
  judge(c: Resident) {
    setTimeout(() => {
      if (c.act !== "loaf" || !c.visible || !c.perch || calm.matches) return;
      const l = ledge(c.perch),
        s = c.size,
        d = [c.cat.facing, -c.cat.facing].find(
          (q) =>
            c.along + q * 96 * s > 0 &&
            c.along + q * 96 * s < l.width &&
            !this.cats.some(
              (o) => o !== c && o.perch === c.perch && abs(o.along - c.along - q * 78 * s) < 60 * s,
            ),
        );
      if (!d) return;
      const along = c.along + d * 78 * s,
        best = c.variant > 0.78;
      this.fx.score(
        l.left + along,
        l.y + dip(c.perch, along),
        s,
        best ? "10" : c.variant > 0.45 ? "8" : "6",
        best,
      );
      if (best) c.smirk = 2.2;
    }, 1700);
  }
  /** Something quiet that suits the place, for when the reader arrives. */
  settle(c: Resident) {
    const quiet: Record<Kind, Act[]> = {
        branch: ["drape", "peer", "sit"],
        project: ["peer", "sit", "drape", "flop"],
        text: ["loaf", "groom", "sit", "knead"],
        ground: ["flop", "loaf", "sit", "groom", "front"],
        cue: ["sit"],
      },
      all = quiet[kindOf(c.perch!)].filter((a) => a !== c.recent[0]),
      act = all[Math.floor(random() * all.length)];
    c.note(act);
    c.do(act, between(7, 13));
  }
  /** If the letter under her is gone, she steps onto one that is still there. */
  footing(c: Resident, then?: () => void) {
    const on = c.perch;
    if (!on || kindOf(on) !== "text" || c.mode !== "ground" || c.low) return false;
    const x = c.x - view.x,
      under = this.glyphs(on).find((g) => {
        const r = g.getBoundingClientRect();
        return x >= r.left && x <= r.right;
      });
    if (!under?.dataset.down && !c.loose) return false;
    c.loose = false;
    this.stumble(c, then);
    return true;
  }
  decide(cat: Resident) {
    if (import.meta.env.DEV && this.debug) return this.debug.rest(cat);
    if (!cat.perch) return;
    if (this.footing(cat)) return;
    const l = ledge(cat.perch),
      px = this.pointer.x + view.x,
      py = this.pointer.y + view.y;
    if (cat.cat.carrying) return this.putDown(() => this.decide(cat));
    if (cat.act === "sleep" || cat.act === "nap") return cat.bigStretch(); // nobody gets up without one
    if (
      cat === this.manuka &&
      this.still < 4 &&
      abs(px - cat.x) < 130 * cat.size &&
      abs(py - cat.y + 50 * cat.size) < 90 * cat.size
    ) {
      cat.face(px - cat.x);
      return cat.do("bat", 1.9);
    }
    if (
      cat.marla &&
      !cat.recent.slice(0, 3).includes("hand") &&
      this.still > 0.8 &&
      this.still < 12 &&
      random() < 0.4
    ) {
      // a resting hand is an invitation
      const near = this.nearest(px, py + 40 * cat.size),
        stay = () => cat.do("knead", 4.5);
      if (near && !this.full(cat, near) && abs(level(near) - py) < 260) {
        cat.note("hand");
        if (near === cat.perch)
          return cat.walk(
            px - l.left + (cat.along < px - l.left ? 40 : -40) * cat.size,
            "rub",
            stay,
          );
        if (cat.go(px, py, false, stay)) return;
      }
    }
    const menu = this.menu(cat);
    for (const k in menu) {
      menu[k] *= this.sense(cat, k);
      const i = cat.recent.indexOf(k);
      if (i >= 0) menu[k] *= [0.02, 0.12, 0.3, 0.5, 0.7, 0.85][i];
      if (k === cat.other.act) menu[k] *= 0.4;
    } // and not what the other one is doing
    for (let tries = 0; tries < 6; tries++) {
      let roll = random() * Object.values(menu).reduce((a, b) => a + b, 0);
      const pick = Object.keys(menu).find((k) => (roll -= menu[k]) < 0) ?? "sit";
      if (this.begin(cat, pick)) {
        cat.note(pick);
        if (lively.has(pick)) this.calmFor(between(15, 26));
        return;
      }
      menu[pick] = 0;
    }
    cat.do("sit", 4);
  }
  /** Quick hands. Manuka would rather be somewhere else. */
  private startle() {
    const c = this.manuka;
    if (
      this.speed < 2.2 ||
      calm.matches ||
      c.busy ||
      this.wary > 0 ||
      c.perch?.dataset.cue ||
      this.toy.mode === "held"
    )
      return;
    if (
      hypot(this.pointer.x + view.x - c.x, this.pointer.y + view.y - c.y + 45 * c.size) <
      100 * c.size
    ) {
      this.wary = 14;
      const to = this.choose(c, c.perch);
      if (to) c.leap(to);
    }
  }
}
