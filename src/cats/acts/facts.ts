/** What the cats can do, and everything that is true of each act. One line per act, and nowhere else. */
import type { Mood } from "../moods";
import type { PoseName } from "../rig/poses";

export type Mode = "away" | "ground" | "air" | "held" | "drop" | "swing";

type Facts = {
  /** The drawn pose it starts from, where that is not the one of the same name. */
  pose?: PoseName;
  /** It is drawn every frame. */
  brisk?: true;
  /** Nothing about it moves but her breath. Whatever is neither brisk nor still moves a little. */
  still?: true;
  /** It sets the head itself. */
  ownHead?: true;
  /** Nobody should be called away from it. */
  busy?: true;
  /** Not even by a fly. */
  rapt?: true;
  /** A change of posture where her weight counts. */
  weighty?: true;
  /** Her head is being shaken, chased round or chewed with. It is not looking at anything. */
  adrift?: true;
  /** She sits for it: on a slope she keeps her head level. */
  level?: true;
  /** She holds still enough for a fly to land on her nose. */
  rests?: true;
  /** She has Fishy between her paws. */
  hugs?: true;
  /** Fishy may lie right beside her for it. */
  beside?: true;
  /** How much it winds her up, 0 to 1. It wears off again, and nobody falls asleep in the middle of it. */
  thrill?: number;
  /** What she feels while she does it, where nothing else is going on. Just sitting there is no mood. */
  feels?: Mood;
};

const brisk = true,
  still = true,
  ownHead = true,
  busy = true,
  rapt = true,
  weighty = true,
  adrift = true,
  level = true,
  rests = true,
  hugs = true,
  beside = true;

const table = {
  stand: { weighty },
  sit: { weighty, level, rests },
  front: { weighty, level, rests, beside },
  peek: { brisk, ownHead, busy, rapt, feels: "curious" },
  loaf: { still, ownHead, weighty, level, rests, feels: "content" },
  sleep: { still, weighty, rests, feels: "sleepy" },
  drape: { still, weighty, rests, feels: "sleepy" },
  crouch: { brisk, busy, weighty, beside, feels: "hunting" },
  couch: {},
  launch: {},
  leap: { feels: "hunting" }, // eyes on where she lands, ears forward
  tucked: {},
  fall: { thrill: 0.6, feels: "unsure" },
  held: { rapt, adrift, thrill: 0.6, feels: "unsure" },
  stretch: { brisk, busy, weighty, feels: "content" },
  reach: { brisk, ownHead, busy, feels: "curious" },
  groom: { brisk, ownHead, weighty, level, feels: "content" },
  bat: { brisk, ownHead, level, beside, thrill: 0.5, feels: "hunting" },
  pick: { brisk, ownHead, busy, beside, feels: "hunting" },
  hang: { ownHead, busy, rapt, thrill: 0.6, feels: "unsure" },
  scratch: { brisk, ownHead, busy, thrill: 0.55, feels: "playful" },
  push: { brisk, ownHead, busy, level, thrill: 0.4, feels: "playful" },
  insist: { brisk, ownHead, busy, level, feels: "annoyed" },
  hero: { brisk, ownHead, busy, level, thrill: 0.75, feels: "proud" },
  sneak: { brisk, busy, thrill: 0.45, feels: "hunting" },
  swing: { brisk, ownHead, busy, adrift, thrill: 0.8, feels: "playful" },
  flop: { brisk, ownHead, weighty, feels: "content" },
  kick: { brisk, ownHead, busy, weighty, hugs, thrill: 0.6, feels: "playful" },
  hug: { brisk, ownHead, busy, rapt, weighty, hugs, thrill: 0.5, feels: "content" },
  bow: { feels: "playful" },
  rear: { brisk, ownHead, busy, thrill: 0.7, feels: "playful" },
  peer: { ownHead, weighty, level, feels: "curious" },
  knead: { brisk, ownHead, weighty, level, feels: "content" },
  big: { brisk, ownHead, busy, rapt, thrill: 1, feels: "startled" },

  // built on the pose of another act
  walk: { pose: "stand", brisk },
  run: { pose: "stand", brisk, thrill: 0.75, feels: "playful" },
  rub: { pose: "stand", brisk, feels: "content" },
  wiggle: { pose: "crouch", brisk, ownHead, busy, beside, feels: "hunting" },
  tail: { pose: "sit", brisk, ownHead, busy, weighty, level, thrill: 0.6, feels: "playful" },
  brawl: { pose: "crouch", brisk, ownHead, busy, rapt, adrift, hugs, thrill: 1, feels: "hunting" },
  yawn: { pose: "sit", ownHead, weighty, level },
  wash: { pose: "sit", brisk, ownHead, busy, weighty, level, feels: "content" },
  claw: { pose: "stretch", brisk, ownHead, busy, thrill: 0.5, feels: "playful" },
  emerge: { pose: "front", brisk, ownHead, busy, rapt, feels: "curious" },
  duck: { pose: "front", brisk, ownHead, busy, rapt, feels: "unsure" },
  nap: { pose: "flop", still, ownHead, weighty, rests, feels: "sleepy" },
  nudge: { pose: "push", brisk, ownHead, busy, beside, thrill: 0.4, feels: "curious" },
  strut: { pose: "stand", brisk, feels: "proud" },
  patter: { pose: "sit", brisk, ownHead, busy, hugs, thrill: 0.6, feels: "playful" },
  brood: { pose: "loaf", brisk, ownHead, busy, weighty, hugs, feels: "content" },
  rev: { pose: "stand", brisk, ownHead, busy, thrill: 0.8, feels: "hunting" },
  cupped: { pose: "bow", brisk, ownHead, busy, rapt, feels: "curious" },
  dab: { pose: "sit", brisk, ownHead, busy, weighty, feels: "playful" },
  await: { pose: "sit", brisk, ownHead, busy, feels: "curious" },
  heave: { pose: "stand", brisk, ownHead, busy, rapt },
  phew: { pose: "front", brisk, ownHead, busy, feels: "embarrassed" },
  circle: { pose: "stand", brisk, ownHead, busy, weighty, adrift, beside },
  stargaze: { pose: "sit", brisk, ownHead, busy, weighty, feels: "curious" },
  shake: { pose: "front", brisk, ownHead, busy, adrift },
  shunt: { pose: "push", brisk, ownHead, busy, beside, feels: "playful" },
  sniff: { pose: "peer", brisk, ownHead, busy, beside, feels: "curious" },
  chomp: { pose: "front", brisk, ownHead, busy, rapt, adrift },
  buzzed: { pose: "front", brisk, ownHead, busy, rapt, thrill: 0.7 },
  spin: { pose: "stand", brisk, ownHead, busy, adrift, thrill: 0.8, feels: "playful" },
  laser: { pose: "stand", brisk, busy, rapt, thrill: 1, feels: "annoyed" },
  fish: { pose: "crouch", brisk, busy, feels: "hunting" },
  skate: { pose: "stand", brisk, ownHead, busy, thrill: 0.6, feels: "startled" },
} satisfies Record<string, Facts>;

export type Act = keyof typeof table;
export const acts: Record<Act, Facts> = table;

/** A fly in a belly rings twice, and then once more when everybody has relaxed. */
export const ringing = (t: number) =>
  (t > 0.15 && t < 1.1) || (t > 1.7 && t < 2.7) || (t > 3.15 && t < 3.4);
