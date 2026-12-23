/** There is a lot of cat, and it has to go somewhere: breathing, lying down, sitting down, landing. */
import { between, clamp, ease, mix, toward } from "../../lib/maths";
import { poses, rest, type Shape } from "../rig/poses";
import type { Frame } from "./animate";
import { hasty, limbs } from "./springs";

const { PI, abs, max, min, sin } = Math;

/** In and out, a little sway, and now and then she sinks into it. Nobody is ever quite still. */
export function breathe({ resident, q, dt }: Frame) {
  const { cat } = resident;
  const breath = sin(cat.time * (resident.asleep ? 3 : 2.2));
  q.chestY -= breath * 0.6;
  q.headY -= breath * 0.8;
  q.hipR += breath * (resident.asleep || resident.act === "loaf" ? 0.7 : 0.25);
  if (q.lie) q.chestR += breath * 0.6;
  const sway = sin(cat.time * 0.43) * sin(cat.time * 0.29 + 1);
  q.hipX -= sway * 0.5;
  q.chestX += sway;
  q.headX += sway * 1.7;
  if (resident.mode === "ground" && (resident.fidget -= dt) < 0) {
    resident.fidget = between(4, 9);
    if (
      resident.since > 2 &&
      (resident.facts.still ||
        resident.act === "sit" ||
        resident.act === "front" ||
        resident.act === "flop")
    ) {
      resident.thud = 0;
      resident.heft = 0.55;
      resident.squashV -= 1.3;
    }
  }
}

/** Down on her elbows, over one shoulder, and up again the same way: everything on her is where it has to be for how far over she is. */
export function lieDown({ resident, q, p, dir }: Frame) {
  const lies = q.lie > 0.5;
  if (resident.mode === "ground" && (lies || p.lie > 0.02)) {
    const full = lies ? q.lie : poses.flop.lie,
      over = clamp(p.lie / full, 0, 1),
      low: Shape = lies ? q : poses.flop,
      /** Her head is the last to go down, and her legs come off the ground once her weight is off them. */
      head = ease((over - 0.25) / 0.75),
      legs = ease((over - 0.12) / 0.7);
    for (const k of limbs)
      q[k] = mix(poses.couch[k], low[k]!, k.startsWith("head") ? head : k[0] === "f" || k[0] === "h" && k[1] !== "i" ? legs : ease(over));
    if (resident.act === "kick") {
      // he lies between her paws, and comes along when she goes over
      q.pX = mix(29, q.pX, legs);
      q.pY = mix(-7, q.pY, legs);
    }
    q.hipR = mix(poses.couch.hipR, low.hipR ?? rest.hipR, over);
    q.chestR = mix(poses.couch.chestR, low.chestR ?? rest.chestR, over);
    q.roll = (lies ? q.roll : poses.flop.roll * dir) * head;
    q.haunch = 1 - over;
    q.square = q.over = q.tuck = q.wrap = 0;
    // her shoulder goes first, and her hips follow. up again it is the same
    q.twist = (lies && !resident.flat ? 0.5 : lies ? 0 : -0.45) * sin(PI * over);
    if (lies && !resident.flat) {
      q.happy = 0;
      q.open = resident.act === "nap" ? 0.5 : 1;
    }
    if (!lies) q.lie = -0.05;
    if (lies && p.lie < 0.02 && !(resident.since > 0.42 && p.square < 0.12 && p.chestY > -19 && p.hipY > -20)) q.lie = 0; // not before she is down
  } else if (resident.asleep && resident.since < 1.1)
    q.open = 0.6 * (1 - ease((resident.since - 0.6) / 0.5)); // not before she is down
}

/** A change of posture, as far as her weight counts in it: from 0 to 1. She settles once it has arrived. She is a cat, not a pudding. */
export function shiftWeight({ resident, q, p, dt, moving }: Frame) {
  const { marla } = resident;
  if (resident.since === 0) {
    const sink = q.hipY - p.hipY + q.chestY - p.chestY;
    resident.sinks = sink > 0;
    resident.going = sink > 0 ? 0 : 1;
    resident.weight =
      resident.mode === "ground" && !moving && !hasty(resident) && resident.facts.weighty
        ? min(
            1,
            max(
              abs(q.hipY - p.hipY),
              abs(q.chestY - p.chestY),
              abs(q.square - p.square) * 13,
              abs(q.tuck - p.tuck) * 10,
            ) / 11,
          ) * clamp((resident.until - 0.25) / 0.6, 0, 1)
        : 0;
  }
  resident.since += dt;
  resident.thud += dt;
  const load = moving ? 0 : resident.weight;
  if (
    resident.sinks &&
    load &&
    resident.since > 0.2 &&
    q.hipY - p.hipY + q.chestY - p.chestY < 2.5
  ) {
    resident.sinks = false;
    resident.thud = 0;
    resident.heft = load;
    resident.squashV -= (marla ? 3 : 2) * load;
  } // there. and then the rest of her arrives
  if (resident.thud < 1) {
    const k = resident.heft * (resident.thud / 0.12) * Math.exp(1 - resident.thud / 0.12);
    q.hipX -= 0.9 * k;
    q.headY += 1.4 * k;
  }
  return load;
}

/** Down: front paws, then everything folds over them, then the hind legs, and only then she comes up again. `lean` is how far the air tips her. */
export function land({ resident, q, dt, held }: Frame, lean: number) {
  const { cat, marla } = resident,
    u = resident.landed;
  if (resident.mode !== "ground") {
    if (resident.mode !== "air") cat.level = 0;
    else q.roll -= resident.spin * 0.6;
  } else {
    cat.level += (1 - cat.level) * toward(dt, 30);
    if (u < 0.5 && resident.act !== "big" && q.square < 0.5) {
      const fold = ease(u / 0.07) * (1 - ease((u - (marla ? 0.16 : 0.1)) / 0.2)) * resident.hit,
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
  if (!held)
    resident.spin += (lean - resident.spin) * toward(dt, resident.mode === "air" ? 13 : 16);
}

/** A paw that has to be somewhere else is picked up and put down there, it does not slide. Returns how fresh the new posture is. */
export function pickUpPaws({ resident, q, p, moving }: Frame, load: number) {
  const fresh =
    resident.mode === "ground" && !moving && resident.landed > 0.2
      ? 1 - ease((resident.clock - 0.2 - load * 0.35) / 0.5)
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
    }
  return fresh;
}
