/**
 * Small drawn things that come and go around the cats: dust, speed lines, a face that pops up
 * when the zoomies start, and a fly. All of it is a few SVG elements animated by the
 * compositor, so it costs next to nothing and is gone a moment later.
 */
import { LASER } from "./rig/look";

/** The hot middle of a beam, between the red edge and the white core. */
const HOT = "#f7b267";
import { view } from "../lib/view";
import { calm } from "./device";

const NS = "http://www.w3.org/2000/svg";
const { random, sin, cos, PI, hypot, sign, abs, min, max, atan2 } = Math;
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
      a = (atan2(ty - y, tx - x) * 180) / PI,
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
  /**
   * Somebody measured the loaf: a pencil box round all of her below the ears, from her back (or
   * the tip of her tail) to her chest (or her paws), and its width over its height. Paws and tail
   * tucked in, it comes out at the golden ratio. Anything sticking out makes it longer.
   */
  measure(x: number, y: number, size: number, dir: number, x0: number, x1: number, h: number) {
    if (this.calm()) return;
    const { ginger } = this.look,
      lead = "#6f72dc", // the indigo of the notes on the pictures, which shows on paper and on the hill
      ratio = (x1 - x0) / h,
      best = abs(ratio - 1.618) < 0.06,
      X = (v: number) => (v * dir).toFixed(1),
      j = () => (random() - 0.5).toFixed(2), // a hand, not a ruler
      line = (d: string, at: number, width = 1.3) =>
        `<path d="${d}" pathLength="1" stroke-dasharray="1 1" stroke-dashoffset="1" fill="none" stroke="${lead}" stroke-width="${width}" stroke-linecap="round" data-at="${at}"/>`,
      tick = (a: string, b: string) => `M${a}L${b}`,
      label = `${ratio.toFixed(2)} ${best ? "≈" : "≠"} φ`,
      el = sprite(
        this.layer,
        x,
        y,
        320 * size,
        `<g transform="scale(${size})">${line(
          `M${X(x0)} ${j()}L${X(x0)} ${-h}L${X(x1)} ${-h + +j()}L${X(x1)} 0`,
          0,
        )}${line(
          `M${X(x0 - 9)} 0L${X(x0 - 9)} ${-h}${tick(`${X(x0 - 13)} 0`, `${X(x0 - 5)} 0`)}${tick(`${X(x0 - 13)} ${-h}`, `${X(x0 - 5)} ${-h}`)}`,
          0.45,
          1,
        )}${line(
          `M${X(x0)} 9L${X(x1)} 9${tick(`${X(x0)} 5`, `${X(x0)} 13`)}${tick(`${X(x1)} 5`, `${X(x1)} 13`)}`,
          0.7,
          1,
        )}<text x="${X(x0 - 16)}" y="${-h - 6}" text-anchor="${dir > 0 ? "end" : "start"}" font-size="15" font-weight="700" font-style="italic" font-family="Manrope, sans-serif" fill="${best ? ginger : lead}" opacity="0" data-at="1">${label}</text></g>`,
      );
    for (const part of el.querySelectorAll<SVGElement>("[data-at]")) {
      const at = +part.dataset.at! * 1000 + 200;
      part.animate(
        part.localName === "text" ? [{ opacity: 0 }, { opacity: 1 }] : [{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }],
        { duration: 450, delay: at, fill: "forwards", easing: "ease-out" },
      );
    }
    gone(el, el.animate([{ opacity: 1 }, { opacity: 1, offset: 0.88 }, { opacity: 0 }], { duration: 4600 }));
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
    const dx = text === "bzz" ? between(-26, 26) * size : 0, // a fly wanders off; what a cat says goes straight up, never back over her face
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
      half = 6 * size;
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
          n = min(78, Math.ceil(length / 26)),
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
        glow.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 500, fill: "forwards" });
        gone(
          svg,
          svg.animate([{ opacity: 1 }, { opacity: 1, offset: 0.2 }, { opacity: 0 }], {
            duration: 1000,
            fill: "forwards",
          }),
        );
      },
    };
  }
  /** The faint copy a very fast cat leaves behind. */
  /** Where she just was, a blink ago: only the back of her, which is still catching up. */
  ghost(from: HTMLCanvasElement, transform: string, dir: number) {
    if (this.calm()) return;
    const rear = `linear-gradient(to ${dir > 0 ? "right" : "left"},#000 38%,#0000 52%)`;
    const c = document.createElement("canvas");
    c.width = from.width;
    c.height = from.height;
    c.getContext("2d")!.drawImage(from, 0, 0);
    c.style.cssText = `position:absolute;left:0;top:0;width:${from.style.width};height:${from.style.height};pointer-events:none;opacity:0;transform:${transform};mask-image:${rear};-webkit-mask-image:${rear}`;
    this.layer.prepend(c);
    gone(c, c.animate([{ opacity: 0.2 }, { opacity: 0 }], { duration: 150, easing: "linear" }));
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
        const half = 9 * size * power * (1 + sin(t * 70) * 0.08),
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

/** Pixels per unit of the fly's drawing. */
const FLY = 1.45;
/** The dashed trail behind it: pixels from one dash to the next, how many stretches of it there are, and how long one takes to fade. */
const DOTS = 6;
const TRAIL = 48;
const FADE = 450;
/** Each curve runs on a little past its end, so the fly never waits for the page, and is drawn as this many straight pieces. */
const RUN = 0.06;
const BEND = 5;
const at = (x: number, y: number) => `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0)`;
/** How far its nose dips or lifts, flying this way. */
const nose = (vx: number, vy: number) => max(-0.6, min(0.6, atan2(vy, abs(vx) || 1) * 0.55));

/**
 * A fly. It buzzes round whoever is nearest, lands on a head now and then, dodges paws and
 * leaves when it has had enough, or when you tap it.
 *
 * It flies in short curves, each carrying on the way the last one went, and each curve is one Web
 * Animation: the compositor moves and tilts it, beats its wings and draws the dashes behind it, and
 * the page only has to think when it changes its mind, a few times a second. Only when it sits, or
 * is lured somewhere, is it placed frame by frame.
 *
 * Now and then it is a firefly: slower, quiet, no trail, and a warm light that comes and goes.
 */
export class Fly {
  /** The fly, and the place to tap it. */
  readonly el = document.createElement("div");
  firefly = false;
  x = -999;
  y = -999;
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
  /** The curve it is on: from where, bent towards which point, to where, since when, for how long and until when. */
  private leg?: {
    x: number;
    y: number;
    cx: number;
    cy: number;
    ex: number;
    ey: number;
    t: number;
    T: number;
    end: number;
  };
  /** Its own clock in seconds: the time on the page, slowed down or stopped with the household. */
  private clock = 0;
  private wall = 0;
  private paced = 1;
  life = 0;
  private panic = 0;
  private aim = { x: 0, y: 0 };
  private next = 0;
  private sat = 0;
  private seated = 0;
  private t = 0;
  /** Which way it faces, and how far its nose is up or down. */
  private face = 1;
  private tilt = 0;
  private loud = false;
  private shown: "off" | "fly" | "sit" | "stun" = "off";
  /** Along the curve, and nose up or down along it. */
  private moving: Animation[] = [];
  /** Wings beating, hands rubbing or the whole fly shaking: whatever it keeps doing in this state. */
  private loop: Animation[] = [];
  private readonly pose = document.createElement("div");
  private readonly wings: SVGSVGElement;
  private readonly hands: SVGPathElement[];
  private readonly bzz = document.createElement("span");
  private readonly glow = document.createElement("i");
  /** A firefly is a beetle with its light at the back, where a housefly has nothing. */
  private readonly lamp: SVGEllipseElement;
  /** The trail: a dashed stretch for each straight piece of a curve, shown once the fly is past it and then faded, all of it on the compositor. */
  private readonly trail: { el: HTMLElement; run?: Animation }[] = [];
  private stretch = 0;
  /** The stretches of this curve, and when the fly gets to the end of each. */
  private drawing: { run: Animation; b: number }[] = [];
  /** How far it has come, so the dashes keep their spacing round corners. */
  private along = 0;
  /** None of it stays on the page while there is no fly. */
  private clear = 0;

  constructor(
    private readonly layer: HTMLElement,
    look: Look,
    signal: AbortSignal,
    private readonly pace: () => number = () => 1,
  ) {
    const { lead, paper } = look,
      u = (n: number) => `${(n * FLY).toFixed(2)}px`;
    this.el.style.cssText =
      "position:absolute;left:0;top:0;width:44px;height:44px;margin:-22px 0 0 -22px;border-radius:50%;pointer-events:auto;cursor:pointer;touch-action:manipulation;-webkit-tap-highlight-color:transparent;will-change:transform";
    this.el.title = "Shoo";
    this.pose.style.cssText =
      "position:absolute;left:22px;top:22px;will-change:transform;transition:transform .1s";
    this.pose.innerHTML = `<svg viewBox="-7 -11 14 12" style="position:absolute;left:${u(-7)};top:${u(-11)};width:${u(14)};height:${u(12)};overflow:visible;transform-origin:${u(7)} ${u(10)}"><g fill="${paper}" stroke="${lead}" stroke-width=".9"><ellipse cx="-2.6" cy="-5" rx="2.6" ry="5" transform="rotate(-24 -2.6 -1)"/><ellipse cx="2.6" cy="-5" rx="2.6" ry="5" transform="rotate(24 2.6 -1)"/></g></svg><svg viewBox="-6 -5 13 11" style="position:absolute;left:${u(-6)};top:${u(-5)};width:${u(13)};height:${u(11)};overflow:visible"><g stroke="${lead}" stroke-width=".8" stroke-linecap="round"><path d="M-2 2.6L-3.6 5M1 2.8L.4 5.2"/><path d="M3 2.4L4.4 4.6" style="transform-origin:3px 2.4px"/><path d="M3.4 2.2L5.2 4.2" style="transform-origin:3.4px 2.2px"/></g><g fill="${lead}"><ellipse rx="4.2" ry="3.1"/><circle cx="4.4" cy="-.6" r="2.1"/></g><circle cx="5.1" cy="-1.2" r=".6" fill="${paper}"/><ellipse cx="-4.4" cy=".4" rx="3" ry="2.5" fill="#ffe27a" stroke="${lead}" stroke-width=".7"/></svg>`;
    this.wings = this.pose.querySelector("svg")!;
    this.lamp = this.pose.querySelector("svg > ellipse")!;
    this.hands = [...this.pose.querySelectorAll<SVGPathElement>("path[style]")];
    this.bzz.style.cssText = `position:absolute;left:31px;top:2px;font-size:10px;font-style:italic;font-weight:700;color:${lead};opacity:0;transition:opacity .25s`;
    this.bzz.textContent = "bzz";
    this.glow.style.cssText = `position:absolute;left:${(-4.6 * FLY - 20).toFixed(1)}px;top:-19px;width:40px;height:40px;border-radius:50%;background:radial-gradient(circle,#fffbe0 3px,#ffd23c 5.5px,rgba(255,190,30,.5) 10px,#0000 20px)`; // warm enough to see on pale paper
    this.pose.prepend(this.glow); // behind it, just past its tail
    this.el.append(this.pose, this.bzz);
    this.el.addEventListener("pointerdown", () => this.shoo(), { signal });
    calm.addEventListener("change", () => calm.matches && this.vanish(), { signal });
    signal.addEventListener("abort", () => this.vanish()); // nothing of it keeps going once the cats have left
    for (let i = 0; i < TRAIL; i++) {
      const el = document.createElement("div");
      el.style.cssText = `position:absolute;left:0;top:0;height:1px;opacity:0;transform-origin:0 0;background:linear-gradient(90deg,${lead} 2.5px,transparent 0) 0 0/${DOTS}px 1px`;
      this.trail.push({ el });
    }
  }
  get alive() {
    return this.mode === "buzz" || this.mode === "sit";
  }

  /** In from the side of the window nearest to whoever it is after. */
  start(near: Mark, firefly = random() < 0.3) {
    const left = near.x - view.x < view.w / 2;
    this.tick();
    this.shown = "off"; // its wings and light start over for whichever kind of fly this is
    this.firefly = firefly;
    this.glow.style.display = this.lamp.style.display = firefly ? "" : "none";
    this.near = near;
    this.mode = "buzz";
    this.life = between(14, 22);
    this.on = this.plan = undefined;
    this.x = view.x + (left ? -20 : view.w + 20);
    this.y = near.y - between(120, 220) * near.size;
    this.next = 0;
    this.lay(left ? 260 : -260, 0, 0.25);
  }
  /** Off it goes, to the nearest side. */
  shoo() {
    if (!this.alive) return;
    this.tick();
    const sat = !!this.on || this.mode === "sit";
    this.plan = this.on = undefined;
    this.mode = "leave";
    this.show("fly");
    if (sat) this.lay(0, -300, 0.12);
    else if (this.leg) this.leg.end = this.clock - this.leg.t; // turn for the exit from right here
  }
  /** A paw went past. It is somewhere else now. */
  dodge(from: number, size: number) {
    this.tick();
    this.plan = undefined;
    if (this.mode === "sit") {
      this.mode = "buzz";
      this.on = undefined;
    }
    const s = sign(this.x - from) || 1;
    this.next = between(0.3, 0.6);
    this.aim = { x: this.x + s * 160 * size, y: this.y - 120 * size };
    this.life -= 2.5;
    if (this.alive) this.lay(s * 520, -between(260, 420), between(0.1, 0.16));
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
    this.halt();
    if (this.mode === "sit") {
      this.mode = "buzz";
      this.on = undefined;
    }
    this.life = max(this.life, T + 1);
    this.plan = { x, y, x0: this.x, y0: this.y, t: 0, T, then };
    this.lean((x - this.x) / T, (y - this.y) / T); // the way it is going, whichever way it wobbles
  }
  /** It sits down and cleans its hands. */
  settle() {
    this.halt();
    this.mode = "sit";
    this.on = undefined;
    this.sat = 3.2;
    this.seated = 0;
    this.life = max(this.life, 4);
  }
  /** Caught: between two paws, or in a mouth. Nobody can see it until it gets out. */
  grab() {
    this.mode = "held";
    this.on = this.plan = undefined;
    this.show("off");
  }
  /** Out it gets, in a hurry, and it does not stay long after that. */
  free(x: number, y: number, size: number) {
    if (this.mode !== "held") return; // it went while it was in there
    this.tick();
    this.x = x;
    this.y = y;
    this.mode = "buzz";
    this.next = 0.6;
    this.aim = { x: x + between(-180, 180) * size, y: y - 220 * size };
    this.life = min(this.life, between(4, 7));
    this.lay(between(-220, 220), -460, 0.12);
  }
  /** It has seen what is coming. It cannot move. */
  stun() {
    if (!this.alive) return;
    this.halt();
    this.mode = "stun";
    this.on = this.plan = undefined;
    this.show("stun");
    this.bzz.textContent = "!";
    this.bzz.style.opacity = "1";
  }
  /** It got away with it after all. */
  wake() {
    if (this.mode !== "stun") return;
    this.mode = "buzz";
    this.show("fly");
    this.quiet();
    this.next = 0;
  }
  /** Gone, all at once. */
  vanish() {
    this.mode = "gone";
    this.plan = undefined;
    this.show("off");
    this.quiet();
  }
  land(on: Mark) {
    this.halt();
    this.on = on;
    this.mode = "sit";
    this.sat = between(1.6, 3.2);
    this.seated = 0;
  }
  /** Seconds it has been sitting. */
  get sitting() {
    return this.mode === "sit" ? this.seated : 0;
  }

  update(dt: number) {
    if (this.mode === "off" || this.mode === "gone" || this.mode === "held") return;
    this.t += dt;
    this.tick();
    if (this.mode === "stun") return; // it shakes by itself
    this.life -= dt;
    if (this.plan) {
      const p = this.plan;
      p.t = min(p.T, p.t + dt);
      const k = p.t / p.T,
        e = k * k * (3 - 2 * k),
        w = sin(k * PI) * 26,
        x = p.x0 + (p.x - p.x0) * e + sin(p.t * 31) * w,
        y = p.y0 + (p.y - p.y0) * e + cos(p.t * 23) * w * 0.7;
      this.x = x;
      this.y = y;
      this.show("fly");
      this.put();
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
      this.lean(0, 0);
      this.put();
      this.seated += dt;
      this.sat -= dt;
      if (this.sat < 0 || this.life < 0) {
        this.mode = "buzz";
        this.on = undefined;
        this.next = 0;
        this.lay(0, -240, 0.12);
      }
    } else {
      if (this.mode === "buzz" && (this.life < 0 || !this.near)) this.mode = "leave";
      if (this.mode === "leave") {
        const s = this.x - view.x < view.w / 2 ? -1 : 1;
        this.aim = { x: view.x + (s < 0 ? -120 : view.w + 120), y: this.y - 60 };
        if (this.x < view.x - 60 || this.x > view.x + view.w + 60) {
          this.mode = "gone";
          this.show("off");
          return;
        }
      } else if ((this.next -= dt) < 0 && this.near) {
        const n = this.near,
          h = n.head();
        this.next = between(0.35, 1);
        this.aim = { x: h.x + between(-150, 150) * n.size, y: h.y + between(-110, 30) * n.size };
      }
      const fast = (this.panic -= dt) > 0,
        l = this.leg;
      if (!l || this.clock - l.t >= l.end) {
        // on it goes, then suddenly somewhere else
        const dx = this.aim.x - this.x,
          dy = this.aim.y - this.y,
          d = hypot(dx, dy) || 1,
          f = this.firefly,
          top = fast ? 1150 : this.mode === "leave" ? 560 : f ? 190 : 360,
          hover = !fast && random() < (f ? 0.3 : 0.16),
          head = atan2(dy, dx) + (random() - 0.5) * (fast ? (d > 160 ? 1.1 : 2.4) : 2.9),
          go = hover ? 24 : top * between(0.55, 1);
        this.lay(
          cos(head) * go,
          sin(head) * go,
          (hover ? between(0.2, 0.45) : between(0.06, fast ? 0.15 : 0.24)) * (f ? 2 : 1),
        );
      }
    }
    if (this.mode === "sit") this.show("sit");
    const loud = this.mode === "buzz" && !this.firefly && sin(this.t * 1.7) > 0.6;
    if (loud !== this.loud) {
      this.loud = loud;
      this.bzz.style.opacity = loud ? ".7" : "0";
    }
  }
  /** How far it is from a point, in pixels. */
  from(x: number, y: number) {
    return hypot(this.x - x, this.y - y);
  }

  /** Where it has got to on its line by now. */
  private tick() {
    const now = performance.now(),
      p = max(0, this.pace());
    this.clock += (max(0, now - this.wall) / 1000) * this.paced;
    this.wall = now;
    const l = this.leg;
    if (l) [this.x, this.y] = this.pos(min(this.clock - l.t, l.T + RUN));
    if (p !== this.paced) {
      this.paced = p;
      for (const a of [...this.loop, ...this.moving, ...this.trail.map((t) => t.run)])
        if (a) a.playbackRate = p;
    }
  }
  /** Where it is `s` seconds into its curve, and how fast it is going there. */
  private pos(s: number) {
    const { x, y, cx, cy, ex, ey, T } = this.leg!,
      u = min(s, T) / T,
      ax = cx - x,
      ay = cy - y,
      bx = ex - cx - ax,
      by = ey - cy - ay,
      vx = (2 * (ax + bx * u)) / T,
      vy = (2 * (ay + by * u)) / T,
      r = max(0, s - T);
    return [x + (2 * ax + bx * u) * u + vx * r, y + (2 * ay + by * u) * u + vy * r, vx, vy];
  }
  /**
   * A curve from here to where (vx, vy) would take it in T seconds. It sets off the way it was
   * already going, so it never turns a corner, and the compositor gets a few points along it, the
   * tilt of its nose at each, and the trail behind it.
   */
  private lay(vx: number, vy: number, T: number) {
    const { x, y } = this,
      l = this.leg,
      [, , wx, wy] = l ? this.pos(this.clock - l.t) : [0, 0, 0, 0],
      k = min(T / 2, (0.6 * hypot(vx, vy) * T) / (hypot(wx, wy) || 1)), // never most of the way
      frames: Keyframe[] = [],
      turns: Keyframe[] = [],
      dots: number[][] = [];
    let f = this.face,
      u: number[] = [];
    this.leg = {
      x,
      y,
      cx: x + wx * k,
      cy: y + wy * k,
      ex: x + vx * T,
      ey: y + vy * T,
      t: this.clock,
      T,
      end: T,
    };
    this.show("fly");
    for (const a of this.moving) a.cancel();
    this.lift();
    for (let i = 0; i <= BEND + 1; i++) {
      const s = i > BEND ? T + RUN : (T * i) / BEND,
        [px, py, ux, uy] = (u = this.pos(s)),
        offset = s / (T + RUN);
      if (abs(ux) > 40) f = sign(ux); // it turns round partway, when the curve does
      dots.push([px, py, s * 1000]);
      frames.push({ transform: at(px, py), offset });
      turns.push({ transform: `scaleX(${f}) rotate(${nose(ux, uy).toFixed(2)}rad)`, offset });
    }
    this.lean(u[2], u[3]); // how it is left when the curve is cut short
    const timing = { duration: (T + RUN) * 1000, fill: "forwards" } as const;
    this.moving = [this.el.animate(frames, timing), this.pose.animate(turns, timing)].map((a) =>
      this.go(a),
    );
    if (hypot(vx, vy) > 100 && !this.firefly) this.draw(dots);
  }
  /** Placed by hand, this frame, wherever it is. */
  private put() {
    for (const a of this.moving) a.cancel();
    this.moving = [];
    this.leg = undefined;
    this.el.style.transform = at(this.x, this.y);
  }
  /** Stopped where it is, for whatever comes next. */
  private halt() {
    this.tick();
    this.put();
    this.lift();
  }
  /** Nose into the wind. It only turns round when it really means it. */
  private lean(vx: number, vy: number) {
    const face = abs(vx) > 40 ? sign(vx) : this.face,
      tilt = nose(vx, vy);
    if (face === this.face && abs(tilt - this.tilt) < 0.05) return;
    this.face = face;
    this.tilt = tilt;
    this.pose.style.transform = `scaleX(${face}) rotate(${tilt.toFixed(2)}rad)`;
  }
  /** The trail along points [x, y, ms]: each piece appears as the fly gets past it, then fades. */
  private draw(p: number[][]) {
    for (let i = 1; i < p.length; i++) {
      const [x, y] = p[i - 1],
        [x1, y1, b] = p[i],
        L = hypot(x1 - x, y1 - y);
      if (L < 1) continue;
      const t = this.trail[(this.stretch = (this.stretch + 1) % TRAIL)];
      t.run?.cancel();
      t.el.style.width = `${L.toFixed(1)}px`;
      t.el.style.transform = `${at(x, y)} rotate(${atan2(y1 - y, x1 - x).toFixed(3)}rad)`;
      t.el.style.backgroundPositionX = `${(-this.along % DOTS).toFixed(1)}px`;
      this.along += L;
      t.run = this.go(
        t.el.animate({ opacity: [0.55, 0] }, { delay: b, duration: FADE, fill: "forwards" }),
      );
      this.drawing.push({ run: t.run, b });
    }
  }
  /** The fly is off somewhere else: the pieces it has not got past are never shown. */
  private lift() {
    for (const { run, b } of this.drawing) if ((run.currentTime as number) < b) run.cancel();
    this.drawing = [];
  }
  /** Every animation runs at the household's pace, and stops when it does. */
  private go(a: Animation) {
    a.playbackRate = this.paced;
    return a;
  }
  private quiet() {
    this.loud = false;
    this.bzz.textContent = "bzz";
    this.bzz.style.opacity = "0";
  }
  /** Flying, sitting, frozen or nowhere. Its wings, hands and trail keep going by themselves until this changes. */
  private show(kind: "off" | "fly" | "sit" | "stun") {
    if (kind === this.shown) return;
    if (kind === "off") {
      this.put();
      this.lift();
      this.el.remove();
      this.clear = window.setTimeout(() => {
        for (const t of this.trail) t.el.remove();
      }, FADE);
    } else if (this.shown === "off") {
      clearTimeout(this.clear);
      this.layer.append(...this.trail.map((t) => t.el), this.el);
    }
    this.shown = kind;
    for (const a of this.loop) a.cancel();
    this.wings.style.transform = kind === "sit" ? "rotate(-56deg) scale(.88)" : "";
    const again = { iterations: Infinity, direction: "alternate" } as const,
      loop: Animation[] = [];
    if (!calm.matches && kind !== "off") {
      if (kind === "fly")
        loop.push(
          this.wings.animate(
            { transform: ["scaleY(1)", "scaleY(.3)"] },
            { ...again, duration: this.firefly ? 60 : 28 },
          ),
        );
      if (kind === "stun")
        loop.push(
          this.pose.animate(
            {
              transform: [-1.3, 1.3].map(
                (d) => `translateX(${d}px) scaleX(${this.face}) rotate(${this.tilt}rad)`,
              ),
            },
            { ...again, duration: 33 },
          ),
        );
      if (kind === "sit")
        // two quick rubs, then a rest
        loop.push(
          ...this.hands.map((h, i) =>
            h.animate(
              {
                transform: [0, -78, -30, -78, -30, 0, 0].map((r) => `rotate(${r}deg)`),
              },
              { duration: 1150, delay: -i * 80, iterations: Infinity, easing: "ease-in-out" },
            ),
          ),
        );
      if (this.firefly && kind !== "stun")
        loop.push(
          this.glow.animate(
            { opacity: [0.1, 1] },
            { ...again, duration: 900, easing: "ease-in-out" },
          ),
        );
    }
    this.loop = loop.map((a) => this.go(a));
  }
}
