/** Lying about, waking up, and what she dreams of. */
import { clamp, clamp01, ease, mix } from "../../lib/maths";
import { goRound, lick, patterSteps } from "./limbs";
import type { Resident } from "../resident";
import type { Pose } from "../rig/poses";
import type { Move, Moves } from "./perform";

const { PI, abs, max, min, sin } = Math;

/** Whatever she is dreaming about gets into the rest of her: Marla swims along, Manuka eats. */
function dreaming(resident: Resident, q: Pose) {
  const deep = resident.dream?.deep ?? 0,
    t = resident.clock,
    go = deep * ease(sin(t * 1.9) * 1.6 + 0.5),
    flick = max(0, sin(t * 13)) * go;
  if (!deep) return;
  q.earL += flick * 0.35;
  q.earR += max(0, sin(t * 11 + 2)) * go * 0.3;
  q.wave += go * 0.25;
  if (resident.marla) {
    const paddle = sin(t * 17) * go;
    q.fnX += paddle * 2.4;
    q.ffX -= paddle * 2;
    q.hnX -= paddle * 2;
    q.hfX += paddle * 1.6;
    q.headY -= abs(paddle) * 0.5;
  } else {
    q.jaw = max(0, sin(t * 9)) * go * 0.34;
    q.headY += q.jaw * 2.5;
    if (deep > 0.9 && go < 0.25) q.tongue = 0.7; // and what is left round her mouth
  }
}

/** Down on one elbow, over the shoulder, and then there is a lot of cat on the floor */
const flop: Move = ({ resident, q, t, dir, marla }) => {
  const nap = resident.act === "nap",
    from = 1.5 + resident.dice(1) * 0.9,
    w = nap
      ? 0
      : ease((t - from) / 0.5) *
        (1 - ease((t - from - (marla ? 2.4 : 1.4) - resident.dice(2) * 1.1) / 0.7)), // Marla forgets to roll back
    k = sin((t - from) * (3.1 + resident.dice(3))) * w,
    slow = sin(t * 1.3) * (nap ? 0.5 : 1);
  // round onto her back, paws in the air and curled up, a wriggle, and over onto her side again
  q.lie += w * 0.46 + k * 0.07;
  q.twist += k * 0.12;
  q.hipX += k * 1.5;
  q.chestX -= k * 1.5;
  q.headX += k * 2;
  q.roll += (w * 0.3 - k * 0.16) * dir;
  q.fnX = mix(q.fnX + slow * 0.8, 3 + k * 2.5, w);
  q.fnY = mix(q.fnY, 4 + k * 2, w);
  q.ffX = mix(q.ffX - slow, 10 + k * 2.5, w);
  q.ffY = mix(q.ffY, 1 - k * 3, w);
  q.wrist = mix(q.wrist, 1.5, w);
  q.hnX = mix(q.hnX + slow * 0.8, -28 - k * 2, w);
  q.hnY = mix(q.hnY, 4 - k * 2.5, w);
  q.hfX = mix(q.hfX, -15 + k * 2, w);
  q.hfY = mix(q.hfY, 1 + k * 2.5, w);
  q.wave = 0.3;
  if (nap) {
    q.happy = q.open = 0;
    dreaming(resident, q);
  } else if (t > 4.7 && t < 6.6) {
    q.open = 1;
    q.happy = 0;
    q.pupil = 1;
    q.tongue = 0.45;
  }
};

export const resting: Moves = {
  /** They are not all ten out of ten */
  loaf({ resident, q, t, dir, marla }) {
    if (resident.other.act !== "wash")
      q.neat = resident.variant > (marla ? 0.92 : 0.4) ? 1 : resident.variant > (marla ? 0.6 : 0.15) ? 0.5 : 0;
    if (resident.variant > 0.78 && t > 0.7) q.stow = 1;
    if (resident.other.act === "wash" && resident.other.clock > 0.6) {
      // washed: her head gives way to every lick, and she could not be happier
      const k = lick(resident.other.clock * 0.95 - 0.04).up;
      q.headY += 4 - k * 6;
      q.headX -= 1 + k * 1.5;
      q.roll = (0.06 + k * 0.14) * -dir;
      q.pitch = k * 0.12;
      q.open = 0;
      q.happy = 1;
    }
  },

  flop,
  nap: flop,

  sleep({ resident, q }) {
    dreaming(resident, q);
  },

  /**
   * It comes slowly, it gets bigger than she thought, and at the top all of her trembles.
   * All the way. everybody has to know how tired Manuka is
   */
  yawn({ resident, q, t, dir, size, world, marla }) {
    const k = ease(t / 0.9) * (0.82 + 0.18 * ease((t - 0.9) / 0.5)) * (1 - ease((t - resident.until + 0.55) / 0.4)),
      quake = sin(t * 52) * clamp01((k - 0.85) * 8);
    q.jaw = k * (marla ? 1.95 : 2.4) + quake * 0.05;
    q.headX += quake * 0.5;
    q.open = 1 - min(1, k * 1.6);
    q.happy = k > 0.5 ? 1 : 0;
    q.pitch = k * (marla ? 0.5 : 0.7);
    q.roll = marla ? k * 0.24 * dir : 0;
    q.headY -= k * 3;
    q.headX -= k * 3;
    q.chestY -= k * 3;
    q.earL = q.earR = k * 0.85;
    q.fnX += k * 4;
    if (t > resident.until - 0.35) q.tongue = 0.6;
    if (k > 0.9 && !marla && resident.pulls !== -3) {
      resident.pulls = -3;
      const o = resident.other,
        near = o.visible && (o.x - resident.x) * dir > 0 && abs(o.x - resident.x) < 170 * size;
      world.fx.bzz(resident.x + dir * (near ? 8 : 62) * size, resident.y - (near ? 112 : 74) * size, size, "mraaa");
    }
  },

  /** Biiiiiiig. she gets longer, not larger */
  stretch({ resident, q, t }) {
    const k = ease(t / 0.9) * (1 - ease((t - resident.until + 0.5) / 0.5)),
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
  },

  reach({ resident, q, t }) {
    const k = sin(clamp(t / resident.until, 0, 1) * PI) ** 0.5,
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
  },

  /** Round once, round twice, and then it is the right place. nobody knows why it was not before */
  circle({ resident, q, t, dir }) {
    const k = goRound(resident, t, 0.72, 0.8) * 3;
    q.hipY = -29;
    q.chestY = -30;
    q.headX = 28;
    q.headY = -42;
    q.pitch = -0.36;
    q.yaw = 0.72 * dir;
    q.gazeY = -0.8;
    q.open = 0.8;
    patterSteps(q, k, 5, 5);
    q.tail = 2.7;
  },
};
