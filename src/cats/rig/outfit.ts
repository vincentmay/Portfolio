/**
 * What they wear to work. Marla dresses for a keynote: black turtleneck, jeans and round glasses.
 * Manuka wears a pinstripe suit, a white shirt and a red tie.
 * The clothes are cut from her own outline, so they bend, sit and stretch with her.
 */
import type { Cat } from "./cat";
import { type Pencil, poly, type Pt } from "./pencil";

const { cos, sin, PI } = Math;
const rad = PI / 180;

/** Top and bottom for each of them; the weave runs through the cloth in the colour of the paper. */
const CLOTH = {
  tabby: { top: "#29272b", low: "#56709a" },
  calico: { top: "#3f4b68", low: "#3f4b68" },
};

/** Fill one part of her with cloth. It runs inside the clip of that part, so it never spills. */
export function cloth(cat: Cat, c: CanvasRenderingContext2D, low: boolean) {
  const suit = cat.coat === "calico",
    step = suit ? 7 : low ? 5 : 3.6; // pinstripes, denim twill, a ribbed knit
  c.fillStyle = CLOTH[cat.coat][low ? "low" : "top"];
  c.fillRect(-160, -200, 320, 400);
  c.strokeStyle = cat.look.paper;
  c.globalAlpha = suit ? 0.3 : low ? 0.16 : 0.07;
  c.lineWidth = suit ? 0.8 : 1;
  c.beginPath();
  for (let x = -160; x < 160; x += step) {
    c.moveTo(x, -200);
    c.lineTo(low && !suit ? x + 60 : x, 200);
  }
  c.stroke();
  c.globalAlpha = 1;
}

/** What shows under her chin: a rolled collar, or a shirt and tie. Drawn before her head, so her chin rests on it. */
export function collar(cat: Cat, k: Pencil, RX: number, RY: number, yaw: number) {
  const ctx = k.c,
    lead = cat.look.lead,
    y = RY * 0.8,
    x = sin(yaw) * RX * 0.35;
  if (cat.coat === "tabby") {
    const roll = new Path2D();
    roll.ellipse(x * 0.5, y, RX * 0.92, 7.5, 0, 0, PI * 2);
    ctx.fillStyle = CLOTH.tabby.top;
    ctx.fill(roll);
    ctx.strokeStyle = lead;
    ctx.lineWidth = 2.2;
    ctx.stroke(roll);
    k.line(
      [-0.6, -0.3, 0, 0.3, 0.6].map((t): Pt => [x * 0.5 + t * RX, y + 4.5 - t * t * 4]),
      1,
      cat.look.paper,
      { passes: 1, alpha: 0.35, wobble: 0.1 },
    ); // the fold
    return;
  }
  if (cos(yaw) < 0.2) return; // from behind there is only jacket
  const top = y + 3,
    shirt: Pt[] = [
      [x - 14, top - 4],
      [x - 6, top + 3],
      [x + 6, top + 3],
      [x + 14, top - 4],
      [x, top + 20],
    ],
    tie: Pt[] = [
      [x - 2.6, top + 4],
      [x + 2.6, top + 4],
      [x + 4.8, top + 22],
      [x, top + 27],
      [x - 4.8, top + 22],
    ],
    knot = new Path2D();
  ctx.fillStyle = "#f7f3ea";
  ctx.fill(poly(shirt));
  k.line(shirt, 1.6, lead, { closed: true, passes: 1, wobble: 0.15 });
  ctx.fillStyle = "#c94a3c";
  ctx.fill(poly(tie));
  k.line(tie, 1.6, lead, { closed: true, passes: 1, wobble: 0.15 });
  knot.ellipse(x, top + 3, 3.6, 3, 0, 0, PI * 2);
  ctx.fill(knot);
  ctx.strokeStyle = lead;
  ctx.lineWidth = 1.5;
  ctx.stroke(knot);
}

type Face = {
  /** A point on her head, by longitude and latitude in degrees. */
  place: (lon: number, lat: number, r?: number) => Pt;
  /** Round the other side of her head. */
  gone: (lon: number, lat: number) => boolean;
  yaw: number;
};

/** Round frames over both eyes, a bridge over her nose, and the arms back to her ears. */
export function glasses(cat: Cat, k: Pencil, { place, gone, yaw }: Face) {
  const { build, look } = cat,
    ctx = k.c,
    gap = build.gap,
    a = build.eye[0] + 6,
    b = build.eye[1] + 5,
    lat = 2;
  for (const side of [-1, 1]) {
    const lon = side * gap;
    if (cat.round && cos(yaw + lon * rad) < 0.16) continue;
    const rim: Pt[] = Array.from({ length: 24 }, (_, i) => {
      const t = (i / 24) * PI * 2;
      return place(lon + cos(t) * a, lat + sin(t) * b);
    });
    ctx.save();
    ctx.globalAlpha = 0.16;
    ctx.fillStyle = look.paper;
    ctx.fill(poly(rim));
    ctx.restore();
    k.line(
      [place(lon - a * 0.45, lat + b * 0.55), place(lon - a * 0.15, lat + b * 0.72)],
      1.3,
      look.paper,
      { passes: 1, wobble: 0.1, alpha: 0.9 },
    ); // a little glare in the glass
    k.line(rim, 2.1, look.lead, { closed: true, wobble: 0.2, passes: 2 });
    if (!gone(side * (gap + a + 30), lat + 4))
      k.line(
        [place(side * (gap + a), lat + 3), place(side * (gap + a + 16), lat + 7), place(side * 86, lat + 10)],
        1.6,
        look.lead,
        { passes: 1, wobble: 0.2 },
      );
  }
  if (!gone(0, lat + 9))
    k.line(
      [place(-gap + a, lat + 4), place(0, lat + 9), place(gap - a, lat + 4)],
      1.8,
      look.lead,
      { passes: 1, wobble: 0.15 },
    );
}
