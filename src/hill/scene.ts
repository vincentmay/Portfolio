/**
 * Everything on the homepage that is drawn rather than written: the hill and its tree, the
 * star on its thread, the line that leads down to the work, the second hill, and the two who
 * live here.
 */
import { paperGrain } from "../drawing/paper";
import { limb } from "../drawing/alphabet";
import { seeded } from "../lib/random";
import { slopes } from "../lib/slopes";
import { INDIGO, rough, scrawl } from "../drawing/sketch";
import { Star } from "./star";
import { catScale, view } from "../lib/view";
import type { Sky, Water } from "./wildlife/flock";
import { bank } from "./shore";

const BONE = "#e7e5dc",
  INK = "#14120f";
/** Where the moon is in a sky w by h: the stars and the starlings both keep clear of it. */
const moonAt = (w: number, h: number) => ({
  x: w * (w < 700 ? 0.2 : 0.17),
  y: Math.max(130, h * 0.21),
  R: Math.max(26, Math.min(w, h) * 0.042),
});

/** Sets the scene inside `root`. It lasts until `signal` is aborted and leaves nothing behind. */
export function mount(root: HTMLElement, signal: AbortSignal) {
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const $ = <T extends HTMLElement>(s: string) => root.querySelector<T>(s)!;
  const surface = (c: HTMLCanvasElement, cap = 2) => {
    const r = c.getBoundingClientRect(),
      d = Math.min(cap, devicePixelRatio || 1);
    c.width = r.width * d;
    c.height = r.height * d;
    const x = c.getContext("2d")!;
    x.setTransform(d, 0, 0, d, 0, 0);
    return { x, w: r.width, h: r.height };
  };

  // ------------------------------------------------------------------ ground
  type Curve = (x: number) => number;
  const blade = (c: CanvasRenderingContext2D, x: number, y: number, len: number, lean: number) => {
    c.beginPath();
    c.moveTo(x - 1.2, y);
    c.quadraticCurveTo(x + lean * 0.3, y - len * 0.6, x + lean, y - len);
    c.quadraticCurveTo(x + lean * 0.3 + 1.4, y - len * 0.5, x + 1.6, y);
    c.fill();
  };
  /** Ink with grass on it. Tall grass grows where `wild` says so. */
  function meadow(
    c: CanvasRenderingContext2D,
    w: number,
    bottom: number,
    curve: Curve,
    r: () => number,
    wild: (x: number) => number,
  ) {
    c.fillStyle = INK;
    c.beginPath();
    c.moveTo(0, bottom);
    for (let x = 0; x <= w + 6; x += 6) c.lineTo(x, curve(x) + (r() - 0.5) * 2.4);
    c.lineTo(w, bottom);
    c.fill();
    for (let i = 0; i < w * 0.9; i++) {
      const x = r() * w;
      blade(c, x, curve(x) + 3, 4 + r() * 10, (r() - 0.5) * 9);
    }
    for (let n = 0; n < w / 95; n++) {
      const x = r() * w;
      if (wild(x) < 1) continue;
      for (let i = 0; i < 9; i++) {
        const q = x + (r() - 0.5) * 34;
        blade(c, q, curve(q) + 3, 20 + r() * 44, (r() - 0.5) * 30);
      }
    }
    for (let n = 0; n < w / 170; n++) {
      // seed heads, like tall weeds
      const x = r() * w,
        top = 48 + r() * 52;
      if (wild(x) < 2) continue;
      blade(c, x, curve(x) + 3, top, 3);
      for (let q = 0.4; q < 1; q += 0.1)
        for (const s of [-1, 1]) {
          c.beginPath();
          c.ellipse(x + 3 * q + s * 3.4, curve(x) - top * q, 3.6, 1.3, s * -0.7, 0, 7);
          c.fill();
        }
    }
  }
  /**
   * The hill is a lump of earth lifted out of the ground. Its underside hangs lowest under the
   * name and comes up towards the edges, lumpy, gone over once more in pencil, and a few crumbs
   * have fallen off it.
   */
  function underside(
    c: CanvasRenderingContext2D,
    w: number,
    h: number,
    deep: number,
    r: () => number,
  ) {
    const lump = (x: number) =>
      Math.sin(x * 0.0063 + 2) * 5 + Math.sin(x * 0.021) * 2.6 + Math.sin(x * 0.057 + 1) * 1.3,
      under = (x: number) => {
        const u = (x - cx) / (w * 0.5);
        return Math.max(dome(x) + 8, h + 6 + (deep - 6) * Math.max(0, 1 - u * u) + lump(x));
      },
      edge: [number, number][] = [];
    for (let x = -12; x <= w + 12; x += 5) edge.push([x, under(x) + (r() - 0.5) * 2.2]);
    // Fill the earth down to the edge, then take away whatever lies below it.
    c.fillStyle = INK;
    c.beginPath();
    for (let x = -12; x <= w + 12; x += 5) c.lineTo(x, dome(x) + 4);
    edge.reverse().forEach(([x, y]) => c.lineTo(x, y));
    edge.reverse();
    c.fill();
    c.globalCompositeOperation = "destination-out";
    c.beginPath();
    c.moveTo(-12, h + deep + 400);
    edge.forEach(([x, y]) => c.lineTo(x, y));
    c.lineTo(w + 12, h + deep + 400);
    c.fill();
    c.globalCompositeOperation = "source-over";
    // the pencil goes round it once more, not quite on the edge
    c.strokeStyle = INK;
    c.lineCap = c.lineJoin = "round";
    c.globalAlpha = 0.55;
    c.lineWidth = 1.3;
    wobbly(
      c,
      edge.filter((_, i) => i % 4 === 0).map(([x, y]) => [x, y + 3.5]),
      r,
      1.6,
    );
    c.globalAlpha = 1;
    // crumbs: most of them close under the edge, a few further down
    for (let i = 0, n = Math.round(w / 26); i < n; i++) {
      const x = r() * w,
        fall = 5 + r() ** 2.4 * 70,
        s = (1 - fall / 80) * (1 + r() * 2.2) + 0.6;
      if (r() > 0.25 + 0.75 * Math.max(0, 1 - ((x - cx) / (w * 0.5)) ** 2)) continue;
      c.beginPath();
      c.ellipse(x, under(x) + fall, s, s * (0.6 + r() * 0.4), r() * 3, 0, 7);
      c.fill();
    }
  }
  /** Worn print: fleck the ink with paper. */
  function worn(c: CanvasRenderingContext2D, w: number, curve: Curve, r: () => number) {
    c.globalCompositeOperation = "source-atop";
    c.fillStyle = BONE;
    for (let i = 0; i < w * 2; i++) {
      const x = r() * w;
      c.globalAlpha = r() * 0.24;
      c.fillRect(x, curve(x) + r() * r() * 240, r() * 2, r() * 2);
    }
    c.globalAlpha = 1;
    c.globalCompositeOperation = "source-over";
  }
  const put = (id: string, x: number, width: number, y: number, height = 2) =>
    Object.assign($(id).style, {
      left: `${x}px`,
      width: `${width}px`,
      top: `${y}px`,
      height: `${height}px`,
    });

  // ------------------------------------------------------------------ the night over the hill
  /** A pencil line that never quite closes or stays put. */
  const wobbly = (
    c: CanvasRenderingContext2D,
    pts: [number, number][],
    r: () => number,
    wob = 0.8,
  ) => {
    c.beginPath();
    pts.forEach(([x, y], i) =>
      i ? c.lineTo(x + (r() - 0.5) * wob, y + (r() - 0.5) * wob) : c.moveTo(x, y),
    );
    c.stroke();
  };
  /**
   * It is late on the hill: the paper darkens a little towards the top, there are stars, pencil
   * dots and crosses and a few big ones in indigo, and a crescent moon coloured in by hand.
   */
  function sky(c: CanvasRenderingContext2D, w: number, h: number, low: number, r: () => number) {
    const dusk = c.createLinearGradient(0, 0, 0, low);
    dusk.addColorStop(0, "rgba(70,70,168,.36)");
    dusk.addColorStop(0.42, "rgba(92,93,196,.17)");
    dusk.addColorStop(0.8, "rgba(111,114,220,.04)");
    dusk.addColorStop(1, "rgba(111,114,220,0)");
    c.fillStyle = dusk;
    c.fillRect(0, 0, w, h);
    const moon = moonAt(w, h),
      k = radius / 290,
      clear = (x: number, y: number) =>
        Math.hypot(x - moon.x, y - moon.y) > moon.R * 2.2 && !(y < 110 && (x < 340 || x > w - 360)),
      /** Behind the tree only a sliver of a star would show, and one hangs from the bough already. */
      hidden = (x: number, y: number, big: boolean) =>
        (Math.abs(x - cx) < 36 * k + 14 && y > low - 190 * k) ||
        (Math.abs(x - cx - 108 * k) < 38 && y > low - 200 * k) ||
        (big && Math.hypot(x - cx, y - low + radius * 0.8) < radius * 0.75);
    c.lineCap = c.lineJoin = "round";
    c.strokeStyle = INK;
    for (let i = 0, n = Math.round(w / 9); i < n; i++) {
      const x = r() * w,
        y = 64 + r() ** 1.5 * (low - 120),
        kind = r();
      if (!clear(x, y)) continue;
      const seen = hidden(x, y, kind >= 0.95) ? 0 : 1; // drawn all the same: the others keep their places
      c.globalAlpha = (0.3 + r() * 0.45) * seen;
      if (kind < 0.72) {
        c.fillStyle = INK;
        c.beginPath();
        c.arc(x, y, 0.7 + r() * 1.1, 0, 7);
        c.fill();
      } else if (kind < 0.95) {
        const l = 2.5 + r() * 3.5;
        c.lineWidth = 1.1 + r() * 0.5;
        wobbly(
          c,
          [
            [x - l, y],
            [x + l, y],
          ],
          r,
          0.5,
        );
        wobbly(
          c,
          [
            [x, y - l * 1.2],
            [x, y + l * 1.2],
          ],
          r,
          0.5,
        );
      } else {
        // a real one, like the one on the thread
        const s = 5 + r() * 6,
          pts: [number, number][] = [
            [0, -1.4],
            [0.2, -0.2],
            [1, 0],
            [0.2, 0.2],
            [0, 1.4],
            [-0.2, 0.2],
            [-1, 0],
            [-0.2, -0.2],
            [0, -1.4],
          ].map(([a, b]) => [x + a * s, y + b * s]);
        c.globalAlpha = seen;
        c.fillStyle = INDIGO;
        c.beginPath();
        pts.forEach(([a, b], k) => (k ? c.lineTo(a, b) : c.moveTo(a, b)));
        c.fill();
        c.strokeStyle = INDIGO;
        c.lineWidth = 1.2;
        wobbly(c, pts, r, 0.6);
        c.strokeStyle = INK;
      }
    }
    moonlight(c, moon.x, moon.y, moon.R);
  }

  /**
   * The moon, done the way the star on the thread is: coloured in with one long scribble of pale
   * pencil, so the sky shows between the strokes, then outlined twice by hand, the lines
   * crossing at the horns.
   */
  function moonlight(c: CanvasRenderingContext2D, x: number, y: number, R: number) {
    const phi = -0.65,
      D = R * 0.58,
      R2 = R * 0.9,
      a = (R * R - R2 * R2 + D * D) / (2 * D),
      al = Math.acos(a / R),
      be = Math.atan2(Math.sqrt(R * R - a * a), D - a),
      ix = x + Math.cos(phi) * D,
      iy = y + Math.sin(phi) * D,
      k = R / 38,
      arc = (ox: number, oy: number, rad: number, from: number, to: number, n: number) =>
        Array.from({ length: n + 1 }, (_, i): [number, number] => {
          const t = from + ((to - from) * i) / n;
          return [ox + Math.cos(t) * rad, oy + Math.sin(t) * rad];
        }),
      edge = [
        ...arc(x, y, R, phi + al, phi + Math.PI * 2 - al, 12),
        ...arc(ix, iy, R2, phi - Math.PI + be, phi - Math.PI - be, 8).slice(1, -1),
      ],
      shape = new Path2D();
    edge.forEach(([px, py], i) => (i ? shape.lineTo(px, py) : shape.moveTo(px, py)));
    shape.closePath();
    c.save();
    c.fillStyle = c.strokeStyle = "#f4f2ea";
    c.globalAlpha = 0.4;
    c.fill(shape);
    c.clip(shape);
    c.globalAlpha = 1;
    c.lineWidth = 2.6 * k;
    c.translate(x - R, y - R);
    c.stroke(new Path2D(scrawl(R * 2, R * 2, { gap: 4.4 * k, angle: -0.95, seed: 7 })));
    c.restore();
    c.globalAlpha = 1;
    c.strokeStyle = INK;
    c.lineWidth = 1.8 * k;
    // the back and the bite as two strokes, each running a little past the horns
    for (const [pts, seed] of [
      [arc(x, y, R, phi + al - 0.06, phi + Math.PI * 2 - al + 0.08, 12), 12],
      [arc(ix, iy, R2, phi - Math.PI + be + 0.1, phi - Math.PI - be - 0.07, 8), 13],
    ] as const)
      c.stroke(new Path2D(rough([...pts], { seed, wobble: 0.9, step: 80 })));
  }

  // ------------------------------------------------------------------ the hill, the tree, the star on its thread
  let W = 0,
    H = 0,
    cx = 0,
    ground = 0,
    radius = 0,
    crown = { x: 0, y: 0 },
    below = 0,
    hook = { x: 0, y: 0 };
  const dome = (x: number) =>
    // As steep as --rise in home.css says.
    ground + ((x - cx) / (W * 0.5)) ** 2 * H * (W > 820 ? 0.115 : 0.08) + Math.sin(x * 0.013) * 3;
  /** Starlings and fish arrive in their own bundle; until then the sky and the water wait here. */
  type Flock = typeof import("./wildlife/flock");
  let heaven: Sky | undefined,
    water: Water | undefined,
    birds: ReturnType<Flock["starlings"]> | undefined,
    fish: ReturnType<Flock["pond"]> | undefined,
    angle: Flock["fishing"] | undefined,
    topAt = 0,
    fieldAt = { x: 0, y: 0 };
  /** Places on the top edge of a branch where a starling could sit: up in the crown, never on a slope. */
  let spots: [number, number][] = [],
    perchable = true;
  const roost = (pts: [number, number][], w0: number, w1: number) => {
    for (let i = 0; i < pts.length - 1; i++) {
      const [ax, ay] = pts[i],
        [bx, by] = pts[i + 1],
        len = Math.hypot(bx - ax, by - ay),
        thick = w0 + ((w1 - w0) * i) / (pts.length - 1);
      if (Math.abs(by - ay) > Math.abs(bx - ax) * 0.75 || ay > ground - radius * 0.62) continue;
      for (let t = 0.15; t < 1; t += 8 / len)
        spots.push([ax + (bx - ax) * t, ay + (by - ay) * t - thick * 0.42]);
    }
  };
  function land() {
    const { x: c, w, h: all } = surface($<HTMLCanvasElement>("#land")),
      h = $(".top").clientHeight;
    W = w;
    H = h;
    cx = w / 2 - (w < 700 ? 12 : 0);
    const name = $(".name").getBoundingClientRect().height;
    ground = h - name - Math.max(54, h * 0.115);
    radius = Math.min(h * 0.37, w * 0.46, ground - 70);
    crown = { x: cx, y: ground - radius * 0.94 };
    sky(c, w, h, ground, seeded(77));
    const grass = seeded(21),
      k = radius / 290;
    const post =
        w <= 350 ? w - 54 : w <= 420 ? w - 64 : w <= 820 ? w - Math.min(96, Math.max(78, w / 8)) : cx + Math.min(w * 0.31, 430),
      board = w <= 820 || h <= 480 ? 64 : 88; // half the signpost's width: no tall weed grows through it
    meadow(c, w, h + 12, dome, grass, (x) =>
      Math.abs(x - cx) < 90
        ? 0
        : Math.abs(x - cx) < radius * 0.8 || Math.abs(x - post) < board + 24
          ? 1
          : 2,
    );
    // Tree: five hand-placed boughs, then they branch on their own. Every screen gets the tree a
    // 390 x 844 phone drew when the tree still shared its dice with the grass, which rolls more of
    // them the wider the screen: the seed is where the grass left off there, seeded(21) after 3453
    // rolls. Every step and offset below grows with s, 1 on that phone (whose radius is 179.4), so
    // that a bigger tree rolls exactly the same dice.
    const r = seeded(-2090074698),
      s = radius / 179.4;
    let d = "";
    spots = [];
    const grow = (
      x: number,
      y: number,
      a: number,
      len: number,
      w0: number,
      depth: number,
      bend: number,
    ) => {
      const pts: [number, number][] = [[x, y]],
        n = 5;
      let px = x,
        py = y,
        dir = a;
      for (let i = 0; i < n; i++) {
        dir += bend / n + (r() - 0.5) * 0.3;
        px += (Math.cos(dir) * len) / n;
        py += (Math.sin(dir) * len) / n;
        pts.push([px, py]);
      }
      const w1 = Math.max(4.2 * k, w0 * 0.56);
      d += limb(pts, w0, w1, r, 0.2, 8 * s);
      if (perchable) roost(pts, w0, w1);
      if (depth > 0) {
        grow(px, py, dir - 0.34 - r() * 0.3, len * (0.56 + r() * 0.16), w1, depth - 1, 0.3);
        grow(px, py, dir + 0.3 + r() * 0.34, len * (0.5 + r() * 0.2), w1 * 0.9, depth - 1, -0.3);
      }
      if (depth > 0 && len > 70 * k) {
        const m = pts[3];
        grow(m[0], m[1], dir + (r() < 0.5 ? -0.85 : 0.85), len * 0.4, w1 * 0.8, 0, 0.2);
      }
      return pts;
    };
    const top: [number, number] = [cx + 4 * k, ground - 168 * k];
    d += limb(
      [
        [cx - 3 * k, ground + 14 * s],
        [cx + 5 * k, ground - 60 * k],
        [cx - 1 * k, ground - 120 * k],
        top,
      ],
      46 * k,
      31 * k,
      r,
      0.1,
      9 * s,
    );
    d += limb(
      [
        [cx - 34 * k, ground + 12 * s],
        [cx - 12 * k, ground - 10 * k],
        [cx, ground - 44 * k],
      ],
      20 * k,
      22 * k,
      r,
      0.14,
      7 * s,
    );
    d += limb(
      [
        [cx + 38 * k, ground + 13 * s],
        [cx + 14 * k, ground - 8 * k],
        [cx + 5 * k, ground - 44 * k],
      ],
      18 * k,
      22 * k,
      r,
      0.14,
      7 * s,
    );
    perchable = false; // the cats' bough is theirs
    const low = grow(cx - 4 * k, ground - 116 * k, Math.PI + 0.2, 118 * k, 19 * k, 2, 0.1); // nearly level: this is the one they lie on
    perchable = true;
    const right = grow(cx + 6 * k, ground - 134 * k, -0.42, 112 * k, 19 * k, 2, -0.14);
    const kept = d;
    perchable = false;
    grow(cx + 8 * k, ground - 80 * k, -0.3, 74 * k, 13 * k, 1, -0.2); // only for its share of the dice, so the crown stays as it is
    perchable = true;
    const stub = seeded(9),
      at = (x: number, y: number): [number, number] => [cx + x * k, ground + y * k];
    d =
      kept +
      limb([at(8, -80), at(26, -87), at(42, -97), at(56, -101)], 13 * k, 6.4 * k, stub, 0.2, 8 * s) +
      limb([at(40, -96), at(47, -110), at(51, -126)], 6 * k, 3.6 * k, stub, 0.2, 8 * s) +
      limb([at(54, -101), at(66, -97)], 5 * k, 3.4 * k, stub, 0.2, 8 * s); // short: the star hangs right beside it
    grow(cx - 2 * k, ground - 152 * k, Math.PI + 0.86, 92 * k, 15 * k, 1, 0.1);
    grow(top[0], top[1] + 6 * s, -2.22, 108 * k, 20 * k, 2, 0.2);
    grow(top[0], top[1] + 4 * s, -1.52, 104 * k, 20 * k, 2, -0.12);
    grow(top[0], top[1] + 6 * s, -0.94, 112 * k, 20 * k, 2, 0.1);
    c.fill(new Path2D(d));
    // Worn print: fleck the ink with paper
    c.globalCompositeOperation = "source-atop";
    c.fillStyle = BONE;
    for (let i = 0; i < 900; i++) {
      const a = r() * 7,
        q = radius * (0.1 + r() * 0.75);
      c.globalAlpha = r() * 0.5;
      c.fillRect(crown.x + Math.cos(a) * q, crown.y + Math.sin(a) * q + 40, r() * 2.2, r() * 2.2);
    }
    c.globalAlpha = 1;
    c.globalCompositeOperation = "source-over";
    const deep = Math.max(30, Math.min(h * 0.11, w * 0.16, 110, all - h - 90)); // crumbs stay on the canvas
    underside(c, w, h, deep, r);
    below = h + deep + 80; // under the hill and its crumbs
    worn(c, w, dome, r);
    hook = { x: right[5][0] - 2, y: right[5][1] + 3 };
    const small = w < 700,
      from = small ? 8 : w * 0.06;
    put("#crest", from, w - from * 2, 0);
    slopes.set($("#crest"), (along) => dome(from + along) + 2);
    put("#trunk", cx - 21 * k, 44 * k, ground - 150 * k, 160 * k);
    // A ledge only where the limb is thick enough to sit on: out of the trunk, and not as far as the twigs.
    const along = (id: string, pts: [number, number][], w0: number) => {
      const p = [...pts].sort((a, b) => a[0] - b[0]),
        l = p[0][0],
        right = p[p.length - 1][0];
      put(id, l, right - l, 0);
      slopes.set($(id), (at) => {
        const x = l + at,
          i = Math.max(
            1,
            p.findIndex((q) => q[0] >= x),
          ),
          a = p[i - 1],
          b = p[i],
          u = Math.min(1, Math.max(0, (x - a[0]) / Math.max(1, b[0] - a[0])));
        return a[1] + (b[1] - a[1]) * u - w0 * 0.36 + 2;
      });
    };
    along("#bough", low.slice(1, 5), 16 * k);
    Object.assign($("#go").style, { left: `${post}px`, top: `${dome(post) + 8}px` });
    const moon = moonAt(w, h);
    heaven = {
      w,
      h,
      top: Math.max(96, h * 0.1),
      ground,
      k,
      spots,
      crown: { x: cx, y: ground - radius * 0.85, r: radius * 0.62 },
      keep: [
        [cx, ground - radius * 0.85, radius * 0.64],
        [cx - 90 * k, ground - 120 * k, 150 * k],
        [moon.x, moon.y, moon.R * 1.8],
        [post, dome(post) - 50, board],
        [60, 44, 80], // the logo
      ],
    };
    topAt = $(".top").getBoundingClientRect().top + scrollY;
    birds?.fit(heaven);
    root.dataset.drawn = ""; // the plain hill in home.css has done its job
  }

  // ------------------------------------------------------------------ the star on its thread
  /** It hangs just high enough for a cat on her hind legs. Both of them know about it. */
  const star = new Star(INK, calm, signal, 30);
  const hang = () =>
    star.hang($(".top"), hook.x, hook.y, Math.max(H < 480 ? 4 : 26, dome(hook.x) - 100 * unit() - hook.y - 25));
  /** As big as the cats are at this width. */
  function unit() {
    return catScale();
  }

  // ------------------------------------------------------------------ the second hill, with the mailbox
  let floor = 1e9;
  const rise = { w: 0, y: 0, h: 0 },
    knoll: Curve = (x) =>
      rise.y +
      ((x - rise.w * 0.56) / (rise.w * 0.5)) ** 2 * rise.h * (rise.w < 700 ? 0.055 : 0.13) +
      Math.sin(x * 0.011 + 2) * 3;
  /** The pond takes its place, and only now is there a jetty to sit on. */
  const wet = (pond: NonNullable<typeof fish>, at: Water) => {
    const j = at.jetty;
    pond.fit(at);
    put("#jetty", j.x0 + 8, j.x1 - j.x0 - 14, j.y - j.deep * 0.45);
  };
  /**
   * The hill is round, not flat: faint rings around its top in paper colour, as if somebody had
   * felt for its shape with the side of a pencil, wider and lower the further they are from it.
   */
  function contours(
    c: CanvasRenderingContext2D,
    peak: number,
    w: number,
    curve: Curve,
    tilt: number,
    bottom: number,
    r: () => number,
  ) {
    c.save();
    c.strokeStyle = BONE;
    c.lineCap = "round";
    for (let i = 1; i <= 8; i++) {
      const R = w * (0.06 + 0.1 * i);
      c.globalAlpha = 0.2 - i * 0.015;
      c.lineWidth = 1.4 - i * 0.06;
      c.beginPath();
      let pen = false;
      for (let t = 0.03; t <= Math.PI - 0.03; t += 0.015) {
        const x = peak + R * Math.cos(t),
          y = curve(x) + 7 + R * tilt * Math.sin(t) + (r() - 0.5) * 1.4;
        // the pencil skips now and then
        if (y > bottom || r() < 0.03) {
          pen = false;
          continue;
        }
        if (pen) c.lineTo(x, y);
        else c.moveTo(x, y);
        pen = true;
      }
      c.stroke();
    }
    c.restore();
  }
  function end() {
    const { x: c, w, h } = surface($<HTMLCanvasElement>("#field")),
      r = seeded(58),
      small = w < 700,
      post = small ? w * 0.7 : w * 0.66;
    const soil = h - $(".soil").clientHeight,
      // as much as .hill .field in home.css was made taller for it: change both together
      deeper = matchMedia("(max-width: 820px)").matches ? 84 : 150,
      tilt = small ? 0.3 : 0.26;
    // The hill is deeper than the lettering needs, so that the pond fits into it.
    Object.assign(rise, { w, h, y: soil - Math.max(40, h * 0.09) - deeper });
    meadow(c, w, h + 2, knoll, r, (x) =>
      Math.abs(x - post) < 210 ? 0 : x > w * 0.16 && x < w * 0.84 ? 1 : 2,
    );
    worn(c, w, knoll, r);
    contours(c, w * 0.56, w, knoll, tilt, soil - 16, r);
    Object.assign($("#post").style, { left: `${post}px`, top: `${knoll(post) + 10}px` });
    put("#soil", small ? 8 : w * 0.05, w * (small ? 0.96 : 0.9), 0);
    slopes.set($("#soil"), (along) => knoll((small ? 8 : w * 0.05) + along) + 2);
    // close enough to the letter to touch it. It hangs 84 of 250 in from the sign's left edge
    const beside = post - $("#post").clientWidth * (0.5 - 84 / 250) - 40 * unit();
    put("#ask", beside - 30, 60, knoll(beside) + 2);
    const field = $(".field").getBoundingClientRect();
    floor = field.top + scrollY + rise.y;
    fieldAt = { x: field.left + scrollX, y: field.top + scrollY };
    // The pond, left of the mailbox: its far edge just under the grass, its near edge above the
    // letters. A jetty goes out over it from the left bank, far enough for a cat to sit at the end.
    const px = w * (small ? 0.36 : 0.31),
      rx = small ? w * 0.29 : Math.min(320, w * 0.21);
    let ry = Math.max(34, rx * tilt),
      py = 0,
      near = 0;
    for (;;) {
      py = near = 0;
      for (let a = 0; a < Math.PI * 2; a += 0.1) {
        const [u, y] = bank(a);
        if (y < 0) py = Math.max(py, knoll(px + u * rx) + 18 - y * ry);
        else near = Math.max(near, y * ry);
      }
      if (py + near < soil - 28 || ry < 20) break;
      ry -= 2;
    }
    const deep = Math.max(10, ry * 0.3),
      foot = px + rx * bank(Math.PI)[0] * 1.08,
      jetty = { x0: foot, x1: px - rx * (small ? 0.2 : 0.3), y: py + ry * 0.1, deep };
    water = { x: px, y: py, rx, ry, jetty };
    if (fish) wet(fish, water);
  }

  // ------------------------------------------------------------------ the line that leads down
  type Root = {
    pts: Float32Array;
    w: number;
    main: boolean;
    y0: number;
    y1: number;
  };
  let roots: Root[] = [],
    mains: Root[] = [],
    seedAt = { x: 0, y: 0 },
    front = 0;
  function plant() {
    clear();
    const r = seeded(77),
      gutter = Math.max(
        7,
        parseFloat(getComputedStyle($(".deep")).paddingLeft) - (W < 700 ? 13 : 26),
      );
    roots = [];
    const doc = (el: Element) => {
      const b = el.getBoundingClientRect();
      return {
        l: b.left,
        r: b.right,
        t: b.top + scrollY,
        b: b.bottom + scrollY,
        w: b.width,
        h: b.height,
      };
    };
    const s = doc($(".seed"));
    seedAt = { x: (s.l + s.r) / 2, y: (s.t + s.b) / 2 };
    /** A jagged walk that always bends back towards its next waypoint. */
    const walk = (
      from: [number, number],
      via: [number, number][],
      w: number,
      main: boolean,
      shoots: number,
      hug = false,
    ) => {
      const p: number[] = [...from];
      let [x, y] = from,
        dir = Math.atan2(via[0][1] - y, via[0][0] - x);
      for (const [tx, ty] of via)
        for (let n = 0, nearest = 1e9, best = 0, set = dir; n < 600; n++) {
          const left = Math.hypot(tx - x, ty - y);
          if (
            left < 18 ||
            (left > nearest + 14 && nearest < 70) ||
            (!main && ((n > 10 && left > nearest + 22) || Math.abs(dir - set) > 2.2)) ||
            (nearest < 80 && n - best > 10)
          )
            break;
          if (left < nearest) {
            nearest = left;
            best = n;
          }
          const want = Math.atan2(ty - y, tx - x);
          let turnBy = want - dir;
          turnBy = Math.atan2(Math.sin(turnBy), Math.cos(turnBy)); // no circling round it
          dir += turnBy * 0.24 + (r() - 0.5) * (left < 90 ? 0.4 : 0.85);
          const step = Math.min(left, 8 + r() * 9);
          x += Math.cos(dir) * step;
          y += Math.sin(dir) * step;
          if (hug && y > H + 260) x = x < W / 2 ? Math.min(x, gutter) : Math.max(x, W - gutter);
          p.push(x, y);
        }
      let y0 = 1e9,
        y1 = -1e9;
      for (let i = 1; i < p.length; i += 2) {
        y0 = Math.min(y0, p[i]);
        y1 = Math.max(y1, p[i]);
      }
      const strand = { pts: new Float32Array(p), w, main, y0, y1 };
      if (main) mains.push(strand);
      if (main || p.length < 260) roots.push(strand);
      else
        for (let a = 0; a < p.length - 2; a += 236) {
          const part = p.slice(a, a + 240);
          let lo = 1e9,
            hi = -1e9;
          for (let i = 1; i < part.length; i += 2) {
            lo = Math.min(lo, part[i]);
            hi = Math.max(hi, part[i]);
          }
          roots.push({ pts: new Float32Array(part), w, main, y0: lo, y1: hi });
        } // long ones in pieces, so only what is on screen is drawn
      for (let i = 10; i < p.length - 4; i += 2)
        if (r() < shoots) {
          const a = Math.PI / 2 + (r() - 0.5) * 2.7,
            l = (50 + r() * 190) * (w > 2 ? 1 : 0.55);
          walk(
            [p[i], p[i + 1]],
            [[p[i] + Math.cos(a) * l, p[i + 1] + Math.abs(Math.sin(a)) * l + 16]],
            w * 0.45,
            false,
            w > 1.6 ? 0.045 : 0,
          );
        }
      return strand;
    };
    // The line starts at the star under the hill.
    mains = [];
    let from: [number, number] = [seedAt.x, seedAt.y + 40];
    const phone = W < 821,
      wide = matchMedia("(min-width: 1200px)").matches; // notes in the margin, as in styles.css
    for (const el of root.querySelectorAll<HTMLElement>("[data-root]")) {
      const b = doc(el),
        side =
          el.dataset.root === "left" ? b.l : el.dataset.root === "right" ? b.r : (b.l + b.r) / 2,
        far = side === b.l ? b.r : b.l,
        portrait = el.dataset.root === "top";
      // Reach the near corner, then run along the top edge: this is what the cats walk on.
      const across = b.t - (phone && from[1] > seedAt.y + 60 ? (portrait ? 34 : 74) : 0); // on a phone the words are in between: stay beside them and cross just above the picture
      if (across < b.t) {
        const down = walk(
          from,
          [
            [from[0], (from[1] + across) / 2],
            [from[0], across],
          ],
          2.6,
          true,
          0,
          true,
        ).pts;
        from = [down[down.length - 2], down[down.length - 1]];
      }
      // A portrait: down into the hair from above, so that the line never ends on the face.
      const hair = b.l + b.w * 0.53;
      walk(
        from,
        portrait
          ? [
              [hair, b.t - (phone ? 30 : 90)],
              [hair, b.t + b.h * 0.12],
            ]
          : across < b.t
            ? [
                [(from[0] + side) / 2, b.t - 34],
                [side, b.t - 4],
              ]
            : [
                [(from[0] + side) / 2, (from[1] + b.t) / 2],
                [side, b.t - 4],
              ],
        phone ? 2.6 : 3.2,
        true,
        phone ? 0.015 : 0.05,
      );
      if (!portrait) {
        walk(
          [side, b.t - 2],
          [
            [(side + far) / 2, b.t - 3],
            [far, b.t - 2],
          ],
          2.6,
          false,
          0.012,
        );
        const notes = wide && !!el.closest(".margin"), // notes in the margin: keep to the gap between them and the picture, no shoots
          gap = notes ? 18 : 44,
          out =
            side === b.l
              ? Math.max(phone ? 8 : 14, side - gap)
              : Math.min(W - (phone ? 8 : 14), side + gap);
        walk(
          [side, b.t],
          [
            [out, (b.t + b.b) / 2],
            [out, b.b + 30],
          ],
          3,
          true,
          phone || notes ? 0 : 0.06,
        );
        from = [out, b.b + 30];
      }
    }
    const last = doc($(".end p")),
      beside = Math.min(W - (phone ? 9 : 16), Math.max(W * 0.86, last.r + 24)), // past the words, not through them
      me = doc($(".about .me")),
      race = doc($(".team")),
      edge = W - (phone ? 8 : 18); // down the margin, past the portrait and the race and not through them
    walk(
      from,
      [
        [from[0], me.t - 150],
        // Every 160px, or it wanders back in over a long race
        ...Array.from(
          { length: Math.ceil((race.b - me.t + 30) / 160) + 1 },
          (_, i): [number, number] => [edge, Math.min(race.b, me.t - 30 + i * 160)],
        ),
        [beside, last.t - (phone ? 190 : 150)],
        [beside, last.t - 20],
        [beside, last.b + 20],
        [Math.max(W * 0.9, beside - 20), floor + 40],
      ],
      3.2,
      true,
      phone ? 0 : 0.05,
    );
  }
  /**
   * The roots are drawn once, in bands of the page that scroll along with it. A sheet of paper
   * lies over whatever you have not read yet and moves down as you do.
   */
  const BAND = 1024,
    bands = new Map<number, HTMLCanvasElement>(),
    bed = $("#roots"),
    sheet = bed.appendChild(document.createElement("i")),
    glow = bed.appendChild(document.createElementNS("http://www.w3.org/2000/svg", "svg")),
    dpr = Math.min(1.5, devicePixelRatio || 1);
  function band(i: number) {
    const t = document.createElement("canvas");
    t.width = Math.ceil(W * dpr);
    t.height = BAND * dpr;
    t.style.cssText = `top:${i * BAND}px;height:${BAND}px`;
    const x = t.getContext("2d")!;
    x.setTransform(dpr, 0, 0, dpr, 0, -i * BAND * dpr);
    x.lineCap = x.lineJoin = "round";
    const top = i * BAND;
    for (const r of roots) {
      if (r.y1 < top - 40 || r.y0 > top + BAND + 40) continue;
      const p = r.pts,
        n = p.length / 2;
      const near =
        Math.hypot(
          (p[0] + p[p.length - 2]) / 2 - seedAt.x,
          (p[1] + p[p.length - 1]) / 2 - seedAt.y,
        ) <
        H * 0.23;
      // Twice, not quite in the same place, and thinner towards the end: that is what a pencil does
      x.strokeStyle = near ? INDIGO : INK;
      for (const [o, width, alpha] of [
        [0, 0.8, 0.85],
        [1.3, 0.5, 0.5],
      ])
        for (let part = 0; part < 4; part++) {
          const a = Math.floor((n * part) / 4),
            b = Math.min(n - 1, Math.ceil((n * (part + 1)) / 4)),
            at = (i: number): [number, number] => [
              p[i * 2] + Math.sin(i * 1.7) * o,
              p[i * 2 + 1] + Math.cos(i * 2.3) * o,
            ];
          x.beginPath();
          x.moveTo(...at(a));
          for (let i = a + 1; i <= b; i++) {
            const [u, v] = at(i),
              [q, s] = at(Math.min(b, i + 1));
            x.quadraticCurveTo(u, v, (u + q) / 2, (v + s) / 2);
          }
          x.globalAlpha = alpha * (r.main ? 1 : 0.75);
          x.lineWidth = r.w * width * (1 - part * (r.main ? 0.05 : 0.2));
          x.stroke();
        }
    }
    bands.set(i, t);
    bed.insertBefore(t, sheet);
  }
  const clear = () => {
    for (const t of bands.values()) t.remove();
    bands.clear();
    glow.replaceChildren();
  };
  /** One band at a time, the ones in the window first, then the next one down. Far ones are let go. */
  function drawRoots() {
    const top = view.y,
      h = view.h;
    bed.style.visibility = top < 4 ? "hidden" : "visible";
    if (top < 4) return;
    const last = Math.floor((tall - 1) / BAND);
    const reach = top + h * 0.9;
    if (reach > front) {
      front = reach;
      sheet.style.transform = `translateY(${Math.max(front - 130, below).toFixed(0)}px)`; // never over the hill
    } // they grow down as you read
    const a = Math.floor(top / BAND),
      b = Math.min(last, Math.floor((top + h) / BAND));
    for (let i = a; i <= b; i++) if (!bands.has(i)) band(i);
    for (const i of [b + 1, a - 1])
      if (i >= 0 && i <= last && !bands.has(i)) {
        ahead = i;
        break;
      }
    for (const [i, t] of bands)
      if (i < a - 2 || i > b + 2) {
        t.remove();
        bands.delete(i);
      }
  }
  let ahead = -1;
  /** Something travels down to the work. */
  function travel(now: number) {
    const top = view.y,
      h = view.h;
    for (const [i, r] of mains.entries()) {
      const n = r.pts.length / 2,
        at = ((now / 1000) * 34 + i * 41) % (n + 90),
        a = Math.max(0, Math.floor(at) - 7),
        line = (glow.children[i] ??
          glow.appendChild(document.createElementNS(glow.namespaceURI, "path"))) as SVGPathElement;
      let d = "";
      if (at < n && r.pts[a * 2 + 1] < top + h && r.pts[Math.floor(at) * 2 + 1] > top)
        for (let k = a; k <= at && r.pts[k * 2 + 1] < front - 60; k++)
          d += `${d ? "L" : "M"}${r.pts[k * 2].toFixed(0)} ${r.pts[k * 2 + 1].toFixed(0)}`;
      if (d || line.hasAttribute("d")) {
        if (d) line.setAttribute("d", d);
        else line.removeAttribute("d");
      }
      if (!line.style.stroke)
        line.style.cssText = `fill:none;stroke:${INDIGO};stroke-width:${r.w + 1.6};stroke-linecap:round;stroke-linejoin:round`;
    }
  }

  /**
   * What is not in the window is not painted. The browser is told exactly how tall each part is
   * before it may skip it, so nothing on the page moves when it does.
   */
  const parts = [...root.querySelectorAll<HTMLElement>("main section")],
    rest = (on: boolean) => {
      const tall = on
        ? parts.map((e) => {
            const q = getComputedStyle(e);
            return (
              e.getBoundingClientRect().height -
              parseFloat(q.paddingTop) -
              parseFloat(q.paddingBottom)
            );
          })
        : [];
      parts.forEach((e, i) => {
        e.style.containIntrinsicSize = on ? `auto 100vw auto ${tall[i].toFixed(2)}px` : "";
        e.style.contentVisibility = on ? "auto" : "";
      });
    };
  const layout = () => {
    if (signal.aborted) return;
    rest(false);
    land();
    hang();
    end();
    plant();
    rest(true);
  };
  layout();
  paperGrain($(".grain"));
  if (document.fonts.status !== "loaded") void document.fonts.ready.then(layout);
  /* fonts that arrive later change the measurements */ addEventListener(
    "load",
    () => {
      end();
      plant();
    },
    { signal },
  );
  let wide = innerWidth;
  addEventListener(
    "resize",
    () => {
      if (innerWidth !== wide || innerWidth > 820) {
        wide = innerWidth;
        layout();
      }
    },
    { signal },
  );
  // Pictures above the roots can still change the height of the page.
  let tall = root.offsetHeight;
  const size = new ResizeObserver(() => {
    if (Math.abs(root.offsetHeight - tall) > 4) {
      tall = root.offsetHeight;
      end();
      plant();
    }
  });
  size.observe(root);

  let pulse = 0,
    lastY = -1;
  requestAnimationFrame(function frame(now) {
    if (signal.aborted) return;
    requestAnimationFrame(frame);
    const y = view.y;
    if (y !== lastY || (y >= 4 && !bands.size)) {
      drawRoots();
      lastY = y;
    } else if (ahead >= 0) {
      if (!bands.has(ahead)) band(ahead);
      ahead = -1;
    }
    if (!calm && y > 40 && now - pulse > 90) {
      travel(now);
      pulse = now;
    }
  });

  // ------------------------------------------------------------------ starlings and fish
  // Without them the page is only quieter, and nobody sits on a jetty that is not there.
  import("./wildlife/flock")
    .then(({ starlings, pond, fishing }) => {
      if (signal.aborted) return;
      angle = fishing;
      birds = starlings($(".top"), signal, calm);
      fish = pond($(".field"), signal, calm);
      if (heaven) birds.fit(heaven);
      if (water) wet(fish, water);
    })
    .catch(() => {});

  // The cats arrive on their own: the hill, the tree and the sign do not wait for them.
  let next = 0;
  signal.addEventListener("abort", () => {
    clearTimeout(next);
    size.disconnect();
    star.el.remove();
  });
  void import("../cats/household").then(async ({ Household, ready }) => {
    if (!(await ready(signal))) return;
    const home = new Household({
      host: root,
      signal,
      theme: { paper: BONE, lead: INK, ginger: INDIGO },
      halo: (y) => (y > ground && y < below - 80) || y > floor,
      scenery: { canvas: $<HTMLCanvasElement>("#land"), trunk: $("#trunk") },
    });
    home.star = star;
    home.changed = (c) => {
      if (c.perch?.dataset.kind === "branch") star.hit(0.4);
    };
    home.start($("#crest"), $("#bough"), 900);
    // They follow the starlings with their eyes and chatter at them. Birds and fish keep away from
    // them. With reduced motion all of it holds still, the cats included.
    let swiped = 0;
    const glance = window.setInterval(() => {
      if (document.hidden || calm) return;
      for (const c of home.cats) {
        if (c.mode === "away") continue;
        if (c.moving) birds?.cat(c.x, c.y - topAt);
        fish?.cat(c.x - fieldAt.x, c.y - fieldAt.y, c.moving);
        // at the end of the jetty, there is only one thing to look at
        const school = c.perch?.id === "jetty" && !c.moving && !c.asleep && fish?.school();
        if (school) {
          const x = school.x + fieldAt.x,
            y = school.y + fieldAt.y;
          c.watch = { x, y, t: 0.5 };
          // close enough: she has a go (fishing.ts)
          if (
            !c.busy &&
            Math.abs(x - c.x) < 120 * c.size &&
            fish?.out(c.x - fieldAt.x) &&
            performance.now() > swiped &&
            Math.random() < 0.3
          ) {
            swiped = performance.now() + 7000;
            c.face(x - c.x);
            if (fish) angle?.(c, fish, () => fieldAt, signal);
          } else if (Math.random() < 0.05) c.chatter = Math.max(c.chatter, 1.2);
          continue;
        }
        const flock = !c.asleep && !c.busy && c.y < topAt + H && birds?.look(c.x, c.y - topAt);
        if (!flock) continue;
        const x = flock.x,
          y = flock.y + topAt;
        c.watch = { x, y, t: 0.5 };
        if (Math.hypot(x - c.x, y - c.y) < 420 * c.size && Math.random() < 0.06)
          c.chatter = Math.max(c.chatter, 1.4);
      }
    }, 250);
    signal.addEventListener("abort", () => clearInterval(glance));
    const later = () => {
      next = window.setTimeout(
        () => {
          if (!calm && !document.hidden && view.y < H * 0.3) {
            const s = Math.random() < 0.5 ? 1 : -1,
              x = W * (s > 0 ? 0.3 + Math.random() * 0.2 : 0.7 - Math.random() * 0.2),
              y = H * (0.09 + Math.random() * 0.07);
            home.shooting(x, y, x + s * Math.min(W * 0.34, 420), y + H * 0.13);
          }
          later();
        },
        26000 + Math.random() * 30000,
      );
    };
    later();
    signal.addEventListener("abort", () => home.leave());
    if (import.meta.env.DEV)
      void import("../cats/debug").then((cats) => Object.assign(window, { home, cats }));
  });
}
