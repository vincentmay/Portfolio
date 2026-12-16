/**
 * Small drawn things that come and go around the cats: dust, speed lines, a face that pops up
 * when the zoomies start, and a fly. All of it is a few SVG elements animated by the
 * compositor, so it costs next to nothing and is gone a moment later.
 */
import { LASER } from "./rig/look";

/** The hot middle of a beam, between the red edge and the white core. */
const HOT = "#f7b267";
import { view } from "../lib/view";

const NS = "http://www.w3.org/2000/svg";
const { random, sin, cos, PI, hypot, sign, abs, min, max } = Math;
const between = (a: number, b: number) => a + random() * (b - a);

type Look = { paper: string; lead: string; ginger: string };

function sprite(layer: HTMLElement, x: number, y: number, w: number, body: string) {
  const svg = document.createElementNS(NS, "svg");
  svg.setAttribute("viewBox", `${-w / 2} ${-w / 2} ${w} ${w}`);
  svg.style.cssText = `position:absolute;left:${x - w / 2}px;top:${y - w / 2}px;width:${w}px;height:${w}px;overflow:visible;pointer-events:none`;
  svg.innerHTML = body;
  layer.append(svg);
  return svg;
}
const gone = (el: Element, a: Animation) => {
  a.onfinish = () => el.remove();
  a.oncancel = () => el.remove();
};

export class Fx {
  constructor(
    private readonly layer: HTMLElement,
    private readonly look: Look,
    private readonly calm: () => boolean,
  ) {}

  /** A little cloud of dust where somebody braked or landed. */
  puff(x: number, y: number, size: number, dir = 0) {
    if (this.calm()) return;
    const { paper, lead } = this.look;
    for (let i = 0; i < 4; i++) {
      const r = between(5, 10) * size,
        dx = (dir ? -dir * between(8, 30) : (i - 1.5) * 14) * size,
        el = sprite(
          this.layer,
          x + dx * 0.3,
          y - r * 0.6,
          r * 2.6,
          `<path d="${blob(r)}" fill="${paper}" stroke="${lead}" stroke-width="1.6" stroke-linejoin="round"/>`,
        );
      gone(
        el,
        el.animate(
          [
            { transform: "translate(0,0) scale(.3)", opacity: 1 },
            {
              transform: `translate(${dx}px,${-between(6, 18) * size}px) scale(1)`,
              opacity: 1,
              offset: 0.45,
            },
            {
              transform: `translate(${dx * 1.4}px,${-between(14, 26) * size}px) scale(.6)`,
              opacity: 0,
            },
          ],
          { duration: between(420, 620), easing: "cubic-bezier(.2,.7,.4,1)" },
        ),
      );
    }
  }

  /** Speed lines behind somebody in a hurry. */
  dash(x: number, y: number, dir: number, size: number) {
    if (this.calm()) return;
    const l = between(26, 46) * size,
      o = between(-24, 24) * size;
    const el = sprite(
      this.layer,
      x - dir * l * 0.5,
      y + o,
      l * 1.2,
      `<path d="M${-l / 2} 0L${l / 2} 0" stroke="${this.look.lead}" stroke-width="${between(1.4, 2.4)}" stroke-linecap="round"/>`,
    );
    gone(
      el,
      el.animate(
        [
          { transform: "translateX(0) scaleX(.2)", opacity: 0.9 },
          { transform: `translateX(${-dir * l * 0.7}px) scaleX(1)`, opacity: 0 },
        ],
        { duration: 260, easing: "ease-out" },
      ),
    );
  }

  /** A shooting star, drawn in one stroke and gone. */
  streak(x: number, y: number, tx: number, ty: number) {
    if (this.calm()) return;
    const l = hypot(tx - x, ty - y),
      a = (Math.atan2(ty - y, tx - x) * 180) / PI,
      { ginger, lead } = this.look;
    const el = sprite(
        this.layer,
        x,
        y,
        10,
        `<g transform="rotate(${a.toFixed(1)})"><path d="M-150 -.4Q-70 -2.2 0 -2.4L0 2.4Q-70 1 -150 -.4Z" fill="${ginger}" opacity=".55"/><path d="M-118 3.4L-34 3" stroke="${lead}" stroke-width="1.1" stroke-linecap="round" opacity=".5"/><path d="M0 -8Q1.2 -1.2 8 0Q1.2 1.2 0 8Q-1.2 1.2 -8 0Q-1.2 -1.2 0 -8Z" fill="${ginger}"/></g>`,
      ),
      at = (t: number) =>
        `translate(${((tx - x) * t).toFixed(1)}px,${((ty - y) * t).toFixed(1)}px)`;
    gone(
      el,
      el.animate(
        [
          { transform: `${at(0)} scale(.2)`, opacity: 0 },
          { transform: `${at(0.25)} scale(1)`, opacity: 1, offset: 0.25 },
          { transform: `${at(0.75)} scale(1)`, opacity: 1, offset: 0.7 },
          { transform: `${at(1)} scale(.5)`, opacity: 0 },
        ],
        { duration: max(700, l * 2.4), easing: "cubic-bezier(.3,.1,.6,1)" },
      ),
    );
  }
  /** Rays, for something very important. */
  shine(x: number, y: number, size: number) {
    if (this.calm()) return;
    const rays = Array.from({ length: 11 }, (_, i) => {
      const a = -PI * (i / 10),
        l = i % 2 ? 46 : 62;
      return `M${(cos(a) * 34).toFixed(1)} ${(sin(a) * 34).toFixed(1)}L${(cos(a) * l).toFixed(1)} ${(sin(a) * l).toFixed(1)}`;
    }).join("");
    const el = sprite(
      this.layer,
      x,
      y,
      130 * size,
      `<path d="${rays}" fill="none" stroke="${this.look.ginger}" stroke-width="3.4" stroke-linecap="round"/>`,
    );
    gone(
      el,
      el.animate(
        [
          { transform: "scale(.4)", opacity: 0 },
          { transform: "scale(1.06)", opacity: 1, offset: 0.16 },
          { transform: "scale(.96)", opacity: 1, offset: 0.4 },
          { transform: "scale(1.06)", opacity: 1, offset: 0.65 },
          { transform: "scale(1.1)", opacity: 0 },
        ],
        { duration: 2900, delay: 380, fill: "backwards", easing: "ease-in-out" },
      ),
    );
  }
  /** A judge's card on a stick. It comes up out of the ground next to her, is very sure of itself, and goes down again. */
  score(x: number, y: number, size: number, mark: string, best: boolean) {
    if (this.calm()) return;
    const { paper, lead, ginger } = this.look,
      w = 64 * size,
      h = 84 * size,
      box = document.createElement("div"),
      tilt = between(-5, 5);
    box.style.cssText = `position:absolute;left:${x - w / 2}px;top:${y - h}px;width:${w}px;height:${h}px;overflow:hidden;pointer-events:none`;
    box.innerHTML = `<svg viewBox="-32 -84 64 84" style="display:block;width:100%;height:100%;overflow:visible;transform-origin:50% 100%"><path d="M-2.2 2L-1.7 -44L1.9 -44L2.4 2Z" fill="${lead}"/><path d="M-21.4 -76.6Q-21 -79 -18.6 -79.2L18.9 -78.3Q21.6 -78.2 21.5 -75.6L22.1 -44.4Q22.1 -41.8 19.6 -41.7L-19 -42.2Q-21.8 -42.3 -21.8 -44.8Z" fill="${best ? ginger : paper}" stroke="${lead}" stroke-width="2.6" stroke-linejoin="round"/><path d="M-17.5 -74.6L17.8 -74M-17.4 -46.4L17.6 -45.9" stroke="${lead}" stroke-width=".9" stroke-linecap="round" opacity=".45"/><text y="-59.6" text-anchor="middle" dominant-baseline="central" font-size="24" font-weight="800" fill="${lead}" font-family="Manrope, sans-serif">${mark}</text></svg>`;
    this.layer.append(box);
    const up = (y: number, r: number, offset?: number) => ({
      transform: `translateY(${y}%) rotate(${(r + tilt).toFixed(1)}deg)`,
      ...(offset === undefined ? {} : { offset }),
    });
    gone(
      box,
      box.firstElementChild!.animate(
        [
          up(104, 0),
          up(-3, -5, 0.09),
          up(2, 4, 0.14),
          up(0, -1.5, 0.19),
          up(0, 0, 0.24),
          up(0, 0, best ? 0.4 : 0.86),
          ...(best
            ? [up(-4, -7, 0.45), up(0, 6, 0.5), up(-3, -4, 0.55), up(0, 0, 0.61), up(0, 0, 0.88)]
            : []),
          up(-4, 2, best ? 0.92 : 0.9),
          up(106, 5),
        ],
        { duration: between(3300, 3900), easing: "ease-in-out" },
      ),
    );
  }
  /** Little stars round a head that just ran into something. */
  daze(x: number, y: number, size: number) {
    if (this.calm()) return;
    const { ginger, lead } = this.look;
    const el = sprite(
      this.layer,
      x,
      y,
      120 * size,
      [0, 1, 2]
        .map((i) => {
          const a = (i / 3) * PI * 2;
          return `<g transform="translate(${cos(a) * 30 * size} ${sin(a) * 9 * size})"><path d="M0 -7L2 -2L7 0L2 2L0 7L-2 2L-7 0L-2 -2Z" fill="${ginger}" stroke="${lead}" stroke-width="1.2" stroke-linejoin="round"/></g>`;
        })
        .join(""),
    );
    gone(
      el,
      el.animate(
        [
          { transform: "rotate(0deg) scaleY(1)", opacity: 1 },
          { transform: "rotate(360deg) scaleY(1)", opacity: 1, offset: 0.8 },
          { transform: "rotate(450deg)", opacity: 0 },
        ],
        { duration: 1600, easing: "linear" },
      ),
    );
  }

  /** "bzz", out of somebody's belly. Or "mew". */
  bzz(x: number, y: number, size: number, text = "bzz") {
    if (this.calm()) return;
    const dx = between(-26, 26) * size,
      el = sprite(
        this.layer,
        x + dx * 0.4,
        y,
        60 * size,
        `<text text-anchor="middle" dominant-baseline="middle" font-size="${(17 * size).toFixed(1)}" font-style="italic" font-weight="800" fill="${this.look.lead}" font-family="Manrope, sans-serif">${text}</text>`,
      );
    gone(
      el,
      el.animate(
        [
          { transform: "translate(0,0) scale(.4) rotate(-8deg)", opacity: 0 },
          {
            transform: `translate(${dx * 0.5}px,${-10 * size}px) scale(1.1) rotate(6deg)`,
            opacity: 1,
            offset: 0.3,
          },
          { transform: `translate(${dx}px,${-30 * size}px) scale(.9) rotate(-4deg)`, opacity: 0 },
        ],
        { duration: 640, easing: "ease-out" },
      ),
    );
  }
  /** Purring you can see. Rings, like round a phone on a table. */
  rumble(x: number, y: number, size: number) {
    if (this.calm()) return;
    const r = 46 * size,
      arc = (d: number) =>
        `<path d="M${(d * r * 0.8).toFixed(1)} ${(-r * 0.6).toFixed(1)}q${(d * r * 0.42).toFixed(1)} ${(r * 0.6).toFixed(1)} 0 ${(r * 1.2).toFixed(1)}" fill="none" stroke="${this.look.lead}" stroke-width="1.7" stroke-linecap="round" stroke-dasharray="${(8 * size).toFixed(1)} ${(3 * size).toFixed(1)}"/>`,
      el = sprite(this.layer, x, y, r * 4, arc(1) + arc(-1));
    gone(
      el,
      el.animate(
        [
          { transform: "scale(.8)", opacity: 0 },
          { transform: "scale(1.05)", opacity: 0.5, offset: 0.25 },
          { transform: "scale(1.4)", opacity: 0 },
        ],
        { duration: 900, easing: "ease-out" },
      ),
    );
  }
  /** A small star of lines, where something just happened. */
  pop(x: number, y: number, size: number) {
    if (this.calm()) return;
    const el = sprite(
      this.layer,
      x,
      y,
      110 * size,
      Array.from({ length: 9 }, (_, i) => {
        const a = (i / 9) * PI * 2 + random() * 0.3,
          n = between(15, 20) * size,
          f = between(30, 42) * size;
        return `<path d="M${(cos(a) * n).toFixed(1)} ${(sin(a) * n).toFixed(1)}L${(cos(a) * f).toFixed(1)} ${(sin(a) * f).toFixed(1)}" stroke="${i % 3 ? this.look.lead : this.look.ginger}" stroke-width="2.6" stroke-linecap="round"/>`;
      }).join(""),
    );
    gone(
      el,
      el.animate(
        [
          { transform: "scale(.35)", opacity: 1 },
          { transform: "scale(1)", opacity: 1, offset: 0.45 },
          { transform: "scale(1.2)", opacity: 0 },
        ],
        { duration: 320, easing: "cubic-bezier(.1,.8,.3,1)" },
      ),
    );
  }
  /** One z. The next one takes its time. */
  snooze(x: number, y: number, size: number) {
    if (this.calm()) return;
    const r = between(5, 7) * size,
      el = sprite(
        this.layer,
        x,
        y,
        30 * size,
        `<path d="M${-r} ${-r}L${r} ${-r}L${-r} ${r}L${r} ${r}" fill="none" stroke="${this.look.lead}" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/>`,
      ),
      d = between(8, 20) * size;
    gone(
      el,
      el.animate(
        [
          { transform: "translate(0,0) scale(.3) rotate(-12deg)", opacity: 0 },
          {
            transform: `translate(${d * 0.6}px,${-14 * size}px) scale(.8) rotate(8deg)`,
            opacity: 0.8,
            offset: 0.35,
          },
          { transform: `translate(${d}px,${-46 * size}px) scale(1.15) rotate(-8deg)`, opacity: 0 },
        ],
        { duration: 2600, easing: "ease-out" },
      ),
    );
  }
  /** The ring of air somebody leaves standing when they go from nothing to far too fast. */
  boomlet(x: number, y: number, size: number) {
    if (this.calm()) return;
    for (const [i, r] of [34, 52].entries()) {
      const el = sprite(
        this.layer,
        x,
        y,
        r * 3.4 * size,
        `<ellipse rx="${r * 0.42 * size}" ry="${r * size}" fill="none" stroke="${this.look.lead}" stroke-width="${3 - i}" stroke-dasharray="${26 - i * 12} 6"/>`,
      );
      gone(
        el,
        el.animate(
          [
            { transform: "scale(.2)", opacity: 1 },
            { transform: "scale(1.7)", opacity: 0 },
          ],
          { duration: 420 + i * 160, easing: "cubic-bezier(.1,.7,.3,1)" },
        ),
      );
    }
  }
  /** What is left of a letter: a few flakes, going up. */
  ash(x: number, y: number, w: number, h: number, dir: number) {
    if (this.calm()) return;
    for (let i = 0; i < 9; i++) {
      const r = between(2, 5.5),
        hot = i % 3 === 0,
        el = sprite(
          this.layer,
          x + between(-w / 2, w / 2),
          y + between(-h / 2, h / 2),
          r * 3,
          `<path d="${blob(r)}" fill="${hot ? LASER : this.look.lead}"/>`,
        ),
        dx = dir * between(10, 60) + between(-20, 20),
        up = between(50, 130);
      gone(
        el,
        el.animate(
          [
            { transform: "none", opacity: 0 },
            {
              transform: `translate(${dx * 0.3}px,${-up * 0.25}px) rotate(80deg)`,
              opacity: 1,
              offset: 0.25,
            },
            {
              transform: `translate(${dx}px,${-up}px) rotate(${between(200, 400)}deg) scale(.3)`,
              opacity: 0,
            },
          ],
          { duration: between(900, 1700), delay: 160, easing: "ease-out" },
        ),
      );
    }
  }
  /** Everything the beam went through is not there any more: the hill, the picture, the tree. Down to the bare paper, with a burnt edge. It grows back. */
  scar(length: number, size: number) {
    const svg = document.createElementNS(NS, "svg"),
      { paper, lead } = this.look,
      half = 12 * size;
    svg.style.cssText =
      "position:absolute;left:0;top:0;width:1px;height:1px;overflow:visible;pointer-events:none";
    svg.innerHTML = `<path fill="${paper}" stroke="${LASER}" stroke-width="7" stroke-linejoin="round"/><path fill="${paper}" stroke="${lead}" stroke-width="3.4" stroke-linejoin="round"/>`;
    this.layer.prepend(svg);
    const [glow, edge] = [...svg.children] as SVGPathElement[],
      rag = Array.from({ length: 160 }, () => random() * 6 * size);
    let lo = 1e9,
      hi = -1e9;
    return {
      cut: (x: number, y: number, a: number) => {
        if (a >= lo && a <= hi) return;
        lo = min(lo, a);
        hi = max(hi, a);
        const from = 46 * size,
          n = Math.min(78, Math.ceil(length / 26)),
          side = (b: number, s: number, o: number) =>
            Array.from({ length: n + 1 }, (_, i) => {
              const u = from + ((length - from) * i) / n,
                w = half * min(1, 0.4 + i / 6) + rag[i + o];
              return `${(x + cos(b) * u - sin(b) * w * s).toFixed(1)} ${(y + sin(b) * u + cos(b) * w * s).toFixed(1)}`;
            });
        const d = `M${[...side(lo, -1, 0), ...side(hi, 1, 80).reverse()].join("L")}Z`;
        glow.setAttribute("d", d);
        edge.setAttribute("d", d);
      },
      heal: () => {
        glow.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 1500, fill: "forwards" });
        gone(
          svg,
          svg.animate([{ opacity: 1 }, { opacity: 1, offset: 0.8 }, { opacity: 0 }], {
            duration: 5200,
            fill: "forwards",
          }),
        );
      },
    };
  }
  /** The faint copy a very fast cat leaves behind. */
  ghost(from: HTMLCanvasElement, transform: string) {
    if (this.calm()) return;
    const c = document.createElement("canvas");
    c.width = from.width;
    c.height = from.height;
    c.getContext("2d")!.drawImage(from, 0, 0);
    c.style.cssText = `position:absolute;left:0;top:0;width:${from.style.width};height:${from.style.height};pointer-events:none;opacity:0;transform:${transform}`;
    this.layer.prepend(c);
    gone(c, c.animate([{ opacity: 0.45 }, { opacity: 0 }], { duration: 220, easing: "linear" }));
  }

  /** Power gathering at her eyes: lines rushing in from all round. */
  charge(x: number, y: number, size: number) {
    if (this.calm()) return;
    const r = 120 * size,
      el = sprite(
        this.layer,
        x,
        y,
        r * 2.4,
        Array.from({ length: 9 }, () => {
          const a = random() * PI * 2,
            n = between(0.55, 0.8) * r,
            f = between(0.95, 1.15) * r;
          return `<path d="M${(cos(a) * n).toFixed(1)} ${(sin(a) * n).toFixed(1)}L${(cos(a) * f).toFixed(1)} ${(sin(a) * f).toFixed(1)}" stroke="${random() < 0.5 ? LASER : this.look.lead}" stroke-width="${between(1.4, 2.6).toFixed(1)}" stroke-linecap="round"/>`;
        }).join(""),
      );
    gone(
      el,
      el.animate(
        [
          { transform: "scale(1) rotate(0deg)", opacity: 0 },
          { opacity: 1, offset: 0.3 },
          { transform: `scale(.12) rotate(${between(-20, 20)}deg)`, opacity: 0.2 },
        ],
        { duration: 330, easing: "cubic-bezier(.5,0,.9,.6)" },
      ),
    );
  }
  /**
   * A beam, out of a cat. Drawn again every frame with a new ragged edge, so it crackles.
   * `aim` points it, `power` makes it thick or thin, and `remove` puts it away.
   */
  beam(x: number, y: number, size: number) {
    const svg = document.createElementNS(NS, "svg"),
      { paper, lead } = this.look;
    let t = 0;
    svg.style.cssText = `position:absolute;left:${x}px;top:${y}px;width:1px;height:1px;overflow:visible;pointer-events:none`;
    svg.innerHTML = `<g><path fill="${LASER}" stroke="${lead}" stroke-width="2.6" stroke-linejoin="round"/><path fill="${HOT}"/><path fill="${paper}"/><path fill="none" stroke="${lead}" stroke-width="1.3" stroke-linecap="round" stroke-dasharray="30 55" opacity=".55"/><path fill="${paper}" stroke="${lead}" stroke-width="2.2" stroke-linejoin="round"/></g>`;
    this.layer.append(svg);
    const g = svg.firstElementChild!,
      [outer, mid, core, streak, flare] = [...g.children] as SVGPathElement[];
    const band = (len: number, half: number, rag: number) => {
      let top = "",
        bottom = "";
      const step = 20;
      for (let u = 0; u <= len + step; u += step) {
        const flare = min(1, 0.35 + u / (half * 5)),
          h = half * flare;
        top += `${u ? "L" : "M"}${u.toFixed(0)} ${(-h - random() * rag).toFixed(1)}`;
        bottom = `L${u.toFixed(0)} ${(h + random() * rag).toFixed(1)}` + bottom;
      }
      return top + bottom + "Z";
    };
    return {
      aim: (x: number, y: number, angle: number, length: number, power: number, dt: number) => {
        t += dt;
        svg.style.left = `${x.toFixed(1)}px`;
        svg.style.top = `${y.toFixed(1)}px`;
        const half = 13 * size * power * (1 + sin(t * 70) * 0.08),
          rag = 4 * size * power;
        g.setAttribute("transform", `rotate(${((angle * 180) / PI).toFixed(2)})`);
        outer.setAttribute("d", band(length, half, rag));
        mid.setAttribute("d", band(length, half * 0.72, rag * 0.6));
        core.setAttribute("d", band(length, half * 0.38, rag * 0.3));
        streak.setAttribute(
          "d",
          `M0 ${(-half * 0.55).toFixed(1)}L${length} ${(-half * 0.55).toFixed(1)}M0 ${(half * 0.5).toFixed(1)}L${length} ${(half * 0.5).toFixed(1)}`,
        );
        streak.setAttribute("stroke-dashoffset", (-t * 2400).toFixed(0));
        const f = (17 + sin(t * 50) * 3) * size * max(power, 0.3);
        let d = "";
        for (let i = 0; i < 16; i++) {
          const a = (i / 16) * PI * 2 + t * 3,
            q = i % 2 ? f * 0.42 : f;
          d += `${i ? "L" : "M"}${(cos(a) * q).toFixed(1)} ${(sin(a) * q).toFixed(1)}`;
        }
        flare.setAttribute("d", d + "Z");
      },
      remove: () => svg.remove(),
    };
  }
  /** Where the beam met the fly. There is not a lot left. */
  boom(x: number, y: number, size: number) {
    if (this.calm()) return;
    const { paper, lead } = this.look,
      r = 46 * size;
    let star = "";
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * PI * 2,
        q = i % 2 ? r * between(0.45, 0.6) : r * between(0.85, 1.15);
      star += `${i ? "L" : "M"}${(cos(a) * q).toFixed(1)} ${(sin(a) * q).toFixed(1)}`;
    }
    const el = sprite(
      this.layer,
      x,
      y,
      r * 3,
      `<path d="${star}Z" fill="${LASER}" stroke="${lead}" stroke-width="2.6" stroke-linejoin="round"/><path d="${blob(r * 0.55)}" fill="${HOT}"/><path d="${blob(r * 0.3)}" fill="${paper}"/>`,
    );
    gone(
      el,
      el.animate(
        [
          { transform: "scale(.15) rotate(0deg)", opacity: 1 },
          { transform: "scale(1.15) rotate(8deg)", opacity: 1, offset: 0.35 },
          { transform: "scale(1.35) rotate(12deg)", opacity: 0 },
        ],
        { duration: 560, easing: "cubic-bezier(.2,.8,.4,1)" },
      ),
    );
    const ring = sprite(
      this.layer,
      x,
      y,
      r * 5,
      `<circle r="${r}" fill="none" stroke="${lead}" stroke-width="2.4" stroke-dasharray="7 9"/>`,
    );
    gone(
      ring,
      ring.animate(
        [
          { transform: "scale(.3)", opacity: 1 },
          { transform: "scale(2.2)", opacity: 0 },
        ],
        { duration: 520, easing: "ease-out" },
      ),
    );
    for (let i = 0; i < 3; i++)
      this.puff(x + between(-30, 30) * size, y + between(-14, 20) * size, size * 1.3);
    const wing = sprite(
        this.layer,
        x,
        y,
        30,
        `<ellipse rx="3" ry="6" fill="${paper}" stroke="${lead}" stroke-width="1"/>`,
      ),
      sway = between(26, 44); // one wing, floating down. that is all
    gone(
      wing,
      wing.animate(
        [
          { transform: "translate(0,0) rotate(0deg)", opacity: 0 },
          { transform: `translate(${sway}px,40px) rotate(70deg)`, opacity: 1, offset: 0.25 },
          { transform: `translate(${-sway}px,100px) rotate(-50deg)`, opacity: 1, offset: 0.55 },
          {
            transform: `translate(${sway * 0.6}px,170px) rotate(60deg)`,
            opacity: 0.9,
            offset: 0.82,
          },
          { transform: "translate(0,220px) rotate(0deg)", opacity: 0 },
        ],
        { duration: 3200, easing: "ease-in-out" },
      ),
    );
  }
}

function blob(r: number) {
  let d = "";
  const n = 9;
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * PI * 2,
      q = r * (0.8 + random() * 0.35),
      x = cos(a) * q,
      y = sin(a) * q * 0.8;
    d += `${i ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`;
  }
  return d + "Z";
}

/** Somebody the fly can bother. */
export type Mark = { x: number; y: number; size: number; head: () => { x: number; y: number } };

/**
 * A fly. It buzzes round whoever is nearest, lands on a head now and then, dodges paws and
 * leaves when it has had enough, or when you tap it.
 */
export class Fly {
  readonly svg = document.createElementNS(NS, "svg");
  readonly hit = document.createElement("div");
  x = -999;
  y = -999;
  vx = 0;
  vy = 0;
  mode: "off" | "buzz" | "sit" | "leave" | "gone" | "held" | "stun" = "off";
  /** The one it is bothering, and the one it is sitting on. */
  near?: Mark;
  on?: Mark;
  /** On its way to a particular place, and what happens there. */
  private plan?: {
    x: number;
    y: number;
    x0: number;
    y0: number;
    t: number;
    T: number;
    then: () => void;
  };
  /** Where its nose points, and until when. Flies do not do curves. */
  private head = 0;
  private go = 300;
  private turn = 0;
  life = 0;
  private panic = 0;
  private aim = { x: 0, y: 0 };
  private next = 0;
  private sat = 0;
  private t = 0;
  private readonly trail: number[] = [];
  private readonly path: SVGPathElement;
  private readonly body: SVGGElement;
  private readonly wings: SVGGElement;
  private readonly bzz: SVGTextElement;

  constructor(layer: HTMLElement, look: Look, signal: AbortSignal) {
    this.svg.style.cssText =
      "position:absolute;left:0;top:0;width:1px;height:1px;overflow:visible;pointer-events:none;visibility:hidden";
    this.svg.innerHTML = `<path fill="none" stroke="${look.lead}" stroke-width="1" stroke-dasharray="1.5 4.5" stroke-linecap="round" opacity=".55"/>
      <g><g class="w"><ellipse cx="-2.6" cy="-5" rx="2.6" ry="5" fill="${look.paper}" stroke="${look.lead}" stroke-width=".9" transform="rotate(-24 -2.6 -1)"/><ellipse cx="2.6" cy="-5" rx="2.6" ry="5" fill="${look.paper}" stroke="${look.lead}" stroke-width=".9" transform="rotate(24 2.6 -1)"/></g>
      <ellipse rx="4.2" ry="3.1" fill="${look.lead}"/><circle cx="4.4" cy="-.6" r="2.1" fill="${look.lead}"/><path d="M-2 2.6L-3.6 5M1 2.8L0.4 5.2M3 2.4L4.4 4.6" stroke="${look.lead}" stroke-width=".8"/></g>
      <text font-size="10" font-style="italic" font-weight="700" fill="${look.lead}" opacity="0">bzz</text>`;
    this.path = this.svg.querySelector("path")!;
    this.body = this.svg.querySelector("svg > g")!;
    this.wings = this.svg.querySelector(".w")!;
    this.bzz = this.svg.querySelector("text")!;
    this.hit.style.cssText =
      "position:absolute;left:0;top:0;width:44px;height:44px;margin:-22px 0 0 -22px;border-radius:50%;pointer-events:auto;cursor:pointer;visibility:hidden;touch-action:manipulation;-webkit-tap-highlight-color:transparent";
    this.hit.title = "Shoo";
    this.hit.addEventListener("pointerdown", () => this.shoo(), { signal });
    layer.append(this.svg, this.hit);
  }
  get alive() {
    return this.mode === "buzz" || this.mode === "sit";
  }

  /** In from the side of the window nearest to whoever it is after. */
  start(near: Mark) {
    const left = near.x - view.x < view.w / 2;
    this.near = near;
    this.mode = "buzz";
    this.life = between(14, 22);
    this.trail.length = 0;
    this.on = undefined;
    this.x = view.x + (left ? -20 : view.w + 20);
    this.y = near.y - between(120, 220) * near.size;
    this.vx = left ? 260 : -260;
    this.vy = 0;
    this.next = 0;
    this.svg.style.visibility = this.hit.style.visibility = "visible";
  }
  /** Off it goes, to the nearest side. */
  shoo() {
    if (!this.alive) return;
    this.plan = undefined;
    if (this.on) this.vy = -300;
    this.mode = "leave";
    this.on = undefined;
  }
  /** A paw went past. It is somewhere else now. */
  dodge(from: number, size: number) {
    this.plan = undefined;
    if (this.mode === "sit") {
      this.mode = "buzz";
      this.on = undefined;
    }
    const s = sign(this.x - from) || 1;
    this.vx = s * 520;
    this.vy = -between(260, 420);
    this.next = between(0.3, 0.6);
    this.aim = { x: this.x + s * 160 * size, y: this.y - 120 * size };
    this.life -= 2.5;
  }
  /** Somewhere to be next, for a moment. */
  steer(x: number, y: number) {
    if (this.mode !== "buzz") return;
    this.aim = { x, y };
    this.next = 0.4;
    this.panic = 0.3;
  }
  /** It is there at exactly the wrong moment. */
  lure(x: number, y: number, T: number, then: () => void) {
    if (this.mode === "sit") {
      this.mode = "buzz";
      this.on = undefined;
    }
    this.life = max(this.life, T + 1);
    this.plan = { x, y, x0: this.x, y0: this.y, t: 0, T, then };
  }
  /** It sits down and cleans its hands. */
  settle() {
    this.mode = "sit";
    this.on = undefined;
    this.sat = 3.2;
    this.life = max(this.life, 4);
    this.trail.length = 0;
  }
  /** Caught: between two paws, or in a mouth. Nobody can see it until it gets out. */
  grab() {
    this.mode = "held";
    this.on = this.plan = undefined;
    this.svg.style.visibility = this.hit.style.visibility = "hidden";
  }
  /** Out it gets, in a hurry, and it does not stay long after that. */
  free(x: number, y: number, size: number) {
    this.x = x;
    this.y = y;
    this.mode = "buzz";
    this.trail.length = 0;
    this.vx = between(-220, 220);
    this.vy = -460;
    this.next = 0.6;
    this.aim = { x: x + between(-180, 180) * size, y: y - 220 * size };
    this.life = Math.min(this.life, between(4, 7));
    this.svg.style.visibility = this.hit.style.visibility = "visible";
  }
  /** It has seen what is coming. It cannot move. */
  stun() {
    if (!this.alive) return;
    this.mode = "stun";
    this.on = this.plan = undefined;
    this.path.setAttribute("d", "");
    this.bzz.textContent = "!";
    this.bzz.setAttribute("opacity", "1");
    this.bzz.setAttribute("x", (this.x + 6).toFixed(0));
    this.bzz.setAttribute("y", (this.y - 10).toFixed(0));
  }
  /** It got away with it after all. */
  wake() {
    if (this.mode !== "stun") return;
    this.mode = "buzz";
    this.bzz.textContent = "bzz";
    this.bzz.setAttribute("opacity", "0");
    this.next = 0;
  }
  /** Gone, all at once. */
  vanish() {
    this.mode = "gone";
    this.plan = undefined;
    this.svg.style.visibility = this.hit.style.visibility = "hidden";
    this.bzz.textContent = "bzz";
    this.bzz.setAttribute("opacity", "0");
  }
  land(on: Mark) {
    this.on = on;
    this.mode = "sit";
    this.sat = between(1.6, 3.2);
  }
  /** Seconds it has been sitting. */
  get sitting() {
    return this.mode === "sit" ? this.t : 0;
  }

  update(dt: number) {
    if (this.mode === "off" || this.mode === "gone" || this.mode === "held") return;
    this.t += dt;
    if (this.mode === "stun") {
      this.body.setAttribute(
        "transform",
        `translate(${(this.x + sin(this.t * 95) * 1.3).toFixed(1)} ${this.y.toFixed(1)}) scale(1.45)`,
      );
      this.wings.setAttribute("transform", "scale(1 1)");
      return;
    } // shaking
    this.life -= dt;
    if (this.plan) {
      const p = this.plan;
      p.t = min(p.T, p.t + dt);
      const k = p.t / p.T,
        e = k * k * (3 - 2 * k),
        w = sin(k * PI) * 26,
        x = p.x0 + (p.x - p.x0) * e + sin(p.t * 31) * w,
        y = p.y0 + (p.y - p.y0) * e + cos(p.t * 23) * w * 0.7;
      this.vx = (x - this.x) / max(dt, 0.001);
      this.x = x;
      this.y = y;
      if (k >= 1) {
        this.plan = undefined;
        p.then();
        if (!this.alive) return;
      }
    } else if (this.mode === "sit") {
      if (this.on) {
        const h = this.on.head();
        this.x = h.x;
        this.y = h.y;
      }
      this.vx = this.vy = 0;
      this.sat -= dt;
      if (this.sat < 0 || this.life < 0) {
        this.mode = "buzz";
        this.on = undefined;
        this.vy = -240;
        this.next = 0;
      }
    } else {
      if (this.mode === "buzz" && (this.life < 0 || !this.near)) this.mode = "leave";
      if (this.mode === "leave") {
        const s = this.x - view.x < view.w / 2 ? -1 : 1;
        this.aim = { x: view.x + (s < 0 ? -120 : view.w + 120), y: this.y - 60 };
        if (this.x < view.x - 60 || this.x > view.x + view.w + 60) {
          this.mode = "gone";
          this.svg.style.visibility = this.hit.style.visibility = "hidden";
          return;
        }
      } else if ((this.next -= dt) < 0 && this.near) {
        const n = this.near,
          h = n.head();
        this.next = between(0.35, 1);
        this.aim = { x: h.x + between(-150, 150) * n.size, y: h.y + between(-110, 30) * n.size };
      }
      const dx = this.aim.x - this.x,
        dy = this.aim.y - this.y,
        d = hypot(dx, dy) || 1,
        fast = (this.panic -= dt) > 0,
        top = fast ? 1150 : this.mode === "leave" ? 560 : 360;
      if ((this.turn -= dt) < 0) {
        const hover = !fast && random() < 0.16;
        this.turn = hover ? between(0.2, 0.45) : between(0.06, fast ? 0.15 : 0.24);
        this.head = Math.atan2(dy, dx) + (random() - 0.5) * (fast ? (d > 160 ? 1.1 : 2.4) : 2.9);
        this.go = hover ? 24 : top * between(0.55, 1);
      } // straight on, then suddenly somewhere else
      const k = 1 - Math.exp(-dt * 26);
      this.vx += (cos(this.head) * this.go - this.vx) * k;
      this.vy += (sin(this.head) * this.go - this.vy) * k;
      this.x += this.vx * dt;
      this.y += this.vy * dt;
    }
    this.trail.push(this.x, this.y);
    if (this.trail.length > 56) this.trail.splice(0, 2);
    let d = "";
    for (let i = 0; i < this.trail.length; i += 2)
      d += `${i ? "L" : "M"}${this.trail[i].toFixed(0)} ${this.trail[i + 1].toFixed(0)}`;
    this.path.setAttribute("d", this.mode === "sit" ? "" : d);
    const flap = this.mode === "sit" ? 1 : 0.35 + abs(sin(this.t * 90)) * 0.65,
      face = this.vx < 0 ? -1 : 1;
    this.wings.setAttribute("transform", `scale(1 ${flap.toFixed(2)})`);
    this.body.setAttribute(
      "transform",
      `translate(${this.x.toFixed(1)} ${this.y.toFixed(1)}) scale(${face * 1.45} 1.45)`,
    );
    const loud = this.mode === "buzz" && sin(this.t * 1.7) > 0.6;
    this.bzz.setAttribute("opacity", loud ? "0.7" : "0");
    if (loud) {
      this.bzz.setAttribute("x", (this.x + 9).toFixed(0));
      this.bzz.setAttribute("y", (this.y - 9).toFixed(0));
    }
    this.hit.style.transform = `translate(${this.x.toFixed(0)}px,${this.y.toFixed(0)}px)`;
  }
  /** How far it is from a point, in pixels. */
  from(x: number, y: number) {
    return hypot(this.x - x, this.y - y);
  }
}
