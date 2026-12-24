/** The hill the page begins with: sky, tree and earth, and the ledges for the cats on it. */
import { INK, PAPER } from "../drawing/colours";
import { seeded } from "../lib/random";
import { type Curve, meadow, surface, wobbly, worn } from "./earth";
import { find, put } from "./page";
import { drawSky, moonAt } from "./sky";
import { growTree } from "./tree";
import type { Sky } from "./wildlife/flock";

/** What Christmas adds, in season. */
export type Winter = typeof import("./winter/winter");

/** What has to be known about it to draw it. */
export type Hill = {
  w: number;
  h: number;
  /** Where the tree stands, how high the ground is there, and how large the tree is. */
  cx: number;
  ground: number;
  radius: number;
  /** The height of the ground. */
  dome: Curve;
};

export type Land = ReturnType<typeof land>;

/** Draws it into `root`, under snow if it is `winter`, and says where everything is. */
export function land(root: HTMLElement, winter?: Winter) {
  const $ = (selector: string) => find(root, selector),
    { x: c, w, h: all } = surface(find<HTMLCanvasElement>(root, "#land")),
    h = $(".top").clientHeight,
    cx = w / 2 - (w < 700 ? 12 : 0),
    name = $(".name").getBoundingClientRect().height,
    ground = h - name - Math.max(54, h * 0.115),
    radius = Math.min(h * 0.37, w * 0.46, ground - 70),
    // As steep as --rise in home.css says.
    dome = (x: number) => ground + ((x - cx) / (w * 0.5)) ** 2 * h * (w > 820 ? 0.115 : 0.08) + Math.sin(x * 0.013) * 3,
    hill: Hill = { w, h, cx, ground, radius, dome };
  drawSky(c, hill, seeded(77));
  const grass = seeded(21),
    k = radius / 290;
  const post =
      w <= 350 ? w - 54 : w <= 420 ? w - 64 : w <= 820 ? w - Math.min(96, Math.max(78, w / 8)) : cx + Math.min(w * 0.31, 430),
    board = w <= 820 || h <= 480 ? 64 : 88; // half the signpost's width: no tall weed grows through it
  /** The snowman is across from the sign, as far from the tree as there is room. */
  const man = Math.max(w * 0.12, cx - 450);
  meadow(c, w, h + 12, dome, grass, (x) =>
    Math.abs(x - cx) < 90 || (winter && Math.abs(x - man) < 60)
      ? 0
      : Math.abs(x - cx) < radius * 0.8 || Math.abs(x - post) < board + 24
        ? 1
        : 2,
  );
  const { path, low, right, spots, limbs, r } = growTree(cx, ground, radius);
  c.fill(new Path2D(path));
  // Worn print: fleck the ink with paper
  c.globalCompositeOperation = "source-atop";
  c.fillStyle = PAPER;
  for (let i = 0; i < 900; i++) {
    const a = r() * 7,
      q = radius * (0.1 + r() * 0.75);
    c.globalAlpha = r() * 0.5;
    c.fillRect(cx + Math.cos(a) * q, ground - radius * 0.94 + Math.sin(a) * q + 40, r() * 2.2, r() * 2.2);
  }
  c.globalAlpha = 1;
  c.globalCompositeOperation = "source-over";
  const deep = Math.max(30, Math.min(h * 0.11, w * 0.16, 110, all - h - 90)); // crumbs stay on the canvas
  underside(c, hill, deep, r);
  worn(c, w, dome, r);
  if (winter) {
    const size = Math.max(0.6, k);
    winter.dust(c, limbs, k);
    winter.snowman(c, man, dome(man) + 1, size);
    winter.presents(c, cx, dome, size);
    winter.blanket(c, w, dome, [
      { x: cx - 30 * k, wide: 24 * k, high: 9 * k },
      { x: cx + 34 * k, wide: 16 * k, high: 7 * k },
    ]);
  }
  const lights = winter?.garland(c, cx, ground, k),
    small = w < 700,
    from = small ? 8 : w * 0.06;
  put($("#crest"), from, w - from * 2, 0, 2, (along) => dome(from + along) + 2);
  put($("#trunk"), cx - 21 * k, 44 * k, ground - 150 * k, 160 * k);
  // A ledge only where the limb is thick enough to sit on: out of the trunk, and not as far as the twigs.
  const along = (id: string, pts: [number, number][], w0: number) => {
    const p = [...pts].sort((a, b) => a[0] - b[0]),
      l = p[0][0],
      right = p[p.length - 1][0];
    put($(id), l, right - l, 0, 2, (at) => {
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
  const sky: Sky = {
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
  return {
    ...hill,
    lights,
    /** Under the hill and its crumbs. */
    below: h + deep + 80,
    /** Where the star hangs from the bough. */
    hook: { x: right[5][0] - 2, y: right[5][1] + 3 },
    /** What the birds have to know, and where it begins on the page. */
    sky,
    top: $(".top").getBoundingClientRect().top + scrollY,
  };
}

/**
 * The hill is a lump of earth lifted out of the ground. Its underside hangs lowest under the
 * name and comes up towards the edges, lumpy, gone over once more in pencil, and a few crumbs
 * have fallen off it.
 */
function underside(
  c: CanvasRenderingContext2D,
  { w, h, cx, dome }: Hill,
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
