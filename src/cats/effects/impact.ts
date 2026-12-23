/**
 * Impact frames, the way a pirate manga would do it, but on a piece of paper no bigger than
 * the cat. Time stops for three hard ink drawings: one dark picture and then only light ones,
 * seconds between hits, and nothing for people who asked for less motion. The page behind it
 * stays readable.
 */
import type { Theme } from "../rig/look";
import { Cat } from "../rig/cat";

import { fish } from "../rig/fishy";
import { Pencil } from "../../drawing/pencil";

export type Actor = { canvas: HTMLCanvasElement; x: number; y: number; left: number; top: number };
const { cos, sin, PI, random, max, min, floor } = Math;
const FRAME = 0.05,
  CUT = 0.6;
type Scene = "burst" | "cut";

export class Impact {
  private readonly canvas = document.createElement("canvas");
  private readonly ctx = this.canvas.getContext("2d")!;
  private t = -1;
  private shown = -1;
  private ready = 0;
  private scene: Scene = "burst";
  private x = 0;
  private y = 0;
  private reach = 0;
  private cast: Actor[] = [];
  private stills?: { marla: HTMLCanvasElement; fishy: HTMLCanvasElement };

  constructor(
    host: HTMLElement,
    private readonly look: Theme,
  ) {
    this.canvas.setAttribute("aria-hidden", "true");
    this.canvas.className = "impact";
    host.append(this.canvas);
  }
  remove() {
    this.canvas.remove();
  }
  get running() {
    return this.t >= 0;
  }

  /** `x` and `y` are in the window. It stays a burst of `reach` pixels. */
  hit(x: number, y: number, cast: Actor[], reach = 130) {
    if (this.running || performance.now() < this.ready) return false;
    this.ready = performance.now() + 5000;
    Object.assign(this, { x, y, cast, reach });
    this.begin("burst");
    return true;
  }
  /** Two opponents look at each other. One of them is a felt fish. */
  versus(y: number) {
    if (this.running) return false;
    this.y = y;
    this.begin("cut");
    this.ready = 0;
    return true;
  }

  private begin(scene: Scene) {
    this.scene = scene;
    this.t = 0;
    this.shown = -1;
    const d = scene === "burst" ? min(2, devicePixelRatio || 1) : 1;
    const r = Math.ceil(this.reach * 1.5),
      [l, t, w, h] =
        scene === "burst"
          ? [Math.round(this.x) - r, Math.round(this.y) - r, r * 2, r * 2]
          : [0, 0, innerWidth, innerHeight]; // a small hit only needs a small piece of paper
    this.canvas.style.cssText = `left:${l}px;top:${t}px;width:${w}px;height:${h}px;display:block`;
    this.canvas.width = w * d;
    this.canvas.height = h * d;
    this.ctx.setTransform(d, 0, 0, d, -l * d, -t * d);
  }
  private finish() {
    this.t = -1;
    this.canvas.style.display = "none";
    this.cast = [];
  }

  update(dt: number) {
    if (this.t < 0) return;
    this.t += dt;
    if (this.scene === "cut") {
      if (this.t > CUT) this.finish();
      else this.cut(this.t);
      return;
    }
    const n = floor(this.t / FRAME);
    if (n >= 4) return this.finish();
    if (n !== this.shown) {
      this.shown = n;
      this.draw(n);
    }
  }

  private burst(r: number, spikes: number, deep: number) {
    const p = new Path2D(),
      ends = Array.from({ length: spikes * 2 }, (_, i) => {
        const a = (i / (spikes * 2)) * PI * 2 + (random() - 0.5) * 0.09,
          q = r * (i % 2 ? deep : 0.82 + random() * 0.36);
        return [this.x + cos(a) * q * 1.12, this.y + sin(a) * q];
      });
    // once round, and round again not quite on top of it, as a hand does it
    for (const off of [0, 1.8]) {
      for (const [i, [x, y]] of ends.entries())
        p[i ? "lineTo" : "moveTo"](x + (random() - 0.5) * off, y + (random() - 0.5) * off);
      p.closePath();
    }
    return p;
  }
  private rays(near: number, far: number, count: number, wide: number) {
    const { ctx: c, x, y } = this;
    for (let i = 0; i < count; i++) {
      const a = (i / count) * PI * 2 + (random() - 0.5) * 0.07,
        n = near * (0.8 + random() * 0.75),
        w = (0.006 + random() ** 2 * 0.034) * wide;
      c.beginPath();
      c.moveTo(x + cos(a) * n, y + sin(a) * n);
      c.lineTo(x + cos(a - w) * far, y + sin(a - w) * far);
      c.lineTo(x + cos(a + w) * far, y + sin(a + w) * far);
      c.fill();
    }
  }
  private draw(n: number) {
    const { ctx: c, x, y, look, reach } = this,
      W = innerWidth,
      H = innerHeight,
      dark = n === 0,
      ink = dark ? look.paper : look.lead,
      ground = dark ? look.lead : look.paper;
    c.clearRect(-W, -H, W * 3, H * 3);
    c.save();
    c.lineJoin = "round";
    if (n >= 3) {
      // what is left of it: a few strokes flying outwards
      c.strokeStyle = look.ginger;
      c.lineCap = "round";
      c.lineWidth = 4;
      const r = reach * 0.8;
      for (let i = 0; i < 11; i++) {
        const a = (i / 11) * PI * 2 + random() * 0.3,
          l = r * (0.2 + random() * 0.2);
        c.beginPath();
        c.moveTo(x + cos(a) * r, y + sin(a) * r);
        c.lineTo(x + cos(a) * (r + l), y + sin(a) * (r + l));
        c.stroke();
      }
      c.restore();
      return;
    }
    const edge = this.burst(reach, 15, 0.66);
    c.fillStyle = ground;
    c.fill(edge);
    c.strokeStyle = look.lead;
    c.lineWidth = 3.4;
    c.stroke(edge);
    c.clip(edge);
    c.fillStyle = ink;
    this.rays(reach * 0.65, reach * 1.25, 40, 1.8);
    const star = this.burst(reach * 0.62 * (n === 2 ? 1.12 : 1), 12, 0.6),
      zoom = 1.06 + n * 0.04;
    c.fillStyle = dark || n > 1 ? ground : look.ginger;
    c.fill(star);
    c.strokeStyle = ink;
    c.lineWidth = 3;
    c.stroke(star);
    for (const a of this.cast) {
      const w = parseFloat(a.canvas.style.width) * zoom,
        h = parseFloat(a.canvas.style.height) * zoom;
      c.filter = dark ? "grayscale(1) contrast(14) invert(1)" : "grayscale(1) contrast(5)";
      c.drawImage(
        a.canvas,
        x + (a.x - x) * zoom - (a.x - a.left) * zoom + (random() - 0.5) * 9,
        y + (a.y - y) * zoom - (a.y - a.top) * zoom + (random() - 0.5) * 7,
        w,
        h,
      );
    }
    c.filter = "none";
    c.restore();
  }

  /** A picture gone over with a pencil, stroke by stroke: this large, every hair is one. */
  private pencilled(s: HTMLCanvasElement, way: (x: number, y: number) => number) {
    const c = s.getContext("2d")!,
      { width: w, height: h } = s,
      { data } = c.getImageData(0, 0, w, h),
      at = (x: number, y: number) => (Math.round(y) * w + Math.round(x)) * 4;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.lineCap = "round";
    for (let i = 0; i < 9000; i++) {
      const x = 30 + random() * (w - 60),
        y = 30 + random() * (h - 60),
        a = way(x, y) + (random() - 0.5) * 0.5,
        l = 9 + random() * 17,
        p = at(x, y),
        q = at(x + cos(a) * l, y + sin(a) * l),
        // it stops at an edge
        off = max(...[0, 1, 2, 3].map((k) => Math.abs(data[p + k] - data[q + k])));
      if (data[p + 3] < 250 || off > 46) continue;
      const v = (random() - 0.5) * 44;
      c.strokeStyle = `rgb(${data[p] + v} ${data[p + 1] + v} ${data[p + 2] + v} / .62)`;
      c.lineWidth = 1 + random() * 1.7;
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(x + cos(a) * l, y + sin(a) * l);
      c.stroke();
    }
  }
  /** Before they meet: this takes a moment, and time only stops for the two of them. */
  prepare() {
    this.stills ??= this.portraits();
  }
  /** The two of them, very close up. Drawn once. */
  private portraits() {
    const w = 900,
      h = 520,
      sheet = () => {
        const s = document.createElement("canvas");
        s.width = w;
        s.height = h;
        return s;
      },
      marla = sheet(),
      fishy = sheet(),
      cat = new Cat("tabby", this.look);
    cat.set({
      headX: 0,
      headY: 0,
      yaw: 0.16,
      pupil: 0.5,
      gazeX: 0.7,
      sly: 0.42,
      hipY: 60,
      chestY: 60,
      fnY: 90,
      ffY: 90,
      hnY: 90,
      hfY: 90,
    });
    const m = marla.getContext("2d")!;
    m.setTransform(12.5, 0, 0, 12.5, w * 0.5, h * 0.52);
    cat.face(m);
    this.pencilled(marla, (x, y) => Math.atan2(y - h * 0.62, x - w * 0.52));
    const f = fishy.getContext("2d")!;
    f.setTransform(-1, 0, 0, 1, w * 0.96, h * 0.6);
    f.lineJoin = f.lineCap = "round";
    const k = new Pencil(f, this.look.paper);
    k.seed(3);
    fish(k, 1250, this.look);
    this.pencilled(fishy, () => -0.7);
    return { marla, fishy };
  }
  private cut(t: number) {
    const { ctx: c, look } = this,
      W = innerWidth,
      H = innerHeight,
      half = min(H * 0.075, W * 0.09, 64), // a strip across the page, not a poster
      y = max(half + 30, min(H - half - 30, this.y)),
      ease = (v: number) => 1 - (1 - min(1, max(0, v))) ** 3,
      open = ease(t / 0.14) * (1 - ease((t - CUT + 0.12) / 0.12)),
      n = floor(t * 14);
    this.prepare();
    c.clearRect(0, 0, W, H);
    if (open < 0.02) return;
    const h = half * open,
      tilt = W * 0.035;
    for (const side of [-1, 1]) {
      c.save();
      c.beginPath();
      const mid = W / 2;
      if (side < 0) {
        c.moveTo(0, y - h + tilt);
        c.lineTo(mid + 34, y - h);
        c.lineTo(mid - 34, y + h);
        c.lineTo(0, y + h + tilt);
      } else {
        c.moveTo(mid + 34, y - h);
        c.lineTo(W, y - h - tilt);
        c.lineTo(W, y + h - tilt);
        c.lineTo(mid - 34, y + h);
      }
      c.closePath();
      c.fillStyle = side < 0 ? look.paper : look.ginger;
      c.fill();
      c.clip();
      c.fillStyle = look.lead;
      let seed = n * 31 + side + 7;
      const r = () => {
        seed = (seed * 16807 + 11) % 2147483647;
        return (seed % 1000) / 1000;
      };
      for (let i = 0; i < 26; i++) {
        const py = y - half * 1.4 + r() * half * 2.8,
          len = W * (0.1 + r() * 0.24),
          px = side < 0 ? 0 : W;
        c.beginPath();
        c.moveTo(px, py);
        c.lineTo(px - side * len, py + 1);
        c.lineTo(px, py + 2 + r() * 5);
        c.fill();
      }
      const img = side < 0 ? this.stills!.marla : this.stills!.fishy,
        scale = max((half * 2.5) / img.height, (W * 0.7) / img.width),
        iw = img.width * scale,
        ih = img.height * scale,
        slide = (1 - ease(t / 0.22)) * W * 0.09 - t * 14;
      c.drawImage(
        img,
        (side < 0 ? W * 0.25 - slide : W * 0.75 + slide) - iw / 2,
        y - ih / 2,
        iw,
        ih,
      );
      c.restore();
      c.strokeStyle = look.lead;
      c.lineWidth = 4;
      for (const o of [-1, 1]) {
        c.beginPath();
        c.moveTo(side < 0 ? 0 : W, y + o * h - side * tilt);
        c.lineTo(mid - o * 34, y + o * h);
        c.stroke();
      }
    }
    c.strokeStyle = look.lead;
    c.lineWidth = 6;
    c.lineJoin = "miter";
    c.beginPath();
    for (let i = 0; i <= 6; i++)
      c.lineTo(
        W / 2 + 40 - (i / 6) * 80 + (i % 2 ? 24 : -24) * (i && i < 6 ? 1 : 0),
        y - h - 8 + (i / 6) * (2 * h + 16),
      );
    c.stroke();
    c.strokeStyle = look.paper;
    c.lineWidth = 2;
    c.stroke();
  }
}
