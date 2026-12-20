/** Her tail: where it wants to be, and how it gets there. */
import type { Cat } from "./cat";
import { clamp01, type Part, solid, tufted } from "./shapes";
import type { Pencil, Pt } from "./pencil";
import { ease, mix } from "../motion";
import { around, Skin } from "./skin";
import { broad } from "./body";

const { max, hypot, PI, atan2, min, sin, abs, cos } = Math;

/** Where her tail would like to be: where it starts, and the direction of every bit of it. */
export function wish(cat: Cat) {
  const p = cat.pose,
    { build } = cat,
    n = 22,
    sq = clamp01(cat.posed),
    w = build.tailWidth,
    floor = 1 - max(clamp01(p.over), clamp01(p.lie * 2)),
    rests = floor * max(clamp01(p.haunch), sq, clamp01(p.tuck)),
    [dx, dy] = cat.spine,
    l = hypot(dx, dy) || 1,
    back: Pt = [mix(dx / l, 0, sq), mix(dy / l, 1, sq)];
  const lain = (p.lie * PI) / 2,
    norm = (a: number) => {
      const v = a - lain + 0.9;
      return v - Math.floor(v / (2 * PI)) * 2 * PI - 0.9 + lain;
    }; // over her back it can go as far forward as it likes, underneath her it cannot
  const set = norm(p.tail),
    spine = norm(atan2(-back[1], back[0])),
    rises = clamp01((spine - set) / 0.5) * 0.8; // it sits on top, at the very end of her back, and leaves the way it is going: up, not out
  const free = mix(mix(spine, set, rises), 1.5 * PI, sq);
  const first = tailRoot(cat),
    drop = Math.asin(min(0.94, max(0, -w - first[1]) / (6.5 * 3.1 * build.tail))),
    start = mix(free, PI + drop, rests); // sitting, it goes down to the floor first and then along it
  const now = cat.time,
    slow = sin(now * 0.83) * sin(now * 0.31 + 1.7),
    beat = now * 0.62,
    n0 = Math.floor(beat),
    u = beat - n0,
    loud = abs(sin(n0 * 91.7)) > 0.3 ? 0.6 + 0.5 * abs(sin(n0 * 37)) : 0,
    slap = p.thump * loud * ease(u / 0.42) * (1 - ease((u - 0.5) / 0.09)); // up it goes, slowly. thump
  const sway = 0.7 + 1.5 * max(0, sin(now * 0.47 + 1) * sin(now * 1.1)),
    angles = Array.from({ length: n }, (_, i) => {
      const t = i / n,
        own =
          set -
          p.curl * t * t * 1.6 +
          p.hook * max(0, t - 0.5) ** 2 * 4 +
          (sin(now * 2.1 + sin(now * 0.7) * 1.3 - i * 0.3) * 1.7 * sway + slow * 2.6) * p.wave * t +
          p.lie * 0.24 * (1 - t) -
          slap * 1.7 * ease((t - 0.3) / 0.5);
      return mix(start, own, ease(rests > 0.5 ? (i - 4) / 8 : (i - 1) / 6));
    });
  return { first, angles, floor, rests };
}

/** Where it is joined on: one place on her pelvis, whatever the tail is doing. It only goes where her hips go, and they tip back when she sits. */
export function tailRoot(cat: Cat): Pt {
  const p = cat.pose,
    sq = clamp01(cat.posed),
    l = hypot(...cat.spine) || 1,
    bx = cat.spine[0] / l,
    by = cat.spine[1] / l,
    a = 0.62 - clamp01(p.haunch) * 0.6 - clamp01(p.tuck) * 1.05 * (1 - clamp01(p.over)),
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
    cat.ox = cat.vx * dir;
    cat.oy = cat.vy;
    cat.slack = [0, 0];
    cat.lain = p.lie;
    cat.base = first;
    cat.pull = [0, 0];
    return;
  }
  if (p.lie !== cat.lain) {
    const by = ((p.lie - cat.lain) * PI) / 2;
    cat.lain = p.lie;
    for (let i = 0; i < n; i++) cat.theta[i] += by;
  } // she tips over, her tail stays where it is
  if (dt <= 0) return;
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

/** The middle of it, from her rump to the tip. Off the floor and round her paws if need be. */
export function trail(cat: Cat) {
  const { pose: p, build } = cat,
    n = 22,
    { first, floor, rests } = wish(cat),
    w = build.tailWidth,
    step = 3.1 * build.tail * (p.puff > 0.2 ? 0.88 : 1),
    line: Pt[] = [first],
    now = cat.time,
    a0 = (p.lie * PI) / 2,
    rolled = p.lie > 0.005 ? cat.rolled() : 0,
    deep = ([x, y]: Pt) => x * sin(a0) + (y + 36 * p.lie) * cos(a0) + rolled + w;
  const tick = (late: number) => {
    const u = now * 1.35 - late,
      q = Math.floor(u),
      h = sin(q * 57.3),
      f = (u - q) / 1.35;
    return abs(h) < 0.35 ? 0 : Math.sign(h) * (f < 0.07 ? f / 0.07 : Math.exp((0.07 - f) * 6));
  }; // quick there, slow back
  const own = (i: number) => {
    const t = i / n;
    return (
      cat.theta[i] +
      (t > 0.55 ? p.twitch * tick((t - 0.55) * 0.3) * ((t - 0.55) / 0.45) * 1.1 : 0) +
      p.quiver * sin(now * 58 - i * 0.8) * 0.1 * t
    );
  };
  let along = -1,
    flat = false;
  for (let i = 0; i < n; i++) {
    const a = rests > 0.5 ? min(own(i), 4.2) : own(i),
      y = line[i][1] - sin(a) * step,
      down = floor > 0.5 && y > -w && p.lie <= 0.005 && first[1] < 0; // and only once her rump is up there too
    if (!flat && abs(cos(a)) > 0.25) along = cos(a) < 0 ? -1 : 1;
    flat = down;
    if (p.lie > 0.005 && deep([line[i][0] + cos(a) * step, y]) > 0) {
      const down = max(-step, min(step, -deep(line[i]))),
        out = -Math.sqrt(step * step - down * down);
      line.push([
        line[i][0] + out * cos(a0) + down * sin(a0),
        line[i][1] - out * sin(a0) + down * cos(a0),
      ]);
      continue;
    }
    const q = down ? -w : y;
    line.push([
      line[i][0] +
        (down ? along * Math.sqrt(max(0, step * step - (q - line[i][1]) ** 2)) : cos(a) * step),
      q,
    ]);
  } // it lies on the ground, at full length
  // Wrapped: out of the rump, round the back, and along the floor in front of her paws.
  if (p.wrap > 0.002) {
    // it sweeps round on the floor, on your side of her, the root of it first and the tip last. It points at you on the way and never gets shorter
    const goal = Array.from({ length: n + 1 }, (_, i): Pt => {
      const t = i / n,
        R = p.hipR * (1 + 0.2 * clamp01(p.square)),
        u = min(1, t / 0.26),
        o = 1 - u,
        up = max(0, t - 0.6) / 0.4;
      return [
        t < 0.26
          ? o * o * (p.hipX - R * 0.46) +
            2 * o * u * (p.hipX - R * 0.98) +
            u * u * (p.hipX - R * 0.6)
          : mix(p.hipX - R * 0.6, p.hipX + mix(36, 21, clamp01(p.square)), (t - 0.26) / 0.74),
        mix(-5.6, first[1], o * o) -
          (max(0, sin(now * 1.3)) * 2.5 * up +
            p.twitch * abs(tick(up * 0.2)) * 6 * up +
            p.flick * 19 * up) *
            up,
      ];
    });
    const was = line.map(([x, y]): Pt => [x, y]),
      k = ease(p.wrap * 1.6);
    line[0] = [mix(was[0][0], goal[0][0], k), mix(was[0][1], goal[0][1], k)];
    for (let i = 1; i <= n; i++) {
      const a = ease(p.wrap * 1.9 - (i / n) * 0.9) * PI,
        c = cos(a),
        [from, f] = c > 0 ? [was, c] : [goal, -c],
        level = line[i - 1][1] + (from[i][1] - from[i - 1][1]) * f + sin(a) * step * 0.3;
      line[i] = [
        line[i - 1][0] + (from[i][0] - from[i - 1][0]) * f,
        min(level, max(line[i - 1][1] * 0.5, -1)),
      ];
    }
  }
  if (p.wrap > 0)
    for (let q = 0; q < 4; q++)
      for (let i = 1; i < n; i++)
        line[i] = [
          (line[i - 1][0] + line[i][0] * 2 + line[i + 1][0]) / 4,
          (line[i - 1][1] + line[i][1] * 2 + line[i + 1][1]) / 4,
        ];
  if (p.stow > 0.002)
    for (let i = 1; i <= n; i++) {
      const a = ease(clamp01(p.stow * 1.7 - (i / n) * 0.7)),
        c = cos(a * PI);
      line[i] = [
        line[0][0] + (line[i][0] - line[0][0]) * (c > 0 ? c : c * 0.62),
        mix(line[i][1], min(line[0][1], -w - 1), a),
      ];
    } // round the back of her, where nobody sees it
  const { f: F, s: S } = cat.view;
  let ahead: number[] | undefined;
  if (S && p.lie < 0.1) {
    // turned for real: every bit of it is somewhere across her as well as along her. Raised, it
    // leans off to one side, a tail never stands quite straight. Whatever of it lies on the floor
    // curls round to where you can see it. Wrapped, it comes round her side and lies in front of her paws.
    const side = S > 0 ? 1 : -1,
      loose = 1 - clamp01(p.stow * 2),
      wr = ease(clamp01(p.wrap * 1.6)) * loose,
      up = loose * (1 - wr) * (1 - rests),
      R = p.hipR * 0.95,
      mid = ((p.hipX + p.chestX) / 2) * S + R * 0.2,
      was = line.map(([x, y]): Pt => [x, y]);
    // wrapped, it leaves her rump sideways, goes round her hip, along her side, and in in front of her paws
    const dx = was.map((q) => q[0] - p.hipX);
    let back = 0;
    for (let i = 1; i <= n / 2; i++) if (dx[i] < dx[back]) back = i;
    let beside = back;
    while (beside < n && dx[beside] < -0.6 * R) beside++; // where it has come round to her side
    const tight = mix(1, 0.35, clamp01(abs(S) * 1.5) * wr); // seen along her it does not go far out behind her first: it would fold over itself on the paper
    const ring = max(1, -dx[back]),
      along = Math.sqrt(max(0, ring * ring - (0.6 * R) ** 2)),
      spread = mix(
        1,
        max(1, (broad(cat, 0) * mix(0.5, 0.85, abs(S)) + p.hipR * 0.5 - w * 0.5) / max(1, along)),
        clamp01(-S * 2),
      ); // from behind, it goes round her haunch as far as the edge of her. From in front it comes out from under her
    let x = was[0][0],
      z = 0,
      on = 0;
    ahead = [];
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      if (i) {
        on = max(on, clamp01((was[i][1] + w + 4) / 4)); // from where it reaches the floor on
        const dx = was[i][0] - was[i - 1][0],
          curl = on * 1.2 * ease(clamp01((abs(z) - R * 1.05) / R)), // once clear of her haunch, what lies on the floor bends round it towards her paws
          b =
            (1 - F) *
            mix((S > 0 ? 0.95 : 0.45) * ease(t / 0.4), 1.25 + curl, on) *
            (1 - wr) *
            loose; // up out of her first, then off to the side: from in front, out from behind her; from behind, up
        x += dx * cos(b);
        z -= dx * sin(b) * side;
      }
      const round =
          i < beside
            ? along * sin(((PI / 2) * i) / max(1, beside))
            : mix(along, -0.3 * R, ease((t - 0.5) / 0.5)),
        Z = z + 6 * t ** 1.5 * up * side + round * wr * spread,
        X = x < p.hipX ? p.hipX + (x - p.hipX) * tight : x;
      line[i] = [X * F - Z * S, was[i][1]];
      ahead.push(X * S + Z * F - mid);
    }
  } else if (max(abs(cat.turn), cat.away ? 0.82 : 0) < 0.995 && p.lie < 0.1) {
    const f = max(abs(cat.turn), cat.away ? 0.82 : 0);
    const o =
      (cat.away ? 1 : -1) *
      Math.sqrt(1 - abs(cat.turn) ** 2) *
      (cat.turn < 0 ? -1 : 1) *
      (1 - clamp01(p.wrap * 2)) *
      (1 - clamp01(p.stow * 2));
    for (let i = 1; i < line.length; i++)
      line[i] = [line[0][0] + (line[i][0] - line[0][0]) * f + 15 * (i / n) ** 1.6 * o, line[i][1]];
  } // she turns, and it comes round behind her: shorter and shorter, and longer again on the other side. it is never quite straight, so from in front it bends off to her left
  const side = cat.turn < 0 ? -1 : 1,
    was = cat.laid;
  if (was && cat.step >= 0 && was.line.length === line.length) {
    // whatever it runs into, it never gets anywhere faster than a tail can
    if (was.time === cat.time) return { line: was.line, rests, ahead };
    const flip = was.side === side ? 1 : -1,
      dt = min(0.06, cat.time - was.time) * 60;
    for (let i = 1; i < line.length; i++) {
      const x = was.line[i][0] * flip + line[0][0] - was.line[0][0] * flip,
        y = was.line[i][1] + line[0][1] - was.line[0][1],
        dx = line[i][0] - x,
        dy = line[i][1] - y,
        d = hypot(dx, dy),
        most = (3 + i * 0.62) * dt;
      if (d > most) line[i] = [x + (dx / d) * most, y + (dy / d) * most];
    }
  }
  cat.laid = { line, side, time: cat.time };
  {
    const q = line[n - 1],
      d = cat.turn < 0 ? -1 : 1;
    cat.tip = [q[0] * d, q[1]];
  }
  return { line, rests, ahead };
}

/** It carries on where the spine stops: in the same direction, and just as wide as the rump lets it be. */
export function drawTail(cat: Cat, k: Pencil): Part {
  const { pose: p, build, ink } = cat,
    n = 22,
    { line, rests, ahead } = trail(cat),
    w = build.tailWidth,
    c = k.c;
  const radii = line.map((_, i) => {
    const t = i / n;
    return (
      w *
      (1 + build.brush * (t - 0.3)) *
      (0.84 +
        0.28 * sin(t * PI * 0.9) +
        (1 - min(1, p.wrap * 2)) * mix(0.6, 0.5, rests) * max(0, 1 - t * 3.6) ** 2) *
      (1 + p.puff * 0.75 * sin(min(1, t * 1.4) * PI * 0.62)) *
      (i < 4 ? [0.4, 0.68, 0.86, 0.96][i] : 1) *
      (p.lie < 0.1 && !cat.away ? mix(0.66, 1, clamp01(abs(cat.turn) * 1.5)) : 1)
    );
  }); // it starts inside her, so no corner of it ever shows
  const q = around(line, radii);
  let edge = [...q.out, ...q.back];
  if (p.puff > 0.2) edge = tufted(edge, 4.2 * p.puff, () => true);
  const skin = new Skin(line, radii, false),
    drawn = cat.live(k, edge),
    cut = p.wrap >= 0.5 ? 4 : 0;
  let near: Path2D | undefined;
  if (ahead) {
    near = new Path2D();
    line.forEach(([x, y], i) => {
      if (ahead[i] > 0) {
        near!.moveTo(x + radii[i] + 3, y);
        near!.arc(x, y, radii[i] + 3, 0, PI * 2);
      }
    });
  } // turned, what of it is nearer you than she is
  let root: Path2D | undefined;
  if (cat.view.s < 0) {
    root = new Path2D();
    root.rect(-400, -400, 800, 800);
    root.arc(line[0][0], line[0][1], radii[0] + radii[3] + 3, 0, PI * 2);
  } // going away from you, it is over her, and grows out of her without a line round it
  const paint = (skin: Skin) => () => {
    const fluff = clamp01(p.puff * 0.8); // puffed up, the bands blur into the fur instead of stacking up like rings on a pole
    if (cat.coat === "calico") {
      c.save();
      c.globalAlpha = 1 - fluff * 0.55;
      // black, with ginger brindled into it in a few loose, ragged patches, the way hers is: not rings
      for (const [s, v, rs, rv, seed, n] of [
        [0.3, 0.05, 0.13, 0.9, 71, 6],
        [0.58, -0.1, 0.09, 0.85, 72, 5],
      ]) {
        skin.patch(c, s, v, rs * 0.8 * (1 + fluff * 0.5), rv * 0.85, ink.warm, 0.18);
        skin.brindle(c, s, v, rs * (1 + fluff * 0.5), rv, [ink.deep, ink.warm, ink.base], seed, n);
      }
      c.restore();
      if (fluff)
        skin.hairs(c, 40, 26, ink.warm, {
          long: 12,
          width: 1.4,
          alpha: fluff * 0.8,
        });
      skin.hairs(c, 30, 24, ink.base, { long: 9, width: 1, alpha: 0.75 });
      skin.hairs(c, 16, 25, ink.hint, { long: 9 });
      return;
    } // and a black tip
    const along = cat.view.s < 0 ? clamp01(-cat.view.s * 2.5) : abs(cat.view.s); // seen along her, and from anywhere behind her, it is dark from where it leaves her, like her spine: from the side the dark comes round from underneath
    skin.zone(
      c,
      mix(0.1, 0.02, along),
      1.1,
      (t) => (t < 0.25 ? mix(-0.2 - t * 5, -1.3, along) : -1.3),
      () => 1.3,
      ink.back,
      0.05,
    );
    c.save();
    c.globalAlpha = 1 - fluff * 0.5;
    for (const s of [0.2, 0.34, 0.48]) skin.ring(c, s, 5, ink.dark, 0.4 - fluff * 0.3);
    c.restore();
    skin.dip(c, 0.6, ink.dark);
    skin.streak(c, [0.8, -0.72], [1.04, -0.5], 0.42, ink.white);
    skin.hairs(c, 26, 24, ink.dark, { long: 9, alpha: 0.45 }); // one side of the tip only. You have to know her.
  };
  let pieces: Part["pieces"];
  if (ahead && p.wrap >= 0.5) {
    // wrapped round her while she is turned, it is in front of her in one place and behind her in
    // another, and on the paper those can be the same place. So it is drawn in pieces.
    pieces = { under: [], over: [] };
    const piece = (from: number, to: number): Part => {
      // round after round along it, so that a bend seen edge on is still a tail and not a bow
      const path = new Path2D();
      for (let i = from * 4; i <= to * 4; i++) {
        const a = min(n - 1, i >> 2),
          t = i / 4 - a,
          x = mix(line[a][0], line[a + 1][0], t),
          y = mix(line[a][1], line[a + 1][1], t),
          r = mix(radii[a], radii[a + 1], t);
        path.moveTo(x + r, y);
        path.arc(x, y, r, 0, PI * 2);
      }
      let grows: Path2D | undefined;
      if (!from) {
        grows = new Path2D();
        grows.rect(-400, -400, 800, 800);
        grows.arc(line[0][0], line[0][1], radii[0] + radii[3] + 3, 0, PI * 2);
      } // no line where it leaves her
      return {
        path,
        root: grows,
        color: ink.base,
        marks: paint(skin.piece(from, to)),
      };
    };
    for (let a = 0; a <= n;) {
      const over = ahead[a] > 0;
      let b = a;
      while (b < n && ahead[b + 1] > 0 === over) b++;
      if (over) pieces.over.push(piece(a && b === a ? a - 1 : a, a || b > a ? b : 1));
      else pieces.under.push(piece(max(0, a - 3), min(n, b + 3))); // far enough under the next piece that no end of it shows
      a = b + 1;
    }
  }
  return {
    near,
    root,
    pieces,
    path: solid(drawn),
    edge: drawn.slice(cut, drawn.length - cut),
    color: ink.base,
    marks: paint(skin),
  };
}
