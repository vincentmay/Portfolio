/**
 * Everything on the homepage that is drawn rather than written: the hill and its tree, the
 * star on its thread, the line that leads down to the work, the second hill, and the two who
 * live here.
 */
import { paperGrain } from "./grain";
import { limb } from "./letters";
import { seeded } from "../lib/random";
import { slopes } from "./slopes";
import { INDIGO, rough, scrawl } from "./sketch";
import { Star } from "./star";
import { view } from "../lib/view";
import type { Sky, Water } from "./flock";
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
  /** The ground was coloured in with a pencil, and further down somebody ran out of patience. */
  function scribble(
    c: CanvasRenderingContext2D,
    w: number,
    from: number,
    deep: number,
    r: () => number,
  ) {
    const wave = (x: number, o: number) =>
      0.5 + 0.28 * Math.sin(x * 0.0058 + o) + 0.22 * Math.sin(x * 0.0167 + o * 2.3);
    c.strokeStyle = c.fillStyle = INK;
    c.lineCap = c.lineJoin = "round";
    c.beginPath();
    c.moveTo(0, from - 20);
    for (let x = 0; x <= w + 8; x += 8)
      c.lineTo(x, from + deep * (0.05 + 0.13 * wave(x, 1)) + r() * 10);
    c.lineTo(w, from - 20);
    c.fill();
    for (const [gap, width, near, far, o] of [
      [4, 5, 0.2, 0.42, 1],
      [7, 3.8, 0.36, 0.66, 2],
      [13, 2.8, 0.5, 0.84, 3],
      [27, 2, 0.66, 1, 4],
    ]) {
      c.lineWidth = width;
      c.beginPath();
      let x = -deep,
        px = x,
        py = from;
      c.moveTo(px, py);
      for (; x < w + 60; x += gap * (0.6 + r() * 0.8)) {
        // down, a small turn, and back up again
        const l = deep * (near + (far - near) * wave(x, o)) * (0.8 + r() * 0.26),
          low = x + l * (0.56 + r() * 0.12),
          y = from + l,
          turn = Math.min(4.5, gap * (0.3 + r() * 0.5)),
          top = from + deep * 0.04 - r() * 20;
        c.quadraticCurveTo((px + low) / 2 + (r() - 0.5) * 10, (py + y) / 2, low, y);
        c.quadraticCurveTo(low + turn * 0.7, y + turn * 0.8, low + turn, y - turn * 0.4);
        px = x + gap;
        py = top;
        c.quadraticCurveTo((low + px) / 2 + (r() - 0.5) * 10, (y + py) / 2, px, py);
      }
      c.stroke();
    }
  }
  /**
   * Roots, in paper colour, like a crack of lightning under the tree: thick at the foot, then
   * finer and finer, spreading down and out until they fade into the dark. The name sits in
   * them; around it they thin out unevenly, and a faint glow comes from behind it.
   * A few of the long ones reach the bottom of the hill, and the pencil line takes over there.
   */
  type Exit = { at: [number, number]; lead: number[] };
  let exits: Exit[] = [];
  function underground(
    c: CanvasRenderingContext2D,
    h: number,
    k: number,
    r: () => number,
    deep: number,
  ) {
    const top = $(".top").getBoundingClientRect(),
      n = $(".name").getBoundingClientRect(),
      d = c.getTransform().a;
    const box = {
        l: n.left - top.left,
        r: n.right - top.left,
        t: n.top - top.top,
        b: n.bottom - top.top,
      },
      mid = { x: (box.l + box.r) / 2, y: (box.t + box.b) / 2 };
    const o = document.createElement("canvas");
    o.width = c.canvas.width;
    o.height = c.canvas.height;
    const x = o.getContext("2d")!;
    x.setTransform(d, 0, 0, d, 0, 0);
    x.strokeStyle = BONE;
    x.lineCap = x.lineJoin = "round";
    exits = [];
    let budget = 26000;
    const bottom = h + deep,
      foot = ground + 2;
    /** One root: a jagged walk that keeps drifting down, splits now and then, and fades as it goes. */
    const grow = (
      px: number,
      py: number,
      dir: number,
      len: number,
      w: number,
      alpha: number,
      depth: number,
      long = false,
    ) => {
      let walked = 0,
        lead: number[] | undefined;
      while (walked < len && budget-- > 0) {
        const step = 3.5 + r() * 4.5,
          t = walked / len;
        dir += (Math.PI / 2 - dir) * (0.012 + t * 0.03) + (r() - 0.5) * (0.55 + depth * 0.08); // crackle, and a slow pull downwards
        if (py < foot + 30 && dir < 0.15) dir = 0.15;
        if (py < foot + 30 && dir > Math.PI - 0.15) dir = Math.PI - 0.15; // never up out of the ground
        const nx = px + Math.cos(dir) * step,
          ny = py + Math.sin(dir) * step,
          fade = long ? Math.max(0.55, 1 - t * 0.5) : (1 - t) ** 0.8;
        x.globalAlpha = alpha * fade;
        x.lineWidth = Math.max(0.35, w * (1 - t * 0.75));
        x.beginPath();
        x.moveTo(px, py);
        x.lineTo(nx, ny);
        x.stroke();
        px = nx;
        py = ny;
        walked += step;
        if (long && py > h + 2) {
          lead ??= [];
          lead.push(px, py);
          if (py > bottom) {
            exits.push({ at: [px, py], lead });
            return;
          }
        }
        if (py > bottom + 20 || px < -20 || px > W + 20) return;
        if (depth < 6 && r() < (depth < 2 ? 0.05 : 0.07) && walked > 12) {
          const side = r() < 0.5 ? -1 : 1;
          grow(
            px,
            py,
            dir + side * (0.35 + r() * 0.7),
            (len - walked) * (0.35 + r() * 0.55),
            w * (0.45 + r() * 0.2),
            alpha * (0.75 + r() * 0.2),
            depth + 1,
          );
        }
      }
    };
    const span = Math.min(W * 0.48, (box.r - box.l) * 0.62 + 80);
    // The big ones, from the foot of the trunk: the outer ones run out under the grass first.
    for (let i = 0; i < 14; i++) {
      const u = i / 13,
        a = Math.PI * (0.92 - u * 0.84) + (r() - 0.5) * 0.12,
        edge = Math.abs(u - 0.5) * 2;
      grow(
        cx + (u - 0.5) * 46 * k,
        foot + r() * 4,
        a,
        (h - ground) * (0.9 + r() * 0.5) + edge * span * 0.9,
        (2.2 + (1 - edge) * 2.6) * Math.max(0.8, k),
        0.9,
        0,
        i === 1 || i === 4 || i === 9 || i === 12,
      );
    }
    for (let i = 0; i < 26; i++)
      grow(
        cx + (r() - 0.5) * 70 * k,
        foot + 6 + r() * 30,
        Math.PI / 2 + (r() - 0.5) * 2.4,
        40 + r() * 160,
        0.6 + r() * 0.8,
        0.7,
        3,
      ); // the hair round the foot
    // Thin out unevenly over the letters, so they show through and never cover them.
    // The soft edge comes from enlarging a tiny mask: Safari has no canvas filters.
    const tiny = 14,
      pad = 130,
      mask = document.createElement("canvas"),
      m = mask.getContext("2d")!;
    mask.width = Math.ceil((box.r - box.l + pad * 2) / tiny);
    mask.height = Math.ceil((box.b - box.t + pad * 2) / tiny);
    m.setTransform(1 / tiny, 0, 0, 1 / tiny, (pad - box.l) / tiny, (pad - box.t) / tiny);
    m.fillStyle = "rgba(0,0,0,.55)";
    m.beginPath();
    m.roundRect(box.l + 10, box.t + 6, box.r - box.l - 20, box.b - box.t - 12, 40);
    m.fill();
    for (let i = 0; i < 18; i++) {
      const q = r(),
        bx = box.l + q * (box.r - box.l),
        by = box.t + (r() < 0.5 ? 0 : box.b - box.t) + (r() - 0.5) * 30;
      m.globalAlpha = 0.25 + r() * 0.5;
      m.beginPath();
      m.ellipse(bx, by, 30 + r() * 70, 14 + r() * 26, (r() - 0.5) * 0.6, 0, 7);
      m.fill();
    }
    x.globalAlpha = 1;
    x.globalCompositeOperation = "destination-out";
    x.imageSmoothingQuality = "high";
    x.drawImage(mask, box.l - pad, box.t - pad, mask.width * tiny, mask.height * tiny);
    // Near the name they take on its glow.
    x.globalCompositeOperation = "source-atop";
    const tint = x.createRadialGradient(
      mid.x,
      mid.y + (box.b - box.t) * 0.15,
      0,
      mid.x,
      mid.y + (box.b - box.t) * 0.15,
      (box.r - box.l) * 0.36,
    );
    tint.addColorStop(0, "rgba(150,152,240,.5)");
    tint.addColorStop(0.5, "rgba(130,133,232,.16)");
    tint.addColorStop(1, "rgba(111,114,220,0)");
    x.fillStyle = tint;
    x.fillRect(0, 0, W, bottom + 40);
    // The glow itself, on the ink only, behind the letters.
    c.save();
    c.globalCompositeOperation = "source-atop";
    c.translate(mid.x, mid.y);
    c.scale(1, 0.3);
    const glow = c.createRadialGradient(0, 0, 0, 0, 0, (box.r - box.l) * 0.5);
    glow.addColorStop(0, "rgba(111,114,220,.34)");
    glow.addColorStop(0.45, "rgba(111,114,220,.12)");
    glow.addColorStop(1, "rgba(111,114,220,0)");
    c.fillStyle = glow;
    c.fillRect(-W, -H * 3, W * 2, H * 6);
    c.restore();
    c.save();
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.globalCompositeOperation = "source-atop";
    c.drawImage(o, 0, 0);
    c.restore();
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
      clear = (x: number, y: number) =>
        Math.hypot(x - moon.x, y - moon.y) > moon.R * 2.2 && !(y < 110 && (x < 340 || x > w - 360));
    c.lineCap = c.lineJoin = "round";
    c.strokeStyle = INK;
    for (let i = 0, n = Math.round(w / 9); i < n; i++) {
      const x = r() * w,
        y = 64 + r() ** 1.5 * (low - 120),
        kind = r();
      if (!clear(x, y)) continue;
      c.globalAlpha = 0.3 + r() * 0.45;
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
        c.globalAlpha = 1;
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
    hook = { x: 0, y: 0 };
  const dome = (x: number) =>
    ground + ((x - cx) / (W * 0.5)) ** 2 * H * 0.115 + Math.sin(x * 0.013) * 3;
  /** Starlings and fish arrive in their own bundle; until then the sky and the water wait here. */
  type Flock = typeof import("./flock");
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
    const r = seeded(21),
      k = radius / 290;
    meadow(c, w, h + 12, dome, r, (x) =>
      Math.abs(x - cx) < 90 ? 0 : Math.abs(x - cx) < radius * 0.8 ? 1 : 2,
    );
    scribble(c, w, h, Math.min(all - h, 150), r);
    // Tree: five hand-placed boughs, then they branch on their own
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
      d += limb(pts, w0, w1, r, 0.2, 8);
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
        [cx - 3 * k, ground + 14],
        [cx + 5 * k, ground - 60 * k],
        [cx - 1 * k, ground - 120 * k],
        top,
      ],
      46 * k,
      31 * k,
      r,
      0.1,
      9,
    );
    d += limb(
      [
        [cx - 34 * k, ground + 12],
        [cx - 12 * k, ground - 10 * k],
        [cx, ground - 44 * k],
      ],
      20 * k,
      22 * k,
      r,
      0.14,
    );
    d += limb(
      [
        [cx + 38 * k, ground + 13],
        [cx + 14 * k, ground - 8 * k],
        [cx + 5 * k, ground - 44 * k],
      ],
      18 * k,
      22 * k,
      r,
      0.14,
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
      limb([at(8, -80), at(26, -87), at(42, -97), at(56, -101)], 13 * k, 6.4 * k, stub, 0.2, 8) +
      limb([at(40, -96), at(47, -110), at(51, -126)], 6 * k, 3.6 * k, stub, 0.2, 8) +
      limb([at(54, -101), at(66, -97)], 5 * k, 3.4 * k, stub, 0.2, 8); // short: the star hangs right beside it
    grow(cx - 2 * k, ground - 152 * k, Math.PI + 0.86, 92 * k, 15 * k, 1, 0.1);
    grow(top[0], top[1] + 6, -2.22, 108 * k, 20 * k, 2, 0.2);
    grow(top[0], top[1] + 4, -1.52, 104 * k, 20 * k, 2, -0.12);
    grow(top[0], top[1] + 6, -0.94, 112 * k, 20 * k, 2, 0.1);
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
    worn(c, w, dome, r);
    underground(c, h, k, r, Math.min(all - h, 150) * 0.8);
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
    const post = small ? w - 64 : cx + Math.min(w * 0.31, 430);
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
      ],
    };
    topAt = $(".top").getBoundingClientRect().top + scrollY;
    birds?.fit(heaven);
  }

  // ------------------------------------------------------------------ the star on its thread
  /** It hangs just high enough for a cat on her hind legs. Both of them know about it. */
  const star = new Star(INK, calm, signal, 30);
  const hang = () => {
    const unit = Math.min(1.12, Math.max(0.74, innerWidth / 1300)); // as big as the cats are at this width
    star.hang($(".top"), hook.x, hook.y, Math.max(26, dome(hook.x) - 100 * unit - hook.y - 25));
  };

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
    const beside = post - $("#post").clientWidth / 2 - (small ? 52 : 74);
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
      if (py + near < soil - 10 || ry < 20) break;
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
    faint: boolean;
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
      lead?: number[],
      faint = false,
      hug = faint,
    ) => {
      const p: number[] = lead ? [...lead] : [...from];
      let [x, y] = lead ? [lead[lead.length - 2], lead[lead.length - 1]] : from,
        dir =
          lead && lead.length > 3
            ? Math.atan2(y - lead[lead.length - 3], x - lead[lead.length - 4])
            : Math.atan2(via[0][1] - y, via[0][0] - x);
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
      const strand = { pts: new Float32Array(p), w, main, y0, y1, faint };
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
          roots.push({ pts: new Float32Array(part), w, main, y0: lo, y1: hi, faint });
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
    // They carry on where the roots leave the hill, on both sides of the name, and meet at the star.
    mains = [];
    const out: Exit[] = exits.length
        ? exits
        : [
            { at: [cx - 40, H], lead: [] },
            { at: [cx + 40, H], lead: [] },
          ],
      lead = (e: Exit) => (e.lead.length > 3 ? e.lead : undefined);
    const sides = [out.filter((e) => e.at[0] < cx), out.filter((e) => e.at[0] >= cx)].map((list) =>
      (list.length ? list : out)
        .slice()
        .sort((a, b) => Math.abs(a.at[0] - cx) - Math.abs(b.at[0] - cx)),
    );
    const outer = sides.map((list) => list[list.length - 1]),
      inner = sides.map((list) => list[0]);
    for (const [i, e] of out.entries()) {
      if (outer.includes(e) || inner.includes(e)) continue;
      const [ex, ey] = e.at,
        s = ex < cx ? -1 : 1,
        l = (0.3 + r() * 0.5) * Math.min(H, 900);
      walk(
        e.at,
        [
          [ex + s * l * (0.1 + r() * 0.3), ey + l * 0.5],
          [ex + s * l * (r() - 0.2) * 0.5, ey + l + 40],
        ],
        1.1 + r() * 1.2 * (i % 2 ? 1 : 0.6),
        false,
        0.05,
        lead(e),
      );
    }
    // The ones nearest the middle meet at the star. The outermost go on down the margins, all the way to the bottom.
    for (const [i, e] of inner.entries()) {
      const [ex, ey] = e.at,
        s = i ? 1 : -1;
      walk(
        e.at,
        [
          [ex + s * 20, (ey + seedAt.y) / 2 - 40],
          [seedAt.x + s * 14, seedAt.y - 90],
          [seedAt.x + s * 3, seedAt.y - 26],
        ],
        i ? 2.8 : 3.4,
        true,
        0.07,
        lead(e),
      );
    }
    const band = W < 700 ? [3, gutter] : [W * 0.012, gutter],
      bottom = floor > 1e8 ? root.offsetHeight : floor + 40;
    for (const [i, e] of outer.entries()) {
      if (inner.includes(e)) continue;
      const s = i ? 1 : -1,
        edge = (t: number) => (s < 0 ? t : W - t),
        via: [number, number][] = [];
      for (let y = e.at[1] + 160 + r() * 200; y < bottom; y += 380 + r() * 340)
        via.push([edge(band[0] + r() * (band[1] - band[0])), y]);
      via.push([edge(band[0] + (band[1] - band[0]) * 0.5), bottom]);
      walk(e.at, via, W < 700 ? 1 : 1.5, false, 0.02, lead(e), true);
    }
    let from: [number, number] = [seedAt.x, seedAt.y + 40];
    const phone = W < 821;
    for (const el of root.querySelectorAll<HTMLElement>("[data-root]")) {
      const b = doc(el),
        side =
          el.dataset.root === "left" ? b.l : el.dataset.root === "right" ? b.r : (b.l + b.r) / 2,
        far = side === b.l ? b.r : b.l;
      // Reach the near corner, then run along the top edge: this is what the cats walk on.
      const across = b.t - (phone && from[1] > seedAt.y + 60 ? 74 : 0); // on a phone the words are in between: stay beside them and cross just above the picture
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
          undefined,
          false,
          true,
        ).pts;
        from = [down[down.length - 2], down[down.length - 1]];
      }
      walk(
        from,
        across < b.t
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
      if (el.dataset.root !== "top") {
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
        const out =
          side === b.l
            ? Math.max(phone ? 8 : 14, side - 44)
            : Math.min(W - (phone ? 8 : 14), side + 44);
        walk(
          [side, b.t],
          [
            [out, (b.t + b.b) / 2],
            [out, b.b + 30],
          ],
          3,
          true,
          phone ? 0 : 0.06,
        );
        from = [out, b.b + 30];
      }
    }
    const last = doc($(".end p")),
      beside = Math.min(W - (phone ? 9 : 16), Math.max(W * 0.86, last.r + 24)), // past the words, not through them
      race = $(".team") && doc($(".team")),
      edge = W - (phone ? 8 : 18); // down the margin past the race, so it does not run through it
    walk(
      from,
      [
        // Every 160px, or it wanders back in over a long race
        ...(race
          ? Array.from(
              { length: Math.ceil((race.b - race.t + 80) / 160) + 1 },
              (_, i): [number, number] => [edge, Math.min(race.b, race.t - 80 + i * 160)],
            )
          : []),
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
          x.globalAlpha = alpha * (r.main ? 1 : r.faint ? 0.5 : 0.75);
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
      sheet.style.transform = `translateY(${(front - 130).toFixed(0)}px)`;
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
  import("./flock")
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
  void import("../cats/household").then(({ Household }) => {
    if (signal.aborted) return;
    const home = new Household({
      host: root,
      signal,
      theme: { paper: BONE, lead: INK, ginger: INDIGO },
      halo: (y) => (y > ground && y < H * 1.2) || y > floor,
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
