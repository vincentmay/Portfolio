/** Her face. The head it is on is in skull.ts. */
import type { Cat } from "./cat";
import { type Pencil, poly, type Pt } from "./pencil";
import { clamp01, rad, type Spot } from "./shapes";
import { out, skin, turned } from "./skull";
import { mix } from "../motion";
import { LASER } from "./look";
import { fish, FISH } from "../fishy";
import { glasses } from "./outfit";

const { max, min, cos, sin, hypot, PI, abs } = Math;

// --------------------------------------------------------------- her face
/** Her face, on a head whose middle is at (x, y): eyes, nose, mouth, whiskers, and whatever is in her mouth. Seen from `above`, in radians. */
export function drawFace(cat: Cat, k: Pencil, x: number, y: number, dir: number, above = 0) {
  const { pose: p, look, build, coat, ink } = cat,
    calico = coat === "calico",
    ctx = k.c,
    { yaw } = cat.looks,
    [ca, sa] = [cos(above), sin(above)];
  /** Where a place on her head is on the paper. Past the edge of her face it stays on the edge, unless it stands out from her (`r`). */
  const place = (lon: number, lat: number, r = 1): Pt => {
    const v = out(lon, lat),
      t = turned(cat, v);
    let q = turned(cat, skin(cat, v));
    if (t[2] < 0 && r === 1) {
      const l = hypot(t[0], t[1]) || 1;
      q = [(t[0] / l) * build.head[0], (t[1] / l) * build.head[1], 0];
    }
    return [q[0] * r, -q[1] * r * ca + q[2] * r * sa];
  };
  const ring = (m: Spot, n = 22, jag = 0): Pt[] => {
    const c = cos(m.turn ?? 0),
      s = sin(m.turn ?? 0),
      out: Pt[] = [];
    for (let i = 0; i < n; i++) {
      const t = (i / n) * PI * 2,
        j = 1 + (i % 2 ? jag : -jag * 0.5),
        u = cos(t) * m.a * j,
        v = sin(t) * m.b * j;
      out.push(place(m.lon + u * c - v * s, m.lat + u * s + v * c));
    }
    return out;
  };
  /** Round the other side of her head. */
  const gone = (lon: number, lat: number) => turned(cat, out(lon, lat))[2] < 0.04;
  if (cos(yaw) < -0.3) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(p.roll);
  // Eyes. Lids only ever come down evenly, so nobody looks cross.
  for (const side of [-1, 1]) {
    if (cos(yaw + side * build.gap * rad) < 0.16) continue;
    const peeking = p.one > 0.3 && side === (yaw >= 0 ? 1 : -1),
      lon = side * build.gap,
      lat = 1,
      hot = p.glare,
      big = 1 + p.wide * 0.34 + p.awe * 0.2,
      open = max(
        hot > 0.3 ? hot * build.lid : 0,
        peeking
          ? max(p.open * (1 - p.happy), p.one * 0.75) * build.lid
          : p.open * (1 - p.happy) * build.lid,
      ),
      onDark = calico && side > 0,
      lid = onDark ? ink.glow : look.lead;
    const eyes = cat.hand.eyes;
    if (open > 0.16) {
      const a = build.eye[0] * big,
        b = build.eye[1] * big,
        tall = b * mix(0.4, 1, open),
        // a real one is an almond: its outer corner is higher, its inner corner runs down towards her nose
        e = ring({ lon, lat, a, b: tall }, 26).map((q, i): Pt => {
          if (eyes !== "real") return q;
          const u = cos((i / 26) * PI * 2) * side,
            v = sin((i / 26) * PI * 2);
          return place(
            lon + u * a * side * (u < 0 ? 1.12 : 1.02),
            lat + v * tall * (1 - 0.16 * u * u) + u * tall * 0.2 - (u < -0.8 ? (-u - 0.8) * tall * 0.7 : 0),
          );
        }),
        q = poly(e);
      if (onDark && eyes === "round") {
        ctx.strokeStyle = ink.glow;
        ctx.lineWidth = 2.4;
        ctx.stroke(q);
      }
      if (hot > 0.05) {
        ctx.globalAlpha = hot * 0.5;
        ctx.fillStyle = LASER;
        ctx.fill(poly(ring({ lon, lat, a: a * 1.9, b: tall * 1.7 }, 18)));
        ctx.globalAlpha = 1;
      } // it glows through the fur
      ctx.fillStyle = p.wide > 0.5 ? look.paper : ink.eye;
      ctx.fill(q);
      if (eyes === "real" && p.wide < 0.5) {
        // paler round the pupil, darker towards the edge and under her lid
        const [x, y] = place(lon, lat),
          [, top] = place(lon, lat + tall),
          far = Math.abs(top - y) * 1.15,
          g = ctx.createRadialGradient(x, y + far * 0.18, far * 0.2, x, y, far);
        g.addColorStop(0, "#fbf7d866");
        g.addColorStop(0.55, "#fbf7d800");
        g.addColorStop(1, "#4b5a2c88");
        ctx.fillStyle = g;
        ctx.fill(q);
      }
      if (hot > 0.05) {
        ctx.globalAlpha = hot;
        ctx.fillStyle = LASER;
        ctx.fill(q);
        ctx.fillStyle = "#fff4d8";
        ctx.fill(poly(ring({ lon, lat, a: a * 0.5, b: tall * 0.5 }, 14)));
        ctx.globalAlpha = 1;
      }
      const slit = clamp01((0.62 - p.pupil) * 5) * clamp01(1 - p.wide * 3),
        u = p.pupil * (1 - hot) * (1 - p.wide * 0.66),
        gx = lon + p.gazeX * 4.2,
        gy = lat + p.gazeY * 4.2;
      ctx.save();
      ctx.clip(q);
      ctx.fillStyle = look.lead;
      ctx.fill(
        poly(
          ring(
            {
              lon: gx,
              lat: gy,
              a: a * 0.8 * u * (1 - slit * 0.55),
              b: b * 0.92 * mix(u, 0.8, slit),
            },
            18,
          ),
        ),
      );
      const shine = min(1, u / 0.55);
      if (shine > 0.1) {
        ctx.fillStyle = look.paper;
        ctx.fill(
          poly(
            ring(
              {
                lon: gx - 3.8,
                lat: gy + tall * 0.36 * u,
                a: 3.2 * shine * (1 + p.awe * 0.5),
                b: 4.2 * shine * (1 + p.awe * 0.5),
              },
              10,
            ),
          ),
        );
        if (p.awe > 0.3)
          ctx.fill(poly(ring({ lon: gx + 4.6, lat: gy - tall * 0.34 * u, a: 2.4, b: 3 }, 8)));
      }
      const shade = max(p.sly, p.lid);
      if (p.lock > 0.05) {
        const low = p.lock * b * 0.78,
          inner = side > 0 ? lon - a - 4 : lon + a + 4,
          outer = side > 0 ? lon + a + 4 : lon - a - 4,
          w = [
            place(outer, lat + b + 8),
            place(outer, lat + b - low * 0.5),
            place(inner, lat + b - low * 1.15),
            place(inner, lat + b + 8),
          ];
        ctx.fillStyle = calico ? (side > 0 ? ink.base : ink.warm) : ink.base;
        ctx.fill(poly(w));
        k.line(w.slice(1, 3), 2.4, look.lead, { passes: 1, wobble: 0.12 });
      }
      /* locked in */ if (p.wink > 0.05) {
        const up = p.wink * b * 0.62,
          w = [
            place(lon - a - 3, lat - b - 5),
            place(lon - a - 3, lat - b + up * 0.7),
            place(lon, lat - b + up * 1.25),
            place(lon + a + 3, lat - b + up * 0.7),
            place(lon + a + 3, lat - b - 5),
          ];
        ctx.fillStyle = calico ? (side > 0 ? ink.base : ink.warm) : ink.base;
        ctx.fill(poly(w));
        k.line(w.slice(1, 4), 2, look.lead, { passes: 1, wobble: 0.15 });
      }
      if (shade > 0.05) {
        const cut = [
          place(lon - a - 3, lat + b + 5),
          place(lon + a + 3, lat + b + 5),
          place(lon + a + 3, lat + b - shade * b * 1.02),
          place(lon - a - 3, lat + b - shade * b * 1.02),
        ];
        ctx.fillStyle = calico ? (side > 0 ? ink.base : ink.warm) : ink.base;
        ctx.fill(poly(cut));
        k.line(cut.slice(2), 2.2, look.lead, { passes: 1, wobble: 0.15 });
      }
      ctx.restore();
      if (eyes === "round") k.line(e, 1.4, look.lead, { closed: true, wobble: 0.2 });
      else if (eyes === "real") {
        k.line(e, 1, look.lead, { closed: true, wobble: 0.15 });
        k.line(side > 0 ? e.slice(0, 15) : [...e.slice(0, 15)].reverse(), 1.7, look.lead, { wobble: 0.15, passes: 1 }); // her upper lid
      }
    } else {
      const up = p.happy > 0.5 ? 1 : -1;
      k.line(
        [
          place(lon - 12, lat - 4 * up),
          place(lon - 6, lat + 3.6 * up),
          place(lon, lat + 5.6 * up),
          place(lon + 6, lat + 3.6 * up),
          place(lon + 12, lat - 4 * up),
        ],
        1.9,
        lid,
        { wobble: 0.25 },
      );
    }
  }
  if (cat.dressed && !calico && cos(yaw) > 0.12) glasses(cat, k, { place, gone, yaw });
  // Whiskers: hers are famously long and white, so they get an edge to show on paper
  const fine = cat.hand.eyes === "real",
    many = fine ? 5 : 3;
  for (const s of [-1, 1])
    if (cos(yaw + s * 0.6) > 0.04)
      for (let n = 0; n < many; n++) {
        const i = (n / (many - 1)) * 2,
          l = -20 - i * 7,
          f = p.fan,
          shut = max(0, -f),
          root = place(s * (30 + (n % 2) * 6 + p.pads * 3), l),
          tip = place(
            s * (70 - f * (f > 0 ? 12 : 34)) + p.sway * 46,
            l + 6 - i * 7 * (1 + f * 0.55) + max(0, f) * 14 - p.droop * 15,
            (calico ? 1.95 : fine ? 1.8 : 1.5) * (fine ? 1.12 - (n % 2) * 0.16 : 1) * (1 - shut * 0.24),
          ),
          w: Pt[] = [
            root,
            [
              (root[0] + tip[0]) / 2 - s * shut * 2,
              (root[1] + tip[1]) / 2 - 3 - max(0, f) * 2 - p.droop * 2,
            ],
            tip,
          ],
          pale = calico || fine;
        k.line(w, pale ? (fine ? 1.1 : 1.5) : 0.9, look.lead, {
          passes: 1,
          alpha: pale ? (fine ? 0.4 : 0.45) : 0.6,
          wobble: 0.2,
        });
        if (pale) k.line(w, fine ? 0.6 : 0.8, "#fffdf6", { passes: 1, alpha: 1, wobble: 0.2 });
      }

  if (cos(yaw) < 0.12) {
    ctx.restore();
    return;
  }
  if (cat.carrying) drawMouthful(cat, k, place, dir);
  // Nose, and a mouth that turns up at the ends
  const up = p.nose * 2.2,
    nose = [
      place(-6 - up * 0.4, -18.6 + up),
      place(0, -17.4 + up * 0.6),
      place(6 + up * 0.4, -18.6 + up),
      place(1.8, -25.6 + up * 0.5),
      place(-1.8, -25.6 + up * 0.5),
    ],
    m = 1 + p.pads * 0.22;
  ctx.fillStyle = ink.nose;
  ctx.fill(poly(nose));
  k.line(nose, 1.1, look.lead, { closed: true, passes: 1, wobble: 0.15 });
  if (p.jaw > 0.08) {
    const m = ring({ lon: 0, lat: -40 - p.jaw * 7, a: 7 + p.jaw * 5, b: 11 * p.jaw }, 18),
      q = poly(m);
    ctx.fillStyle = "#5b2a28";
    ctx.fill(q);
    ctx.save();
    ctx.clip(q);
    ctx.fillStyle = look.blush;
    ctx.fill(poly(ring({ lon: 0, lat: -49 - p.jaw * 9, a: 8, b: 7 * p.jaw })));
    if (p.puff > 0.5 && p.jaw > 0.4) {
      ctx.fillStyle = ink.white;
      for (const s of [-1, 1])
        ctx.fill(
          poly([
            place(s * 8.5, -32 - p.jaw * 3),
            place(s * 3, -32 - p.jaw * 3),
            place(s * 5.8, -44 - p.jaw * 5),
          ]),
        );
    }
    ctx.restore();
    k.line(m, 1.2, look.lead, { closed: true, passes: 1, wobble: 0.2 });
  } else {
    if (p.tongue > 0.1) {
      const l = 6 + p.tongue * 9,
        o = p.lap * 11,
        y = -35 + abs(p.lap) * 5,
        e = [
          place(o - 4, y),
          place(o * 1.3 - 4.4, y - l * 0.7),
          place(o * 1.4, y - 1 - l),
          place(o * 1.3 + 4.4, y - l * 0.7),
          place(o + 4, y),
        ];
      ctx.fillStyle = look.blush;
      ctx.fill(poly(e));
      k.line(e, 1, look.lead, { passes: 1, wobble: 0.15 });
    } // comes out from under the lip and goes back in
    if (p.wink > 0.4) {
      k.line([place(0, -25), place(0, -32)], 1.2, look.lead, { passes: 1, wobble: 0.15 });
      k.line(
        [place(-10, -33), place(-3, -36), place(5, -35), place(13, -29), place(16, -24)],
        1.6,
        look.lead,
        { wobble: 0.2 },
      );
      k.line([place(14, -22), place(18, -25)], 1.2, look.lead, { passes: 1, wobble: 0.1 });
      ctx.restore();
      return;
    } // she has a plan
    if (p.lock > 0.5) {
      k.line([place(0, -25), place(0, -32)], 1.2, look.lead, { passes: 1, wobble: 0.15 });
      k.line([place(-8, -35), place(0, -33), place(8, -35)], 1.5, look.lead, { wobble: 0.15 });
      ctx.restore();
      return;
    }
    if (p.sly > 0.4 || p.fan < -0.22) {
      k.line([place(0, -25), place(0, -33)], 1.2, look.lead, { passes: 1, wobble: 0.15 });
      k.line([place(-9, -36), place(0, -33.5), place(9, -35.5)], 1.4, look.lead, { wobble: 0.2 });
      ctx.restore();
      return;
    } // not amused
    k.line([place(0, -25), place(0, -32)], 1.2, look.lead, { passes: 1, wobble: 0.15 });
    k.line(
      [
        place(0, -32),
        place(4.5 * m, -37 * m + 37 * (m - 1) * 0.8),
        place(9.5 * m, -36),
        place(14 * m, -30.5),
      ],
      1.3,
      look.lead,
      { wobble: 0.2 },
    );
    k.line(
      [
        place(0, -32),
        place(-4.5 * m, -37 * m + 37 * (m - 1) * 0.8),
        place(-9.5 * m, -36),
        place(-14 * m, -30.5),
      ],
      1.3,
      look.lead,
      { wobble: 0.2 },
    );
  }
  ctx.restore();
}

/** How high the middle of Fishy is when he lies on the ground. */
const REST = 10;

/** Fishy hangs across her mouth, gripped in the middle. Her lip closes over him. */
export function drawMouthful(
  cat: Cat,
  k: Pencil,
  place: (lon: number, lat: number, r?: number) => Pt,
  dir: number,
) {
  const at = place(0, -46, 1.06),
    ctx = k.c;
  ctx.save();
  ctx.translate(at[0], at[1] + 9);
  let droop = 1;
  const m = ctx.getTransform(),
    f = cat.feet;
  if (f) {
    // putting him down: he straightens out as he touches the floor, and never goes through it
    const high = (f.f - m.f) / f.d;
    droop = clamp01((high - REST) / 10);
    if (high < REST) ctx.translate(0, ((high - REST) * f.d) / m.d);
    cat.held = [(m.e - f.e) / f.a, -max(high, REST)];
  }
  ctx.rotate(sin(cat.time * 3) * 0.05 * droop);
  ctx.scale(dir < 0 ? -1 : 1, 1);
  fish(k, FISH, cat.look, cat.time, droop);
  ctx.restore();
  const lip = [
    place(-20, -24),
    place(-20, -38),
    place(-9, -44),
    place(0, -38),
    place(9, -44),
    place(20, -38),
    place(20, -24),
  ];
  k.fill(poly(lip));
  k.line(
    [
      place(-21, -34),
      place(-15, -42),
      place(-7, -43),
      place(0, -37),
      place(7, -43),
      place(15, -42),
      place(21, -34),
    ],
    1.4,
    cat.look.lead,
  );
}
