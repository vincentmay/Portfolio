/** From the pose she is in to the one she wants: how quickly each part of her gets there, and in what order. */
import { clamp, ease, mix, spring, wrapAngle } from "../../lib/maths";
import type { Resident } from "../resident";
import type { Pose } from "../rig/poses";
import type { Frame } from "./animate";

const { PI, abs, atan2, cos, max, min, sign, sin } = Math;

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
  square: 5,
  haunch: 12,
  tuck: 10,
  over: 13,
  wrap: 2.6,
  thump: 5,
  quiver: 6,
  twitch: 14,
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

const limbSet = new Set<string>(limbs);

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

const paws = ["fnX", "ffX", "hnX", "hfX"] as const;
/** Where her paws are when she sits, from the side and facing you. */
const sideways = { fnX: 8, ffX: 17, hnX: 0, hfX: 4 };
const facing = { fnX: -6.2, ffX: 6.2, hnX: -15.5, hfX: 15.5 };

/** Up or down in no time, whatever she weighs. */
export const hasty = (resident: Resident) => resident.act === "big" || resident.zoomies > 0;

/** Every part of her on its own spring towards the pose she wants. */
export function follow({ resident, q, p, dt, moving, held, quick }: Frame, rate: number, load: number, fresh: number) {
  const { cat, marla, nod } = resident;
  const over = resident.mode === "ground" && p.lie > 0.02,
    faces = q.square > 0.5,
    was = (cat.other ??= { ...(faces ? sideways : facing) });
  if (faces !== cat.faces) {
    // a paw's number means something else from now on, and she turns away from the old one
    cat.faces = faces;
    for (const k of paws) {
      [p[k], was[k]] = [was[k], p[k]];
      resident.pace2[k] = 0;
    }
  }
  if (faces ? p.square > 0.98 : p.square < 0.02) Object.assign(was, faces ? sideways : facing);
  const heavy = marla ? 1.12 : 0.88;
  for (const k in q) {
    const key = k as keyof Pose,
      aim = key === "yaw" || key === "pitch" || key === "roll";
    let r = rates[key] ?? (held ? 24 : quick ? 26 : rate);
    if (resident.treads && key in resident.tread0) {
      resident.pace2[key] = clamp((q[key] - p[key]) / max(dt, 0.004), -300, 300);
      p[key] = q[key];
      continue;
    }
    // with her back to you she turns round from there, not to the front and back again
    if (key === "back" && q.square < 0.5 && q.back < p.back && p.square > 0.04) continue;
    if (aim) r = quick ? 13 : marla ? 8 : 11;
    else if (key === "gazeX" || key === "gazeY") r = marla ? 24 : 34;
    else if (springy.has(key))
      r =
        (key === "fan" ? 15 : marla ? (key[2] === "L" || key[3] === "L" ? 8 : 12) : 18) *
        (key !== "fan" && abs(q[key]) < abs(p[key]) ? 0.6 : 1);
    else if (key === "open" && resident.mull?.you && resident.shut < 0) r = 6;
    else if (held && (key === "tail" || key === "curl")) r = 16;
    if (
      !quick &&
      nod.on &&
      nod.t > -0.06 &&
      !moving &&
      (key === "square" || (late[key] && !key.startsWith("head")))
    )
      r *= 0.3; // the body hears about it last
    if (over && (limbSet.has(key) || key === "twist")) r = 24;
    const turn = load > 0 && !over ? turns[key] : undefined;
    if (turn) {
      const t = resident.since / heavy - turn[resident.going];
      r = mix(
        r,
        ((key[2] === "Y" ? 13 : 8) * ease(t / 0.16) + 0.4) / heavy,
        load * (1 - ease((t - 0.5) / 0.3)),
      );
      if (r < 4) resident.pace2[key] *= Math.exp(-30 * dt);
    } // whatever waits for its turn stands still
    else if (!over && fresh > 0 && r > 12 && late[key]) r = mix(r, 12 * late[key]!, fresh); // one after the other: hips, chest, head, and the paws take turns
    if (key === "lie" && resident.mode === "ground") {
      if (q.lie < 0.5) {
        resident.flat = false;
        r = hasty(resident) ? 14 : 2.4 / heavy; // up off her side takes a moment
        if (p.lie > 0.02 && p.lie + resident.pace2.lie * dt < 0.04) resident.since = 0;
      } else if (resident.flat) r = 4;
      else {
        resident.pace2.lie += (marla ? 4 + 28 * max(0, p.lie) : 5.5 + 36 * max(0, p.lie)) * dt;
        p.lie += resident.pace2.lie * dt;
        if (p.lie > 1) {
          // there she is, and a little further
          resident.pace2.lie = 1.2;
          resident.flat = true;
          resident.thud = 0;
          resident.heft = 1;
          resident.squashV = marla ? -7 : -5;
        }
        continue;
      } // and over she goes, slowly and then all at once
    }
    if (springy.has(key)) {
      const z = aim ? 0.7 : 0.5,
        w = r * 2,
        d = w * Math.sqrt(1 - z * z),
        x = p[key] - q[key],
        v = resident.pace2[key],
        e = Math.exp(-z * w * dt),
        c = Math.cos(d * dt),
        s = sin(d * dt) / d;
      p[key] = q[key] + e * (x * c + (v + z * w * x) * s);
      resident.pace2[key] = e * (v * c - (w * w * x + z * w * v) * s);
      continue;
    } // a little too far, and back
    const w = r * 2,
      v = resident.pace2[key],
      x = p[key] - q[key],
      e = Math.exp(-w * dt),
      m = (v + w * x) * dt;
    p[key] = q[key] + (x + m) * e;
    resident.pace2[key] = (v - w * m) * e;
  }
}

/** Paws hang loose from a moving arm, and all of her gives a little. */
export function jiggle({ resident, q, p, dt }: Frame) {
  const { cat } = resident;
  for (const [i, x, y] of [
    [0, "fnX", "fnY"],
    [1, "ffX", "ffY"],
  ] as const) {
    const a = atan2(p[y] - p.chestY, p[x] - p.chestX),
      to =
        resident.goal === undefined
          ? clamp(
              (sin(a) * resident.pace2[x] - Math.cos(a) * resident.pace2[y]) * 0.0045,
              -0.8,
              0.8,
            )
          : 0;
    [cat.loose[i], resident.looseV[i]] = spring(cat.loose[i], resident.looseV[i], to, 1100, 24, dt);
  }
  const fold = p.tuck > 0.5 ? 1 : 0;
  if (fold !== resident.folded) {
    resident.folded = fold;
    resident.squashV -= 1.6;
  }
  [resident.squash, resident.squashV] = spring(resident.squash, resident.squashV, 0, 420, 31, dt);
  p.sy = q.sy * (1 + resident.squash);
  p.sx = q.sx * (1 - resident.squash * 0.7);
  p.spin = resident.spin;
}

/** Round to the side she wants, body first. Her head has gone before. */
export function turnRound({ resident, q, p, dt, dir, moving }: Frame) {
  const { cat, marla, nod } = resident;
  if (resident.act !== "spin" && resident.act !== "circle") {
    resident.cat.whirl = undefined;
    resident.phi = wrapAngle(resident.phi);
    const looks =
        resident.mode === "ground" &&
        resident.act !== "run" &&
        cos(resident.phi) * dir < -0.98 &&
        q.yaw * dir > 0.35 &&
        p.yaw * dir < 0.25,
      to =
        looks || (nod.on && nod.t > -0.06 && !moving)
          ? resident.phi
          : dir > 0
            ? 0
            : resident.phi < -0.1
              ? -PI
              : PI,
      w = resident.mode !== "ground" ? 22 : resident.act === "run" ? 20 : marla ? 6 : 7.4,
      x = resident.phi - to,
      m = (resident.phiV + w * x) * dt,
      e = Math.exp(-w * dt);
    resident.phi = to + (x + m) * e;
    resident.phiV = (resident.phiV - w * m) * e;
    // facing you, neither side is further than the other: she goes straight to the one she wants
    if (p.square > 0.6 && p.back < 0.5) {
      resident.phi = to;
      resident.phiV = 0;
    }
  } else resident.phiV = 0; // her head goes first
  if (import.meta.env.DEV && resident.view !== undefined) {
    resident.phi = resident.view;
    resident.phiV = 0;
  }
  cat.wheel = { heading: resident.phi, speed: resident.mode === "ground" ? resident.phiV : 0 };
  cat.turn = Math.cos(resident.phi);
  if (abs(cat.turn) > 0.999) cat.turn = sign(cat.turn);
  cat.away = sin(resident.phi) < -0.03;
  const head =
    resident.phi +
    clamp((dir > 0 ? 0 : resident.phi < 0 ? -PI : PI) - resident.phi, -0.65, 0.65) *
      min(1, abs(resident.phiV) / 2);
  cat.nape = head;
}
