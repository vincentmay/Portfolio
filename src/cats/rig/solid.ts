/** Something with a front and a back: points in space, rings of skin along a line, and the triangles between them. */
export type V3 = [x: number, y: number, z: number];

const { hypot, cos, sin, PI, sqrt, max, min, abs } = Math;

export const add = (a: V3, b: V3, k = 1): V3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
export const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const mul = (a: V3, k: number): V3 => [a[0] * k, a[1] * k, a[2] * k];
export const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a: V3, b: V3): V3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
export const far = (a: V3, b: V3) => hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
export const unit = (a: V3): V3 => {
  const l = hypot(...a) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};
export const blend = (a: V3, b: V3, t: number): V3 => [
  a[0] + (b[0] - a[0]) * t,
  a[1] + (b[1] - a[1]) * t,
  a[2] + (b[2] - a[2]) * t,
];
/** What is left of `a` once everything along `n` is taken out of it, at full length. */
export const square = (a: V3, n: V3): V3 => unit(add(a, n, -dot(a, n)));

/**
 * One ring round a line: where its middle is, which way is up out of it and which way is her
 * right, and how far the skin is from the middle upwards, downwards and to either side.
 */
export type Ring = { at: V3; up: V3; out: V3; top: number; low: number; wide: number };

/** Where a part's fur is painted, in the units of the coat: left, top, width and height. */
export type Patch = readonly [x: number, y: number, w: number, h: number];

export type Skinned = {
  patch: Patch;
  /** How thick its pencil line is, 1 is normal. How dark it is, 1 is not at all. Its own number, so its line has its own wobble. */
  line?: number;
  shade?: number;
  id: number;
  /** Nothing of it goes below this. */
  floor?: number;
  /** How far the ends of the coat are from the ends of the part, 0 to 1 along it. */
  from?: number;
  to?: number;
  /** How far it has grown out of her, along the part and round it, both 0 to 1: at -1 its fur is lost in hers, at 0 it is all its own, and at 1 it has an edge. */
  grows?: (along: number, round: number) => number;
};

/** A place, the way out of her there, where that is on her coat, line, shade, number, how much of the line inside her there is, and how the hand shakes there. */
export const STRIDE = 13;

/** A piece of her skin in the clay: rows of corners, one after another. */
/** `disc`: the rows are rings round the middle of the patch, not lines across it. */
export type Part = { patch: Patch; id: number; first: number; rows: number; wide: number; disc?: boolean };

/** Sine and cosine of every step round a ring of so many. */
const steps = new Map<number, Float64Array>();
const round = (around: number) => {
  let t = steps.get(around);
  if (!t) {
    t = new Float64Array((around + 1) * 2);
    for (let j = 0; j <= around; j++) {
      const a = (j / around) * 2 * PI - PI;
      t[j * 2] = cos(a);
      t[j * 2 + 1] = sin(a);
    }
    steps.set(around, t);
  }
  return t;
};

/**
 * Triangles for one drawing of her. The same arrays are filled again every time, and nothing is
 * made anew on the way: this runs for every corner of her, in every picture.
 */
export class Clay {
  readonly data = new Float32Array(16000 * STRIDE);
  readonly index = new Uint16Array(42000);
  /** How many numbers and how many corners are in use. */
  n = 0;
  corners = 0;
  parts: Part[] = [];
  /** Bends all of her after she is built: a cat going round in a circle is not straight. */
  warp?: (p: V3) => V3;
  /** Goes up whenever something is added, so that nothing is sent anywhere twice. */
  stamp = 0;
  /** The box around all of her: least and most x, y and z. */
  readonly box = new Float64Array(6);
  /** One part while it is made: its places, where they are on her coat, and how the hand shakes there. */
  private at = new Float64Array(3000);
  private on = new Float64Array(3000);

  clear() {
    this.n = this.corners = 0;
    this.parts = [];
    this.warp = undefined;
    this.box.fill(-1e9);
    this.box.fill(1e9, 0, 3);
    this.stamp++;
    return this;
  }

  private room(points: number) {
    if (this.at.length >= points * 3) return;
    this.at = new Float64Array(points * 3);
    this.on = new Float64Array(points * 3);
  }

  /** The skin between rows of points. `starts` and `stops` point away from her at either end where the rows close, and `flip` turns it inside out. */
  private knit(
    rows: number,
    wide: number,
    loop: boolean,
    starts: V3 | undefined,
    stops: V3 | undefined,
    { patch, line = 1, shade = 1, id, grows }: Skinned,
    flip = false,
  ) {
    const { data, index, at, on, box } = this,
      first = this.n / STRIDE;
    let o = this.n;
    for (let i = 0; i < rows; i++) {
      const end = i === 0 ? starts : i === rows - 1 ? stops : undefined,
        above = max(0, i - 1) * wide,
        below = min(rows - 1, i + 1) * wide;
      for (let j = 0; j < wide; j++) {
        const q = (i * wide + j) * 3,
          x = at[q],
          y = at[q + 1],
          z = at[q + 2];
        let nx: number, ny: number, nz: number;
        if (end) [nx, ny, nz] = end;
        else {
          const u = (below + j) * 3,
            v = (above + j) * 3,
            r = (i * wide + (j === wide - 1 ? (loop ? 1 : j) : j + 1)) * 3,
            l = (i * wide + (j === 0 ? (loop ? wide - 2 : 0) : j - 1)) * 3,
            ax = at[u] - at[v],
            ay = at[u + 1] - at[v + 1],
            az = at[u + 2] - at[v + 2],
            bx = at[r] - at[l],
            by = at[r + 1] - at[l + 1],
            bz = at[r + 2] - at[l + 2];
          nx = ay * bz - az * by;
          ny = az * bx - ax * bz;
          nz = ax * by - ay * bx;
          let k = sqrt(nx * nx + ny * ny + nz * nz) * (flip ? -1 : 1);
          if (abs(k) < 1e-5) {
            // a ring without a size: away from the middle of the row
            const m = (i * wide + ((j + (wide >> 1)) % wide)) * 3;
            nx = x - at[m];
            ny = y - at[m + 1];
            nz = z - at[m + 2];
            k = sqrt(nx * nx + ny * ny + nz * nz) || 1;
          }
          nx /= k;
          ny /= k;
          nz /= k;
        }
        data[o] = x;
        data[o + 1] = y;
        data[o + 2] = z;
        data[o + 3] = nx;
        data[o + 4] = ny;
        data[o + 5] = nz;
        data[o + 6] = on[q];
        data[o + 7] = on[q + 1];
        data[o + 8] = line;
        data[o + 9] = shade;
        data[o + 10] = id;
        data[o + 11] = grows ? grows(i / (rows - 1), j / (wide - 1)) : 1;
        data[o + 12] = on[q + 2];
        o += STRIDE;
        if (x < box[0]) box[0] = x;
        if (y < box[1]) box[1] = y;
        if (z < box[2]) box[2] = z;
        if (x > box[3]) box[3] = x;
        if (y > box[4]) box[4] = y;
        if (z > box[5]) box[5] = z;
      }
    }
    let k = this.corners;
    for (let i = 0; i + 1 < rows; i++)
      for (let j = 0; j + 1 < wide; j++) {
        const a = first + i * wide + j,
          b = a + (flip ? wide : 1),
          c = a + (flip ? 1 : wide);
        index[k++] = a;
        index[k++] = c;
        index[k++] = b;
        index[k++] = b;
        index[k++] = c;
        index[k++] = a + wide + 1;
      }
    this.corners = k;
    this.n = o;
    this.stamp++;
    this.parts.push({ patch, id, first, rows, wide });
  }

  /** A skin over rings. The first and the last ring close it. */
  tube(rings: Ring[], around: number, skin: Skinned) {
    const { patch, floor = Infinity, from = 0, to = 1 } = skin,
      { warp } = this,
      rows = rings.length,
      wide = around + 1,
      turn = round(around),
      [px, py, pw, ph] = patch;
    this.room(rows * wide);
    const { at: pts, on } = this;
    let long = 0;
    for (let i = 1; i < rows; i++) long += far(rings[i].at, rings[i - 1].at);
    let walked = 0,
      o = 0;
    for (let i = 0; i < rows; i++) {
      const { at, up, out, top, low, wide: w } = rings[i];
      if (i) walked += far(at, rings[i - 1].at);
      const u = px + pw * (from + (to - from) * (walked / (long || 1)));
      for (let j = 0; j < wide; j++) {
        const c = turn[j * 2],
          s = turn[j * 2 + 1],
          a = c * (c > 0 ? top : low),
          b = s * w;
        let x = at[0] + up[0] * a + out[0] * b,
          y = min(floor, at[1] + up[1] * a + out[1] * b),
          z = at[2] + up[2] * a + out[2] * b;
        if (warp) [x, y, z] = warp([x, y, z]);
        pts[o] = x;
        pts[o + 1] = y;
        pts[o + 2] = z;
        on[o] = u;
        on[o + 1] = py + (ph * j) / around;
        // where the skin meets itself both sides shake the same way, or there is a crack
        on[o + 2] = py + ph * (0.5 - 0.34 * s + 0.16 * (2 * c * c - 1));
        o += 3;
      }
    }
    const last = rows - 1;
    this.knit(
      rows,
      wide,
      true,
      unit(sub(rings[0].at, rings[1].at)),
      unit(sub(rings[last].at, rings[last - 1].at)),
      skin,
    );
  }

  /** Something round, longer one way than the others: a thigh, a shoulder, a paw. `up` is `along` × `out`. */
  ball(
    at: V3,
    along: V3,
    up: V3,
    out: V3,
    [long, tall, wide]: V3,
    rows: number,
    around: number,
    skin: Skinned,
    low = tall,
  ) {
    this.tube(
      Array.from({ length: rows }, (_, i): Ring => {
        const a = (i / (rows - 1)) * PI - PI / 2,
          k = max(0.001, sqrt(max(0, 1 - sin(a) ** 2)));
        return { at: add(at, along, sin(a) * long), up, out, top: tall * k, low: low * k, wide: wide * k };
      }),
      around,
      skin,
    );
  }

  /** Any other surface: a grid of places, and where each is on her coat. `out` is roughly which way is out. */
  sheet(
    rows: number,
    wide: number,
    at: (i: number, j: number) => V3,
    uv: (i: number, j: number) => readonly [number, number],
    out: V3,
    skin: Skinned,
    { loop = false, pole }: { loop?: boolean; pole?: V3 } = {},
  ) {
    this.room(rows * wide);
    const { at: pts, on } = this;
    let o = 0;
    for (let i = 0; i < rows; i++)
      for (let j = 0; j < wide; j++) {
        const p = at(i, j),
          q = uv(i, j);
        pts[o] = p[0];
        pts[o + 1] = p[1];
        pts[o + 2] = p[2];
        on[o] = q[0];
        on[o + 1] = on[o + 2] = q[1];
        o += 3;
      }
    // whichever way round it was given, it faces outwards
    const i = rows >> 1,
      p = (i: number, j: number): V3 => {
        const o = (i * wide + j) * 3;
        return [pts[o], pts[o + 1], pts[o + 2]];
      },
      inside = add(p(0, 0), out, -20);
    let way = 0;
    for (const q of [0, wide >> 2, wide >> 1, wide - 2])
      way += dot(
        cross(sub(p(i + 1, q), p(i - 1, q)), sub(p(i, q + 1), p(i, max(0, q - 1)))),
        loop ? sub(p(i, q), inside) : out,
      );
    this.knit(rows, wide, loop, pole, undefined, skin, way < 0);
    this.parts[this.parts.length - 1].disc = loop;
  }
}
