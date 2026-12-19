/**
 * A pencil. Lines wobble, get pressed harder in places and go over themselves;
 * areas are shaded with one continuous back-and-forth scribble; the paper's tooth
 * shows through. Re-seeding every few drawings gives the line its boil.
 */
export type Pt = [number, number];
export type Stroke = { passes?: number; wobble?: number; closed?: boolean; alpha?: number };
export type Box = [x: number, y: number, w: number, h: number];
const { sin, cos, hypot, max, min, PI } = Math;

export const box = (pts: Pt[], grow = 0): Box => {
  let x0 = 1e9,
    y0 = 1e9,
    x1 = -1e9,
    y1 = -1e9;
  for (const [x, y] of pts) {
    x0 = min(x0, x);
    y0 = min(y0, y);
    x1 = max(x1, x);
    y1 = max(y1, y);
  }
  return [x0 - grow, y0 - grow, x1 - x0 + grow * 2, y1 - y0 + grow * 2];
};
export const poly = (pts: Pt[]) => {
  const p = new Path2D();
  if (pts.length) p.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) p.lineTo(pts[i][0], pts[i][1]);
  p.closePath();
  return p;
};

/** Convex outline around a set of circles: how a soft body looks. */
export function hull(circles: [x: number, y: number, r: number][], floor = 1e9): Pt[] {
  const all: Pt[] = [];
  for (const [x, y, r] of circles)
    for (let i = 0; i < 26; i++) {
      const a = (i / 26) * PI * 2;
      all.push([x + cos(a) * r, min(floor, y + sin(a) * r)]);
    }
  all.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const side = (list: Pt[]) => {
    const h: Pt[] = [];
    for (const p of list) {
      while (h.length > 1) {
        const [a, b] = [h[h.length - 2], h[h.length - 1]];
        if ((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]) > 0) break;
        h.pop();
      }
      h.push(p);
    }
    h.pop();
    return h;
  };
  return [...side(all), ...side(all.reverse())];
}
/** The outline of a limb: a centre line with a radius at every point, rounded at the far end. */
export function sleeve(
  line: Pt[],
  radius: (t: number) => number,
  tip = 1,
): { out: Pt[]; back: Pt[] } {
  const out: Pt[] = [],
    back: Pt[] = [],
    n = line.length - 1;
  let a = 0;
  line.forEach((p, i) => {
    const q = line[max(0, i - 1)],
      r = line[min(n, i + 1)];
    a = Math.atan2(r[1] - q[1], r[0] - q[0]);
    const k = radius(i / n);
    out.push([p[0] + sin(a) * k, p[1] - cos(a) * k]);
    back.unshift([p[0] - sin(a) * k, p[1] + cos(a) * k]);
  });
  const end = line[n],
    k = radius(1);
  for (let i = 1; i < 7; i++) {
    const t = a - PI / 2 + (i / 7) * PI;
    out.push([end[0] + cos(t) * k * tip, end[1] + sin(t) * k * tip]);
  }
  return { out, back };
}

export class Pencil {
  private s = 1;
  /** How strongly lines go down, for something that fades in or out as a whole. */
  fade = 1;
  constructor(
    public c: CanvasRenderingContext2D,
    public paper: string,
  ) {}
  seed(n: number) {
    this.s = n * 7919 + 17;
  }
  r() {
    this.s = (this.s * 16807) % 2147483647;
    return this.s / 2147483647;
  }

  private trace(pts: Pt[], wobble: number, from: number, to: number) {
    const { c } = this,
      a = this.r() * 7,
      b = this.r() * 7,
      n = pts.length,
      first = Math.floor(from * (n - 1)),
      last = Math.ceil(to * (n - 1));
    let walked = 0,
      px = 0,
      py = 0;
    c.beginPath();
    for (let i = first; i <= last; i++) {
      const p = pts[i],
        q = pts[max(0, i - 1)];
      walked += hypot(p[0] - q[0], p[1] - q[1]);
      const x = p[0] + wobble * (sin(walked * 0.17 + a) + 0.5 * sin(walked * 0.43 + b)),
        y = p[1] + wobble * (cos(walked * 0.15 + b) + 0.5 * sin(walked * 0.39 + a));
      if (i === first) c.moveTo(x, y);
      else c.quadraticCurveTo(px, py, (px + x) / 2, (py + y) / 2);
      px = x;
      py = y;
    }
    c.lineTo(px, py);
    c.stroke();
  }
  line(
    pts: Pt[],
    width: number,
    color: string,
    { passes = 2, wobble = 0.45, closed = false, alpha = 0.92 }: Stroke = {},
  ) {
    const { c } = this,
      all = closed ? [...pts, ...pts.slice(0, max(2, pts.length >> 4))] : pts;
    if (all.length < 2) return;
    c.lineCap = c.lineJoin = "round";
    c.strokeStyle = color;
    for (let i = 0; i < passes; i++) {
      // the later passes only go over part of it, harder
      const from = i ? this.r() * 0.5 : 0,
        to = i ? from + 0.3 + this.r() * 0.3 : 1;
      c.globalAlpha = this.fade * (i ? alpha : alpha * 0.86);
      c.lineWidth = width * (i ? 1.05 : 0.82);
      this.trace(all, wobble, from, min(1, to));
    }
    c.globalAlpha = this.fade;
  }
  /** Shade whatever is inside `path` with one long zigzag. */
  shade(
    path: Path2D,
    area: Box,
    angle: number,
    gap: number,
    width: number,
    color: string,
    alpha = 0.9,
  ) {
    const { c } = this,
      [x, y, w, h] = area,
      cx = x + w / 2,
      cy = y + h / 2,
      reach = hypot(w, h) / 2 + 2,
      [ux, uy] = [cos(angle), sin(angle)];
    c.save();
    c.clip(path);
    c.strokeStyle = color;
    c.lineWidth = width;
    c.globalAlpha = alpha;
    c.lineCap = c.lineJoin = "round";
    c.beginPath();
    let side = 1;
    for (let d = -reach; d <= reach; d += gap * (0.65 + this.r() * 0.7)) {
      const k = side * reach,
        skew = (this.r() - 0.5) * gap * 2.4,
        px = cx - uy * d + ux * k,
        py = cy + ux * d + uy * k;
      if (d === -reach) c.moveTo(px, py);
      else c.lineTo(px + skew * -uy, py + skew * ux);
      side = -side;
    }
    c.stroke();
    c.restore();
  }
  fill(path: Path2D, halo = 0) {
    const { c } = this;
    c.fillStyle = this.paper;
    if (halo) {
      c.strokeStyle = this.paper;
      c.lineWidth = halo;
      c.lineJoin = "round";
      c.stroke(path);
    }
    c.fill(path);
  }
  /** Let the paper show through everything that has been drawn so far. */
  tooth(strength = 1, scale = 1) {
    const { c } = this,
      p = pattern(c, this.paper);
    c.save();
    c.setTransform(scale, 0, 0, scale, 0, 0);
    c.globalCompositeOperation = "source-atop";
    c.globalAlpha = strength;
    c.fillStyle = p;
    c.fillRect(0, 0, c.canvas.width / scale, c.canvas.height / scale);
    c.restore();
  }
}

const grains = new Map<string, HTMLCanvasElement>(),
  patterns = new WeakMap<CanvasRenderingContext2D, Map<string, CanvasPattern>>();
/** The grain as a fill, made once per canvas and paper. */
function pattern(c: CanvasRenderingContext2D, paper: string) {
  let known = patterns.get(c);
  if (!known) patterns.set(c, (known = new Map()));
  let p = known.get(paper);
  if (!p) known.set(paper, (p = c.createPattern(grain(paper), "repeat")!));
  return p;
}
/** Paper tooth: soft specks in the paper colour, clumped a little. */
export function grain(paper: string) {
  let g = grains.get(paper);
  if (g) return g;
  const n = 192,
    all = n * n;
  g = document.createElement("canvas");
  g.width = g.height = n;
  const x = g.getContext("2d")!;
  x.fillStyle = paper;
  const spelled = String(x.fillStyle),
    [r, gr, b] =
      spelled[0] === "#"
        ? [1, 3, 5].map((i) => parseInt(spelled.slice(i, i + 2), 16))
        : spelled.match(/[\d.]+/g)!.map(Number); // the canvas spells a colour as #rrggbb, or rgba(r, g, b, a) when it lets light through
  const d = x.createImageData(n, n),
    px = d.data,
    soft = new Float32Array(all);
  for (let i = 0; i < all; i++) soft[i] = Math.random();
  for (let i = 0, o = 0; i < all; i++, o += 4) {
    const v =
      (soft[i] * 2 + soft[i + 1 < all ? i + 1 : 0] + soft[i + n < all ? i + n : i + n - all]) / 4;
    px[o] = r;
    px[o + 1] = gr;
    px[o + 2] = b;
    px[o + 3] = v > 0.56 ? min(235, (v - 0.56) * 900) : 0;
  }
  x.putImageData(d, 0, 0);
  grains.set(paper, g);
  return g;
}

/**
 * The cat face: two ears, a broken outline, whiskers. It marks things all over the
 * page. About 40 wide, centred on 0,0.
 */
export function face(
  p: Pencil,
  color: string,
  w = 1.6,
  mood: "open" | "happy" | "asleep" = "open",
) {
  const dash = (pts: Pt[]) => p.line(pts, w, color, { passes: 1, wobble: 0.5 });
  dash([
    [-17, 2],
    [-19, -8],
    [-18, -18],
    [-12, -14],
    [-8, -11],
  ]);
  dash([
    [17, 2],
    [19, -8],
    [18, -18],
    [12, -14],
    [8, -11],
  ]);
  dash([
    [-4, -11.5],
    [4, -11.5],
  ]);
  dash([
    [-16, 7],
    [-11, 12],
    [-4, 14.5],
  ]);
  dash([
    [16, 7],
    [11, 12],
    [4, 14.5],
  ]);
  for (const s of [-1, 1]) {
    dash([
      [s * 21, 3],
      [s * 29, 1],
    ]);
    dash([
      [s * 21, 8],
      [s * 28, 10],
    ]);
    if (mood === "open") {
      dash([
        [s * 7.5, -3],
        [s * 7.6, 1],
      ]);
      dash([
        [s * 7.9, -3],
        [s * 7.4, 1],
      ]);
    } else
      dash(
        mood === "happy"
          ? [
              [s * 10, 1],
              [s * 7.5, -2.5],
              [s * 5, 1],
            ]
          : [
              [s * 10, -1],
              [s * 7.5, 1.5],
              [s * 5, -1],
            ],
      );
  }
  dash([
    [-4.5, 5],
    [-2.4, 7.4],
    [0, 5],
    [2.4, 7.4],
    [4.5, 5],
  ]);
}
