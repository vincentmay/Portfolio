/** From the pose she wants to the pose she is in, one step after the other. */
import { clamp, toward } from "../../lib/maths";
import { perform } from "../acts/perform";
import { bump } from "../play/letters";
import type { Resident } from "../resident";
import { type Pose, rest, type Shape } from "../rig/poses";
import { aimHead, blink, chew, closeEyes, cuddle, listen, lookOut, moodOf, muse, purrs, react, turnHead, wakeUp, wearMood } from "./face";
import { manner, wag } from "./manner";
import { follow, jiggle, turnRound } from "./springs";
import { breathe, land, lieDown, pickUpPaws, shiftWeight } from "./weight";

const { abs, max, min, sin } = Math;

/** What stays the same all through one frame. */
export type Frame = {
  resident: Resident;
  /** The pose she wants. Every step has a say in it. */
  q: Pose;
  /** The pose she is in. */
  p: Pose;
  dt: number;
  /** Which way she faces: 1 or -1. */
  dir: number;
  /** On her way somewhere. */
  moving: boolean;
  /** The act has her head. */
  self: boolean;
  /** In your hand. */
  held: boolean;
  /** Your pointer moved a moment ago, and she saw it. */
  watching: boolean;
  /** The act is drawn as it is, without springs to smooth it. */
  quick: boolean;
};

/** One frame of her, starting from the pose of what she is doing. The order counts: what comes later has the last word, and the dice are rolled in this order. */
export function animate(resident: Resident, target: Shape, rate: number, dt: number, lean: number) {
  const { cat, world, size } = resident,
    p = cat.pose,
    q = Object.assign(resident.heading, rest, target),
    dir = cat.facing,
    self = !!resident.facts.ownHead,
    held = resident.mode === "held",
    moving = resident.moving,
    watching = world.still < 3.5 || held,
    quick = !!resident.facts.brisk && !moving,
    frame: Frame = { resident, q, p, dt, dir, moving, self, held, watching, quick };

  // her head and her face
  const [dx, dy] = lookOut(frame);
  aimHead(frame, dx, dy);
  const level = self || resident.asleep ? undefined : q.pitch,
    mood = moodOf(resident);
  if (mood) wearMood(frame, mood);
  wind(frame);
  react(frame, dx, dy);
  const purr = purrs(frame);
  cuddle(frame);
  if (resident.yell > 0) {
    q.jaw = 0.7 + sin(resident.yell * 24) * 0.2;
    q.pitch = 0.2;
  }
  blink(frame);
  muse(frame);
  listen(frame);
  if (!moving && !held) breathe(frame);
  chew(frame);

  // what she is doing, and how she does it
  perform(resident, q);
  wakeUp(frame);
  if (resident.mode === "ground" && !moving && !resident.sink && q.over < 0.5)
    for (const k in resident.quirk) q[k as keyof Pose] += resident.quirk[k as keyof Pose]!;
  wag(resident, q, moving, mood);
  if (cat.whack) {
    // a tail like that weighs something: the letter underneath hears about it
    const x = resident.x + (p.wrap > 0.5 ? 26 : -58) * dir * size;
    if (resident.perch) bump(world, resident.perch, x, cat.whack * 0.3);
    cat.whack = 0;
  }
  if (!self && !held && !purr && resident.mode === "ground") manner(resident, q, moving);
  if (!self && !moving && !purr && resident.blep > 0) q.tongue = 0.35;
  if (cat.carrying) q.tongue = q.jaw = 0; // her mouth is full
  const { ear } = resident;
  q[ear.s < 0 ? "earL" : "earR"] += ear.v;
  q[ear.s < 0 ? "swL" : "swR"] += ear.w;
  q.earL = min(q.earL, 1);
  q.earR = min(q.earR, 1);
  if (resident.lips > 0) {
    q.tongue = 0.55;
    q.lap = sin((0.7 - resident.lips) * 9);
  }
  turnHead(frame, level);
  closeEyes(frame);

  // her weight
  lieDown(frame);
  const load = shiftWeight(frame);
  land(frame, lean);
  const fresh = pickUpPaws(frame, load);
  if (resident.came > 0.2 && !quick && !moving) Object.assign(q, standing, { yaw: 0.6 * dir }); // first she stands

  // and there she goes
  follow(frame, rate, load, fresh);
  jiggle(frame);
  turnRound(frame);
  measureSpeed(frame);
}

/** On all fours, where she arrived. */
const standing: Partial<Pose> = {
  hipX: -20,
  hipY: -33,
  hipR: 15,
  chestX: 16,
  chestY: -35,
  chestR: 14,
  headX: 30,
  headY: -58,
  square: 0,
  haunch: 0,
  tuck: 0,
  fnX: 13,
  ffX: 22,
  hnX: -23,
  hfX: -14,
  tail: 2.2,
};

/** The wind, and everything that is only attached at one end. */
function wind({ resident, q, dir }: Frame) {
  const { cat } = resident;
  if (resident.mode !== "held") {
    const on = cat.vx * dir,
      drag = clamp(max(0, on - 120) / 900 - cat.vy / 1500, -0.25, 0.9);
    q.earL += drag;
    q.earR += drag;
    q.fan -= clamp(on - 160, 0, 500) / 400;
  }
  q.sway = clamp(resident.pace2.yaw * -0.05, -0.6, 0.6);
}

/** How fast she really goes, for everything that is only attached at one end. A jump across the page is no speed. */
function measureSpeed({ resident, dt }: Frame) {
  const { cat, size } = resident,
    vx = (resident.x - resident.was.x) / max(dt, 0.004) / size,
    vy = (resident.y - resident.was.y) / max(dt, 0.004) / size,
    jump = abs(resident.x - resident.was.x) + abs(resident.y - resident.was.y) > 260;
  resident.was = { x: resident.x, y: resident.y };
  cat.vx += ((jump ? 0 : vx) - cat.vx) * toward(dt, 26);
  cat.vy += ((jump ? 0 : vy) - cat.vy) * toward(dt, 26);
}
