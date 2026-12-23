/** What she is asleep about, in a pencilled bubble over her head. Marla has Fishy in there. Manuka has dinner. */
import type { Resident } from "../resident";
import { box, Pencil, poly, type Pt } from "../../drawing/pencil";
import { clamp, clamp01, ease } from "../../lib/maths";
import { fish } from "../rig/fishy";
import { calm } from "../../lib/device";
import { view } from "../../lib/view";

const { sin, cos, abs, floor, max, min, PI } = Math;

/** The canvas, in her units, and where in it her head is. */
const W = 190,
  H = 160,
  FOOT = 150,
  LONG = 7;
/** The middle of the bubble, as seen from her head. */
const AT: Pt = [31, -79];

/** Is there anything to read where the bubble would go? */
function words(x: number, y: number, w: number, h: number) {
  const r = document.createRange();
  for (const el of document.querySelectorAll("h1,h2,h3,p,li,a,figcaption")) {
    r.selectNodeContents(el);
    for (const b of r.getClientRects())
      if (b.right > x && b.left < x + w && b.bottom > y && b.top < y + h) return true;
  }
  return false;
}

/** Up she drifts, if there is room for it over her head and nobody else is dreaming. */
export function dreamOf(c: Resident): Dream | undefined {
  if (calm.matches || c.other.dream) return;
  const { size: s, other: o } = c,
    d = c.cat.facing,
    hx = c.x + c.cat.pose.headX * d * s,
    hy = c.y + (c.cat.pose.headY - 20) * s,
    near = abs(o.x - hx) < 190 * s && abs(o.y - c.y) < 140 * s && o.mode !== "away";
  // not over the other one's head, and not out of the window
  let side = near ? -Math.sign(o.x - c.x) || 1 : d;
  const fits = (k: number) => hx + (AT[0] - 62) * k * s > view.x + 4 && hx + (AT[0] + 62) * k * s < view.x + view.w - 4;
  if (!fits(side)) side = near ? 0 : -side;
  if (!side || !fits(side)) return;
  const x = hx + (AT[0] * side - 60) * s - view.x,
    y = hy + (AT[1] - 42) * s - view.y;
  if (y < 8 || words(x, y, 120 * s, 84 * s)) return;
  return new Dream(c, hx, hy, side);
}

export class Dream {
  t = 0;
  private woke = -1;
  private due = 0;
  private readonly canvas = document.createElement("canvas");
  private readonly k: Pencil;
  private readonly dpr = min(2, devicePixelRatio || 1);

  constructor(
    private readonly c: Resident,
    x: number,
    y: number,
    private readonly side: number,
  ) {
    const { size: s } = c;
    Object.assign(this.canvas, { width: W * s * this.dpr, height: H * s * this.dpr });
    this.canvas.style.cssText = `position:absolute;left:${x - (W / 2) * s}px;top:${y - FOOT * s}px;width:${W * s}px;height:${H * s}px;pointer-events:none`;
    c.world.layer.append(this.canvas);
    this.k = new Pencil(this.canvas.getContext("2d")!, c.cat.look.paper);
  }

  /** How deep in it she is: that far it gets into her paws. */
  get deep() {
    return this.woke < 0 ? ease((this.t - 1) / 0.6) * (1 - ease((this.t - LONG + 0.9) / 0.4)) : 0;
  }
  /** And gone. */
  wake() {
    if (this.woke < 0) this.woke = this.t;
  }
  /** False once there is nothing left of it. */
  update(dt: number) {
    this.t += dt;
    if (this.t > LONG || (this.woke >= 0 && this.t > this.woke + 0.22)) {
      this.canvas.remove();
      return false;
    }
    if ((this.due -= dt) < 0) {
      this.due = 1 / 14;
      this.draw();
    }
    return true;
  }

  private draw() {
    const { k, t, side, c: her } = this,
      { size: s, marla } = her,
      { lead, paper, ginger } = her.cat.look,
      ctx = k.c,
      woken = this.woke < 0 ? 0 : clamp01((t - this.woke) / 0.2),
      end = ease((t - LONG + 0.5) / 0.4);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, W * s * this.dpr, H * s * this.dpr);
    const z = s * this.dpr;
    ctx.setTransform(z, 0, 0, z, (W / 2) * z, FOOT * z);
    ctx.globalAlpha = k.fade = 1 - woken;
    k.seed(floor(t * 4) + 3);
    // two small ones, and then the big one: it swells a little too far and settles
    for (const [x, y, r, at] of [
      [6, -13, 3, 0],
      [14, -30, 5.4, 0.28],
    ]) {
      const g = ease((t - at) / 0.25) * (1 - ease((t - LONG + 0.35 - at * 0.6) / 0.2)) * (1 + woken * 0.5);
      if (g < 0.05) continue;
      const pts = Array.from({ length: 15 }, (_, i): Pt => {
        const a = (i / 14) * PI * 2;
        return [side * x + cos(a) * r * g, y + sin(t * 2 + x) + sin(a) * r * 0.86 * g];
      });
      ctx.fillStyle = paper;
      ctx.fill(poly(pts));
      k.line(pts, 1.5, lead, { wobble: 0.3 });
    }
    const u = clamp01((t - 0.55) / 0.5),
      g = (u < 1 ? 1 - (1 - u) ** 3 + sin(u * PI) * 0.12 : 1) * (1 - end) * (1 + woken * 0.16);
    if (g < 0.03) return;
    const n = 90,
      cloud = Array.from({ length: n + 1 }, (_, i): Pt => {
        const a = (i / n) * PI * 2 - 0.4,
          bump = 1 + 0.17 * abs(sin(a * 4.5)) + 0.02 * sin(t * 2.4 + a * 3); // it breathes with her
        return [cos(a) * 48 * bump, sin(a) * 29 * bump];
      }),
      inside = poly(cloud);
    ctx.save();
    ctx.translate(side * AT[0], AT[1] + sin(t * 1.7) * 1.4);
    ctx.scale(g, g);
    ctx.fillStyle = paper;
    ctx.fill(inside);
    // a little weight along the bottom of it
    ctx.save();
    ctx.beginPath();
    ctx.rect(-70, 15, 140, 40);
    ctx.clip();
    k.shade(inside, box(cloud), 0.7, 4.6, 1, lead, 0.16 * (1 - woken));
    ctx.restore();
    ctx.save();
    ctx.clip(inside);
    if (marla) this.fishy(t - 1.05);
    else this.dinner(t - 1.05, ginger, lead);
    ctx.restore();
    k.line(cloud, 1.9 / g, lead, { wobble: 0.35 });
    ctx.restore();
  }

  /** He swims. In there he always could. Past her, round, and back, closer; and then he looks at her. */
  private fishy(t: number) {
    const { k, side, c } = this,
      ctx = k.c,
      { lead, ginger } = c.cat.look,
      a = clamp(t, 0, 4.4) * 1.72 - PI / 2,
      way = cos(a) * side,
      turn = clamp(way * 3.2, -1, 1), // narrow for a moment on his way round
      near = ease((t - 2.6) / 1.4);
    ctx.save();
    ctx.translate(sin(a) * 25 * side * (1 - near * 0.55), 1 + sin(t * 3.1) * 3.2);
    ctx.rotate(sin(t * 3.1 + 0.9) * 0.1);
    ctx.scale((abs(turn) < 0.16 ? 0.16 : abs(turn)) * (turn < 0 ? -1 : 1), 1);
    fish(k, 40 + near * 13, c.cat.look, t * 2.2, 0.35);
    ctx.restore();
    // bubbles, from where he has just been
    for (let i = 0; i < 4; i++) {
      const u = (t * 0.55 + i * 0.27) % 1,
        x = (sin(i * 4.1) * 30 + sin(t * 3 + i) * 1.6) * side,
        r = 1.2 + (i % 2) + u;
      if (t < 0.4) continue;
      const pts = Array.from({ length: 9 }, (_, j): Pt => [x + cos((j / 8) * PI * 2) * r, 18 - u * 46 + sin((j / 8) * PI * 2) * r]);
      k.line(pts, 0.9, lead, { passes: 1, wobble: 0.15, alpha: 0.7 * (1 - u) });
    }
    const love = ease((t - 3.3) / 0.35);
    if (love > 0.02) heart(k, 33 * side, -13 - sin(t * 2) * 1.5, 8.5 * love, ginger, lead);
  }

  /** It rains into her bowl. It is a big bowl. It is not big enough, which is the best part. */
  private dinner(t: number, ginger: string, lead: string) {
    const { k } = this,
      ctx = k.c,
      full = clamp01((t + 0.4) / 3.2),
      piece = (x: number, y: number, a: number, i: number) => {
        const pts = Array.from({ length: 8 }, (_, j): Pt => {
          const q = (j / 7) * PI * 2 + a;
          return [x + cos(q) * (3.3 + (i % 3) * 0.3), y + sin(q) * 2.7];
        });
        ctx.fillStyle = i % 4 ? "#b07a48" : "#8f5c33";
        ctx.fill(poly(pts));
        k.line(pts, 1, lead, { passes: 1, wobble: 0.2 });
      };
    // the heap: row after row, each one narrower, until it slides off at the sides
    const rows = [8, 7, 6, 5, 3, 2];
    let i = 0;
    const all = rows.reduce((a, b) => a + b, 0) * full;
    for (const [r, count] of rows.entries())
      for (let j = 0; j < count && i < all; j++, i++)
        piece((j - (count - 1) / 2) * 5.2 + sin(i * 7.3) * 0.9, 7 - r * 3.7 + cos(i * 5.1) * 0.8, i, i);
    for (let j = 0; j < 5; j++) {
      // still coming
      const u = (t * 1.5 + j * 0.23) % 1,
        out = full > 0.96;
      if (t < 0.05 || t > 5) continue;
      const x = sin(floor(t * 1.5 + j * 0.23) * 3.7 + j * 2.4) * (out ? 11 : 15),
        top = 7 - 3.7 * 5.2 * full;
      if (!out || u < 0.5) piece(x * (out ? 0.6 : 1), -40 + (top + 40) * (out ? u * 2 : u) ** 1.5, t * 6 + j, j);
      else {
        const v = u * 2 - 1,
          d = j % 2 ? 1 : -1;
        piece(x * 0.6 + d * v * 34, top - sin(v * PI) * 7 + v * v * 34, t * 8 + j, j);
      }
    }
    const bowl: Pt[] = [
        [-26, 6],
        [26, 6],
        [21, 22],
        [17, 24],
        [-17, 24],
        [-21, 22],
      ],
      path = poly(bowl);
    ctx.fillStyle = ginger;
    ctx.fill(path);
    k.shade(path, box(bowl), 0.75, 3.4, 1, lead, 0.3);
    k.line([...bowl, bowl[0], bowl[1]], 1.7, lead, { wobble: 0.3 });
    // whose it is
    ctx.fillStyle = this.c.cat.look.paper;
    ctx.save();
    ctx.translate(0, 15);
    ctx.beginPath();
    ctx.ellipse(0, 1.6, 3.4, 2.7, 0, 0, 7);
    for (const [x, y] of [
      [-4.4, -1.4],
      [-1.6, -3.4],
      [1.6, -3.4],
      [4.4, -1.4],
    ]) {
      ctx.moveTo(x + 1.3, y);
      ctx.arc(x, y, 1.35, 0, 7);
    }
    ctx.fill();
    ctx.restore();
    const wow = ease((t - 3.4) / 0.3);
    if (wow > 0.02) heart(k, 34, -14 - sin(t * 2.2) * 1.5, max(0, 8 * wow), ginger, lead);
  }
}

function heart(k: Pencil, x: number, y: number, r: number, color: string, lead: string) {
  const pts = Array.from({ length: 25 }, (_, i): Pt => {
      const a = (i / 24) * PI * 2;
      return [x + (r / 16) * 16 * sin(a) ** 3, y - (r / 16) * (13 * cos(a) - 5 * cos(2 * a) - 2 * cos(3 * a) - cos(4 * a))];
    }),
    path = poly(pts);
  k.c.fillStyle = color;
  k.c.fill(path);
  k.shade(path, box(pts), 0.8, 2.8, 0.9, k.paper, 0.5);
  k.line(pts, 1.4, lead, { wobble: 0.2 });
}
