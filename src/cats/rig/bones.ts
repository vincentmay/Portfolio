/**
 * Her skeleton, in space. A pose is a handful of numbers on paper: seen from the side, X runs along
 * her; facing you, X runs across her. Here they become one cat with a heading, and every leg gets
 * bones of a fixed length and joints that only bend the way a cat's do. Whatever side you look at
 * her from, it is the same cat.
 *
 * x is forwards, y is down, z is her right. She heads towards `phi`: 0 is right, a quarter turn is
 * towards you.
 */
import type { Cat } from "./cat";
import { clamp01, mix } from "../../lib/maths";
import { onFace } from "./skull";
import { add, blend, cross, dot, far, mul, type Ring, square, sub, unit, type V3 } from "./solid";

const { PI, cos, sin, max, min, hypot, sqrt, acos, abs, exp } = Math;

/** Shoulder, elbow, wrist and paw, or hip, knee, hock and paw. */
export type Leg = {
  fore: boolean;
  right: boolean;
  /** On the side the pose calls near. */
  near: boolean;
  j: [V3, V3, V3, V3];
  /** The way her toes point, and out of the back of the paw. */
  toes: V3;
  top: V3;
  /** How far below her other feet this one stands. */
  low: number;
};

export type Bones = {
  phi: number;
  hip: V3;
  chest: V3;
  head: V3;
  /** Fishy, while she has him. */
  prop: V3;
  trunk: Ring[];
  neck: Ring[];
  legs: Leg[];
  /** At her hips and at her chest: along her spine, out of her back, and to her right. */
  aft: Frame;
  bow: Frame;
};

export type Frame = { along: V3; up: V3; out: V3 };

/** Upper bone, lower bone, and the long foot: a cat walks on her toes. */
const LEGS = {
  calico: { fore: [14.5, 16.5, 6], hind: [17, 18, 13] },
  tabby: { fore: [12.5, 14, 5.6], hind: [15, 15, 11] },
} as const;

/** Along her spine, and rolled over onto her side by that angle: then her back is away from you and her belly towards you. */
const frame = (along: V3, roll = 0): Frame => {
  const out = square([0, -sin(roll), cos(roll)], along);
  return { along, up: cross(along, out), out };
};

/**
 * The back of a paw. Paws bend at the wrist and nowhere else, so it is square to that hinge however
 * she holds them; held straight out to the side, it is on top.
 */
const dorsal = (toes: V3, { up, out }: Frame) => square(add(cross(toes, out), up, 0.4), toes);

/** `v`, turned round `axis` by `a`. */
const spin = (v: V3, axis: V3, a: number): V3 => {
  const c = cos(a);
  return add(add([v[0] * c, v[1] * c, v[2] * c], cross(axis, v), sin(a)), axis, dot(axis, v) * (1 - c));
};

/**
 * Which way a knee points: a knee is a hinge, and its axis goes across her. However the leg swings
 * in front of her, under her or behind her, it folds to the same side of that axis and never flips over.
 */
const hinge = (from: V3, to: V3, across: V3, splay: number): V3 => {
  const u = unit(sub(to, from)),
    d = cross(u, across);
  return add(d, across, splay);
};

/** Two bones between two points. The joint is on the side `pole` points to. She gives a little instead of snapping straight. */
export function bend(a: V3, b: V3, upper: number, lower: number, pole: V3): V3 {
  const d = max(0.5, far(a, b)),
    L = upper + lower,
    from = L * 0.9,
    e = d > from ? from + (L - from) * (1 - exp(-(d - from) / (L - from))) : max(d, abs(upper - lower) + 0.5),
    h = (upper * upper - lower * lower + e * e) / (2 * e),
    o = sqrt(max(0, upper * upper - h * h)),
    u = unit(sub(b, a));
  return add(add(a, u, (h / e) * d), square(pole, u), o);
}

/** `a`, but no further from `b` than `most`. */
function within(a: V3, b: V3, most: number): V3 {
  const c = max(-1, min(1, dot(a, b))),
    q = acos(c);
  if (q <= most) return a;
  const s = square(a, b);
  return add([b[0] * cos(most), b[1] * cos(most), b[2] * cos(most)], s, sin(most));
}

export function skeleton(cat: Cat): Bones {
  const p = cat.pose,
    m = cat.turn < 0 ? -1 : 1,
    sq = clamp01(p.square),
    lie = clamp01(p.lie),
    /** How far she is rolled over, at her hips and at her chest: her shoulders go first, and the rest of her follows. */
    [rolls, leads] = rolled(p.lie, p.twist).map((a) => a * m) as [number, number],
    over = clamp01(p.over),
    back = clamp01(p.back),
    sits = clamp01(p.haunch),
    tuck = clamp01(p.tuck) * (1 - over);

  // where she is heading. a pose that faces you is her, a quarter turn further round
  const round = acos(max(-1, min(1, cat.turn))),
    from = cat.away ? (m < 0 ? 2 * PI - round : -round) : round,
    phi = mix(from, mix(PI / 2, m < 0 ? (3 * PI) / 2 : -PI / 2, back), sq);

  /** A place given on paper. `x` and `z` are what the paper does not say: how far forwards it is if she faces you, and how far out if she does not. */
  const lift = (X: number, Y: number, x: number, z: number, across = X): V3 => [
      mix(X, x, sq),
      Y,
      mix(m * z, mix(-m, m, back) * across, sq),
    ],
    /** That depth, for sitting up, hanging from somewhere, and hanging from a branch by her arms. */
    deep = (up: number, hung: number, clings: number) => mix(up, mix(hung, clings, back), over),
    /**
     * Where a paw is while she rolls over. It goes round with her, `X` along her and as far out of
     * her belly as it would be if she stood: 0 is a straight leg, less is a bent one.
     */
    rolling = (from: V3, roll: number, X: number, Y: number, z: number): V3 => {
      const { up, out } = frame([1, 0, 0], roll),
        [a, b, c] = LEGS[cat.coat].fore;
      const at = add(add([X, from[1], from[2]], up, -(Y + mix(-from[1], (a + b + c) * 0.8, lie))), out, z);
      return [at[0], min(at[1], -2.5 * lie), at[2]]; // and never into the floor
    };

  const hip = lift(p.hipX, p.hipY, deep(-10, 0, -3), 0),
    chest = lift(p.chestX, p.chestY, deep(4, 0, 0), 0),
    head = lift(p.headX, p.headY, deep(13, 5, 7), 6 * lie + p.aside);
  const trunk = torso(cat, hip, chest, sits, sq, over, tuck, rolls, leads),
    n = trunk.length,
    aft = frame(unit(sub(trunk[8].at, trunk[5].at)), rolls),
    bow = frame(unit(sub(trunk[n - 6].at, trunk[n - 9].at)), leads);
  /** `a`, moved out of her body until there is `gap` between them. Less than 0 is how deep it may lie in her fur. */
  const clear = (a: V3, gap: number): V3 => {
    let near = trunk[0],
      least = 1e9;
    for (const q of trunk) {
      const d = far(q.at, a);
      if (d < least) ((least = d), (near = q));
    }
    const lowest = max(a[1], -2),
      d = sub(a, near.at),
      [u, v] = [dot(d, near.up), dot(d, near.out)],
      along = sub(d, add(add([0, 0, 0], near.up, u), near.out, v)),
      k = hypot(u / max(1, (u > 0 ? near.top : near.low) + gap), v / max(1, near.wide + gap));
    if (k >= 1 || k < 1e-3) return a;
    // past either end of her she is round, and there is less and less to be in the way
    const t = (1 / k - 1) * (1 - clamp01(hypot(...along) / 8 - 0.4)) * (1 - tuck);
    const q = add(add(a, near.up, u * t), near.out, v * t);
    return [q[0], over ? q[1] : min(q[1], lowest), q[2]];
  };
  // turning round on the spot she steps round, one pair of feet and then the other: a foot stays where it is until it is its turn
  const { heading, speed } = cat.wheel,
    way = Math.sign(speed),
    turns = clamp01(abs(speed) / 2.2) * (1 - max(sq, sits, tuck, lie, over)),
    round4 = (F: V3, late: number): V3 => {
      if (turns < 0.01) return F;
      const c = (way * heading * 4) / (2 * PI) + late,
        u = c - Math.floor(c),
        a = way * turns * 0.42 * (u < 0.6 ? 1 - u / 0.3 : (u - 0.8) / 0.2);
      return [
        F[0] * cos(a) - F[2] * sin(a),
        F[1] - (u < 0.6 ? 0 : sin(((u - 0.6) / 0.4) * PI) * 5 * turns),
        F[2] * cos(a) + F[0] * sin(a),
      ];
    };
  /** Letters are not level: a paw stands on whatever is under it, and next to it if there is nothing. */
  const stands = (F: V3, Y: number, toe: number): V3 => {
      const k = cat.ground && !over && !lie ? clamp01(1 + Y / 5) * (1 - tuck) : 0;
      if (!k) return [0, 0, 0];
      const [c, s] = [cos(phi), sin(phi)],
        x = (F[0] + toe) * c - F[2] * s;
      for (let d = 0; d <= 12; d += 1.5)
        for (const by of d ? [-d, d] : [0]) {
          const y = cat.ground!(x + by);
          if (y < 7) return [by * c * k, max(-2, y) * k, -by * s * k];
        }
      return [0, 0, 0];
    };
  // there is a fish between her chest and her paws
  const hugs = clamp01(p.pS * 4);
  const legs: Leg[] = [];
  for (const near of [false, true]) {
    const right = near === m > 0,
      side = right ? 1 : -1,
      /** This leg's numbers. With her back to you it is the other way round. */
      of = (a: number, b: number) => (near ? mix(a, b, back * sq) : mix(b, a, back * sq)),
      { hnX, hfX, fnX, ffX } = cat.other ?? p,
      hinds = [of(p.hnX, p.hfX), of(hnX, hfX)],
      fores = [of(p.fnX, p.ffX), of(fnX, ffX)];
    if (cat.faces) (hinds.reverse(), fores.reverse());
    // legs going so fast that there are more of them than she has. Everybody knows this is how running works
    const many = near && !sq ? [0, 1, 2] : [];
    if (p.blur > 0.5)
      for (const i of many) {
        const a = i * 2.1 - cat.time * 23;
        legs.push(hind(cat, { X: p.hipX - 3 + cos(a) * 19, across: 0, Y: min(0, sin(a) * 13 - 13), side, near, right }));
        if (p.blur > 1.5)
          legs.push(fore(cat, { X: p.chestX + 7 + cos(a + 1) * 19, across: 0, Y: min(0, sin(a + 1) * 13 - 13), side, near, right }));
      }
    if (p.blur < 0.5 || !many.length)
      legs.push(hind(cat, { X: hinds[0], across: hinds[1], Y: of(p.hnY, p.hfY), side, near, right }));
    if (p.blur < 1.5 || !many.length)
      legs.push(fore(cat, { X: fores[0], across: fores[1], Y: of(p.fnY, p.ffY), side, near, right }));
  }

  type Which = { X: number; across: number; Y: number; side: number; near: boolean; right: boolean };

  function hind(cat: Cat, { X, across, Y, side, near, right }: Which): Leg {
    const [femur, shin, foot] = LEGS[cat.coat].hind,
      wide = trunk[5].wide,
      root = add(add(add(hip, aft.up, -p.hipR * 0.08), aft.along, -1), aft.out, side * wide * mix(0.52, 0.42, sits)),
      z = mix(mix(wide * 0.62, wide * 0.8, sits), wide * 0.9, tuck),
      at = blend(
        round4(lift(X, Y, deep(Y < -4 ? 12 : 3, 9, 4), z * m * side, across), right ? 0.6 : 0.1),
        rolling(hip, rolls, X, Y, z * side),
        clamp01(p.lie * 6),
      ),
      moved = stands(at, Y, 3),
      F = add(at, moved, 1),
      air = min(1, max(0, -Y) / 7),
      hangs = clamp01((Y - 2) / 5),
      free = max(hangs, over, lie),
      behind = max(-1, min(1.15, (root[0] - F[0]) / 20)),
      push = max(0, behind - 0.25),
      trails = clamp01((-Y - 9) / 7) * clamp01((root[0] - F[0] - 20) / 12) * (1 - sq),
      // on the toes, then trailing, and in a real jump the sole points at where she came from
      pitch = mix(push * 0.75 * (1 - air) + air * (behind > 0 ? 1.15 * behind : -0.2), 0, max(sits, sq)),
      flat: V3 = [cos(pitch), sin(pitch), side * 0.1],
      tip = add(F, [6, -1.4, 0]),
      ball = clear(blend(add(add(tip, flat, -6.5), [0, -2.4, 0]), add(F, [0, -2, 0]), free), mix(-7, 2.5, max(free, air))),
      splay = side * mix(0.3, 0.12, sits),
      knees = (to: V3) => hinge(root, to, aft.out, splay);
    // thigh and foot stay side by side, the way they do in a cat: that leaves two bones, and one answer
    const upright = unit(sub(root, bend(root, ball, femur + foot, shin, knees(ball)))),
      heel = unit(
        blend(
          blend(blend(upright, [-1, -0.16, 0], max(sits, tuck)), unit(sub(root, ball)), trails),
          unit(blend(upright, unit(sub(root, ball)), 0.6)),
          free * (1 - sits),
        ),
      ),
      hock = clear(add(ball, heel, foot), mix(-8, 0, free)),
      knee = bend(root, hock, femur, shin, knees(hock)),
      hung = unit(add(sub([0, 0, 0], heel), aft.up, -0.45)),
      toes = unit(blend(blend(flat, sub([0, 0, 0], heel), trails), hung, free));
    return { fore: false, near, right, j: [root, knee, hock, ball], toes, top: dorsal(toes, aft), low: moved[1] };
  }

  function fore(cat: Cat, { X, across, Y, side, near, right }: Which): Leg {
    const [arm, lower, hand] = LEGS[cat.coat].fore,
      rub = near ? clamp01(p.rub) : 0,
      wide = trunk[n - 7].wide,
      z = wide * 0.52,
      raised = mix(clamp01((-Y - 11) / 34) * (1 - lie), clamp01((-Y - 3) / 8), sq),
      hangs = clamp01((Y - 2) / 5) * (1 - sq),
      loose = cat.loose[near ? 0 : 1];
    // facing you, a paw up at her face is in front of it
    const face = sq * clamp01((-Y - 40) / 18) * clamp01((30 - abs(across)) / 8);
    let F = blend(
      round4(lift(X, Y, deep(mix(12, 20, raised) + 15 * face + 7 * hugs, 13, 5), z * m * side, across), right ? 0 : 0.5),
      rolling(chest, leads, X, Y, z * side),
      clamp01(p.lie * 6),
    );
    const moved = stands(F, Y, 4);
    F = add(F, moved, 1);
    // washing: the paw lies flat on her face, toes up, and goes wherever that is
    let washes: V3 = [0, 0, 0],
      away = washes;
    if (rub) {
      const s = sq > 0.5 ? -side * Math.sign(sin(phi)) : -m,
        [on, off] = onFace(cat, head, phi, s * p.rubX, p.rubY),
        [next] = onFace(cat, head, phi, s * p.rubX * 0.75, p.rubY + 22);
      away = off;
      washes = unit(add(unit(sub(next, on)), away, 0.12));
      F = blend(F, add(add(on, away, 3.4), washes, -7), rub);
    }
    const socket = add(
        add(add(chest, bow.up, -p.chestR * mix(0.5, 0.2, max(over, lie))), bow.along, 1),
        bow.out,
        side * wide * 0.6,
      ),
      reach = sub(F, socket),
      // the shoulder blade is not fixed to anything: it goes ahead of the arm
      slide = max(-5, min(6, dot(reach, bow.along) * 0.2)),
      root = add(socket, bow.along, slide),
      up = max(0, -Y),
      lifted = min(1, up / 7),
      behind = max(0, min(1, (root[0] - F[0] - 4) / 16)) * (1 - sq),
      ahead = max(0, min(1, (F[0] - root[0] - 6) / 14)) * (1 - sq),
      // elbows fold the other way
      elbows = (to: V3) => {
        const folds = unit(hinge(root, to, mul(bow.out, -1), side * -0.28)),
          back = unit(add(add(mul(bow.along, -0.6), bow.up, -0.8), bow.out, side * 0.28));
        // with the paw up by her shoulder the arm is folded shut, and the elbow stays down and back whichever way the paw goes past
        return blend(back, folds, clamp01((far(root, to) - 6) / 14));
      };
    // on the ground
    const pitch = behind * 0.6 * (1 - lifted) + lifted * (1.25 - ahead * 1.1) * (1 - sq),
      down: V3 = [cos(pitch), sin(pitch), side * 0.12],
      ball = add(add(add(F, [5.6, -1.4, 0]), down, -6), [0, -2.5, 0]),
      wrist = add(ball, unit([-0.6 + behind * 2 + lifted * (1 - ahead) * 2.5 - ahead * 2, -4.6, 0]), hand);
    let W = wrist,
      toes = unit(down);
    if (hangs > 0) {
      const d: V3 = unit([0.3, 1, 0]);
      W = blend(W, add(F, [-1.6, -8, 0]), hangs);
      toes = unit(blend(toes, d, hangs));
    }
    const free = max(raised, sq * over, lie, rub);
    if (free > 0) {
      // held out: the paw carries on from the arm, or turns at the wrist
      const a = p.wrist + loose * (1 - sq);
      let T: V3, w: V3;
      if (lie > 0) {
        // loose: the paw goes on from the arm, and curls in towards her
        w = F;
        T = spin(unit(sub(w, bend(root, w, arm, lower, elbows(w)))), bow.out, p.wrist + loose);
      } else {
        const elbow = bend(root, F, arm, lower, elbows(F)),
          d = unit(sub(F, elbow)),
          t = (right ? -1 : 1) * p.wrist + loose,
          // facing you she turns it at the wrist, across her. from the side it is held out in front of her
          turned: V3 = [d[0], d[1] * cos(t) + -d[2] * sin(t), d[2] * cos(t) + d[1] * sin(t)],
          held: V3 = [cos(a), sin(a), 0];
        T = unit(blend(held, turned, sq));
        w = blend(add(F, held, -5.5), F, sq);
      }
      W = blend(W, w, free);
      W = blend(clear(W, mix(-6, 2.5, max(free, clamp01((up - 8) / 9)))), F, rub); // out past her chest, not through it
      toes = unit(blend(toes, blend(T, washes, rub), free));
    }
    let elbow = bend(root, W, arm, lower, blend(elbows(W), [0.4, 1, side * 0.6], rub));
    // up on her forehead her head is in the way of a straight arm: it comes round the front of it
    if (rub) elbow = blend(elbow, add(add(W, washes, -lower * 0.95), away, 3), rub * clamp01((far(root, W) - 27) / 8));
    if (p.hipY < 8 && !over && elbow[1] > -5.5) elbow = [elbow[0], -5.5, elbow[2]]; // never through the floor
    toes = within(toes, unit(sub(W, elbow)), 1.75);
    const B = blend(add(W, unit(sub(ball, wrist)), hand), add(W, toes, 4.6), max(free, hangs));
    return {
      fore: true,
      near,
      right,
      j: [root, elbow, W, B],
      toes,
      top: dorsal(toes, bow),
      low: moved[1],
    };
  }

  const prop = blend(lift(p.pX, p.pY, deep(17 + 7 * hugs, 12, 12), 0), rolling(chest, leads, p.pX, p.pY, 0), clamp01(p.lie * 6));
  return { phi, hip, chest, head, prop, trunk, neck: nape(cat, chest, head, bow, sq, leads), legs, aft, bow };
}

/** How far over she is at her hips and at her chest, for how far she lies: 1 is on her side, 2 would be on her back. Her shoulders are ahead by `twist`. */
export function rolled(lie: number, twist = 0): [hips: number, chest: number] {
  return [max(0, lie - twist) * (PI / 2), max(0, lie + twist * 0.5) * (PI / 2)];
}

/** Pelvis, loin, ribs and shoulder blades. Her back and her belly are two different lines, and both of them bend. */
function torso(
  cat: Cat,
  hip: V3,
  chest: V3,
  sits: number,
  sq: number,
  over: number,
  tuck: number,
  rolls: number,
  leads: number,
): Ring[] {
  const p = cat.pose,
    { sag, waist } = cat.build,
    n = 14,
    d = sub(chest, hip),
    len = hypot(...d) || 1,
    base = frame(unit(d), (rolls + leads) / 2),
    walks = (1 - sits) * (1 - sq) * (1 - tuck) * (1 - over) * (1 - clamp01(p.lie)),
    tall = clamp01((-d[1] / len) * 1.6),
    bow = max(0, d[1] / len - 0.3),
    // up on her toes with her back in the air: round on top and a round arch below, not a fold
    hump = clamp01((p.arch - 16) / 30),
    // a back is a bridge: level, a little round, and no step ever bends it. only stretching hollows it, and only a gallop folds it
    arc = (3 - bow * 34) * walks + sits * mix(4.5, 7, tall) + tuck * 5 + sq * over * 1.5,
    sway = sits * 2.5 * tall + walks * 0.4,
    bump = (t: number, at: number, wide: number) => exp(-(((t - at) / wide) ** 2)),
    r = (t: number) => mix(p.hipR, p.chestR, t),
    blade = max(
      ...[
        [p.fnX, p.fnY],
        [p.ffX, p.ffY],
      ].map(([x, y]) => clamp01((p.chestX + 6 - x) / 20) * (1 - 0.9 * clamp01(-y / 5))),
    );
  const top = (t: number) =>
      r(t) +
      walks * (0.5 + blade * 1.8) * bump(t, 0.96, 0.17) +
      hump * 6 * sin(t * PI) -
      walks * waist * 0.25 * bump(t, 0.5, 0.25),
    under = (t: number) =>
      r(t) * (1 - hump * 0.45 * sin(t * PI)) +
      (sag + cat.slack[1] * walks) * sin(t * PI) * (1 - over * 0.5) * (1 - hump) -
      waist * bump(t, 0.3, 0.2) * (1 - sits * 0.7) -
      // sitting up, her belly folds in instead of through itself
      sits * tall * 5.5 * bump(t, 0.5, 0.24) +
      walks * 1.3 * bump(t, 0.82, 0.18),
    wide = (t: number) =>
      r(t) * mix(mix(0.9, 0.98, max(sits, tuck)), mix(0.88, 0.98, sits), clamp01(t * 1.3 - 0.2)) -
      waist * 0.6 * bump(t, 0.42, 0.22) * (1 - tuck);
  const line = Array.from({ length: n + 1 }, (_, i): V3 => {
      const t = i / n,
        o = arc * sin(t * PI) + sway * sin(t * 2 * PI);
      return add(add(add(hip, d, t), base.up, o), [0, -p.arch * 0.5 * (1 - abs(2 * t - 1) ** (2 + hump * 0.7)), 0]);
    }),
    along = line.map((_, i) => unit(sub(line[min(n, i + 1)], line[max(0, i - 1)])));
  const ring = (i: number): Ring => {
      const t = i / n,
        f = frame(along[i], mix(rolls, leads, t * t * (3 - 2 * t))),
        [a, b] = [max(0, i - 1), min(n, i + 1)],
        low = under(t),
        // on the inside of a bend there is only so much room: more belly than that would come out again on the other side
        tight = (max(0, -dot(sub(along[b], along[a]), f.up)) / far(line[a], line[b])) * low * 1.05;
      return { at: line[i], up: f.up, out: f.out, top: top(t), low: low / (1 + tight ** 6) ** (1 / 6), wide: wide(t) };
    },
    lump = (t: number) =>
      p.lump > 0.02 ? p.lump * 7 * exp(-(((t - 1 + p.down) / 0.16) ** 4)) : 0;
  const rings: Ring[] = [],
    // her round ends: rump and breast. sitting on it, a rump is not a ball
    cap = (i: number, dir: 1 | -1, reach: number) => {
      const q = ring(i);
      return Array.from({ length: 5 }, (_, k): Ring => {
        const a = ((dir < 0 ? 4 - k + 1 : k + 1) / 5) * (PI / 2),
          s = max(0.002, cos(a));
        return {
          ...q,
          at: add(q.at, along[i], dir * sin(a) * reach),
          top: q.top * s,
          low: q.low * s,
          wide: q.wide * s,
        };
      });
    };
  rings.push(...cap(0, -1, p.hipR * 0.95));
  for (let i = 0; i <= n; i++) {
    const q = ring(i),
      g = lump(i / n);
    if (g) ((q.top += g), (q.low += g), (q.wide += g));
    rings.push(q);
  }
  rings.push(...cap(n, 1, p.chestR * 0.95));
  return rings;
}

/** From between her shoulders into her head. */
function nape(cat: Cat, chest: V3, head: V3, bow: Frame, sq: number, leads: number): Ring[] {
  const R = cat.pose.chestR,
    a = add(add(chest, bow.along, -R * 0.15), bow.up, R * 0.12),
    to = unit(sub(head, a)),
    b = add(add(chest, bow.along, R * 0.62), bow.up, R * 0.2),
    c = add(head, to, -cat.build.head[1] * 0.25),
    n = 9,
    line = Array.from({ length: n + 1 }, (_, i): V3 => {
      const t = i / n;
      return blend(blend(a, b, t), blend(b, c, t), t);
    });
  return line.map((at, i): Ring => {
    const t = i / n,
      f = frame(unit(sub(line[min(n, i + 1)], line[max(0, i - 1)])), leads * (1 - t)),
      r = mix(R * 0.84, max(8.4, R * 0.7), t) * (i === 0 || i === n ? 0.02 : 1);
    return { at, up: f.up, out: f.out, top: r, low: r * mix(1.02, 1, sq), wide: r * 0.94 };
  });
}
