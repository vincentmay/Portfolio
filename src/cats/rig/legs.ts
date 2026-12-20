/** Her legs and paws. */
import type { Cat } from "./cat";
import { type Pencil, poly, type Pt } from "./pencil";
import { ease, mix } from "../motion";
import { around, Skin } from "./skin";
import { clamp01, type Limb, meld, type Part, rad, shrink, solid } from "./shapes";
import { broad, thigh, trousers } from "./body";

const { atan2, PI, cos, sin, max, hypot, min, abs } = Math;

/** A limb through a few joints, each with its own thickness. */
export function drawLimb(cat: Cat, k: Pencil, joints: [x: number, y: number, r: number][]) {
  let line = joints.flatMap((j, i): [number, number, number][] => {
    const n = joints[i + 1];
    if (!n) return [j];
    return Array.from({ length: 5 }, (_, q): [number, number, number] => [
      mix(j[0], n[0], q / 5),
      mix(j[1], n[1], q / 5),
      mix(j[2], n[2], q / 5),
    ]);
  });
  for (let t = 0; t < 2; t++)
    line = line.map((p, i, l) =>
      i && i < l.length - 1
        ? ([0, 1, 2].map((d) => (l[i - 1][d] + p[d] * 2 + l[i + 1][d]) / 4) as [
            number,
            number,
            number,
          ])
        : p,
    );
  const centre = line.map(([x, y]): Pt => [x, y]),
    radii = line.map((p) => p[2]),
    { out, back } = around(centre, radii),
    edge = cat.live(k, [...out, ...back]);
  // The top is round as well, so it sits in the body like a shoulder and not like a plank.
  const [a, b] = centre,
    m = atan2(a[1] - b[1], a[0] - b[0]),
    top = Array.from({ length: 6 }, (_, i): Pt => {
      const t = m - PI / 2 + ((i + 1) / 7) * PI;
      return [a[0] + cos(t) * radii[0], a[1] + sin(t) * radii[0]];
    });
  const belly = new Path2D(),
    root = new Path2D();
  belly.arc(a[0], a[1], radii[0] + 1.5, 0, 7);
  root.rect(-400, -400, 800, 800);
  root.arc(a[0], a[1], radii[0] + 2.5, 0, 7);
  return {
    skin: new Skin(centre, radii, false),
    edge,
    turn: out.length,
    path: solid([...edge, ...top]),
    belly,
    root,
  };
}

/** Two bones between two points, and the joint where they meet. */
export function bend(a: Pt, b: Pt, upper: number, lower: number, side: number): Pt {
  const dx = b[0] - a[0],
    dy = b[1] - a[1],
    d = max(3, hypot(dx, dy)),
    L = upper + lower,
    from = L * 0.86,
    e = d > from ? from + (L - from) * (1 - Math.exp(-(d - from) / (L - from))) : d,
    h = ((upper * upper - lower * lower + e * e) / (2 * e)) * (d / e),
    o = Math.sqrt(max(0, upper * upper - ((h * e) / d) ** 2)); // almost straight, she gives a little instead of snapping
  return [a[0] + (dx * h) / d + ((dy * o) / d) * side, a[1] + (dy * h) / d - ((dx * o) / d) * side];
}

export function hinge(cat: Cat, name: string, l: Limb) {
  const [a, b, c] = l.j,
    x = b[0] - (a[0] + c[0]) / 2,
    y = b[1] - (a[1] + c[1]) / 2,
    was = cat.bent[name],
    k = cat.step < 0 || !was ? 1 : 1 - Math.exp(-cat.step * 34),
    to: Pt = was ? [mix(was[0], x, k), mix(was[1], y, k)] : [x, y];
  cat.bent[name] = to;
  b[0] += to[0] - x;
  b[1] += to[1] - y;
  return l;
}

/** A paw can fold down a long way and bend back a little. It never points where an ankle cannot go. */
export function ankle(
  cat: Cat,
  name: string,
  from: Pt,
  to: Pt,
  want: number,
  fold: number,
  back: number,
) {
  const bone = atan2(to[1] - from[1], to[0] - from[0]),
    d = max(-back, min(fold, atan2(sin(want - bone), cos(want - bone)))),
    was = cat.flexed[name],
    most = cat.step * 22;
  return (
    bone +
    (cat.flexed[name] =
      was === undefined || cat.step < 0 ? d : was + max(-most, min(most, d - was)))
  );
}

/**
 * A leg worked out from the side, turned with her. Every joint has its own place across her, `z`,
 * from where it joins her to the paw, so seen from in front the legs stand apart, as they do.
 * A paw seen end on shows its toes, so the more it points at you the more it points down.
 * Returns how near you the leg is where it joins her.
 */
function turned(cat: Cat, L: Limb, z: number[], flat: number[]) {
  const { f, s } = cat.view,
    depth = cat.depth(L.j[0][0], z[0]);
  if (!s && f === 1) return depth;
  L.j.forEach((q, i) => {
    [q[0], q[1]] = cat.at(q[0], q[1], z[i]);
    q[2] *= Math.sqrt(f * f + (flat[i] * s) ** 2);
  }); // a leg is flatter across than it is deep, an arm most of all at the top
  [L.x, L.y] = cat.at(L.x, L.y, z[3]);
  const u = 1 - f;
  L.a = atan2(sin(L.a) + u * 1.2, cos(L.a) * f);
  L.long = mix(L.long, 4.2, u);
  L.wide = mix(L.wide, L.wide * 1.3, u);
  return depth;
}

/** A paw seen from the side or from the front: a mitten, two lines for the toes. */
export function paw(
  cat: Cat,
  k: Pencil,
  x: number,
  y: number,
  angle: number,
  long: number,
  wide: number,
  color: string,
): Part {
  const c = cos(angle),
    s = sin(angle),
    at = (u: number, v: number): Pt => [x + u * c - v * s, y + u * s + v * c];
  const pts = cat.live(
      k,
      Array.from({ length: 18 }, (_, i) => {
        const a = (i / 18) * PI * 2,
          u = cos(a),
          v = sin(a);
        return at(long * (u > 0 ? abs(u) ** 0.8 : u), wide * Math.sign(v) * abs(v) ** 0.86);
      }),
      0.16,
    ),
    path = solid(pts);
  return {
    path,
    color,
    paint: () => {
      k.c.fillStyle = color;
      k.c.fill(path);
    },
    crease: () => {
      k.c.strokeStyle = cat.look.lead;
      k.c.lineWidth = 0.95;
      k.c.beginPath();
      for (const v of [-0.36, 0.3]) {
        k.c.moveTo(...at(long * 0.9, wide * v));
        k.c.lineTo(...at(long * 0.42, wide * v * 0.9));
      }
      k.c.stroke();
    },
  };
}

export function join(limb: Part, paw: Part): Part {
  const path = new Path2D();
  path.addPath(limb.path);
  path.addPath(paw.path);
  return {
    path,
    color: limb.color,
    marks: limb.marks,
    skin: limb.skin,
    foot: paw.path,
    root: limb.root,
    belly: limb.belly,
    paint: paw.paint,
    depth: limb.depth,
    crease: () => {
      limb.crease?.();
      paw.crease?.();
    },
    edge: limb.edge,
  };
}

/** The contour of a leg where it lies on top of her. It fades in below the joint. */
export function contour(
  cat: Cat,
  k: Pencil,
  edge: Pt[],
  turn: number,
  from: number,
  to: number,
  width = 1.4,
) {
  const line = cat.coat === "calico" ? cat.ink.seam : cat.look.lead;
  for (const side of [edge.slice(from, turn - 6 - to), edge.slice(turn + to, edge.length - from)])
    k.line(side, width, line, { passes: 1, wobble: 0.12 });
}

/** A hind leg: standing, folded under her, seen from the front, or hanging. And everything between those, so that sitting down is a movement and not a new drawing. */
export function drawHind(cat: Cat, k: Pencil, near: boolean): [Part, Part] {
  const { pose: p, ink } = cat,
    c = k.c,
    calico = cat.coat === "calico",
    sq = p.square > 0.5,
    fat = cat.build.limb,
    [fx, fy] = near ? [p.hnX, p.hnY] : [p.hfX, p.hfY],
    side = (near ? -1 : 1) * (p.back > 0.5 && p.over < 0.5 ? -1 : 1),
    color = near || sq || abs(cat.view.s) > 0.6 ? ink.base : ink.far, // the far one is in shadow only while it is behind the near one
    toe = calico ? ink.white : ink.paw,
    r = p.hipR;
  const stand = (): Limb => {
    const hip: Pt = [p.hipX + (near ? -1 : 4), p.hipY + 1],
      back = max(-1, min(1.15, (hip[0] - fx) / 20)),
      air = min(1, max(0, -fy) / 7),
      push = max(0, back - 0.25),
      out = clamp01((-fy - 9) / 7) * clamp01((hip[0] - fx - 20) / 12),
      along = out ? atan2(fy - hip[1], fx - hip[0]) : 0,
      tilt = mix(
        (62 + (back > 0 ? push * 62 : back * 22) - air * (back > 0 ? 12 : 6)) * rad,
        along - 0.12,
        out,
      );
    const angle = mix(
      push * 0.75 * (1 - air) + air * (back > 0 ? 1.15 * back : -0.2),
      along + 0.1,
      out,
    ); // on the toes, then trailing, and in a real jump the sole points at where she came from
    const t: Pt = [fx + 6 - out * 8, fy - 1.4],
      end: Pt = [t[0] - cos(angle) * 6.5, t[1] - 2.2 - sin(angle) * 6.5],
      hock: Pt = [end[0] - cos(tilt) * 12.5, end[1] - sin(tilt) * 12.5],
      knee = bend(hip, hock, 14.5, 14.5, 1);
    return {
      j: [
        [...hip, r * 0.7],
        [...knee, 6.9 + fat],
        [...hock, 3.9 + fat * 0.6],
        [...end, 3.6 + fat * 0.6],
      ],
      a: angle,
      x: end[0] + cos(angle) * 2.8,
      y: end[1] + sin(angle) * 2.8,
      long: 5.9,
      wide: 3.7 + fat * 0.3,
    };
  };
  const fold = (): Limb => ({
    j: [
      [p.hipX + (near ? 1 : 5), p.hipY + 2, r * 0.6],
      [p.hipX + 9, -13, 7],
      [fx - 9, -6, 4.4],
      [fx - 4, -4, 3.8],
    ],
    a: 0,
    x: fx - 2.5,
    y: fy - 3.6,
    long: 9.5,
    wide: 3.7 + fat * 0.3,
  }); // sitting down, the whole foot is on the floor
  const ahead = (): Limb => ({
    j: [
      [side * r * 0.45, p.hipY + r * 0.2, 7.6],
      [mix(side * r * 0.55, fx, 0.3), mix(p.hipY, -6, 0.55), 7],
      [fx * 0.94, fy - 8, 4.6],
      [fx, fy - 5.5, 4.2],
    ],
    a: PI / 2 - side * 0.12,
    x: fx,
    y: fy - 3.7,
    long: 3.9,
    wide: 6.4 + fat * 0.5,
  });
  const down = (): Limb => {
    const hip: Pt = [
        mix(p.hipX + (near ? -1 : 4), side * r * 0.5, p.square),
        p.hipY + mix(1, r * 0.3, p.square),
      ],
      hock: Pt = [mix(hip[0], fx, 0.86), fy - 9],
      d = hypot(hock[0] - hip[0], hock[1] - hip[1]),
      bone = sq ? max(9, d / 2 + 0.5 + p.bow * 5) : 14.5,
      knee = bend(hip, hock, bone, bone, sq ? side : 1),
      end: Pt = [fx, fy - 3],
      angle = atan2(end[1] - hock[1], end[0] - hock[0]);
    return {
      j: [
        [...hip, sq ? 7.6 : r * 0.7],
        [...knee, sq ? 6.4 : 6.9 + fat],
        [...hock, 3.9 + fat * 0.6],
        [...end, 3.6 + fat * 0.6],
      ],
      a: angle,
      x: end[0] + cos(angle) * 2.8,
      y: end[1] + sin(angle) * 2.8,
      long: 4.6,
      wide: 3.7 + fat * 0.3,
    };
  };
  const loose = (): Limb => {
    // on her side. with the paw on the floor the leg is folded the way it is when she sits: a big round thigh, and a long foot that points at her chin. in the air it is hip, knee, hock and paw, and the knee bends towards her chin
    const rests = ease((fx - 3) / 9),
      hip: Pt = [side * mix(r * 0.42, 2.5, rests), p.hipY + mix(2, -1, rests)],
      a = mix(atan2(fy - hip[1], fx - hip[0]), -PI / 2, rests),
      far = mix(7, 10, rests),
      hock: Pt = [fx - cos(a) * far, fy - sin(a) * far],
      d = hypot(hock[0] - hip[0], hock[1] - hip[1]),
      bone = max(mix(14.5, 13, rests), d * 0.5 + 0.4),
      knee = bend(
        hip,
        hock,
        bone,
        bone,
        mix(-side * max(-1, min(1, ((fx - hip[0]) * side) / 5 - 1)), -1, rests),
      );
    return {
      j: [
        [...hip, mix(8.4 + fat * 0.6, r * 0.78, rests)],
        [...knee, mix(6.8, 8.6, rests) + fat],
        [...hock, 4.4 + fat * 0.6],
        [fx, fy, 3.9 + fat * 0.5],
      ],
      a,
      x: fx + cos(a) * mix(2.6, 0, rests),
      y: fy + sin(a) * mix(2.6, 0, rests),
      long: mix(6, 8.4, rests),
      wide: 4 + fat * 0.4,
    };
  };
  const over = clamp01(p.over),
    L = meld(
      () => meld(() => meld(stand, fold, p.haunch), down, clamp01((fy - 2) / 5)),
      () => meld(() => meld(ahead, down, over), loose, clamp01(p.lie)),
      p.square,
    );
  hinge(cat, near ? "hn" : "hf", L);
  shrink(L, ease(p.tuck * 2) * (1 - over));
  const across = near ? 1 : -1,
    out = broad(cat, 0) * mix(0.6, mix(0.7, 0.86, clamp01(p.haunch)), abs(cat.view.s)), // seen along her, her thighs are the widest of her, and her hocks come in under them
    depth = turned(
      cat,
      L,
      [out, out + 1, 10, 9.5]
        .map((z, i) =>
          i > 1
            ? mix(
                mix(
                  z,
                  0.36 * max(p.chestR, broad(cat, 1) * 0.85) + 6.5,
                  clamp01((cat.view.s - 0.4) / 0.4),
                ), // from in front her hind feet show either side of her front ones, not half behind them
                15.5,
                clamp01(p.haunch),
              )
            : z,
        ) // sitting, her feet are out by her thighs
        .map((z) => z * across),
      [mix(0.85, 0.5, clamp01(p.haunch)), mix(0.75, 0.55, clamp01(p.haunch)), 0.86, 0.95], // how thick each joint is across her, for how thick it is from the side. folded, a thigh lies flat along her
    );
  const [hip, , , end] = L.j,
    { skin, edge, turn, path, root, belly } = drawLimb(cat, k, L.j),
    lain = p.lie > 0.5 && fx > 5;
  const leg: Part = {
    path,
    color,
    root,
    depth,
    belly: lain ? undefined : belly,
    marks: () => {
      if (lain) {
        if (near)
          trousers(
            cat,
            c,
            new Skin(
              [
                [hip[0], hip[1] + 1],
                [hip[0], hip[1] - 1],
              ],
              [hip[2], hip[2]],
            ),
          );
        return;
      }
      if (!calico) {
        if (!sq && (cat.view.s < 0 || abs(cat.view.s) < 0.5)) {
          // from the side and from behind, her thigh carries the stripes of her back down
          if (cat.view.s > -0.3 && cat.view.s < 0.5) {
            skin.zone(
              c,
              -0.1,
              0.3,
              () => -1.3,
              () => -0.2,
              ink.back,
              0.07,
              10,
            );
            if (near) skin.patch(c, 0.1, 0.25, 0.09, 0.4, ink.warm);
          }
          for (const s of [0.06, 0.18])
            skin.stripe(c, s, -1.15, 0.7, near ? 4.6 : 3.6, ink.dark, 0.08);
        }
        for (const s of [0.34, 0.5, 0.66])
          skin.stripe(c, s, 1.15, -0.35, near ? 4 : 3.2, ink.dark, 0.05);
        skin.hairs(c, 9, near ? 3 : 4, ink.dark, { long: 6, alpha: 0.4 });
        return;
      }
      if (near && !sq)
        skin.brindle(c, 0.2, 0.1, 0.34, 0.8, [ink.warm, ink.deep, ink.warm], 6, 5); // the ginger trousers
      else if (near || sq) skin.brindle(c, 0.3, side * 0.3, 0.22, 0.4, [ink.warm, ink.deep], 9, 3);
      skin.hairs(c, 12, near ? 3 : 4, ink.hint, { to: [0.74, 0.9], long: 7 });
      skin.dip(c, 0.76, ink.white);
    },
    crease: () => {
      if (near && !sq && (p.over > 0.5 || p.tuck < 0.5) && p.arch < 24)
        thigh(cat, k, hip[0], hip[1], r * 0.76, 0);
      if (lain) {
        if (near)
          k.line(
            Array.from({ length: 14 }, (_, i): Pt => {
              const a = PI * (1.22 + (i / 13) * 0.82);
              return [hip[0] + sin(a) * hip[2], hip[1] - cos(a) * hip[2]];
            }),
            1.2,
            calico ? ink.seam : cat.look.lead,
            { passes: 1, wobble: 0.2 },
          );
        return;
      }
      if (
        ((near && !sq) || p.lie > 0.5) &&
        p.haunch < 0.5 &&
        hypot(end[0] - hip[0], end[1] - hip[1]) > 22
      )
        contour(cat, k, edge, turn, 5, 4);
    },
  };
  return [leg, paw(cat, k, L.x, L.y, L.a, L.long, L.wide, toe)];
}

/** A front leg: on the ground, lifted, hanging, or seen from the front. The elbow points back, and from the front it points out. */
export function drawArm(cat: Cat, k: Pencil, near: boolean): Part {
  const { pose: p, ink } = cat,
    c = k.c,
    calico = cat.coat === "calico",
    sq = p.square > 0.5,
    fat = cat.build.limb,
    lick = near ? clamp01(p.lick) : 0,
    side = (near ? -1 : 1) * (p.back > 0.5 && p.over < 0.5 ? -1 : 1),
    color = near || sq || abs(cat.view.s) > 0.6 ? ink.base : ink.far, // the far one is in shadow only while it is behind the near one
    toe = calico || near ? ink.white : ink.paw,
    loose = cat.loose[near ? 0 : 1];
  let [fx, fy] = near ? [p.fnX, p.fnY] : [p.ffX, p.ffY];
  if (lick > 0.01) {
    const [x, y] = cat.mouth;
    fx = mix(fx, x / max(0.3, cat.view.f) + (sq ? 0 : 1), lick);
    fy = mix(fy, y + 8.5, lick);
  } // the paw goes to the tongue, wherever that is
  const root: Pt = [p.chestX + (near ? -1.5 : 3.5), p.chestY + 2],
    lain = clamp01(p.lie),
    flat: Pt = [side * mix(7.2, 3.5, lain), p.chestY + 5 + lain * 5]; // on her side the shoulder is on her flank, not up by her ear
  const done = (j: Limb["j"], angle: number, long: number, wide = 3.8 + fat * 0.3): Limb => {
      const e = j[3];
      return {
        j,
        a: angle,
        x: e[0] + cos(angle) * 2.4,
        y: e[1] + sin(angle) * 2.4,
        long,
        wide,
      };
    },
    r = (i: number) => [7.6, 5 + fat, 3.9 + fat * 0.7, 3.7 + fat * 0.6][i];
  const stand = (): Limb => {
    const lift = min(1, max(0, -fy) / 7),
      back = max(0, min(1, (root[0] - fx - 4) / 16)),
      ahead = max(0, min(1, (fx - root[0] - 6) / 14));
    let angle = back * 0.6 * (1 - lift) + lift * (1.25 - ahead * 1.1);
    const t: Pt = [fx + 5.6, fy - 1.4],
      end: Pt = [t[0] - cos(angle) * 6, t[1] - 2.3 - sin(angle) * 6],
      wrist: Pt = [end[0] - 0.6 + back * 2 + lift * (1 - ahead) * 2.5 - ahead * 2, end[1] - 4.6],
      elbow = bend(root, wrist, 16, 16, -1);
    if (p.hipY < 8) elbow[1] = min(elbow[1], -5.6 - fat);
    angle = ankle(cat, near ? "fn" : "ff", elbow, wrist, angle, 1.2, 1.9);
    return done(
      [
        [...root, r(0)],
        [...elbow, r(1)],
        [...wrist, r(2)],
        [...end, r(3)],
      ],
      angle,
      5.8,
    );
  };
  const raise = (): Limb => {
    // the shoulder blade goes first. what her arm is too short for she does not reach
    const want = mix(p.wrist, -1.15, lick),
      x = fx - cos(want) * 5.5 - root[0],
      y = fy - sin(want) * 5.5 - root[1],
      d = hypot(x, y) || 1,
      go = min(7, max(0, d - 20) * 0.45) / d,
      far = min(1, (go * d + 33) / d),
      from: Pt = [root[0] + x * go, root[1] + y * go],
      wrist: Pt = [root[0] + x * far, root[1] + y * far],
      elbow = bend(from, wrist, 14, 14, -1);
    if (p.hipY < 8) elbow[1] = min(elbow[1], -5.6 - fat);
    const angle = ankle(
      cat,
      near ? "fn" : "ff",
      elbow,
      wrist,
      want + loose,
      1.7,
      mix(0.95, 1.6, lick),
    );
    return done(
      [
        [...from, r(0)],
        [...elbow, r(1)],
        [...wrist, r(2)],
        [wrist[0] + cos(angle) * 5.5, wrist[1] + sin(angle) * 5.5, r(3)],
      ],
      angle,
      5,
    );
  };
  const drop = (): Limb => {
    const from: Pt = [mix(root[0], flat[0], p.square), mix(root[1], flat[1], p.square)],
      end: Pt = [fx, fy - 3],
      wrist: Pt = [mix(from[0], fx, 0.9), fy - 8.5],
      elbow = bend(from, wrist, 13, 13, sq ? side * 0.7 : -1);
    return done(
      [
        [...from, r(0)],
        [...elbow, r(1)],
        [...wrist, r(2)],
        [...end, r(3)],
      ],
      atan2(end[1] - wrist[1], end[0] - wrist[0]),
      5,
    );
  };
  const plant = (): Limb => ({
    j: [
      [...flat, 6.4],
      [mix(flat[0], fx, 0.5) + side * 0.8, (flat[1] - 8 + fy) / 2, r(1)],
      [fx, fy - 8, r(2)],
      [fx, fy - 4.6, r(3)],
    ],
    a: PI / 2 - side * 0.16,
    x: fx,
    y: fy - 3.8,
    long: 4,
    wide: 5.5 + fat * 0.4,
  }); // toes turned out a little
  const reach = (): Limb => {
    // the paw hangs from the wrist, or reaches on from it
    const wrist: Pt = [fx, fy],
      d = hypot(fx - flat[0], fy - flat[1]),
      bone = max(11.5, d / 2 + 0.4 + p.bow * 6),
      elbow = bend(
        flat,
        wrist,
        bone,
        bone,
        side * (p.over > 0.5 || p.lie > 0.3 ? 1 : max(-1, min(1, (fy - flat[1] + 4) / 8))),
      );
    if (p.hipY < 8 && p.over < 0.5) elbow[1] = min(elbow[1], -5.6 - fat);
    const angle = lick
      ? mix(atan2(wrist[1] - elbow[1], wrist[0] - elbow[0]), -PI / 2 - side * 0.3, lick)
      : atan2(wrist[1] - elbow[1], wrist[0] - elbow[0]) + side * p.wrist + loose;
    return done(
      [
        [...flat, 6.4],
        [...elbow, r(1)],
        [...wrist, r(2)],
        [fx + cos(angle) * 4, fy + sin(angle) * 4, r(3)],
      ],
      angle,
      5,
    );
  };
  const L = meld(
      () =>
        meld(
          () => meld(stand, raise, max(lick, clamp01((-fy - 13) / 14))),
          drop,
          clamp01((fy - 2) / 5),
        ),
      () => meld(plant, reach, max(lick, clamp01(p.over), clamp01(p.lie), clamp01((-fy - 3) / 8))),
      p.square,
    ),
    up = fy < -12 || p.over > 0.5 || p.lie > 0.5;
  hinge(cat, near ? "fn" : "ff", L);
  shrink(L, ease(p.tuck * 2) * (1 - clamp01(p.over)));
  const depth = turned(
    cat,
    L,
    [1, 1.05, 0.8, 0.8]
      .map((z) => z * 0.45 * max(p.chestR, broad(cat, 1) * 0.85)) // from her shoulders, nearly straight down
      .map((z, i) => (i > 1 ? mix(z, 9.5, clamp01((-cat.view.s - 0.4) / 0.4)) : z)) // from behind her front feet are straight beyond her hind ones
      .map((z) => z * (near ? 1 : -1)),
    [0.5, 0.66, 0.86, 0.95],
  );
  const [top, , , end] = L.j,
    { skin, edge, turn, path, root: rest, belly } = drawLimb(cat, k, L.j);
  const leg: Part = {
    path,
    skin,
    color,
    depth,
    root: rest,
    belly,
    edge: [...edge.slice(6, turn), ...edge.slice(turn, edge.length - 6)],
    marks: () => {
      if (!calico) {
        for (const s of [0.38, 0.54, 0.7])
          skin.stripe(
            c,
            s,
            sq ? side * -1.15 : 1.15,
            sq ? side * 0.4 : -0.4,
            near ? 3.8 : 3.2,
            ink.dark,
            0.04,
          );
        skin.hairs(c, 9, near ? 5 : 7, ink.dark, { long: 6, alpha: 0.4 });
        return;
      }
      if ((near || sq) && abs(cat.view.s) < 0.6)
        skin.brindle(
          c,
          0.26,
          sq ? side * 0.3 : 0.2,
          0.2,
          0.36,
          [ink.deep, ink.warm],
          near ? 12 : 13,
          3,
        );
      skin.hairs(c, 12, near ? 5 : 7, ink.hint, { to: [0.8, 0.9], long: 7 });
      if (!up) skin.dip(c, 0.84, ink.white);
    },
    crease: () => {
      if ((near || sq) && hypot(end[0] - top[0], end[1] - top[1]) > (up ? 12 : 22))
        // (pointed straight at you there is no length of it to draw a line along)
        contour(cat, k, edge, turn, up ? 6 : 5, up ? 1 : 3, up ? 2 : 1.4);
    },
  };
  return join(leg, paw(cat, k, L.x, L.y, L.a, L.long, L.wide, toe));
}

/** A loaf from the outside: the curve of a thigh and two tucked paws. */
export function mittens(cat: Cat, k: Pencil, hip: Pt, chest: Pt) {
  const { pose: p, ink } = cat,
    r = p.hipR * 0.72,
    x = chest[0] + p.chestR,
    show = ease((p.tuck - 0.8) / 0.18),
    { f, s } = cat.view;
  if (abs(s) < 0.5)
    k.line(
      Array.from({ length: 8 }, (_, i): Pt => {
        const a = PI * (1.5 + (i / 7) * 0.62);
        return [(hip[0] + cos(a) * r) * f, -r * 0.8 + sin(a) * r];
      }),
      1.2,
      ink.seam,
      { passes: 1, wobble: 0.15 },
    );
  if (p.wrap < 0.5 && show > 0.1)
    for (const o of [-13.5, -4]) {
      const e = Array.from({ length: 13 }, (_, i): Pt => [
        (x + o - 1) * f + (o + 8.75) * s - cos((i / 12) * PI) * 5.4,
        4.6 * p.neat - 0.8 - sin((i / 12) * PI) * 5.6 * (1 - p.neat) * show,
      ]);
      k.c.fillStyle = cat.coat === "calico" || o > -5 ? ink.white : ink.paw;
      k.c.fill(poly(e));
      k.line(e, 1.15, cat.look.lead, { passes: 1, wobble: 0.15 });
    }
}
