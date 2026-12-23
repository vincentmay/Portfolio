/** Looking after herself, her sister and the furniture. */
import { clamp, clamp01, ease, mix } from "../../lib/maths";
import { dip } from "../page/ledges";
import { dough } from "../play/letters";
import { poses } from "../rig/poses";
import { lick } from "./limbs";
import type { Move, Moves } from "./perform";

const { PI, abs, max, min, sin } = Math;

/** All the way up, and then the whole cat hangs off it and pulls. Every pull leaves a mark. */
const scratch: Move = ({ resident, q, t, dir, size, world, marla }) => {
  const k = sin(t * 6.4),
    up = resident.act === "scratch",
    w = t * (marla ? 0.84 : 1.12),
    n = Math.floor((w - 0.32) * 2),
    paw = (v: number) => {
      const c = v % 1;
      return {
        off: c < 0.3 ? sin((c / 0.3) * PI) : 0,
        down: c < 0.3 ? 1 - ease(c / 0.3) : ((c - 0.3) / 0.7) ** 1.5,
      };
    },
    a = paw(w),
    b = paw(w + 0.5),
    hang = a.down + b.down - 1;
  // to one of them it is work. the other one is in heaven
  q.happy = marla ? 1 : 0;
  q.open = marla ? 0 : 0.85;
  q.tongue = marla ? 0.35 : 0;
  q.earL = q.earR = marla ? 0.1 : 0.55;
  q.wave = 0.5;
  const long = ease(t / 0.5);
  if (up) {
    q.hipX = -13 - long * 2;
    // up on her toes, and then all of her weight goes into it
    q.hipY = -26 + hang * 10;
    q.hipX -= hang * 5;
    q.chestX = 15 + (a.down - b.down) * 1.5;
    q.chestY = mix(-51, -63, long) + hang * 13;
    q.headX = 9 + (a.off - b.off) * 1.5;
    q.headY = mix(-79, -91, long) + hang * 13;
    q.arch = max(0, hang) * 10;
    q.fnX -= a.off * 9;
    q.ffX -= b.off * 9;
    q.fnY = -107 + a.down * 36;
    q.ffY = -107 + b.down * 36;
    q.roll = (b.off - a.off) * 0.07 * dir;
    q.wrist = -1.1;
    q.hnX = -22;
    q.hfX = -11;
    q.pitch = 0.22;
  } else {
    q.hipY -= 3;
    q.fnX = 52 - a.down * 20;
    q.ffX = 57 - b.down * 20;
    q.fnY = -a.off * 6;
    q.ffY = -b.off * 6;
    q.hipX -= hang * 2;
    q.headX += k * 1.5;
    q.yaw = 0.6 * dir;
  }
  if (n === resident.pulls || t < 0.5 || resident.mode !== "ground") return;
  resident.pulls = n;
  if (!up) {
    const out = dir * (44 + (n % 3) * 4) * size,
      { perch, along } = resident,
      drop = perch ? dip(perch, along + out) - dip(perch, along) : 0;
    world.fx.scratch(resident.x + out, resident.y + drop + 7 * size, dir * 0.1 + PI / 2, size * 0.62);
  } else if (resident.post)
    world.fx.scratch(
      clamp(
        resident.x + dir * 56 * size,
        resident.post.left + 13 * size,
        resident.post.right - 13 * size,
      ),
      resident.y - (74 + (n % 3) * 7) * size,
      PI / 2,
      size * 0.9,
    );
};

export const grooming: Moves = {
  /** A paw, then the face with it. or the chest. or that one spot on her side */
  groom({ resident, q, t, dir, marla }) {
    const long = marla ? 6.1 : 4.6,
      turn = Math.floor(t / long),
      u = t % long,
      kind = turn ? resident.dice(turn) : resident.variant,
      // Marla forgets what she was doing, every time, with her tongue out. Manuka looks who is watching
      at = marla ? 2.55 : 3.5,
      gone = marla ? 1.5 : 0.85,
      stop =
        marla || resident.dice(turn + 9) < 0.5
          ? ease((u - at) / 0.15) * (1 - ease((u - at - gone) / 0.2))
          : 0,
      busy = marla ? min(u, at) + max(0, u - at - gone) : u, // her paw stays where it was
      k = sin(busy * (marla ? 6.2 : 8.4)) * (1 - stop),
      l = max(0, k),
      { out, up: lifts } = lick(busy * (marla ? 0.95 : 1.25));
    q.tongue = kind < 0.5 ? (l > 0.1 ? 0.5 + l * 0.6 : 0) : out * 1.15 * (1 - stop);
    q.happy = q.open = 0;
    if (kind < 0.5) {
      // a few licks, and then round behind her ear and down over her eye to her nose, further back every time
      const s = busy % 3.9,
        c = (s - 1.75) / 0.62,
        n = min(2, max(0, Math.floor(c))),
        go = c - n,
        wipe = ease(c / 0.3) * (1 - ease((s - 3.61) / 0.25)),
        up = c <= 0 ? 0 : ease(go / 0.36) * (1 - ease((go - 0.36) / 0.64) ** 1.2),
        far = 0.62 + n * 0.19;
      q.rub = ease((t - 0.15) / 0.35) * (1 - ease((t - resident.until + 0.3) / 0.3));
      q.rubX = mix(7, 20 + up * 42 * far, wipe);
      q.rubY = mix(-66 + l * 9, -24 + up * 84 * far, wipe);
      q.pitch = -0.12 + k * 0.1 * (1 - wipe) - wipe * (0.24 - up * 0.2);
      q.headX += wipe * (1.5 - up * 2);
      q.headY += l * 2 * (1 - wipe) + wipe * (4 - up * 3);
      q.roll = (0.06 - wipe * (0.3 - up * 0.12)) * dir;
      q.yaw = (0.42 - wipe * 0.12) * dir;
      if (wipe > 0.3) q.tongue = 0;
      const ear = clamp01((q.rubY - 8) / 30) * wipe;
      if (dir > 0) q.earL = ear * 0.75;
      else q.earR = ear * 0.75;
    } else if (kind < 0.75) {
      // facing you, chin on her chest, and long licks up her bib
      Object.assign(q, poses.front, { fnY: 0, wrist: 0 });
      q.hipX = q.chestX = 0;
      q.chestY += 3;
      q.headX = 1.5 * dir;
      q.headY = -51 - lifts * 7;
      q.pitch = -0.5 + lifts * 0.3;
      q.yaw = 0.1 * dir;
      q.roll = (0.05 - lifts * 0.08) * dir;
    } else {
      q.fnX = 8;
      q.fnY = 0;
      q.wrist = 0;
      q.chestX -= 2.5;
      // out over her shoulder and down her side, and every lick goes back up it
      q.aside = 14 - stop * 8;
      q.headX = -1 + lifts * 4;
      q.headY = -45 - lifts * 6;
      q.pitch = -0.34 + lifts * 0.2;
      q.yaw = (-0.86 + lifts * 0.08) * dir;
      q.roll = (-0.1 + lifts * 0.08) * dir;
      q.hfX += 6;
    }
    if (stop) {
      q.open = stop > 0.5 ? 1 : 0;
      q.tongue = marla ? 0.45 : 0;
      q.headY -= stop * (marla ? 4 : 7);
      q.pitch = mix(q.pitch, marla ? 0.16 : 0.04, stop);
      q.yaw = mix(q.yaw, marla ? 0.2 * dir : (resident.dice(turn + 5) - 0.3) * dir, stop);
      q.roll = mix(q.roll, marla ? 0.2 * dir : 0, stop);
      if (marla) {
        q.gazeX = 0.5 * dir;
        q.gazeY = 0.7;
      } else q.sly = 0.4 * stop;
    }
  },

  /** Long strokes up the back of her sister's head, the whole head going with them */
  wash({ resident, q, t, dir, size }) {
    const o = resident.other,
      { out, up } = lick(t * 0.95),
      near = ease((t - 0.2) / 0.5) * (1 - ease((t - resident.until + 0.6) / 0.5)),
      hx = ((o.x + o.cat.facing * o.cat.pose.headX * o.size - resident.x) * dir) / size,
      hy = (o.y - resident.y) / size + (o.cat.pose.headY * o.size) / size;
    if (hx > 20 && hx < 90) {
      // her whole front comes along, not only her neck
      q.headX = mix(q.headX, hx - 27 + up * 3, near);
      q.headY = mix(q.headY, hy - 26 - up * 8, near);
      q.chestX += near * clamp(hx - 40, 0, 24);
      q.chestY -= near * 5;
      q.hipX += near * clamp(hx - 44, 0, 14);
      q.fnX += near * clamp(hx - 40, 0, 12);
      q.ffX += near * clamp(hx - 40, 0, 12);
    }
    q.yaw = 0.72 * dir;
    q.pitch = near * (-0.4 + up * 0.3);
    q.roll = near * 0.12 * dir;
    q.open = 1 - near;
    q.tongue = near > 0.9 ? out * 1.1 : 0;
  },

  /** One, and two, and press. the letter feels it */
  knead({ resident, q, t, dir, size, marla }) {
    const w = t * (marla ? 0.95 : 1.3), // both of them mean it. one of them is in a hurry
      n = Math.floor(w * 2 - 0.8) + 1,
      near = n % 2 === 1,
      paw = (v: number) => {
        const c = v % 1;
        return {
          lift: c < 0.42 ? sin((c / 0.42) ** 0.8 * PI) : 0,
          out: ease(c / 0.4) * (1 - ease((c - 0.45) / 0.55)),
          press: ease((c - 0.36) / 0.16) * (1 - ease((c - 0.6) / 0.4)),
        };
      },
      a = paw(w),
      b = paw(w + 0.5),
      late = paw(w - 0.07 + 1),
      lag = paw(w + 0.43);
    q.fnX = 14 + a.out * 8;
    q.fnY = -a.lift * 14;
    q.ffX = 22 + b.out * 8;
    q.ffY = -b.lift * 14;
    q.wrist = 1.2;
    q.chestX += (a.press + b.press) * 2.5 - 1;
    q.chestY += (a.press + b.press) * 3 - 1.5;
    // her shoulders rock from one side to the other, and her back end treads along with them
    q.hipX -= (a.lift + b.lift) * 1.2;
    q.hipY += (a.lift + b.lift) * 0.8 + (a.press - b.press) * 1.4;
    q.hnY = -max(0, b.press - a.press) * 2.5;
    q.hfY = -max(0, a.press - b.press) * 2.5;
    q.headX += (late.press - lag.press) * 3 + 1;
    q.headY += (late.press + lag.press) * 4 - 1;
    q.roll = (late.press - lag.press) * 0.17 * dir;
    q.wave = 0.35;
    if (n !== resident.pulls) {
      resident.pulls = n;
      dough(resident, resident.x + (near ? 21 : 29) * dir * size, near ? 1 : -1);
    }
  },

  scratch,
  claw: scratch,

  /** Brrrrr. where was she Marla's is slower, there is more of it, and her ears go on for a bit */
  shake({ q, t, marla }) {
    const f = marla ? 25 : 34,
      k = ease(t / 0.1) * (1 - ease((t - 0.55) / 0.3)),
      ears = ease(t / 0.1) * (1 - ease((t - 0.7) / 0.35)),
      w = sin(t * f) * k;
    q.yaw = w * (marla ? 0.42 : 0.3); // not so far round that her tail has to change sides
    q.roll = w * (marla ? 0.36 : 0.24);
    q.earL = ears * (0.5 + sin(t * f - 0.7) * 0.5);
    q.earR = ears * (0.5 - sin(t * f - 0.7) * 0.5);
    q.headX += w * (marla ? 3 : 2);
    q.chestX += sin(t * f - 0.9) * k * 2.6;
    q.hipX += sin(t * f - 1.8) * k * 1.8; // all of her, from the head back
    q.open = k > 0.3 ? 0 : 1;
    q.puff = k * 0.1; // more and the curled tail turns to scribble
    q.wave = 0.4;
  },

  /** Sniff. sniff sniff. yes. that is him */
  sniff({ q, t, dir }) {
    const n = sin(t * 11) * (t % 1.3 < 0.8 ? 1 : 0);
    q.headX += 3 + n * 1.2;
    q.headY += 3 + abs(n);
    q.nose = abs(n);
    q.pitch = -0.4 + n * 0.04;
    q.yaw = 0.62 * dir;
    q.gazeX = 0.6 * dir;
    q.gazeY = -0.8;
  },
};
