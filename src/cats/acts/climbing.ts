/** Over edges, out of the ground and round corners. */
import { clamp, ease, mix, track } from "../../lib/maths";
import type { Moves } from "./perform";

const { PI, abs, max, min, sin } = Math;

export const climbing: Moves = {
  /** Who is there. nobody. nnngh. one leg over the edge, then the other one */
  emerge({ resident, q, t, dir }) {
    const deep = resident.sink * 108,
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
    q.fnY = q.ffY = -max(0, deep - 9); // over the edge, where the two paws holding on to it are drawn
    if (deep > 9) resident.cat.pose.fnY = resident.cat.pose.ffY = q.fnY; // and they do not come after her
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
  },

  /** One eye. gone. both eyes. oh, it is you */
  peek({ resident, q, t, dir }) {
    const how = Math.floor(resident.variant * 4),
      one = ease((t - 0.4) / 0.35) * (1 - ease((t - 1.45) / 0.22)),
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
  },

  duck({ q }) {
    q.open = 1;
  },

  /** From behind: two paws on the edge, the rest of her kicking at nothing. one paw slips. a pull that is not enough. and then everything she has */
  hang({ resident, q, t, dir, size, world }) {
    const c = t,
      t0 = 1.66;
    t = c < t0 ? c : t0 + (c - t0) * 0.62; // the last pull is the longest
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
    if (slip > 0.5 && resident.pulls !== 9) {
      resident.pulls = 9;
      world.fx.puff(resident.x + 30 * dir * size, resident.y + 14 * size, size * 0.5);
    }
  },

  /** That was nothing. she does this all the time */
  phew({ resident, q, t, dir, size, world }) {
    const wipe = ease((t - 0.5) / 0.25) * (1 - ease((t - 1.5) / 0.3)),
      k = ease((t - 0.7) / 0.6),
      b = sin(t * 9) * (1 - ease((t - 0.8) / 0.8));
    q.chestY += b * 1.6;
    q.headY += 3 + b * 1.6 + wipe * 5;
    q.pitch -= wipe * 0.12;
    q.fnX = -6 - wipe * 8;
    q.fnY = -30 * wipe;
    q.rub = wipe;
    q.rubX = 46 - sin(k * PI * 1.5) ** 2 * 44; // over her brow as far as that arm goes, back, and over it again
    q.rubY = 27 + sin(k * PI) * 9;
    q.bow = wipe;
    q.roll = wipe * 0.1 * dir;
    q.open = wipe > 0.4 ? 0 : 1;
    q.happy = 1 - q.open;
    q.jaw = t < 0.6 ? 0.4 : t > 1.5 && t < 2 ? 0.3 : 0;
    if (t > 1.55 && resident.pulls !== 1) {
      resident.pulls = 1;
      resident.lips = 0.7;
      world.fx.puff(resident.x + 8 * size, resident.y - 52 * size, size * 0.5, -dir, true);
    }
  },
};
