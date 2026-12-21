/** Something with a front and a back: points in space, rings of skin along a line, and the triangles between them. */
export type V3 = [x: number, y: number, z: number];

const { hypot, cos, sin, PI, sqrt, max, min, abs } = Math;
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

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
  /** Fur standing on end: how far. */
  puff?: number;
  /** How worn it is along the part, from one end to the other: ink runs dry towards the end of a stroke. */
  dry?: [from: number, to: number];
};

/** A place, the way out of her there, where that is on her coat, and line, shade, number and dryness. */
export const STRIDE = 12;

/** A piece of her skin in the clay: rows of corners, one after another. */
/** `disc`: the rows are rings round the middle of the patch, not lines across it. */
export type Part = { patch: Patch; id: number; first: number; rows: number; wide: number; disc?: boolean };

const wobble = (n: number) => {
  const v = Math.sin(n * 127.1) * 43758.5453;
  return v - Math.floor(v);
};

/** Triangles for one drawing of her. The same arrays are filled again every time. */
export class Clay {
  readonly data = new Float32Array(16000 * STRIDE);
  readonly index = new Uint16Array(42000);
  /** How many numbers and how many corners are in use. */
  n = 0;
  corners = 0;
  parts: Part[] = [];
  /** Bends all of her after she is built: a cat going round in a circle is not straight. */
  warp?: (p: V3) => V3;

  clear() {
    this.n = this.corners = 0;
    this.parts = [];
    this.warp = undefined;
    return this;
  }

  /** The skin between rows of points. `out` points away from her at either end where the rows close, and `flip` turns it inside out. */
  private knit(
    pts: V3[],
    rows: number,
    wide: number,
    loop: boolean,
    ends: [V3 | undefined, V3 | undefined],
    middle: (i: number) => V3,
    uv: (i: number, j: number) => readonly [number, number],
    { patch, line = 1, shade = 1, id, dry = [0, 0] }: Skinned,
    flip = false,
  ) {
    const { data, index } = this,
      first = this.n / STRIDE;
    for (let i = 0; i < rows; i++) {
      const end = i === 0 ? ends[0] : i === rows - 1 ? ends[1] : undefined;
      for (let j = 0; j < wide; j++) {
        const o = (first + i * wide + j) * STRIDE,
          p = pts[i * wide + j],
          [u, v] = uv(i, j);
        let n: V3;
        if (end) n = end;
        else {
          const a = sub(pts[min(rows - 1, i + 1) * wide + j], pts[max(0, i - 1) * wide + j]),
            b = sub(
              pts[i * wide + (j === wide - 1 ? (loop ? 1 : j) : j + 1)],
              pts[i * wide + (j === 0 ? (loop ? wide - 2 : 0) : j - 1)],
            );
          n = cross(a, b);
          const l = hypot(...n) * (flip ? -1 : 1);
          n = abs(l) > 1e-5 ? [n[0] / l, n[1] / l, n[2] / l] : unit(sub(p, middle(i)));
        }
        data[o] = p[0];
        data[o + 1] = p[1];
        data[o + 2] = p[2];
        data[o + 3] = n[0];
        data[o + 4] = n[1];
        data[o + 5] = n[2];
        data[o + 6] = u;
        data[o + 7] = v;
        data[o + 8] = line;
        data[o + 9] = shade;
        data[o + 10] = id;
        data[o + 11] = dry[0] + (dry[1] - dry[0]) * (i / (rows - 1));
      }
    }
    let k = this.corners;
    for (let i = 0; i + 1 < rows; i++)
      for (let j = 0; j + 1 < wide; j++) {
        const a = first + i * wide + j,
          b = a + (flip ? wide : 1),
          c = a + (flip ? 1 : wide),
          d = a + wide + 1;
        index[k++] = a;
        index[k++] = c;
        index[k++] = b;
        index[k++] = b;
        index[k++] = c;
        index[k++] = d;
      }
    this.corners = k;
    this.n = (first + rows * wide) * STRIDE;
    this.parts.push({ patch, id, first, rows, wide });
  }

  /** A skin over rings. The first and the last ring close it. */
  tube(rings: Ring[], around: number, skin: Skinned) {
    const { patch, floor = Infinity, from = 0, to = 1, puff = 0 } = skin,
      { warp } = this,
      rows = rings.length,
      wide = around + 1;
    let long = 0;
    const walked = rings.map((r, i) => (i ? (long += far(r.at, rings[i - 1].at)) : 0));
    const [px, py, pw, ph] = patch,
      pts: V3[] = [];
    for (let i = 0; i < rows; i++) {
      const { at, up, out, top, low, wide: w } = rings[i];
      for (let j = 0; j < wide; j++) {
        const a = (j / around) * 2 * PI - PI,
          c = cos(a),
          q = sin(a),
          tuft = puff && c > -0.35 ? puff * ((i * 5 + j * 3) % 4 ? 0 : 1) * min(1, top / 6) : 0,
          u = c * ((c > 0 ? top : low) + tuft),
          v = q * (w + tuft);
        let p: V3 = [
          at[0] + up[0] * u + out[0] * v,
          at[1] + up[1] * u + out[1] * v,
          at[2] + up[2] * u + out[2] * v,
        ];
        if (p[1] > floor) p[1] = floor;
        if (warp) p = warp(p);
        pts.push(p);
      }
    }
    const last = rows - 1;
    this.knit(
      pts,
      rows,
      wide,
      true,
      [unit(sub(rings[0].at, rings[1].at)), unit(sub(rings[last].at, rings[last - 1].at))],
      (i) => rings[i].at,
      (i, j) => [px + pw * (from + (to - from) * (walked[i] / (long || 1))), py + (ph * j) / around],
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
    const pts: V3[] = [];
    for (let i = 0; i < rows; i++) for (let j = 0; j < wide; j++) pts.push(at(i, j));
    // whichever way round it was given, it faces outwards
    const i = rows >> 1,
      j = wide >> 1;
    let way = 0;
    for (const q of [0, wide >> 2, j, wide - 2])
      way += dot(
        cross(
          sub(pts[(i + 1) * wide + q], pts[(i - 1) * wide + q]),
          sub(pts[i * wide + q + 1], pts[i * wide + max(0, q - 1)]),
        ),
        loop ? sub(pts[i * wide + q], add(pts[0], out, -20)) : out,
      );
    const c = pts[0];
    this.knit(pts, rows, wide, loop, [pole, undefined], () => add(c, out, -20), uv, skin, way < 0);
    this.parts[this.parts.length - 1].disc = loop;
  }

  /**
   * Hair that sticks out of the skin of a part, one little triangle each, always in the same
   * places. `way` is 1 if it lies towards the last row, -1 if towards the first.
   */
  hair(
    part: Part,
    way: number,
    [long, wide, lift]: V3,
    every = 1,
    keep: (i: number, j: number) => number = () => 1,
  ) {
    const { data, index } = this,
      { first, rows, wide: across } = part,
      get = (i: number, j: number, o: number): V3 => {
        const q = (first + i * across + j) * STRIDE + o;
        return [data[q], data[q + 1], data[q + 2]];
      };
    let n = this.n / STRIDE,
      k = this.corners;
    for (let i = 1; i < rows - 1; i++)
      for (let j = 0; j + 1 < across; j++)
        for (let e = 0; e < every; e++) {
          const seed = i * 57.3 + j * 13.7 + e * 5.1,
            big = keep(i, j) * (0.6 + 0.8 * wobble(seed));
          if (big < 0.05) continue;
          const v = wobble(seed + 1),
            p = blend(get(i, j, 0), get(i, j + 1, 0), v),
            m = get(i, j, 3),
            to = i + way,
            d = unit(sub(blend(get(to, j, 0), get(to, j + 1, 0), v), p)),
            s = cross(d, m),
            lean = (wobble(seed + 2) - 0.5) * 0.7,
            tip = add(add(add(p, d, long * big), m, long * big * lift), s, long * lean),
            q = (first + i * across + j) * STRIDE;
          if (n + 3 > 16000 || k + 3 > 42000) return;
          for (const [at, dark] of [
            [add(p, s, wide * 0.5), 1],
            [add(p, s, -wide * 0.5), 1],
            [tip, 0.94 + 0.2 * wobble(seed + 3)],
          ] as [V3, number][]) {
            const o = n * STRIDE;
            data.set(at, o);
            data.set(m, o + 3);
            data[o + 6] = data[q + 6];
            data[o + 7] = mix(data[q + 7], data[q + STRIDE + 7], v);
            data[o + 8] = 0;
            data[o + 9] = data[q + 9] * dark;
            data[o + 10] = data[q + 10];
            data[o + 11] = data[q + 11];
            index[k++] = n++;
          }
        }
    this.n = n * STRIDE;
    this.corners = k;
  }
}
