/**
 * A soft shape with coordinates painted on it: `s` runs along it from 0 to 1, `v` goes
 * across from -1 to 1. Markings are placed in those coordinates, so when a spine bends
 * or a knee folds the fur goes with it, and nothing can end up outside.
 */
import { poly, type Pt } from "./pencil";
import { seeded } from "../../lib/random";

const { sin, cos, PI, hypot, max, min, floor, sqrt, abs, atan2 } = Math;
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

export class Skin {
  protected readonly length: number;
  protected readonly lead: number;
  protected readonly total: number;
  /** Which way the line runs at each of its points. Markings ask for it thousands of times per drawing. */
  protected readonly dx: Float64Array;
  protected readonly dy: Float64Array;
  /** `round` counts both round ends as part of the length. Limbs start inside a body and do not need that. */
  constructor(
    readonly line: Pt[],
    readonly radii: number[],
    readonly round = true,
  ) {
    let length = 0;
    for (let i = 1; i < line.length; i++)
      length += hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]);
    this.length = max(1, length);
    this.lead = round ? radii[0] : 0;
    this.total = this.length + this.lead + (round ? radii[radii.length - 1] : 0);
    const n = line.length;
    this.dx = new Float64Array(n);
    this.dy = new Float64Array(n);
    for (let i = 0; i < n; i++) {
      const a = line[max(0, i - 1)],
        b = line[min(n - 1, i + 1)],
        l = hypot(b[0] - a[0], b[1] - a[1]) || 1;
      this.dx[i] = (b[0] - a[0]) / l;
      this.dy[i] = (b[1] - a[1]) / l;
    }
  }

  /** Whether that place on her faces you. */
  seen(_s: number, _v: number) {
    return true;
  }

  /** From coordinates on the fur to the place where that hair is right now. */
  at(s: number, v: number): Pt {
    const { line, radii, length } = this,
      last = line.length - 1,
      walked = s * this.total - this.lead;
    const inside = max(0, min(1, walked / length)) * last,
      i = min(last - 1, floor(inside)),
      f = inside - i;
    const dx = mix(this.dx[i], this.dx[i + 1], f),
      dy = mix(this.dy[i], this.dy[i + 1], f),
      l = hypot(dx, dy) || 1,
      tx = dx / l,
      ty = dy / l;
    const r = mix(radii[i], radii[i + 1], f),
      over = walked < 0 ? walked : max(0, walked - length),
      narrow = sqrt(max(0.04, 1 - (over / r) ** 2));
    const x = mix(line[i][0], line[i + 1][0], f) + tx * over,
      y = mix(line[i][1], line[i + 1][1], f) + ty * over;
    return [x - ty * v * r * narrow, y + tx * v * r * narrow];
  }

  private fill(c: CanvasRenderingContext2D, pts: Pt[], color: string) {
    c.fillStyle = color;
    c.fill(poly(pts));
  }

  /** A brushed lick of fur between two places, pointed at both ends. `width` is in units of `v`. */
  streak(c: CanvasRenderingContext2D, from: Pt, to: Pt, width: number, color: string, bow = 0.06) {
    const pts: Pt[] = new Array(22);
    for (let i = 0; i <= 10; i++) {
      const t = i / 10,
        s = mix(from[0], to[0], t),
        v = mix(from[1], to[1], t) + bow * sin(t * PI),
        w = width * 0.5 * sin(PI * min(1, 0.1 + t * 0.9)) ** 0.8;
      pts[i] = this.at(s, v - w);
      pts[21 - i] = this.at(s, v + w);
    }
    this.fill(c, pts, color);
  }

  /** Brindle: a patch that is made of strands in several colours, with the dark fur showing between them. */
  brindle(
    c: CanvasRenderingContext2D,
    s: number,
    v: number,
    rs: number,
    rv: number,
    colors: string[],
    seed: number,
    n = 9,
  ) {
    const r = seeded(seed);
    for (let i = 0; i < n; i++) {
      const row = (i + 0.5) / n,
        wide = sqrt(max(0.1, 1 - (row * 2 - 1) ** 2)),
        a = s + rs * wide * (0.45 + r() * 0.6),
        b = s - rs * wide * (0.45 + r() * 0.6),
        y = v + (row * 2 - 1) * rv;
      this.streak(
        c,
        [a, y - 0.08],
        [b, y + 0.1 + r() * 0.08],
        ((rv * 2.5) / n) * (0.75 + r() * 0.6),
        colors[i % colors.length],
        0.03,
      );
    }
  }

  /** Single hairs, drawn with a sharp pencil. They lie from head to tail and always in the same places. */
  hairs(
    c: CanvasRenderingContext2D,
    n: number,
    seed: number,
    color: string,
    {
      from = [0.04, -0.95],
      to = [0.98, 0.95],
      long = 8,
      width = 0.8,
      alpha = 0.6,
    }: { from?: Pt; to?: Pt; long?: number; width?: number; alpha?: number } = {},
  ) {
    const r = seeded(seed),
      l = long / this.total;
    c.beginPath();
    for (let i = 0; i < n; i++) {
      const s = mix(from[0], to[0], (i + r()) / n),
        v = mix(from[1], to[1], r()),
        q = l * (0.6 + r() * 0.8),
        drop = (r() - 0.35) * 0.2;
      if (!this.seen(s, v) || !this.seen(s - q, v + drop)) continue;
      c.moveTo(...this.at(s, v));
      c.quadraticCurveTo(...this.at(s - q * 0.5, v + drop * 0.2), ...this.at(s - q, v + drop));
    }
    c.strokeStyle = color;
    c.lineWidth = width;
    c.globalAlpha = alpha;
    c.stroke();
    c.globalAlpha = 1;
  }

  /** A stripe across, `width` in pixels, running out to a point. */
  stripe(
    c: CanvasRenderingContext2D,
    s: number,
    from: number,
    to: number,
    width: number,
    color: string,
    lean = 0,
  ) {
    const pts: Pt[] = new Array(18);
    for (let i = 0; i <= 8; i++) {
      const t = i / 8,
        v = mix(from, to, t),
        at = s + lean * t,
        w = (width / this.total) * 0.5 * (1 - t ** 2.2);
      pts[i] = this.at(at - w, v);
      pts[17 - i] = this.at(at + w, v);
    }
    this.fill(c, pts, color);
  }

  /** A ring all the way round. */
  ring(c: CanvasRenderingContext2D, s: number, width: number, color: string, bend = 0.4) {
    const pts: Pt[] = new Array(18),
      w = width / this.total / 2;
    for (let i = 0; i <= 8; i++) {
      const v = -1.15 + (i / 8) * 2.3,
        at = s + ((1 - v * v) * bend * width) / this.total;
      pts[i] = this.at(at - w, v);
      pts[17 - i] = this.at(at + w, v);
    }
    this.fill(c, pts, color);
  }

  /** A patch with a furry edge. Always the same edge, or the markings would crawl. */
  patch(
    c: CanvasRenderingContext2D,
    s: number,
    v: number,
    rs: number,
    rv: number,
    color: string,
    jag = 0.1,
  ) {
    this.fill(
      c,
      Array.from({ length: 26 }, (_, i): Pt => {
        const a = (i / 26) * PI * 2,
          j = 1 + (i % 2 ? jag : -jag * 0.5) + sin(i * 2.7 + s * 9) * 0.05;
        return this.at(s + cos(a) * rs * j, v + sin(a) * rv * j);
      }),
      color,
    );
  }

  /** Everything between two furry edges, each given as a function of `s`. */
  zone(
    c: CanvasRenderingContext2D,
    from: number,
    to: number,
    low: (t: number) => number,
    high: (t: number) => number,
    color: string,
    jag = 0.08,
    n = 18,
  ) {
    const pts: Pt[] = new Array(2 * n + 2);
    for (let i = 0; i <= n; i++) {
      const t = i / n,
        s = mix(from, to, t),
        j = i % 2 ? jag : -jag,
        x = low(t),
        y = high(t);
      pts[i] = this.at(s, abs(x) > 1 ? x : x + j);
      pts[2 * n + 1 - i] = this.at(s, abs(y) > 1 ? y : y - j);
    }
    this.fill(c, pts, color);
  }

  /** The last part of it in another colour: socks and tail tips. */
  dip(c: CanvasRenderingContext2D, from: number, color: string, jag = 0.035) {
    const pts: Pt[] = Array.from({ length: 9 }, (_, i): Pt =>
      this.at(from + (i % 2 ? jag : -jag), -1.15 + (i / 8) * 2.3),
    );
    for (let i = 0; i <= 10; i++) pts.push(this.at(mix(from, 1.12, i / 10), 1.3));
    for (let i = 10; i >= 0; i--) pts.push(this.at(mix(from, 1.12, i / 10), -1.3));
    this.fill(c, pts, color);
  }
}

/**
 * Her coat on her body while she is turned. Her body is round, so the fur is too: every place on
 * it is somewhere along her spine, and somewhere round her, and it turns with her. What is on the
 * side of her that faces away from you is not there to see: it ends where her outline is.
 * `wide` is how far she reaches out to either side at each point of the line. `flank` is her side,
 * from her back over the side facing you to her belly, the way it always was from the side.
 * `over` is over the top of her, from one side over her spine to the other, with her rump and her
 * chest at both ends.
 */
export class Round extends Skin {
  constructor(
    line: Pt[],
    radii: number[],
    round: boolean,
    readonly wide: number[],
    readonly f: number,
    readonly s: number,
    readonly how: "flank" | "over",
  ) {
    super(line, radii, round);
  }

  override at(s: number, v: number): Pt {
    return this.place(s, v)[0];
  }

  override seen(s: number, v: number) {
    return this.place(s, v)[1];
  }

  private place(s: number, v: number): [Pt, boolean] {
    const { line, radii, length, wide } = this,
      last = line.length - 1,
      walked = s * this.total - this.lead;
    const inside = max(0, min(1, walked / length)) * last,
      i = min(last - 1, floor(inside)),
      f = inside - i;
    const dx = mix(this.dx[i], this.dx[i + 1], f),
      dy = mix(this.dy[i], this.dy[i + 1], f),
      l = hypot(dx, dy) || 1,
      tx = dx / l,
      ty = dy / l;
    const r = mix(radii[i], radii[i + 1], f),
      w = mix(wide[i], wide[i + 1], f),
      over = walked < 0 ? walked : max(0, walked - length),
      m = max(-1, min(1, over / r)),
      narrow = sqrt(max(0.04, 1 - m * m));
    const x = mix(line[i][0], line[i + 1][0], f) + tx * over,
      y = mix(line[i][1], line[i + 1][1], f) + ty * over;
    // round her: up (to her back) and out (to the side facing you, when she is side on)
    let a =
      this.how === "flank" ? -Math.asin(max(-1, min(1, v))) : (PI / 2) * (1 + v);
    // which of that faces you: towards you is (s, 0, f), her surface faces along her spine at both round ends
    const A = sqrt(1 - m * m) * ty * this.s,
      B = sqrt(1 - m * m) * this.f,
      C = m * tx * this.s,
      R = hypot(A, B);
    let seen = true;
    if (R > 1e-6) {
      const d = atan2(A, B),
        q = -C / R;
      if (q > -1) {
        const most = q >= 1 ? 0 : Math.acos(q),
          o = atan2(sin(a - d), cos(a - d));
        seen = abs(o) <= most;
        if (o > most) a = d + most;
        else if (o < -most) a = d - most;
      }
    }
    const lift = this.how === "flank" && abs(v) > 1 ? -v : sin(a), // past her back or her belly, as far as you like
      out = cos(a),
      px = x + ty * lift * r * narrow,
      py = y - tx * lift * r * narrow,
      pz = out * w * narrow;
    return [[px * this.f - pz * this.s, py], seen];
  }
}

/** The outline of a limb round a centre line: both sides and a round end. */
export function around(line: Pt[], radii: number[]) {
  const out: Pt[] = [],
    back: Pt[] = [],
    n = line.length - 1;
  let a = 0;
  line.forEach((p, i) => {
    const q = line[max(0, i - 1)],
      r = line[min(n, i + 1)];
    a = atan2(r[1] - q[1], r[0] - q[0]);
    out.push([p[0] + sin(a) * radii[i], p[1] - cos(a) * radii[i]]);
    back.unshift([p[0] - sin(a) * radii[i], p[1] + cos(a) * radii[i]]);
  });
  for (let i = 1; i < 7; i++) {
    const t = a - PI / 2 + (i / 7) * PI;
    out.push([line[n][0] + cos(t) * radii[n], line[n][1] + sin(t) * radii[n]]);
  }
  return { out, back };
}
