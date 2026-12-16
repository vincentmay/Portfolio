/**
 * What they wear to work. Marla is head of user research: round glasses and a bow tie.
 * Manuka is on call: a headset, with the microphone at the corner of her mouth.
 * Everything sits on the same ellipsoid as her face, so it turns with her head.
 */
import type { Cat } from "./cat";
import { type Pencil, poly, type Pt } from "./pencil";

const { cos, sin, PI } = Math;
const rad = PI / 180;

/** A cushion, a band: the colour the site writes its accents in. */
const ACCENT = "#6f72dc";

type Face = {
  /** A point on her head, by longitude and latitude in degrees. */
  place: (lon: number, lat: number, r?: number) => Pt;
  /** Round the other side of her head. */
  gone: (lon: number, lat: number) => boolean;
  yaw: number;
  /** She has turned her back on us. */
  back: boolean;
};

export function drawOutfit(cat: Cat, k: Pencil, face: Face) {
  if (cat.coat !== "tabby") headset(cat, k, face);
  else if (!face.back) glasses(cat, k, face);
}

/** Round frames over both eyes, a bridge over her nose, and the arms back to her ears. */
function glasses(cat: Cat, k: Pencil, { place, gone, yaw }: Face) {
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
    ctx.restore(); // a little glare in the glass
    k.line(
      [place(lon - a * 0.45, lat + b * 0.55), place(lon - a * 0.15, lat + b * 0.72)],
      1.3,
      look.paper,
      { passes: 1, wobble: 0.1, alpha: 0.9 },
    );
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

/** A band over the top of her head, a cushion on each ear, and a microphone to talk into at six in the morning. */
function headset(cat: Cat, k: Pencil, { place, gone, yaw, back }: Face) {
  const { look } = cat,
    ctx = k.c,
    band = [-84, -66, -36, 0, 36, 66, 84].map((lon) =>
      place(lon, 34 + 50 * cos((lon / 84) * (PI / 2))),
    );
  k.line(band, 4.6, look.lead, { passes: 1, wobble: 0.15 });
  k.line(band, 2.4, ACCENT, { passes: 1, wobble: 0.1 });
  const near = yaw <= 0 ? 1 : -1;
  for (const side of [-near, near]) {
    if (gone(side * 82, 14)) continue;
    const [x, y] = place(side * 84, 14),
      cushion = new Path2D();
    cushion.ellipse(x, y, 6.4, 9, 0, 0, PI * 2);
    ctx.fillStyle = ACCENT;
    ctx.fill(cushion);
    ctx.strokeStyle = look.lead;
    ctx.lineWidth = 1.9;
    ctx.stroke(cushion);
    if (side !== near || back) continue;
    const boom = [place(side * 84, 8), place(side * 66, -22), place(side * 40, -38), place(side * 22, -40)];
    k.line(boom, 1.9, look.lead, { passes: 1, wobble: 0.1 });
    const [mx, my] = boom[boom.length - 1],
      mic = new Path2D();
    mic.ellipse(mx, my, 3.6, 3, 0, 0, PI * 2);
    ctx.fillStyle = look.lead;
    ctx.fill(mic);
  }
}

/** A bow tie under her chin, where a collar would be. */
export function drawBow(cat: Cat, k: Pencil, chin: number) {
  if (cat.coat !== "tabby") return;
  const { look } = cat,
    ctx = k.c,
    y = chin - 1,
    wing = (s: number): Pt[] => [
      [0, y],
      [s * 11, y - 6.5],
      [s * 12.5, y + 6.5],
    ],
    knot = new Path2D();
  for (const s of [-1, 1]) {
    const w = poly(wing(s));
    ctx.fillStyle = ACCENT;
    ctx.fill(w);
    k.line(wing(s), 1.8, look.lead, { closed: true, passes: 1, wobble: 0.15 });
  }
  knot.ellipse(0, y, 3.4, 4, 0, 0, PI * 2);
  ctx.fillStyle = ACCENT;
  ctx.fill(knot);
  ctx.strokeStyle = look.lead;
  ctx.lineWidth = 1.7;
  ctx.stroke(knot);
}
