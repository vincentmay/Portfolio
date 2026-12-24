/**
 * The line that leads down: out of the star under the hill, past the pictures, the portrait and the
 * race, to the hill at the end. Where it goes is worked out once for a layout; it is drawn in bands,
 * and something travels along it.
 */
import { INDIGO, INK } from "../drawing/colours";
import { wrapAngle } from "../lib/maths";
import { pace } from "../lib/pace";
import { seeded } from "../lib/random";
import { view } from "../lib/view";
import type { Field } from "./field";
import type { Land, Winter } from "./land";
import { find } from "./page";

type Root = {
  pts: Float32Array;
  w: number;
  main: boolean;
  y0: number;
  y1: number;
};
/** How tall a band is. */
const BAND = 1024;
/** Milliseconds from one step of what travels along them to the next. */
const STEP = 90;

/** Where every root goes: all of them in pieces, and the ones that lead down whole. */
function plant(root: HTMLElement, { w: W, h: H }: Land, { floor }: Field) {
  const $ = (selector: string) => find(root, selector),
    r = seeded(77),
    gutter = Math.max(7, parseFloat(getComputedStyle($(".deep")).paddingLeft) - (W < 700 ? 13 : 26)),
    roots: Root[] = [],
    mains: Root[] = [];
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
  const s = doc($(".seed")),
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
        // the short way: no circling round it
        dir += wrapAngle(want - dir) * 0.24 + (r() - 0.5) * (left < 90 ? 0.4 : 0.85);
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
  return { roots, mains, seedAt };
}

/**
 * The roots are drawn once, in bands of the page that scroll along with it. A sheet of paper
 * lies over whatever you have not read yet and moves down as you do. `tall` is how tall the page is.
 * Something travels along them, unless everything is to keep `still`. Between two steps of it, and as
 * long as nobody scrolls, nothing runs. In `winter` lights hang on them, and it puts them on as it goes by.
 */
export function rootsIn(root: HTMLElement, tall: () => number, still: boolean, signal: AbortSignal, winter?: Winter) {
  const bands = new Map<number, HTMLCanvasElement>(),
    bed = find(root, "#roots"),
    sheet = bed.appendChild(document.createElement("i")),
    glow = bed.appendChild(document.createElementNS("http://www.w3.org/2000/svg", "svg")),
    dpr = Math.min(1.5, devicePixelRatio || 1);
  let hill: Land,
    plan: ReturnType<typeof plant>,
    /** The lights on every main root. */
    lamps: ReturnType<Winter["strung"]>[] = [],
    /** How far down the page they have grown. */
    front = 0,
    /** The next band to draw, when there is nothing else to do. */
    ahead = -1,
    lastY = -1,
    /** When what travels last took a step. */
    pulse = 0;
  function band(i: number) {
    const t = document.createElement("canvas");
    t.width = Math.ceil(hill.w * dpr);
    t.height = BAND * dpr;
    t.style.cssText = `top:${i * BAND}px;height:${BAND}px`;
    const x = t.getContext("2d")!;
    x.setTransform(dpr, 0, 0, dpr, 0, -i * BAND * dpr);
    x.lineCap = x.lineJoin = "round";
    const top = i * BAND;
    for (const r of plan.roots) {
      if (r.y1 < top - 40 || r.y0 > top + BAND + 40) continue;
      const p = r.pts,
        n = p.length / 2;
      const near =
        Math.hypot(
          (p[0] + p[p.length - 2]) / 2 - plan.seedAt.x,
          (p[1] + p[p.length - 1]) / 2 - plan.seedAt.y,
        ) <
        hill.h * 0.23;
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
    winter?.hang(x, lamps.flat().filter(({ y }) => y > top - 30 && y < top + BAND + 30), still);
    bands.set(i, t);
    bed.insertBefore(t, sheet);
  }
  const clear = () => {
    for (const t of bands.values()) t.remove();
    bands.clear();
    glow.replaceChildren();
  };
  /** One band at a time, the ones in the window first, then the next one down. Far ones are let go. */
  function draw() {
    const top = view.y,
      h = view.h;
    bed.style.visibility = top < 4 ? "hidden" : "visible";
    if (top < 4) return;
    const last = Math.floor((tall() - 1) / BAND);
    const reach = top + h * 0.9;
    if (reach > front) {
      front = reach;
      sheet.style.transform = `translateY(${Math.max(front - 130, hill.below).toFixed(0)}px)`; // never over the hill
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
  /** Something travels down to the work. */
  function travel(now: number) {
    const top = view.y,
      h = view.h;
    for (const [i, r] of plan.mains.entries()) {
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
    if (winter) light(now);
  }
  /** The lights it is just passing are on, and here and there another one. */
  function light(now: number) {
    const on = lamps.flatMap((all, i) => {
      const at = ((now / 1000) * 34 + i * 41) % (plan.mains[i].pts.length / 2 + 90);
      return all.filter(
        (l) =>
          l.y > view.y - 20 &&
          l.y < Math.min(view.y + view.h + 20, front - 60) &&
          ((at > l.at - 1 && at < l.at + 16) || Math.sin(now * 0.0011 + l.n * 2.4) > 0.82),
      );
    });
    let n = plan.mains.length;
    for (const [hue, d] of Object.entries(winter!.shine(on, Math.floor(now / 200) % 3))) {
      const line = (glow.children[n++] ??
        glow.appendChild(document.createElementNS(glow.namespaceURI, "path"))) as SVGPathElement;
      line.style.cssText ||= `fill:none;stroke:${hue};stroke-width:1.5;stroke-linecap:round`;
      if (d !== (line.getAttribute("d") ?? "")) line.setAttribute("d", d);
    }
  }
  const wake = pace((now) => {
    if (signal.aborted) return;
    const { y } = view;
    if (y !== lastY || (y >= 4 && !bands.size)) {
      draw();
      lastY = y;
    } else if (ahead >= 0) {
      if (!bands.has(ahead)) band(ahead);
      ahead = -1;
    }
    const travels = !still && y > 40;
    if (travels && now - pulse > STEP) {
      travel(now);
      pulse = now;
    }
    if (ahead >= 0) return now;
    if (travels) return pulse + STEP;
  });
  addEventListener("scroll", wake, { passive: true, signal });
  return {
    /** The page has been laid out: they start again from there. */
    grow(land: Land, field: Field) {
      clear();
      hill = land;
      plan = plant(root, land, field);
      let n = 0;
      lamps = winter ? plan.mains.map(({ pts }) => winter.strung(pts, (n += 7), land.w)) : [];
      wake();
    },
  };
}
