/** Something with a front and a back: points in space, rings of skin along a line, and the triangles between them. */
export type V3 = [x: number, y: number, z: number];

const { hypot, cos, sin, PI, sqrt, max } = Math;

export const add = (a: V3, b: V3, k = 1): V3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
export const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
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
};

/** A place, the way out of her there, where that is on her coat, and line, shade and number. */
export const STRIDE = 11;

/** Triangles for one drawing of her. The same arrays are filled again every time. */
export class Clay {
  readonly data = new Float32Array(5200 * STRIDE);
  readonly index = new Uint16Array(30000);
  /** How many numbers and how many corners are in use. */
  n = 0;
  corners = 0;
  /** Bends all of her after she is built: a cat going round in a circle is not straight. */
  warp?: (p: V3) => V3;

  clear() {
    this.n = this.corners = 0;
    this.warp = undefined;
    return this;
  }

  /** A skin over rings. The first and the last ring close it. */
  tube(
    rings: Ring[],
    around: number,
    { patch, line = 1, shade = 1, id, floor = Infinity, from = 0, to = 1, puff = 0 }: Skinned,
  ) {
    const { data, index, warp } = this,
      first = this.n / STRIDE,
      rows = rings.length,
      wide = around + 1;
    let long = 0;
    const walked = rings.map((r, i) => (i ? (long += far(r.at, rings[i - 1].at)) : 0));
    const [px, py, pw, ph] = patch,
      pts: V3[] = [];
    for (let i = 0; i < rows; i++) {
      const { at, up, out, top, low, wide: w } = rings[i],
        s = from + (to - from) * (walked[i] / (long || 1));
      for (let j = 0; j < wide; j++) {
        const a = (j / around) * 2 * PI - PI,
          c = cos(a),
          q = sin(a),
          tuft = puff && c > -0.35 ? puff * ((i * 5 + j * 3) % 4 ? 0 : 1) * min1(top / 6) : 0,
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
        const o = (first + i * wide + j) * STRIDE;
        data[o] = p[0];
        data[o + 1] = p[1];
        data[o + 2] = p[2];
        data[o + 6] = px + pw * s;
        data[o + 7] = py + (ph * j) / around;
        data[o + 8] = line;
        data[o + 9] = shade;
        data[o + 10] = id;
      }
    }
    // the way out of her, from the neighbours of each place; at a closed end, straight on
    for (let i = 0; i < rows; i++) {
      const mid = rings[i].at,
        c = warp ? warp(mid) : mid,
        shut = i === 0 || i === rows - 1,
        end = shut ? unit(sub(mid, rings[i ? rows - 2 : 1].at)) : undefined;
      for (let j = 0; j < wide; j++) {
        const o = (first + i * wide + j) * STRIDE + 3;
        let n: V3;
        if (end) n = end;
        else {
          const u = sub(pts[(i + 1) * wide + j], pts[(i - 1) * wide + j]),
            v = sub(
              pts[i * wide + (j === around ? 1 : j + 1)],
              pts[i * wide + (j === 0 ? around - 1 : j - 1)],
            );
          n = cross(u, v);
          const l = hypot(...n);
          n = l > 1e-5 ? [n[0] / l, n[1] / l, n[2] / l] : unit(sub(pts[i * wide + j], c));
        }
        data[o] = n[0];
        data[o + 1] = n[1];
        data[o + 2] = n[2];
      }
    }
    let k = this.corners;
    for (let i = 0; i + 1 < rows; i++)
      for (let j = 0; j < around; j++) {
        const a = first + i * wide + j,
          b = a + 1,
          c = a + wide,
          d = c + 1;
        index[k++] = a;
        index[k++] = c;
        index[k++] = b;
        index[k++] = b;
        index[k++] = c;
        index[k++] = d;
      }
    this.corners = k;
    this.n = (first + rows * wide) * STRIDE;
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
}

const min1 = (v: number) => (v < 1 ? v : 1);
