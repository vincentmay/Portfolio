/** Her tail: where it wants to be, and how it gets there. */
import type { Bones } from "./bones";
import type { Cat } from "./cat";
import type { Pt } from "../../drawing/pencil";
import { clamp01, ease, mix } from "../../lib/maths";
import { add, blend, far, sub, unit, type V3 } from "./solid";

const { max, hypot, PI, atan2, min, sin, abs, cos } = Math;

/** Where her tail would like to be: where it starts, and the direction of every bit of it. */
export function wish(cat: Cat) {
  const p = cat.pose,
    { build } = cat,
    n = 22,
    sq = clamp01(cat.posed),
    w = build.tailWidth,
    floor = 1 - clamp01(p.over),
    rests = floor * max(clamp01(p.haunch), sq, clamp01(p.tuck), clamp01(p.lie)),
    [dx, dy] = cat.spine,
    l = hypot(dx, dy) || 1,
    back: Pt = [mix(dx / l, 0, sq), mix(dy / l, 1, sq)];
  const norm = (a: number) => a + 0.9 - Math.floor((a + 0.9) / (2 * PI)) * 2 * PI - 0.9; // over her back it can go as far forward as it likes, underneath her it cannot
  const set = norm(p.tail),
    spine = norm(atan2(-back[1], back[0])),
    rises = clamp01((spine - set) / 0.5) * 0.8; // it sits on top, at the very end of her back, and leaves the way it is going: up, not out
  const free = mix(mix(spine, set, rises), 1.5 * PI, sq);
  const first = tailRoot(cat),
    drop = Math.asin(min(0.94, max(0, -w - first[1]) / (6.5 * 3.1 * build.tail))),
    start = mix(free, PI + drop, rests); // sitting, it goes down to the floor first and then along it
  const now = cat.time,
    slow = sin(now * 0.83) * sin(now * 0.31 + 1.7),
    u = cat.beat % 1,
    slap = p.thump * loud(cat) * ease(u / 0.42) * (1 - ease((u - 0.5) / 0.09)); // up it goes, slowly. thump
  const sway = 0.7 + 1.5 * max(0, sin(now * 0.47 + 1) * sin(now * 1.1)),
    angles = Array.from({ length: n }, (_, i) => {
      const t = i / n,
        own =
          set -
          p.curl * t * t * 1.6 +
          p.hook * max(0, t - 0.5) ** 2 * 4 +
          (sin(now * 2.1 + sin(now * 0.7) * 1.3 - i * 0.3) * 1.7 * sway + slow * 2.6) * p.wave * t +
          slap * 1.7 * ease((t - 0.3) / 0.5);
      return mix(start, own, ease(rests > 0.5 ? (i - 4) / 8 : (i - 1) / 6));
    });
  return { first, angles, floor, rests };
}

/** Now and then she skips one. Not when she means it. */
const loud = (cat: Cat) => {
  const n = Math.floor(cat.beat);
  return cat.pose.thump > 1.2 || abs(sin(n * 91.7)) > 0.3 ? 0.6 + 0.5 * abs(sin(n * 37)) : 0;
};

/** Her heading, as one number that only ever moves on. */
const turnedTo = (cat: Cat) =>
  Math.acos(max(-1, min(1, cat.turn))) * (cat.away ? -1 : 1) * (1 - clamp01(cat.pose.square));

/** Where it is joined on: one place on her pelvis, whatever the tail is doing. It only goes where her hips go, and they tip back when she sits. */
export function tailRoot(cat: Cat): Pt {
  const p = cat.pose,
    sq = clamp01(cat.posed),
    l = hypot(...cat.spine) || 1,
    bx = cat.spine[0] / l,
    by = cat.spine[1] / l,
    a = 0.62 - clamp01(p.haunch + p.lie) * 0.6 - clamp01(p.tuck) * 1.05 * (1 - clamp01(p.over)),
    c = cos(a) * p.hipR * 0.84,
    s = sin(a) * p.hipR * 0.84;
  return [
    mix(p.hipX + bx * c - by * s, p.hipX, sq),
    mix(p.hipY + by * c + bx * s, p.hipY + p.hipR * 0.45, sq),
  ];
}

/**
 * A tail is not posed, it is dragged along. Every bit of it wants to be somewhere and gets there
 * late, the end latest of all. It swings on when she stops, streams out behind when she runs,
 * and now and then the tip has an idea of its own. The loose skin of her belly does the same.
 */
export function swingTail(cat: Cat) {
  const p = cat.pose,
    { angles, first } = wish(cat),
    n = angles.length,
    dir = cat.turn < 0 ? -1 : 1;
  let dt = cat.time - cat.seen;
  cat.seen = cat.time;
  cat.step = dt > 0.6 || dt < 0 ? -1 : dt;
  if (cat.theta.length !== n || dt > 0.6 || dt < 0) {
    cat.theta = angles;
    cat.swing = angles.map(() => 0);
    cat.lash = angles.map(() => 0);
    cat.lashV = angles.map(() => 0);
    cat.wheeled = turnedTo(cat);
    cat.ox = cat.vx * dir;
    cat.oy = cat.vy;
    cat.slack = [0, 0];
    cat.base = first;
    cat.pull = [0, 0];
    return;
  }
  if (dt <= 0) return;
  const was = cat.beat % 1;
  cat.beat += dt * (0.62 + 0.6 * max(0, p.thump - 0.9));
  if (was < 0.57 && cat.beat % 1 >= 0.57 && max(p.haunch, p.square, p.tuck, p.lie) > 0.6) cat.whack = p.thump * loud(cat);
  const lim = (v: number, m: number) => max(-m, min(m, v)),
    soft = min(1, dt * 40); // it hangs on her hips, and whatever they do it hears about last
  cat.pull = [0, 1].map(
    (d) => cat.pull[d] + (lim((first[d] - cat.base[d]) / dt, 260) - cat.pull[d]) * soft,
  ) as Pt;
  cat.base = first;
  const ux = cat.vx * dir + cat.pull[0],
    uy = cat.vy + cat.pull[1],
    ax = lim((ux - cat.ox) / dt, 3000),
    ay = lim((uy - cat.oy) / dt, 3000),
    v = lim(ux, 900),
    u = lim(uy, 900);
  cat.ox = ux;
  cat.oy = uy;
  const drop = lim((cat.vy - cat.fell) / dt, 3000);
  cat.fell = cat.vy; // only a jump shakes her belly, no step does
  // she turns round, and her tail hears about that last as well: it swings out to the other side
  const heading = turnedTo(cat),
    spun = heading - cat.wheeled,
    veer = lim((spun - Math.round(spun / (2 * PI)) * 2 * PI) / dt, 14);
  cat.wheeled = heading;
  if ((cat.flickIn -= dt) < 0) {
    cat.flickIn = 1.2 + Math.random() * 4.5;
    const by = (Math.random() < 0.5 ? -1 : 1) * (5 + Math.random() * 8) * min(1, p.wave * 9);
    for (let i = 13; i < n; i++) cat.swing[i] += by * ((i - 12) / 9);
  }
  for (dt = min(dt, 0.1); dt > 0; dt -= 1 / 120) {
    const h = min(dt, 1 / 120);
    for (let i = 0; i < n; i++) {
      const t = i / n,
        a = cat.theta[i],
        s = sin(a),
        c = cos(a),
        stiff = mix(520, 88, t ** 0.7),
        pull = (c * ay + s * ax) * 0.02 * t + (c * u + s * v) * 0.085 * t,
        lag = i ? (cat.theta[i - 1] - angles[i - 1]) * 0.55 : 0;
      cat.swing[i] +=
        (stiff * (angles[i] + lag - a) +
          pull -
          cat.swing[i] * 2 * mix(0.95, 0.36, t) * Math.sqrt(stiff)) *
        h;
      cat.theta[i] += cat.swing[i] * h;
    }
    for (let i = 0; i < n; i++) {
      const t = i / n,
        k = mix(260, 46, t ** 0.7),
        lag = i ? cat.lash[i - 1] * 0.62 : 0;
      cat.lashV[i] +=
        (k * (lag - cat.lash[i]) + veer * 26 * t - cat.lashV[i] * 2 * mix(0.9, 0.42, t) * Math.sqrt(k)) * h;
      cat.lash[i] = lim(cat.lash[i] + cat.lashV[i] * h, 1.3);
    }
    for (let i = 0; i < n; i++) {
      const d = cat.theta[i] - angles[i],
        most = 0.2 + 0.95 * (i / n);
      if (abs(d) > most) {
        cat.theta[i] -= (d - lim(d, most)) * min(1, h * 22);
        if (cat.swing[i] * d > 0) cat.swing[i] *= 1 - min(1, h * 22);
      }
    } // and it is still attached to a cat
    for (let i = 1; i < n; i++) {
      const d = cat.theta[i] - cat.theta[i - 1];
      if (abs(d) > 0.5) cat.theta[i] = cat.theta[i - 1] + lim(d, 0.5);
    } // it has bones
    const y = cat.slack[1],
      vy = cat.slackV[1];
    cat.slackV = [0, vy + (-y * 300 - vy * 24 + drop * cat.build.loose) * h];
    cat.slack = [0, lim(y + cat.slackV[1] * h, 2.2)];
  }
}

/** How many bones it has, and how long one is. */
const N = 22,
  stepOf = (cat: Cat) => 3.1 * cat.build.tail * (1 - 0.08 * clamp01(cat.pose.puff));

/**
 * The middle of it in space, from her rump to the tip, always at full length. Free, it goes where
 * the physics has it; on the floor it lies on the floor; wrapped, it comes round her side and lies
 * in front of her paws; stowed, it does the same round the other side, where nobody sees it.
 */
export function strand(cat: Cat, { aft, hip, trunk, legs }: Bones): V3[] {
  const { pose: p, build } = cat,
    { floor, rests } = wish(cat),
    m = cat.turn < 0 ? -1 : 1,
    sq = clamp01(p.square),
    behind = clamp01(p.back) * sq,
    w = build.tailWidth,
    step = stepOf(cat),
    now = cat.time,
    grounded = floor > 0.5;
  // with her back in the air her spine leaves her hips upwards, and her tail stays where a tail is
  const hump = clamp01(p.arch / 40),
    first = add(
      add(hip, unit(blend(aft.along, [1, 0, 0], hump)), -p.hipR * 0.78),
      unit(blend(aft.up, [0, -1, 0], hump)),
      p.hipR * mix(0.44, -0.1, rests),
    );
  if (grounded) first[1] = min(first[1], -w);
  const tick = (late: number) => {
    const u = now * 1.35 - late,
      q = Math.floor(u),
      h = sin(q * 57.3),
      f = (u - q) / 1.35;
    return abs(h) < 0.35 ? 0 : Math.sign(h) * (f < 0.07 ? f / 0.07 : Math.exp((0.07 - f) * 6));
  }; // quick there, slow back
  const own = (i: number) => {
    const t = i / N;
    return (
      cat.theta[i] +
      (t > 0.55 ? p.twitch * tick((t - 0.55) * 0.3) * ((t - 0.55) / 0.45) * 1.1 : 0) +
      p.quiver * sin(now * 58 - i * 0.8) * 0.1 * t
    );
  };
  /** The way bone `i` would like to point. */
  const free = (i: number): V3 => {
    const t = i / N,
      a = rests > 0.5 ? min(own(i), 4.2) : own(i),
      c = cos(a),
      // a tail is never in one plane: it swings from side to side as well, and on the floor it lies in a curve round her
      b =
        cat.lash[i] +
        (sin(now * 1.7 - i * 0.26) * 1.1 + sin(now * 0.63 + 2 - i * 0.12)) * p.wave * t * floor +
        rests * (1 - sq) * m * 1.5 * t;
    const side: V3 = [c * cos(b), -sin(a) * mix(cos(b), 1, rests), sin(b)],
      // facing you, the numbers mean across her: out from behind her, and round towards her paws
      across: V3 = [mix(-0.75, 0.5, t) * abs(c) * floor, -sin(a), mix(-m, m, behind) * c + cat.lash[i]];
    return unit(blend(side, across, sq));
  };
  /** The way round her: from behind her, past her thigh, to in front of her paws. */
  const wraps = max(p.wrap, p.stow),
    round: V3[] = [];
  if (wraps > 0.002) {
    const side = (p.stow > p.wrap ? -1 : 1) * m,
      chest = trunk[trunk.length - 1].at[0],
      // round whatever stands on the ground. A paw that is up comes down on top of it
      nose = max(...legs.map(({ j: [, , , at] }) => mix(at[0] + 5, chest, clamp01((-at[1] - 6) / 5))), chest),
      tail = hip[0] - p.hipR - w * 0.5,
      cx = (nose + tail) / 2,
      rx = (nose - tail) / 2 + w * 0.2,
      rz = max(p.hipR * 1.12, 15) + w * 0.8,
      at = (a: number): V3 => [cx + cos(a) * rx, -w, side * sin(a) * rz];
    let a = PI,
      last = at(a);
    for (let i = 0; i <= N; i++) {
      const next = Math.max(-1.2, a - step / Math.max(6, hypot(rx * sin(a), rz * cos(a)))),
        q = at(next),
        up = max(0, i / N - 0.6) / 0.4;
      round.push(
        unit([
          q[0] - last[0],
          -(p.twitch * abs(tick(up * 0.2)) * 0.9 + p.flick * 2.6 + max(0, sin(now * 1.3)) * 0.2) * up,
          q[2] - last[2],
        ]),
      );
      a = next;
      last = q;
    }
  }
  /** From where it lies to round her: every bit of it swings out past her side and never over her back. */
  const swings = (a: V3, b: V3, k: number): V3 => {
    const side = (p.stow > p.wrap ? -1 : 1) * m,
      flat = hypot(a[0], a[2]),
      to = atan2(b[2] * side, b[0]);
    let from = flat < 0.15 ? to : atan2(a[2] * side, a[0]);
    if (from < -PI / 2) from += 2 * PI;
    const h = mix(from, to, k),
      y = mix(a[1], b[1], k),
      l = Math.sqrt(max(0, 1 - y * y));
    return [cos(h) * l, y, sin(h) * l * side];
  };
  const line: V3[] = [first];
  for (let i = 0; i < N; i++) {
    const t = i / N,
      k = wraps > 0.002 ? ease(wraps * 1.9 - t * 0.9) : 0,
      d = k ? swings(free(i), round[i], k) : free(i),
      from = line[i];
    // round her, it comes down from her rump and lies on the ground
    const falls = k && grounded ? (-w * 0.85 - from[1]) * 0.09 * k : 0;
    let q = add(from, falls ? unit([d[0], d[1] + falls, d[2]]) : d, step);
    if (grounded && q[1] > -w) {
      // it lies on the ground, at full length
      const y = -w - from[1],
        flat = hypot(d[0], d[2]) || 1e-3,
        l = Math.sqrt(max(0, step * step - y * y)) / flat,
        back = hypot(d[0], d[2]) < 0.05;
      q = back ? [from[0] - step, -w, from[2]] : [from[0] + d[0] * l, -w, from[2] + d[2] * l];
    }
    line.push(q);
  }
  // whatever it runs into, it never gets anywhere faster than a tail can
  const was = cat.laid;
  if (was && cat.step >= 0 && was.time !== cat.time) {
    const dt = min(0.06, cat.time - was.time) * 60;
    for (let i = 1; i <= N; i++) {
      const from = add(was.line[i], sub(line[0], was.line[0])),
        d = far(line[i], from),
        most = (1.8 + i * 0.27) * dt;
      if (d > most) line[i] = blend(from, line[i], most / d);
    }
  }
  cat.laid = { line, time: cat.time };
  return line;
}

/** How thick it is all along: it starts inside her, and one of them has a bottle brush and the other one a point. */
export const girth = (cat: Cat) => {
  const { pose: p, build } = cat,
    // frightened, every one of them has the same bottle brush: thick from where it leaves her almost to the end
    big = clamp01(p.puff * 1.2);
  return Array.from({ length: N + 1 }, (_, i) => {
    const t = i / N;
    return (
      build.tailWidth *
      (1 + build.brush * (t - 0.3) * (1 - big)) *
      (0.84 + 0.28 * sin(t * PI * 0.9) + 0.32 * max(0, 1 - t * 3.4) ** 2) *
      (1 - 0.35 * big * max(0, 1 - t * 9) + p.puff * ease(t / 0.22) * (1 - 0.55 * ease((t - 0.55) / 0.5))) *
      (t > 0.9 ? 1 - (t - 0.9) * 2.4 : 1)
    );
  });
};
