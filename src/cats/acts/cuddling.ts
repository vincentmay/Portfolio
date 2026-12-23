/** Fishy, and everything that is done to him. */
import { clamp, ease, mix, stroke, track } from "../../lib/maths";
import { strike } from "./limbs";
import type { Moves } from "./perform";

const { PI, max, min, sign, sin } = Math;

export const cuddling: Moves = {
  /** One, two, one, two. he never gets away from between them, and he feels every single one */
  patter({ resident, q, t, dir }) {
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
    q.pX = mix(37, 44 + resident.dice(n - (n % 2)) * 5, out);
    q.pY = -9 - hop * (3 + resident.dice(n) * 4);
    q.pA = out * 0.9 - 0.3 + hop * 0.35;
    q.headX += 7;
    q.headY += 8;
    q.chestX += 3;
    q.chestY += 2;
    strike(resident, q, true, 20, -29, q.pX - 2, -13, near, 5);
    strike(resident, q, false, 31, -32, q.pX + 8, -14, far, 5);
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
  },

  /** Warm, warm, warm. she hums. is anything moving? nothing is moving */
  brood({ resident, q, t, dir }) {
    const c = t % 2.9,
      steps = 1 - ease((t - 0.62) / 0.5),
      b = t < 2.9 ? 0 : ease((c - 1.7) / 0.28) * (1 - ease((c - 2.35) / 0.35)),
      look = b > 0.25 ? 0 : Math.floor(resident.dice(resident.turn(t, 2.9)) * 2.99);
    q.pX = 25 + b * 3;
    q.pY = -6;
    q.pA = 0.12 + sin((c - 1.7) * 9) * 0.16 * b;
    /* he tries to get out, once, and she sits down a little harder */ q.hipY -= 2.5 + b * 1.5;
    q.chestY -= 2.5 + b * 2;
    q.headY -= 3 + b * 2.5;
    q.neat = 1;
    q.yaw = [0.15, 0.55, -0.3][look] * dir;
    q.gazeX = 0.2 * dir;
    q.gazeY = b > 0.5 ? -0.9 : 0.15;
    q.open = b > 0.25 ? 1 : 0;
    q.happy = 1 - q.open;
    q.pupil = 1;
    q.roll += sin(t * 4.3) * 0.07 * (1 - b) * dir;
    q.headX += sin(t * 4.3) * 1.5 * (1 - b);
    if (steps > 0) {
      const k = t * 11;
      q.hipY -= steps * 14;
      q.chestY -= steps * 13;
      q.headY -= steps * 15;
      q.headX += steps * 6;
      q.neat = 1 - steps;
      q.wrap = 0;
      q.fnY = -max(0, sin(k)) * 9 * steps;
      q.ffY = -max(0, -sin(k)) * 9 * steps;
      q.hnY = -max(0, sin(k - 1.5)) * 8 * steps;
      q.hfY = -max(0, -sin(k - 1.5)) * 8 * steps;
      q.gazeY = 0.2;
      q.happy = 0;
      q.open = 1;
    }
  },

  /** Got him. the front two hold him up over her belly, the back two do the rest. that is love */
  kick({ resident, q, t, dir, world }) {
    const n = Math.floor(max(0, t - 0.8) / 2.2),
      c = max(0, t - 0.8) % 2.2,
      last = 1.15 + resident.dice(n) * 0.45,
      beat = 3.3 + resident.dice(n + 20) * 1,
      go = ease((c - 0.45) / 0.08) * (1 - ease((c - last) / 0.15)),
      cock = ease((c - 0.2) / 0.2) * (1 - go) * (c < 1 ? 1 : 0),
      bite = ease((c - 1.65) / 0.15) * (1 - ease((c - 2.05) / 0.15)),
      leg = (late: number) => {
        const w = (c * beat + late) % 1;
        return go * (w < 0.35 ? ease(w / 0.35) : 1 - ease((w - 0.35) / 0.65));
      },
      // and at the end the big one: both feet drawn right up, held there, and out
      left = resident.until - t,
      gone = world.toy.mode !== "lap",
      load = gone ? 0 : ease((1.05 - left) / 0.35),
      shot = gone ? 1 - ease(t / 0.5) * 0.45 : ease((0.1 - left) / 0.09),
      a = max(leg(0) * (1 - load), shot),
      b = max(leg(0.5) * (1 - load), shot),
      sway = sin(t * 2.3) * (1 - load);
    if (load && !gone) q.hipX += sin(t * 50) * 0.7 * (1 - shot);
    // along her, and out of her belly: whichever way round she lies, that is where he and her feet are
    q.pX += max(a, b) * 2 + bite * 5;
    q.pY += max(a, b) * 2.5 - bite * 3 + sway * 0.8;
    q.pA += (a + b) * 0.16 - bite * 0.2 + sway * 0.06;
    q.fnX += bite * 4 + max(a, b) * 1.5;
    q.ffX += bite * 4 + max(a, b) * 1.5;
    q.fnY += max(a, b) * 2 + sway * 0.8;
    q.ffY += max(a, b) * 2 + sway * 0.8;
    // drawn right up to her belly, and then the whole leg goes out through the middle of him
    const drawn = load * (1 - shot) * 1.7;
    q.hnX += a * 5 - cock * 3;
    q.hnY += a * 19 - max(cock + go * (1 - a), drawn) * 5;
    q.hfX += b * 5 - cock * 3;
    q.hfY += b * 19 - max(cock + go * (1 - b), drawn) * 5;
    q.hipX += cock * 2 - (a + b) * 1.5;
    q.lie += sway * 0.04 + (a - b) * 0.03;
    q.headX -= bite * 7;
    q.headY += bite * 1 - go * 1.5;
    q.roll -= bite * 0.25 * dir;
    q.gazeX = -0.7 * dir;
    q.gazeY = -0.5;
    q.open = bite > 0.5 ? 0 : 1;
    q.happy = 1 - q.open;
    q.earL = q.earR = max(cock + go, load) * 0.55;
    q.lock = max(go * 0.45, load * 0.6);
    q.wave = 0.4;
    if (gone) {
      // there he goes. and she watches him go, and come back
      q.fnX += 3;
      q.fnY += 5;
      q.ffX += 4;
      q.ffY += 5;
      q.open = q.pupil = 1;
      q.happy = q.lock = 0;
      q.awe = 0.8;
      q.gazeX = -0.2 * dir;
      q.gazeY = 1;
      q.earL = q.earR = -0.05;
    }
  },

  /**
   * He sits upright in her lap with a paw on either side of him and her cheek on his head. She
   * rocks him, rubs her cheek on him, squeezes, and washes him behind the fin, wherever that is
   */
  hug({ resident, q, t, dir }) {
    const over = ease((t - resident.until + 0.5) / 0.42), // and she sets him down where he can see her
      up = ease((t - 0.25) / 0.4) * (1 - over),
      s = sin(t * 2.3 - 1.2) * up,
      squeeze = up * max(0, sin(t * 1.55 - 1.9)) ** 5,
      wash = track(t, 2.9, 0, 3.1, 1, 4.1, 1, 4.3, 0),
      rub = up * (1 - wash) * sin(t * 4.6) * 1.6,
      lick = wash * max(0, sin(t * 11)),
      x = 9 + s * 3.2;
    q.pX = mix(24, x, up);
    q.pY = mix(-10, -30 - squeeze * 1.5, up);
    q.pA = mix(-0.2, -1.3 + s * 0.12, up);
    q.fnX = mix(18, x - 5 + squeeze * 3, up);
    q.fnY = mix(-7, -22 - squeeze * 2, up);
    q.ffX = mix(26, x + 6 - squeeze * 3, up);
    q.ffY = mix(-7, -26 - squeeze * 2, up);
    q.pS = up * 0.25 + squeeze * 0.75;
    q.wrist = 0.2;
    q.hipX += s * 1.2;
    q.chestX += s * 3.2;
    q.chestY += squeeze * 2;
    q.headX = mix(6, -4 + s * 4.6 + squeeze * 3 + rub * 0.8, up);
    q.headY += mix(9, 3 + squeeze * 5 + rub - lick * 2, up);
    q.roll = (0.2 + s * 0.1 + squeeze * 0.08 + rub * 0.03) * dir;
    q.yaw = mix(0.3, 0.2, up) * dir;
    q.pitch = mix(-0.34, -0.06 - lick * 0.12, up);
    q.sy = 1 - squeeze * 0.035;
    q.wave = 0.5;
    q.fan = 0.3 + squeeze * 0.5;
    if (t < 0.6 || over > 0.3) {
      q.open = 1;
      q.happy = 0;
      q.gazeY = -1;
      q.awe = 0.35;
      q.pupil = 1.05;
      q.lid = 0;
    } // him
    q.tongue = lick * 0.7;
    if (t > 1 && resident.pulls !== 1) {
      resident.pulls = 1;
      resident.emote("heart");
    }
  },

  /** Knock. look at Marla. knock. look at Marla. and the last one is not even a knock, Marla */
  shunt({ resident, q, t, dir, size, world }) {
    const z = world.shunt;
    if (z?.c !== resident) return;
    const { look, last } = z.beat(t),
      hit = (v: number) => {
        const b = z.beat(max(0, v));
        return b.last ? ease(b.u / 0.35) : stroke(b.u, 0.3, 0.2, 0.4);
      },
      m = resident.other,
      at = m.visible ? sign(m.x - resident.x) : 0,
      paw = ((world.toy.x - resident.x) * dir) / size - 11;
    strike(resident, q, true, 17, -19, paw, -9, hit, last ? 3 : 8);
    q.wrist = mix(0.9, last ? 0.45 : 0.1, clamp(hit(t), 0, 1));
    q.yaw = mix(0.7 * dir, at * 0.75, look);
    q.gazeX = mix(0.6 * dir, at, look);
    q.gazeY = mix(-0.6, 0, look);
    q.pitch = mix(-0.28, 0.04, look);
    q.wink = look * 0.62;
    q.wave = 0.45;
  },

  /** He has to come down at some point */
  await({ resident, q, t, dir, size, world }) {
    if (resident.cat.carrying) {
      // down with him, and up, and gone
      const dip = ease(t / 0.3) * (1 - ease((t - 0.36) / 0.09)),
        up = ease((t - 0.36) / 0.09);
      q.hipY -= dip * 2;
      q.chestY += dip * 11 - up * 6;
      q.headX += dip * 10 + up * 4;
      q.headY += dip * 24 - up * 11;
      q.pitch = up * 0.75 - dip * 0.45;
      q.yaw = 0.62 * dir;
      q.pupil = 1;
      q.lock = 0.6;
      return;
    }
    const dx = clamp((world.toy.x - resident.x) / size, -60, 60);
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
  },
};
