/** Whatever moves: letters, flies, fish, stars and her own tail. */
import { clamp, clamp01, ease, mix, stroke } from "../../lib/maths";
import { prey, swat } from "../play/chase";
import { ringing } from "./facts";
import { awaitPunch, patterSteps, strike } from "./limbs";
import type { Moves } from "./perform";

const { PI, abs, hypot, max, min, sign, sin } = Math;

export const hunting: Moves = {
  /** She watches it. the paw comes up, her weight goes back. there! and again. and where is it now */
  bat({ resident, q, t, dir, size, world, marla }) {
    const P = 1.95,
      s = t % P,
      round = Math.floor(t / P),
      // Manuka is on it at once, twice or three times. Marla has to think about it, and then she means it
      hits = marla ? [1.16] : [0.72, 0.95, 1.16],
      // only at what she can reach. the rest she just looks at
      j = (v: number) =>
        resident.aim.far ? 0 : hits.reduce((sum, a) => sum + stroke(v - t + s, a, 0.05, 0.17), 0),
      up = ease((s - (round ? 0.1 : 0.22)) / 0.26) * (1 - ease((s - 1.66) / 0.26) * 0.75),
      wind = up * ease((s - hits[0] + 0.3) / 0.2) * (1 - ease((s - hits[0]) / 0.06)) * (marla ? 1.7 : 1),
      m = prey(world, resident),
      n = hits.filter((a) => s > a).length + round * 4;
    // the paw goes where it was a moment ago
    if (j(t + 0.06) < 0.05)
      resident.aim = {
        x: clamp(m.x, 24, 50),
        y: clamp(m.y, -86, -6),
        far: s < hits[0] ? !!m.none || hypot(m.x - 36, m.y + 46) > 62 : resident.aim.far, // once she is at it, she is at it
      };
    const { x: dx, y: dy } = resident.aim,
      a = strike(
        resident,
        q,
        true,
        mix(9, 22 - wind * 4, up),
        mix(0, clamp(dy + 8, -46, -22) - wind * 5, up),
        dx,
        dy,
        j,
        5 + (n % 2) * 6,
      );
    q.wrist = mix(mix(0.3, 1, up), a + 0.25, clamp(j(t), 0, 1));
    q.chestX -= up * 1.5 + wind * 3;
    q.headX -= wind * 4;
    q.hipX -= up * 1.5;
    q.lock = 0.5 * (1 - ease((s - 1.45) / 0.2));
    // her eyes stay on it wherever it goes, and her head comes after them
    q.yaw = (0.3 + clamp(m.x / 60, 0, 0.6)) * dir;
    q.gazeX = clamp((m.x - 14) / 30, -0.4, 1) * dir;
    q.gazeY = clamp((-64 - m.y) * 0.025, -1, 1);
    q.pitch = clamp((-60 - m.y) * 0.012, -0.5, 0.35);
    q.pupil = 1;
    q.twitch = 1;
    q.wave = 0.14;
    if (marla) q.roll = up * 0.16 * dir;
    if (resident.aim.far) q.awe = up * 0.5; // it was here just now
    if (n !== resident.pulls) {
      resident.pulls = n;
      if (j(t))
        swat(world, resident, resident.x + dx * dir * size, resident.y + dy * size, n % 4 >= hits.length);
    }
  },

  peer({ resident, q, t, dir, marla }) {
    const n = resident.turn(t, marla ? 1.25 : 0.95),
      to =
        [0.6, 1, 0, 0.45, 0.8, 0.2][
          (n * (resident.luck < 0.5 ? 1 : 5) + Math.floor(resident.luck * 12)) % 6
        ] +
        (resident.dice(n + 40) - 0.5) * 0.2;
    q.headX += to * 10 - 5;
    q.headY += abs(to - 0.5) * 3;
    q.yaw = (0.12 + to * 0.62) * dir;
    q.pitch = -0.52;
    q.gazeX = (to - 0.5) * dir;
    q.gazeY = -0.8;
    q.roll = (t > 1.5 ? 0.17 * ease((t - 1.5) / 0.4) : 0) * dir;
    q.wave = 0.26;
    // there. no, there. a paw down after it. one dab. two. and what does that smell of
    const s = t < 1.3 ? -1 : (t - 1.3) % 3.4,
      out = ease(s / 0.22) * (1 - ease((s - 1.3) / 0.3)),
      dabs = (v: number) => {
        const u = v - t + s;
        return (stroke(u, 0.5, 0.09, 0.2) + stroke(u, 0.95, 0.07, 0.24)) * (s < 0 ? 0 : 1);
      },
      sniffs = s > 1.5 && s < 2.6 ? sin(t * 23) * 0.5 + 0.5 : 0;
    if (out) {
      q.chestX += out * 2;
      q.headX -= out * 5;
      q.headY -= out * 9;
      strike(resident, q, true, mix(q.fnX, 34, out), -15 * out, 45, 4, dabs, 5);
      q.wrist = mix(0, 0.9 - clamp01(dabs(t)) * 0.7, out);
      q.yaw = mix(q.yaw, 0.66 * dir, out);
      q.gazeX = mix(q.gazeX, 0.7 * dir, out);
      q.lock = 0.5 * out;
    }
    q.nose = sniffs;
    q.headY += sniffs * 1.5;
  },

  /** Locked in. left, right, left, and then all of her weight goes back for a moment */
  wiggle({ resident, q, t, dir, marla }) {
    const back = ease((t - resident.until + 0.17) / 0.13),
      k = sin(t * (marla ? 12 : 18)) * (1 - back) * (marla ? 1.35 : 1),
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
  },

  /** A twitch. a look. a slap. it gets away twice, and then it does not */
  tail({ resident, q, t, dir }) {
    const hits = [
        2.1 + resident.dice(1) * 0.35,
        3 + resident.dice(2) * 0.25,
        3.82 + resident.dice(3) * 0.12,
      ],
      last = t > 4.1,
      next = hits.find((h) => t < h + 0.25) ?? 9,
      hit = (v: number) => (last ? 0 : hits.reduce((sum, h) => sum + stroke(v, h, 0.1, 0.34), 0)),
      slap = clamp(hit(t), 0, 1),
      tip = last
        ? 0.1 + (t > 4.8 ? max(0, sin(t * 9)) * 0.4 : 0)
        : t < 0.7
          ? 0
          : ease((t - next + 0.75) / 0.3) * (1 - slap) * (t < next ? 1 : 1.3),
      sees = ease((t - 1) / 0.35);
    q.wrap = 1 - tip * 0.7; // out from round her feet, where it can be seen getting away
    q.flick = tip * (1.5 + sin(t * 9) * 0.3);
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
    strike(
      resident,
      q,
      true,
      mix(8, 22, up) + itch * 1.2,
      -30 * up - sin(t * 5.5) * 2.5 * up,
      29,
      -11,
      hit,
      8,
    );
    q.wrist = last ? 0.1 : mix(1, 0.45, slap);
    q.chestY += slap * 3;
    if (last) {
      // both paws flat on it, all her weight on the two of them, and the end of it still going
      q.fnX = 27;
      q.ffX = 32;
      q.fnY = q.ffY = -11;
    }
    if (last) {
      q.happy = t > 4.5 ? 1 : 0;
      q.open = 1 - q.happy;
      q.chestX += 6;
      q.chestY += 5;
      q.headX += 3;
      q.hipX += 2;
    }
  },

  /** Something moved back there. she looks. she snaps at it. it is always just ahead of her. and then the world goes round without her */
  spin({ resident, q, t, dir, size, world }) {
    const go = 0.52,
      end = resident.until - 0.46,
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
    resident.phi = dir > 0 ? 0 : PI;
    resident.cat.whirl = bend > 0.01 ? { bend, phi: turned } : undefined;
    const sway = (o: number) => loose * sin(t * 11 + o);
    q.hipY = mix(-31, -29, jump) + loose * 4;
    q.hipX += sway(0) * 3;
    q.chestX = 14 - jump + sway(1) * 3.5;
    q.chestY = -29 + jump * 2 + loose * 2;
    q.headX = mix(24, 30, jump) + sway(1.8) * 5;
    q.headY = mix(-54, -40, jump) + sin(k) * 2 * runs - loose * 6;
    patterSteps(q, k, 9 * runs, 8 * runs);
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
    if (n !== resident.pulls && u > 0) {
      resident.pulls = n;
      if (n % 2 || w > 0) world.fx.puff(resident.x, resident.y, size * 0.7);
    }
    if (w > 0 && resident.dizzy < 1) {
      resident.glide = dir * 190 * size;
      resident.squashV -= 4;
      resident.dizzy = 2.6;
      world.fx.daze(resident.x, resident.y - 92 * size, size);
    }
  },

  /** Got it, under both paws, flat on the ground. let us have a little look */
  cupped({ q, t, dir }) {
    const look = ease((t - 0.45) / 0.25) * (1 - ease((t - 1.35) / 0.15)),
      open = ease((t - 1.75) / 0.14),
      press = 1 - ease(t / 0.16);
    q.hipY -= 3 + press * 3;
    q.fnX = 35 - open * 12;
    q.fnY = -look * 13 - open * 15;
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
  },

  /** It is in there. it is not happy. left, right, left. GULP delicious */
  chomp({ resident, q, t, dir, size, world }) {
    const beat = min(6, Math.floor(t / 0.27)),
      side = [1, -1, 0.8, -1, 0.2, 1, 0][beat],
      rattle = t < 1.75,
      g = ease((t - 1.95) / 0.42);
    if (beat !== resident.pulls && rattle) {
      resident.pulls = beat;
      world.fx.bzz(resident.x + (side < 0 ? -1 : 1) * 64 * size, resident.y - 70 * size, size * 0.8, "bz"); // beside her face, not on it
    }
    if (t > 1.95 && resident.pulls < 50) {
      resident.pulls = 50;
      resident.squashV = -5;
      world.fx.bzz(resident.x + dir * 34 * size, resident.y - 82 * size, size, "gulp");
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
      if (t < 3 && resident.lips < -0.5) resident.lips = 0.7;
      q.roll = -0.07 * dir;
    }
  },

  /** ...hello? somebody is ringing that was not me */
  buzzed({ q, t }) {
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
  },

  /**
   * Down at the edge of the boards, one paw into the water among them, as deep as she is aiming, a stir, and again.
   * A short one never comes back: she leant out too far, and is going in
   */
  fish({ resident, q, t }) {
    const k = ease(t / 0.35) * (resident.until < 1.5 ? 1 : 1 - ease((t - resident.until + 0.45) / 0.4)),
      dip = (v: number) =>
        clamp(stroke(v, 0.75, 0.35, 0.3) + stroke(v, 1.55, 0.3, 0.3), 0, 1) * k;
    q.hipY += 4 * k;
    q.chestY += 8 * k;
    q.headX += 4 * k;
    q.headY += 10 * k;
    q.pitch = 0.5 * k;
    q.gazeY = 0.9 * k;
    q.wave = 0.4;
    strike(resident, q, true, q.fnX, q.fnY, 30, resident.aim.y, dip, 5);
  },

  /** Left, right, left. from the shoulder, with the hips behind it. the star always comes back */
  rear({ resident, q, t, dir }) {
    const at = awaitPunch(resident, 0.2, 0.3, 1.7),
      up = ease(t / 0.35),
      jab = (mine: boolean) => (v: number) =>
        (Math.floor(resident.pulls) % 2 === 1) === mine ? stroke(v, at, 0.07, 0.26) : 0,
      a = jab(true)(t),
      b = jab(false)(t),
      lean = a - b;
    const tx = resident.aim.x - 5,
      ty = resident.aim.y + 9,
      hy = mix(-40, -60, up) + sin(t * 9) * 1.5,
      c = strike(resident, q, true, 21, hy, tx, ty, jab(true), 6);
    strike(resident, q, false, 27, hy + 5 - sin(t * 9) * 3, tx + 3, ty + 2, jab(false), 6);
    q.wrist = mix(0.5, c + 0.2, clamp(max(a, b), 0, 1));
    q.hipX -= lean * 1.8;
    q.headX += lean * 2.2;
    q.roll = lean * 0.07;
    q.hnX -= lean;
    q.lock = 0.4;
    q.wave = 0.5;
    q.yaw = 0.6 * dir;
    q.gazeX = 0.4 * dir;
    q.gazeY = 0.9;
  },

  /** The same star, on a slow day. one paw. tap. ... tap */
  dab({ resident, q, t, dir }) {
    const at = awaitPunch(resident, 0.3, 0.45, 1.3),
      up = ease(t / 0.6) * (1 - ease((t - resident.until + 0.5) / 0.5)),
      tap = (v: number) => stroke(v, at, 0.12, 0.42) * up;
    q.chestY -= 5 * up;
    q.headY -= 3 * up;
    q.headX -= 4 * up;
    const a = strike(
      resident,
      q,
      true,
      mix(8, 25, up),
      -36 * up,
      resident.aim.x - 2,
      resident.aim.y + 11,
      tap,
      5,
    );
    q.wrist = mix(0.4, mix(1, a + 0.2, clamp(tap(t), 0, 1)), up);
    q.pitch = 0.3 * up;
    q.yaw = 0.5 * dir;
    q.gazeX = 0.4 * dir;
    q.gazeY = up;
    q.open = 0.72;
    q.pupil = 0.8;
    q.wave = 0.2;
  },

  swing({ q, dir }) {
    q.yaw = 0.5 * dir;
    q.gazeX = 0.3 * dir;
  },
};
