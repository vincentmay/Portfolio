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
  protected lead: number;
  protected total: number;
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

  /** A piece of it, from one point of its line to another, in the same coordinates: what is painted on it stays where it was. Only for skins without round ends. */
  piece(from: number, to: number) {
    const q = new Skin(this.line.slice(from, to + 1), this.radii.slice(from, to + 1), false);
    let before = 0;
    for (let i = 1; i <= from; i++)
      before += hypot(this.line[i][0] - this.line[i - 1][0], this.line[i][1] - this.line[i - 1][1]);
    q.total = this.total;
    q.lead = before;
    return q;
  }

  /** Whether that place on her faces you. */
  seen(_s: number, _v: number) {
    return true;
  }

  /** Whether that place is on one of her round ends while you look along her: hairs there would be a star. */
  protected capped(_s: number) {
    return false;
  }

  /** Whether a hair from a to b, `q` long along her, is seen end on: then it is a dot, not a hair. */
  protected end(_a: Pt, _b: Pt, _q: number) {
    return false;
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

  /**
   * A shape given in coordinates on the fur. It goes all the way round, and the i-th point from
   * the start and the i-th from the end lie across it from each other.
   */
  protected fill(c: CanvasRenderingContext2D, pts: Pt[], color: string) {
    c.fillStyle = color;
    c.fill(poly(pts.map(([s, v]) => this.at(s, v))));
  }

  /** A brushed lick of fur between two places, pointed at both ends. `width` is in units of `v`. */
  streak(c: CanvasRenderingContext2D, from: Pt, to: Pt, width: number, color: string, bow = 0.06) {
    const pts: Pt[] = new Array(22);
    for (let i = 0; i <= 10; i++) {
      const t = i / 10,
        s = mix(from[0], to[0], t),
        v = mix(from[1], to[1], t) + bow * sin(t * PI),
        w = width * 0.5 * sin(PI * min(1, 0.1 + t * 0.9)) ** 0.8;
      pts[i] = [s, v - w];
      pts[21 - i] = [s, v + w];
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
    }: {
      from?: Pt;
      to?: Pt;
      long?: number;
      width?: number;
      alpha?: number;
    } = {},
  ) {
    const r = seeded(seed),
      l = long / this.total;
    c.beginPath();
    for (let i = 0; i < n; i++) {
      const s = mix(from[0], to[0], (i + r()) / n),
        v = mix(from[1], to[1], r()),
        q = l * (0.6 + r() * 0.8),
        drop = (r() - 0.35) * 0.2;
      if (!this.seen(s, v) || !this.seen(s - q, v + drop) || this.capped(s)) continue;
      const a = this.at(s, v),
        b = this.at(s - q, v + drop);
      if (this.end(a, b, q)) continue;
      c.moveTo(...a);
      c.quadraticCurveTo(...this.at(s - q * 0.5, v + drop * 0.2), ...b);
    }
    c.strokeStyle = color;
    c.lineWidth = width;
    c.globalAlpha = alpha;
    c.stroke();
    c.globalAlpha = 1;
  }

  /** A stripe across, `width` in pixels, running out to a point. `bend` curves it back as it goes. */
  stripe(
    c: CanvasRenderingContext2D,
    s: number,
    from: number,
    to: number,
    width: number,
    color: string,
    lean = 0,
    bend = 0,
  ) {
    const pts: Pt[] = new Array(18);
    for (let i = 0; i <= 8; i++) {
      const t = i / 8,
        v = mix(from, to, t),
        at = s + lean * t + bend * t * t,
        w = (width / this.total) * 0.5 * (1 - t ** 2.2);
      pts[i] = [at - w, v];
      pts[17 - i] = [at + w, v];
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
      pts[i] = [at - w, v];
      pts[17 - i] = [at + w, v];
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
        return [s + cos(a) * rs * j, v + sin(a) * rv * j];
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
      pts[i] = [s, abs(x) > 1 ? x : x + j];
      pts[2 * n + 1 - i] = [s, abs(y) > 1 ? y : y - j];
    }
    this.fill(c, pts, color);
  }

  /** The last part of it in another colour: socks and tail tips. */
  dip(c: CanvasRenderingContext2D, from: number, color: string, jag = 0.035) {
    const pts: Pt[] = Array.from({ length: 9 }, (_, i): Pt => [
      from + (i % 2 ? jag : -jag),
      -1.15 + (i / 8) * 2.3,
    ]);
    for (let i = 0; i <= 10; i++) pts.push([mix(from, 1.12, i / 10), 1.3]);
    for (let i = 10; i >= 0; i--) pts.push([mix(from, 1.12, i / 10), -1.3]);
    this.fill(c, pts, color);
  }
}

/**
 * Her coat on her body while she is turned. Her body is round, so the fur is too: every place on
 * it is somewhere along her spine and somewhere round her, and it turns with her. `v` runs over
 * one flank the way it always did from the side: -1 is her spine, 1 her belly, and past those it
 * goes on round her. `near` is the flank that faced you from the side; the other one is the same
 * coat seen in a mirror, and turned away you see both, meeting along her spine. What faces away
 * from you is not drawn: a marking is cut into small pieces, and only the ones on the side of her
 * that faces you are.
 * `wide` is how far she reaches out to either side, `top` and `under` how far up and down, at
 * each point of the line.
 */
export class Round extends Skin {
  constructor(
    line: Pt[],
    radii: number[],
    round: boolean,
    readonly wide: number[],
    readonly top: number[],
    readonly under: number[],
    readonly f: number,
    readonly s: number,
    readonly near: boolean,
    squeeze = 0,
  ) {
    super(line, radii, round);
    // looked at along her, her round ends get less of her coat and her back more: on a short fat
    // body like a sitting one, the coat would otherwise be mostly rings round the ends of her
    this.cap = this.lead * (1 - squeeze);
    this.tip = (this.total - this.length - this.lead) * (1 - squeeze);
    this.all = this.length + this.cap + this.tip;
  }

  private readonly cap: number;
  private readonly tip: number;
  private readonly all: number;

  override at(s: number, v: number): Pt {
    return this.place(s, v)[0];
  }

  override seen(s: number, v: number) {
    return this.place(s, v)[1];
  }

  protected override capped(s: number) {
    const walked = s * this.all - this.cap;
    return abs(this.s) > 0.4 && (walked < 0.12 * this.length || walked > 0.94 * this.length);
  }

  protected override end(a: Pt, b: Pt, q: number) {
    return hypot(b[0] - a[0], b[1] - a[1]) < 0.5 * q * this.all;
  }

  protected override fill(c: CanvasRenderingContext2D, pts: Pt[], color: string) {
    const n = pts.length,
      rows: [Pt, Pt][] = [];
    for (let i = 0; i < (n + 1) >> 1; i++) rows.push([pts[i], pts[n - 1 - i]]);
    let k = 1;
    for (const [a, b] of rows)
      k = max(k, Math.ceil(abs(b[1] - a[1]) / 0.2 + abs(b[0] - a[0]) / 0.05));
    k = min(k, 8);
    const grid = rows.map(([a, b]) =>
      Array.from({ length: k + 1 }, (_, j) =>
        this.place(mix(a[0], b[0], j / k), mix(a[1], b[1], j / k)),
      ),
    );
    // the pieces in front, and the ones partly behind each of her round ends
    const paths = new Map<number, Path2D>();
    for (let i = 0; i + 1 < grid.length; i++)
      for (let j = 0; j < k; j++) {
        const q = [grid[i][j], grid[i + 1][j], grid[i + 1][j + 1], grid[i][j + 1]];
        if (!q.some((p) => p[1])) continue; // all of it is round the back of her
        let area = 0;
        for (let e = 0; e < 4; e++) {
          const [x0, y0] = q[e][0],
            [x1, y1] = q[(e + 1) % 4][0];
          area += x0 * y1 - x1 * y0;
        }
        if (area < 0) q.reverse(); // all one way round, so that the pieces add up and never cancel
        const key = q.reduce((m, p) => max(m, p[2]), -1);
        let path = paths.get(key);
        if (!path) paths.set(key, (path = new Path2D()));
        path.moveTo(...q[0][0]);
        for (let e = 1; e < 4; e++) path.lineTo(...q[e][0]);
        path.closePath();
      }
    if (!paths.size) return;
    c.fillStyle = color;
    for (const [e, path] of paths) {
      if (e < 0) {
        c.fill(path);
        continue;
      }
      // what is behind her rump is cut off by its edge, not squashed onto it
      const [cx, cy, ax, ay] = this.end_(e),
        out = new Path2D();
      out.rect(cx - 400, cy - 400, 800, 800);
      out.ellipse(cx, cy, ax, ay, 0, 0, PI * 2);
      c.save();
      c.clip(out, "evenodd");
      c.fill(path);
      c.restore();
    }
  }

  /** One of her round ends as you see it: its middle and how far it reaches across and up. */
  private end_(e: number): [number, number, number, number] {
    const [ex, ey] = this.line[e];
    return [
      ex * this.f,
      ey,
      hypot(this.radii[e] * this.f, this.wide[e] * this.s),
      (this.top[e] + this.under[e]) / 2,
    ];
  }

  /** Where a place on her fur is drawn, whether it faces you, and which round end of her hides it (-1: none). */
  private place(s: number, v: number): [Pt, boolean, number] {
    const { line, radii, length, wide } = this,
      last = line.length - 1,
      walked = s * this.all - this.cap;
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
      step = hypot(line[i + 1][0] - line[i][0], line[i + 1][1] - line[i][1]) || 1,
      grow = (radii[i + 1] - radii[i] + wide[i + 1] - wide[i]) / 2 / step, // she is thicker at one end
      over =
        walked < 0
          ? (walked * this.lead) / (this.cap || 1)
          : max(0, walked - length) * ((this.total - length - this.lead) / (this.tip || 1)),
      m = max(-1, min(1, over / r)),
      narrow = sqrt(max(0, 1 - m * m)); // all the way to the tip of her, or it has a hole in it
    const x = mix(line[i][0], line[i + 1][0], f) + tx * over,
      y = mix(line[i][1], line[i + 1][1], f) + ty * over;
    // round her: a is 0 out at the side facing you, PI/2 up at her spine, PI out at the other side
    // from the side, v is how far down her flank a hair is, as it always was. looked at along her,
    // it is how far round her: there a jag of fur at her spine has to stay a jag, not a tooth
    const flat =
      abs(v) <= 1
        ? -mix(Math.asin(v), (v * PI) / 2, abs(this.s))
        : -Math.sign(v) * (PI / 2 + (abs(v) - 1) * (PI / 2));
    let a = this.near ? flat : PI - flat;
    // which of that faces you: towards you is (s, 0, f). at both round ends her surface faces
    // along her spine, and where she gets thinner it leans that way a little too
    const side = sqrt(1 - m * m),
      A = side * ty * this.s,
      B = side * this.f,
      C = (m - side * (over ? 0 : grow)) * tx * this.s,
      R = hypot(A, B);
    let seen = C >= 0;
    if (R > 1e-6) {
      const d = atan2(A, B),
        q = -C / R;
      if (q > -1) {
        const most = q >= 1 ? 0 : Math.acos(q),
          o = atan2(sin(a - d), cos(a - d));
        seen = abs(o) <= most;
        if (o > most) a = d + most;
        else if (o < -most) a = d - most;
      } else seen = true;
    }
    const lift = sin(a),
      up =
        lift > 0 ? mix(this.top[i], this.top[i + 1], f) : mix(this.under[i], this.under[i + 1], f),
      out = cos(a),
      px = x + ty * lift * up * narrow,
      py = y - tx * lift * up * narrow,
      pz = out * w * narrow;
    let X = px * this.f - pz * this.s,
      Y = py;
    // her round ends hide what is behind them: her rump, from behind, hides her belly
    let hid = -1;
    for (const e of [0, last]) {
      if ((e === 0 && walked < 0) || (e === last && walked > length)) continue;
      const far = (px - line[e][0]) * this.s + pz * this.f;
      if (far >= -0.5) continue;
      const [cx, cy, ax, ay] = this.end_(e),
        q = ((X - cx) / ax) ** 2 + ((Y - cy) / ay) ** 2;
      if (q >= 1) continue;
      seen = false;
      hid = e;
      if (q > 0.5) {
        // just behind its edge: on the edge, so a marking runs out along it rather than stopping dead
        X = cx + (X - cx) / Math.sqrt(q);
        Y = cy + (Y - cy) / Math.sqrt(q);
      }
    }
    return [[X, Y], seen, hid];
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
