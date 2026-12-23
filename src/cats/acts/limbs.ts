/** Movements more than one act is made of: a paw that reaches out, a lick, small steps, and once round. */
import { clamp, ease } from "../../lib/maths";
import type { Resident } from "../resident";
import type { Pose } from "../rig/poses";

const { PI, atan2, hypot, max, sin } = Math;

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

/** One paw, from where it waits to what it wants: out over the top, home underneath. Her shoulder goes first, her head last and out of the way, and whatever her arm is too short for she has to lean. */
export function strike(
  resident: Resident,
  q: Pose,
  near: boolean,
  hx: number,
  hy: number,
  tx: number,
  ty: number,
  f: (t: number) => number,
  high = 7,
) {
  const t = resident.clock,
    r = f(t),
    k = clamp(r, 0, 1),
    x = tx - q.chestX,
    y = ty - q.chestY + resident.cat.build.rise,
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

/** Boxing a star is waiting for it. When it is about to come by she makes up her mind, and after a while she hits out anyway. Returns the moment of the next punch. */
export function awaitPunch(resident: Resident, lead: number, pause: number, force: number) {
  const t = resident.clock,
    { star } = resident.world,
    s = star?.at(),
    d = resident.cat.facing,
    x = s ? ((s.x - resident.x) * d) / resident.size : 30,
    y = s ? (s.y - resident.y) / resident.size : -96,
    soon = x + ((x - resident.starX) / max(resident.tick, 0.004)) * lead;
  resident.starX = x;
  if (!resident.pulls) resident.punch = 0;
  const aim = resident.aim;
  if (
    t > resident.punch + pause &&
    ((soon > 16 && soon < 50) || t > resident.punch + pause + 0.9)
  ) {
    resident.punch = t + lead;
    resident.pulls = Math.floor(resident.pulls) + 1;
    resident.aim = { x: clamp(soon, 20, 46), y: clamp(y, -122, -72) };
  } else if (resident.pulls % 1 === 0 && resident.pulls && t >= resident.punch) {
    resident.pulls += 0.5;
    if (hypot(x - aim.x, y - aim.y) < 24) star?.hit(force * d);
  }
  return resident.punch;
}

/** One lick after another: the tongue comes out at the bottom, is drawn up through the fur, and goes in again on the way back down. */
export const lick = (v: number) => {
  const u = v - Math.floor(v);
  return {
    out: ease(u / 0.14) * (1 - ease((u - 0.62) / 0.12)),
    up: ease((u - 0.12) / 0.5) * (1 - ease((u - 0.68) / 0.32)),
  };
};

/** Round on the spot, a whole number of times. Returns how far she has come. */
export function goRound(resident: Resident, t: number, pace: number, bend: number) {
  const from = 0.26,
    T = resident.until - from - 0.12,
    u = clamp((t - from) / T, 0, 1),
    total = max(1, Math.round(T * pace)) * PI * 2,
    a = 0.3,
    v = 1 / (1 - a); // gets going, goes round, slows down, and ends up facing the way she started
  const s =
    u < a ? (v * u * u) / (2 * a) : u > 1 - a ? 1 - (v * (1 - u) ** 2) / (2 * a) : v * (u - a / 2);
  resident.phi = resident.cat.facing > 0 ? 0 : PI;
  resident.cat.whirl =
    u > 0 && u < 1
      ? { bend: bend * ease(u / 0.2) * (1 - ease((u - 0.8) / 0.2)), phi: s * total }
      : undefined;
  return s * total;
}
