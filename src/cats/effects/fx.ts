/**
 * Small drawn things that come and go around the cats: dust, speed lines, a face that pops up
 * when the zoomies start, and a fly. All of it is a few SVG elements animated by the
 * compositor, so it costs next to nothing and is gone a moment later.
 */
import { LASER } from "../rig/look";

/** The hot middle of a beam, between the red edge and the white core. */
const HOT = "#f7b267";
import { view } from "../../lib/view";
import { bug, trailOf } from "./bugs";
import { calm } from "../../lib/device";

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

  /** A little cloud of dust where somebody braked or landed, behind their feet. `over`: in front of them, because it is no dust. */
  puff(x: number, y: number, size: number, dir = 0, over = false) {
    if (this.calm()) return;
    const { paper, lead } = this.look;
    for (let i = 0; i < 4; i++) {
      const r = between(5, 10) * size,
        side = i < 2 ? -1 : 1,
        dx = (dir ? -dir * between(8, 30) : side * between(12, 26)) * size,
        el = sprite(
          this.layer,
          x + (dir ? dx * 0.3 : side * between(26, 38) * size), // out from under her on both sides, not over her
          y - r * 0.6,
          r * 2.6,
          `<g fill="${paper}" stroke="${lead}" stroke-linecap="round" stroke-linejoin="round"><path d="${billow(r)}" stroke-width="1.5"/>${i % 2 ? `<path d="M${(-r * 0.34).toFixed(1)} ${(r * 0.1).toFixed(1)}a${(r * 0.34).toFixed(1)} ${(r * 0.32).toFixed(1)} 0 0 1 ${(r * 0.56).toFixed(1)} ${(-r * 0.16).toFixed(1)}" fill="none" stroke-width="1" opacity=".6"/>` : ""}</g>`,
        );
      if (!over) this.layer.prepend(el);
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
    el.style.zIndex = "-1";
    gone(
      el,
      el.animate(
        [
          { transform: `${at(0)} scale(.2)`, opacity: 0 },
          { transform: `${at(0.2)} scale(1.35)`, opacity: 1, offset: 0.2 },
          { transform: `${at(0.8)} scale(1.35)`, opacity: 1, offset: 0.8 },
          { transform: `${at(1)} scale(.5)`, opacity: 0 },
        ],
        { duration: max(1300, l * 3.4), easing: "cubic-bezier(.3,.1,.6,1)" },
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
  /** Purring you can see: the ground hums on either side of her. */
  rumble(x: number, y: number, size: number) {
    if (this.calm()) return;
    const w = 3.4 * size,
      hum = (d: number, y: number, n: number) =>
        `<path d="M${(d * (50 - y * 0.4) * size).toFixed(1)} ${(y * size).toFixed(1)}q${(d * w) / 2} ${-w} ${d * w} 0${`t${d * w} 0`.repeat(n)}" fill="none" stroke="${this.look.lead}" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>`,
      el = sprite(this.layer, x, y, 260 * size, [1, -1].map((d) => hum(d, 0, 5) + hum(d, -11, 3)).join(""));
    gone(
      el,
      el.animate(
        [
          { transform: "scaleX(.92)", opacity: 0 },
          { transform: "scaleX(1)", opacity: 0.6, offset: 0.3 },
          { transform: "scaleX(1.14)", opacity: 0 },
        ],
        { duration: 1100, easing: "ease-out" },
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
  snooze(x: number, y: number, size: number): Element | undefined {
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
    return el;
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
    const r = 130 * size,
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
    this.layer.prepend(el); // round behind her, not across her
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
   * What comes out of her eyes: pencil lines with red and amber crayon between them, and a scribble
   * of light where they end. Like everything a hand draws, it is a new drawing a few times a second.
   */
  beams(size: number) {
    const svg = document.createElementNS(NS, "svg"),
      { paper, lead } = this.look,
      stroke = (colour: string, w: number, dim = 1) =>
        `<path fill="none" stroke="${colour}" stroke-width="${w * size}" stroke-linecap="round" opacity="${dim}"/>`;
    svg.style.cssText =
      "position:absolute;left:0;top:0;width:1px;height:1px;overflow:visible;pointer-events:none";
    svg.innerHTML = `<radialGradient id="zap"><stop stop-color="#fff3c4"/><stop offset=".3" stop-color="${HOT}" stop-opacity=".85"/><stop offset="1" stop-color="${LASER}" stop-opacity="0"/></radialGradient><circle fill="url(#zap)"/>${stroke(paper, 9)}${stroke(HOT, 3, 0.9)}${stroke(LASER, 2.4, 0.9)}${stroke(lead, 1.5)}`;
    this.layer.append(svg);
    const [, light, under, amber, red, line] = [...svg.children] as SVGElement[];
    let t = 0,
      due = 0;
    return {
      /** From each of `eyes` to where it hits, as strong as `power`. */
      aim: (eyes: [number, number][], to: { x: number; y: number }, power: number, dt: number) => {
        t += dt;
        if (t < due) return;
        due = t + 1 / 15;
        const s = size * (0.35 + 0.65 * power),
          d = { under: "", amber: "", red: "", line: "" };
        for (const [x, y] of eyes) {
          const L = hypot(to.x - x, to.y - y) || 1,
            [c, n] = [(to.x - x) / L, (to.y - y) / L],
            at = (u: number, v: number) => `${(x + c * u - n * v).toFixed(1)} ${(y + n * u + c * v).toFixed(1)}`,
            half = (u: number) => s * min(1, 0.45 + u / 90 / s, 0.5 + (L - u) / 120 / s),
            /** One lane of strokes that run out along the beam, never quite straight and never quite touching. */
            lane = (v: number, long: number, gap: number, loose: number) => {
              let out = "";
              for (let u = -((t * 1900 + v * 40) % (long + gap)) + gap; u < L; ) {
                const w = long * between(0.7, 1.3),
                  [a, b] = [max(0, u), min(L, u + w)];
                if (b > a) out += `M${at(a, (v + between(-loose, loose)) * half(a))}L${at(b, (v + between(-loose, loose)) * half(b))}`;
                u += w + gap * between(0.5, 1.5);
              }
              return out;
            };
          d.under += `M${at(0, 0)}L${at(L, 0)}`;
          d.amber += lane(0, 80, 12, 0.9);
          d.red += lane(-2.7, 60, 9, 0.6) + lane(2.7, 70, 9, 0.6);
          d.line += lane(-4.4, 100, -8, 0.6) + lane(4.4, 90, -8, 0.6);
          for (let i = 0; i < 7; i++) {
            // round her eye it sprays
            const a = random() * PI * 2,
              [r, R] = [between(7, 10) * s, between(13, 20) * s];
            d[i % 2 ? "red" : "line"] += `M${(x + cos(a) * r).toFixed(1)} ${(y + sin(a) * r).toFixed(1)}L${(x + cos(a) * R).toFixed(1)} ${(y + sin(a) * R).toFixed(1)}`;
          }
        }
        for (let i = 0; i < 20; i++) {
          const a = ((i + random()) / 20) * PI * 2,
            [r, R] = [between(5, 16) * s, between(i % 3 ? 24 : 38, i % 3 ? 36 : 62) * s];
          d[i % 4 ? (i % 2 ? "red" : "line") : "amber"] += `M${(to.x + cos(a) * r).toFixed(1)} ${(to.y + sin(a) * r).toFixed(1)}L${(to.x + cos(a) * R).toFixed(1)} ${(to.y + sin(a) * R).toFixed(1)}`;
        }
        light.setAttribute("cx", to.x.toFixed(1));
        light.setAttribute("cy", to.y.toFixed(1));
        light.setAttribute("r", (54 * s * between(0.9, 1.1)).toFixed(1));
        under.setAttribute("d", d.under);
        under.setAttribute("stroke-width", (9 * s).toFixed(1));
        amber.setAttribute("d", d.amber);
        red.setAttribute("d", d.red);
        line.setAttribute("d", d.line);
      },
      remove: () => svg.remove(),
    };
  }
  /** A thread of smoke: it curls up out of something, and is gone. */
  wisp(x: number, y: number, size: number, wait = 0) {
    if (this.calm()) return;
    const way = random() < 0.5 ? -1 : 1,
      el = sprite(
        this.layer,
        x,
        y,
        80 * size,
        [this.look.paper, this.look.lead]
          .map(
            (c, i) =>
              `<path d="M0 0C${5 * way} -7 ${-7 * way} -12 0 -20C${6 * way} -27 ${-4 * way} -33 ${3 * way} -40" transform="scale(${size})" fill="none" stroke="${c}" stroke-width="${i ? 1.7 : 4.5}" stroke-linecap="round" pathLength="1" stroke-dasharray=".55 3"/>`,
          )
          .join(""),
      );
    for (const p of el.children)
      p.animate({ strokeDashoffset: [0.55, 0, -1] }, { duration: 1500, delay: wait, easing: "ease-out", fill: "both" });
    gone(
      el,
      el.animate(
        [
          { transform: "none", opacity: 0 },
          { opacity: 0.9, offset: 0.08 },
          { transform: `translate(${4 * way}px,${-16 * size}px)`, opacity: 0 },
        ],
        { duration: 1500, delay: wait, easing: "ease-in", fill: "backwards" },
      ),
    );
  }
  /** Where it met the fly. There is not a lot left. */
  boom(x: number, y: number, size: number) {
    if (this.calm()) return;
    const { paper, lead } = this.look,
      r = 46 * size,
      star = () => {
        let d = "";
        for (let i = 0; i < 24; i++) {
          const a = (i / 24) * PI * 2,
            q = i % 2 ? r * between(0.5, 0.6) : r * between(0.85, 1.15);
          d += `${i ? "L" : "M"}${(cos(a) * q).toFixed(1)} ${(sin(a) * q).toFixed(1)}`;
        }
        return d + "Z";
      },
      /** Crayon, straight across it and back. */
      hatch = (colour: string, R: number, w: number) => {
        let d = "";
        for (let v = -0.85; v < 0.9; v += 0.2) {
          const h = Math.sqrt(1 - v * v) * R;
          d += `M${(-h * between(0.7, 1)).toFixed(1)} ${(v * R + 3).toFixed(1)}L${(h * between(0.7, 1)).toFixed(1)} ${(v * R - 3).toFixed(1)}`;
        }
        return `<path d="${d}" transform="rotate(-38)" fill="none" stroke="${colour}" stroke-width="${w}" stroke-linecap="round"/>`;
      },
      outline = star();
    const el = sprite(
      this.layer,
      x,
      y,
      r * 3,
      `<path d="${outline}" fill="${paper}"/>${hatch(LASER, r * 0.68, r * 0.09)}${hatch(HOT, r * 0.42, r * 0.12)}<path d="${blob(r * 0.22)}" fill="${paper}"/><path d="${outline}" fill="none" stroke="${lead}" stroke-width="1.8" stroke-linejoin="round"/><path d="${outline}" fill="none" stroke="${lead}" stroke-width="1" opacity=".7" transform="rotate(2) scale(1.03)" stroke-linejoin="round"/>`,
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

/** A ball of dust: a handful of round bulges, none of them like the next. */
function billow(r: number) {
  const n = r > 9 ? 6 : r > 6 ? 5 : 4,
    turn = random() * 6,
    p = Array.from({ length: n }, (_, i) => {
      const a = turn + ((i + between(-0.16, 0.16)) / n) * PI * 2,
        q = r * between(0.66, 0.86);
      return [cos(a) * q, sin(a) * q * 0.84];
    });
  let d = `M${p[0][0].toFixed(1)} ${p[0][1].toFixed(1)}`;
  for (let i = 1; i <= n; i++) {
    const [x, y] = p[i % n],
      [u, v] = p[i - 1],
      k = (hypot(x - u, y - v) * between(0.54, 0.62)).toFixed(1);
    d += `A${k} ${k} 0 0 1 ${x.toFixed(1)} ${y.toFixed(1)}`;
  }
  return d + "Z";
}

/** Somebody the fly can bother. */
export type Mark = { x: number; y: number; size: number; head: () => { x: number; y: number } };

/** How many stretches of trail there are behind it. */
const TRAIL = 48;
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
 * Now and then, and most evenings, it is a firefly: slower, quiet, and with a warm light that comes
 * and goes and stays in the air behind it for a moment. Nobody hunts that one.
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
  private wings!: SVGSVGElement;
  private hands: SVGPathElement[] = [];
  private readonly bzz = document.createElement("span");
  private glow?: HTMLElement;
  private line = trailOf("", false);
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
    private readonly look: Look,
    signal: AbortSignal,
    private readonly pace: () => number = () => 1,
  ) {
    this.el.style.cssText =
      "position:absolute;left:0;top:0;width:44px;height:44px;margin:-22px 0 0 -22px;border-radius:50%;pointer-events:auto;cursor:pointer;touch-action:manipulation;-webkit-tap-highlight-color:transparent;will-change:transform";
    this.el.title = "Shoo";
    this.pose.style.cssText =
      "position:absolute;left:22px;top:22px;will-change:transform;transition:transform .1s";
    this.bzz.style.cssText = `position:absolute;left:31px;top:2px;font-size:10px;font-style:italic;font-weight:700;color:${look.lead};opacity:0;transition:opacity .25s`;
    this.bzz.textContent = "bzz";
    this.el.append(this.pose, this.bzz);
    this.el.addEventListener("pointerdown", () => this.shoo(), { signal });
    calm.addEventListener("change", () => calm.matches && this.vanish(), { signal });
    signal.addEventListener("abort", () => this.vanish()); // nothing of it keeps going once the cats have left
    for (let i = 0; i < TRAIL; i++) {
      const el = document.createElement("div");
      el.style.cssText = "position:absolute;left:0;top:0;opacity:0;transform-origin:0 0";
      this.trail.push({ el });
    }
  }
  get alive() {
    return this.mode === "buzz" || this.mode === "sit";
  }

  /** In from the side of the window nearest to whoever it is after. */
  start(near: Mark, firefly = random() < (abs(new Date().getHours() - 12) > 6 ? 0.7 : 0.2)) {
    const left = near.x - view.x < view.w / 2;
    this.tick();
    this.shown = "off"; // its wings and light start over for whichever kind of fly this is
    this.firefly = firefly;
    this.dress();
    this.near = near;
    this.mode = "buzz";
    this.life = between(14, 22);
    this.on = this.plan = undefined;
    this.x = view.x + (left ? -20 : view.w + 20);
    this.y = near.y - between(120, 220) * near.size;
    this.next = 0;
    this.lay(left ? 260 : -260, 0, 0.25);
  }
  private dress() {
    const { lead, paper } = this.look,
      [colour, thick, dash, gap] = (this.line = trailOf(lead, this.firefly));
    this.pose.innerHTML = bug(lead, paper, this.firefly);
    this.wings = this.pose.querySelector<SVGSVGElement>(":scope > svg")!;
    this.hands = [...this.pose.querySelectorAll<SVGPathElement>("path[style]")];
    this.glow = this.pose.querySelector("i") ?? undefined;
    for (const { el } of this.trail) {
      el.style.height = `${thick}px`;
      el.style.background = `linear-gradient(90deg,${colour} ${dash}px,transparent 0) 0 0/${gap}px ${thick}px`;
    }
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
        w = sin(k * PI) * min(26, 5 + hypot(p.x - p.x0, p.y - p.y0) / 5), // hovering, it only trembles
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
    if (hypot(vx, vy) > (this.firefly ? 40 : 100)) this.draw(dots);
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
      tilt = this.firefly && this.mode === "sit" ? 0.6 : nose(vx, vy); // it hangs from the air, and lies flat on a head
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
      t.el.style.backgroundPositionX = `${(-this.along % this.line[3]).toFixed(1)}px`;
      this.along += L;
      t.run = this.go(
        t.el.animate({ opacity: [0.55, 0] }, { delay: b, duration: this.line[4], fill: "forwards" }),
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
      }, this.line[4]);
    } else if (this.shown === "off") {
      clearTimeout(this.clear);
      this.layer.append(...this.trail.map((t) => t.el), this.el);
    }
    this.shown = kind;
    for (const a of this.loop) a.cancel();
    if (this.wings) this.wings.style.transform = kind === "sit" ? "rotate(-36deg) scale(.88)" : "";
    const again = { iterations: Infinity, direction: "alternate" } as const,
      loop: Animation[] = [];
    if (!calm.matches && kind !== "off") {
      if (kind === "fly")
        loop.push(
          this.wings.animate(
            { transform: ["none", "rotate(-24deg) scaleY(.45)"] },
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
      if (this.glow && kind !== "stun")
        loop.push(
          this.glow.animate(
            { opacity: [0.07, 1, 0.8, 0.3, 0.07, 0.07].map((v) => v * (kind === "sit" ? 0.6 : 1)), offset: [0, 0.1, 0.3, 0.55, 0.72, 1] }, // quickly there, slowly gone, and dark for a moment
            { duration: 2300, iterations: Infinity },
          ),
        );
    }
    this.loop = loop.map((a) => this.go(a));
  }
}
