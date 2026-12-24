/** For you, for each other, or for nobody at all. */
import { clamp, clamp01, ease, mix, stroke } from "../../lib/maths";
import { faceOf } from "../moods";
import { knock, reach } from "../play/cue";
import { giveWay, shove } from "../play/letters";
import { gait } from "../rig/gait";
import { strike } from "./limbs";
import type { Moves } from "./perform";

const { PI, abs, max, min, sin } = Math;

export const showing: Moves = {
  /** Ice. Heels in, behind down, tail out for balance, and all four of her feet on their way somewhere else */
  skate({ resident, q, t, dir }) {
    const on = ease(t / 0.18) * (1 - ease((t - resident.until + 0.34) / 0.34)),
      out = ease((t - 0.15) / 0.6),
      w = sin(t * 19) * (1 - out * 0.5),
      to = (k: "hipX" | "hipY" | "chestX" | "chestY" | "headX" | "headY" | "fnX" | "ffX" | "hnX" | "hfX", v: number) => {
        q[k] = mix(q[k], v, on);
      };
    to("hipX", -18);
    to("hipY", -21 + abs(w) * 0.9);
    to("chestX", 9 - out * 2);
    to("chestY", -32 + out * 3 + w * 0.6);
    to("headX", 24);
    to("headY", -54 + out * 3 + w * 0.8);
    to("fnX", 30 + out * 8 + w * 1.6);
    to("ffX", 36 + out * 9 - w * 1.4);
    to("hnX", -8 - out * 8 - w);
    to("hfX", 1 - out * 3 + w);
    q.arch = 5 * on;
    q.tail = mix(q.tail, 2.1 + sin(t * 8.5) * 0.55, on);
    q.curl = 0.4 * on;
    q.wave = 0.3;
    q.pitch = -0.08 * on;
    q.yaw = mix(0.7, 0.3, on) * dir;
    q.earL = q.earR = 0.35 * on;
    q.wide = 0.5 * on;
    q.pupil = mix(0.8, 0.5, on);
    q.jaw = 0.3 * on * (1 - out);
  },

  /** You. the button. you. the button. tap tap. well? */
  insist({ resident, q, t, dir, world }) {
    const P = 6.4,
      taps = [2.4, 2.75, 3.5, 3.82],
      s = t % P,
      on = (a: number, b: number, q = 0.13) => ease((s - a) / q) * (1 - ease((s - b) / q)),
      look = min(1, on(0.7, 1.3) + on(2.15, 2.65) + on(4.15, 4.5)),
      lift = on(1.6, 5.2, 0.3),
      jab = (v: number) => taps.reduce((sum, a) => sum + stroke(v % P, a, 0.04, 0.16), 0),
      hit = jab(t),
      stare = on(2.95, 4.1),
      done = ease((s - 5.3) / 0.35),
      n = Math.floor(t / P) * 4 + taps.filter((a) => s > a + 0.04).length;
    // she looks where it is while her paw is down and it hangs still, not while it swings
    if (s < 1.6) resident.aim = reach(world, resident);
    const { x: tx, y: ty } = resident.aim,
      { headX, headY } = q;
    // the paw waits a little short of it, then touches it. Only her shoulder leans, her head stays put
    const a = strike(
      resident,
      q,
      true,
      mix(8, clamp(tx - 14, 18, 40), lift),
      mix(0, clamp(ty + 10, -70, -20), lift),
      clamp(tx, 20, 58),
      clamp(ty, -88, -16),
      (v) => jab(v) * lift,
      4,
    );
    q.wrist = mix(1.1, mix(0.5, a + 0.3, clamp(hit, 0, 1)), lift);
    q.hipX -= lift;
    q.headX = headX + on(1.95, 5.05, 0.16) * 1.5 - hit * 0.8 + stare * 2.5;
    q.headY = headY + stare * 1.5;
    q.yaw = (look * 0.95 - 0.05) * dir;
    q.gazeX = look * 0.9 * dir;
    q.gazeY = 0;
    if (n !== resident.pulls) {
      // it only moves if her paw got there
      const touched = tx > 16 && tx < 62 && ty > -92 && ty < -12;
      if (n > resident.pulls && touched) knock(world, resident);
      resident.pulls = n;
    }
    q.sly = 0.5 + min(1, t / 7) * 0.14 + stare * 0.12 - look * 0.28;
    q.roll = (stare * -0.1 + done * 0.16) * dir;
    q.pitch = -0.04 + stare * 0.1 + done * 0.06;
    q.tail += (s < 1.6 || done ? max(0, sin(s * 9)) : 0) * 0.3;
    q.wave = 0.05;
  },

  /** The letter. you. the letter. you. it goes a little. you. it goes a little more. */
  nudge({ resident, q, t, dir, world }) {
    const q0 = world.teeter;
    if (q0?.c !== resident) return;
    const { hold, you } = shove(t),
      at = giveWay(q0);
    strike(
      resident,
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
    if (you > 0.1 && you < 0.5 && resident.shut < -0.5) resident.shut = 0.13;
    q.headX += hold * 2 - you * 3;
    q.hipX -= hold;
    q.yaw = mix(0.72, 0.05, you) * dir;
    q.gazeX = mix(0.8, 0, you) * dir;
    q.gazeY = mix(-0.5, 0.1, you);
    q.pitch = mix(-0.22, 0.02, you);
    q.sly = you * 0.4;
    q.pupil = mix(0.95, 0.82, you);
    q.wave = 0.34;
  },

  /** Her back against it, both feet dug in. like somebody moving a wardrobe */
  heave({ resident, q, t, dir, world }) {
    const l = world.lift;
    if (l?.c !== resident) return;
    const { strain, under, step, lean } = l,
      shake = sin(t * 46) * strain * 0.7,
      [c, s] = [Math.cos(lean), sin(lean)];
    // her back is where the side of it is
    q.hipX = -6 + strain * 2;
    q.hipY = mix(-31, -16, under) + shake;
    q.chestX = q.hipX + 27 * c;
    q.chestY = q.hipY - 27 * s;
    q.headX = q.chestX + 9 * c + 4;
    q.headY = q.chestY - 24 * s - 3 - strain * 2;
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
  },

  /** Manuka knew it. Marla is as surprised as everybody else. Head down. wait for it. head up. */
  hero({ q, t, dir, marla }) {
    const up = ease((t - (marla ? 0.95 : 0.42)) / 0.36),
      luck = marla ? ease((t - 0.2) / 0.1) * (1 - up) : 0;
    q.headY += (1 - up) * 13;
    q.headX -= (1 - up) * 2;
    q.pitch = -0.4 + up * 0.55;
    q.yaw = (0.6 - up * 0.45) * dir;
    if (!marla) q.wink = ease((t - 0.78) / 0.12) * 0.64;
    else if (luck) {
      q.pitch += luck * 0.42;
      q.yaw = mix(q.yaw, 0.35 * sin(t * 9) * dir, luck);
      Object.assign(q, faceOf("startled", true), { wide: 0.3, lid: 0 });
    } else if (t > 1) q.tongue = 0.45;
    // and then all of her stands up out of it, chest first, as tall as she goes
    q.hipX = mix(q.hipX, -19, up);
    q.hipY = mix(q.hipY + 3, -34, up);
    q.chestX = mix(q.chestX, 15, up);
    q.chestY = mix(q.chestY, -39, up);
    q.headX = mix(q.headX, 24, up);
    q.headY = mix(q.headY, -68, up);
    q.fnX = mix(q.fnX, 14, up);
    q.ffX = mix(q.ffX, 22, up);
    q.hnX = mix(q.hnX, -24, up);
    q.hfX = mix(q.hfX, -13, up);
    q.hnY -= sin(up * PI) * 6;
    q.ffY -= sin(up * PI) * 4;
    q.tail = mix(2.75, 1.75, up);
    q.curl = 0.75;
    q.hook = 3.4;
    q.wave = 0.2;
  },

  /**
   * She came down like this, or she makes herself big where she is. Once, all the way up: then she
   * stands there, very large, and hopes it was convincing
   */
  big({ resident, q, t, dir, size, world, marla }) {
    const flew = resident.landed < t + 0.1;
    const up = max(flew ? 0.7 : 0, ease(t / 0.16)),
      down = 1 - ease((t - 2.5) / 1),
      k = up * down * (1 + Math.exp(-t * 6) * sin(t * 20) * 0.25);
    q.puff = 1.5 * k;
    q.arch *= 0.1 + 0.9 * k;
    q.hipY += (1 - min(1, k)) * 12;
    q.chestY += (1 - min(1, k)) * 7;
    if (t < 2.7) {
      // every hair on end, and all of them tremble
      q.hipX += sin(t * 44) * 0.9;
      q.headX += sin(t * 51) * 0.7;
      q.tail += sin(t * 47) * 0.03;
    }
    const scared = ease(t / 0.08) * (1 - ease((t - 3.7) / 0.6)),
      hiss = ease((t - 0.2) / 0.1) * (1 - ease((t - (marla ? 0.5 : 2.1)) / 0.4)) * (marla ? 0.5 : 1);
    q.wide = 0.5 * scared;
    q.pupil = mix(0.85, 0.34, scared);
    q.open = 1;
    q.jaw = max(0.12 * scared, hiss * (0.88 + sin(t * 50) * 0.06));
    q.pitch = mix(0, 0.04, scared);
    q.yaw = 0.42 * dir;
    q.gazeX = 0.2 * dir; // not a cute face. this is the last face a vacuum cleaner ever saw. it outlasts the fur
    if (hiss > 0.45 && resident.pulls !== -3) {
      resident.pulls = -3;
      const [k, say] = marla ? [0.7, "mip"] : [1, "hsss"]; // she did try
      const o = resident.other,
        near = o.visible && (o.x - resident.x) * dir > 0 && abs(o.x - resident.x) < 170 * size; // not all over her sister's face
      world.fx.bzz(
        resident.x + dir * (near ? 20 : 86) * size,
        resident.y - (near ? 104 : 44) * size,
        size * k,
        say,
      ); // in front of her mouth, under the "!"
    }
  },

  /** Come on. come ON. her front half is down and the other half cannot keep still */
  bow({ q, t, dir }) {
    const k = sin(t * 13);
    q.hipX += k * 2.2;
    q.hipY -= abs(k) * 2;
    q.headY -= 4 + abs(sin(t * 6.5)) * 3;
    q.yaw = 0.7 * dir;
    q.open = q.pupil = 1;
    q.wave = 0.9;
  },

  /**
   * Lean back. the legs start, slowly, then faster than legs can go. the rest of her has not left yet.
   * Marla's back legs have decided. it takes her front legs a moment to hear about it
   */
  rev({ resident, q, t, dir, size, world, marla }) {
    const w = min(1, t / 0.5),
      news = marla ? clamp01((t - 0.6) / 0.35) : w,
      fast = w > 0.8,
      // down first, and then her legs take over and she hangs in the air above them
      up = ease((t - 0.36) / 0.14),
      front = up * ease(news * 1.4 - 0.4),
      rattle = up * (0.8 + min(1.2, t));
    resident.phase += resident.tick * mix(1.2, 5.5, w * w);
    const g = gait(resident.phase, mix(0.5, 1, w));
    for (const k of ["hnX", "hnY", "hfX", "hfY"] as const) q[k] = g[k]!;
    if (news > 0) for (const k of ["fnX", "fnY", "ffX", "ffY"] as const) q[k] = g[k]!;
    q.blur = fast ? (news > 0.8 ? 2 : 1) : 0;
    q.hipX = mix(-20, -27, w);
    q.chestX = mix(17, 12, w);
    q.hipY = mix(-33, -26, ease(t / 0.3)) - up * (marla ? 14 : 17) + sin(t * 70) * rattle;
    q.chestY = mix(-35, -29, ease(t / 0.3)) - up * 5 - front * (marla ? 8 : 11) + sin(t * 63) * rattle;
    q.headX = mix(30, 27, w) + up * 5;
    q.headY = mix(-58, -48, ease(t / 0.3)) - up * 5 - front * 8 + sin(t * 63 - 0.8) * rattle * 0.7;
    q.pupil = 1;
    q.lock = marla ? news : w;
    if (marla && news < 1) {
      q.yaw = -0.5 * dir * w; // what is going on back there
      q.wide = 0.3 * w * (1 - news);
    } else q.yaw = 0.78 * dir;
    q.earL = q.earR = w * 0.6;
    q.tail = 2.6;
    q.curl = -0.2;
    q.wave = 0.7;
    q.sx = 1 + w * 0.05;
    q.sy = 1 - w * 0.05;
    // a little dust, and then a lot of it, and when she is gone most of all
    const off = resident.until - t < 0.05,
      n = off ? 99 : Math.floor(t / 0.075);
    if (fast && n !== resident.pulls) {
      resident.pulls = n;
      const k = clamp01((t - 0.4) / 0.6);
      world.fx.puff(resident.x - dir * (36 + k * 14) * size, resident.y, size * (0.65 + k * 0.75), dir);
      if (off)
        for (const d of [8, 34]) world.fx.puff(resident.x - dir * d * size, resident.y - 4 * size, size * 1.3, dir);
    }
  },

  /**
   * Very still. then she sinks back on her haunches and something in there winds up, and it goes off
   * and pushes her backwards with all four feet dug in
   */
  laser({ resident, q, t, dir, size, world }) {
    const z = world.zap,
      k = z?.c === resident ? z.glare : 0,
      firing = !!z?.firing && z.c === resident,
      on = firing ? z.power : 0,
      wind = firing ? 0 : ease((t - 0.2) / 0.5);
    q.glare = k;
    q.open = 1;
    q.lock = 0.3 + 0.3 * wind;
    q.earL = q.earR = 0.35 + 0.6 * max(wind, on);
    q.puff = 0.5 * wind + on;
    q.yaw = 0.62 * dir;
    q.pitch = clamp((resident.y - 64 * size - (resident.watch?.y ?? resident.y)) / size / 420, -0.42, 0.4) - 0.12 * wind;
    q.hipX -= 7 * wind + 4 * on;
    q.hipY += 7 * wind + 3 * on;
    q.chestX -= 8 * wind - 2 * on;
    q.chestY += 5 * wind + 6 * on;
    q.headX -= 9 * wind - 4 * on;
    q.headY += 7 * wind + 5 * on;
    q.fnX += 6 + 5 * on;
    q.ffX += 3 + 7 * on;
    q.hnX -= 6 + 3 * on;
    q.hfX -= 3 * on;
    q.tail = mix(1.6, 2.2, wind) + 0.3 * on;
    q.curl = 0.15;
    q.hook = 1;
    q.wave = 0.05 + 0.5 * on;
    q.jaw = 0.12 * wind + 0.3 * on;
    const shiver = sin(t * 71) * (wind * wind * 0.9 + on * 1.3);
    q.hipX += shiver;
    q.headX += sin(t * 63) * on;
  },

  /** There are a lot of them. somebody should count */
  stargaze({ resident, q, t, dir, marla }) {
    const slow = [0, 0.8, -0.7, 0.3, -0.35, 0.95][
      (resident.turn(t, 1.9) * (resident.luck < 0.5 ? 1 : 5) + Math.floor(resident.luck * 12)) % 6
    ];
    q.chestY -= 3;
    q.headX -= 5;
    q.headY -= 3;
    q.pitch = 0.66; // head right back
    q.yaw = (0.36 + slow * 0.42) * dir;
    q.gazeX = slow * 0.7 * dir;
    q.gazeY = 1;
    q.awe = 0.45;
    q.open = 1;
    q.wave = 0.35;
    q.twitch = 0.7;
    const s = t % 5.2;
    if (marla) {
      // further back. further. and that was too far
      const back = ease((s - 2.2) / 1.5) * (1 - ease((s - 3.9) / 0.16)),
        caught = ease((s - 3.9) / 0.12) * (1 - ease((s - 4.6) / 0.4));
      q.chestX -= back * 9;
      q.chestY += back * 2 + caught * 5;
      q.headX -= back * 16 - caught * 6;
      q.headY += back * 6 + caught * 9;
      q.pitch += back * 0.2 - caught * 0.75;
      q.fnY = -back * 9;
      q.ffY = -back * 6;
      q.wide = caught * 0.4;
    } else {
      // that one. she could reach that one. no. nearly
      const up = ease((s - 2.1) / 0.3) * (1 - ease((s - 4.1) / 0.35)),
        swipe = (v: number) => stroke(v - t + s, 2.75, 0.1, 0.25) + stroke(v - t + s, 3.45, 0.1, 0.3);
      if (up > 0) {
        q.chestY -= up * 5;
        strike(resident, q, true, mix(q.fnX, 26, up), -34 * up, 40, -96, swipe, 5);
        q.wrist = mix(0.6, -0.3, clamp01(swipe(t))) * up;
        q.yaw = mix(q.yaw, 0.5 * dir, up);
      }
    }
  },
};
