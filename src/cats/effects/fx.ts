/**
 * Small drawn things that come and go around the cats: dust, speed lines, stars, a beam, claw marks.
 * All of it is a few SVG elements animated by the compositor, so it costs next to nothing and is gone
 * a moment later.
 */
import { INDIGO } from "../../drawing/colours";
import { calm } from "../../lib/device";
import { between } from "../../lib/maths";
import { LASER, type Theme } from "../rig/look";

/** The hot middle of a beam, between the red edge and the white core. */
const HOT = "#f7b267";

const { random, sin, cos, PI, hypot, abs, min, max, atan2 } = Math;

function sprite(layer: HTMLElement, x: number, y: number, w: number, body: string) {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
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
    private readonly look: Theme,
  ) {}

  /** A little cloud of dust where somebody braked or landed, behind their feet. `over`: in front of them, because it is no dust. */
  puff(x: number, y: number, size: number, dir = 0, over = false) {
    if (calm.matches) return;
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

  /** Claw marks, which are there without any movement too. They heal. */
  scratch(x: number, y: number, angle: number, size: number) {
    const w = 60 * size,
      { paper, lead } = this.look,
      el = sprite(
        this.layer,
        x,
        y,
        w,
        [-9, -3, 3, 9]
          .map((o, i) => {
            const a = -12 + random() * 5 + abs(i - 1.5) * 2,
              b = 9 + random() * 8 - abs(i - 1.5) * 3;
            return `<path d="M${o} ${a}Q${o + 2.2} ${(a + b) / 2} ${o - 1} ${b}Q${o - 1.2} ${(a + b) / 2} ${o} ${a}Z" fill="${paper}" stroke="${lead}" stroke-width=".9"/>`;
          })
          .join(""),
      );
    el.setAttribute("viewBox", "-30 -30 60 60");
    el.style.rotate = `${angle - PI / 2}rad`;
    el.style.transition = "opacity 2s";
    this.layer.prepend(el);
    while (this.layer.querySelectorAll("svg").length > 14) this.layer.querySelector("svg:last-of-type")?.remove();
    setTimeout(() => {
      el.style.opacity = "0";
    }, 9000);
    setTimeout(() => el.remove(), 11200);
  }

  /** Speed lines behind somebody in a hurry. */
  dash(x: number, y: number, dir: number, size: number) {
    if (calm.matches) return;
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
    if (calm.matches) return;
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
    if (calm.matches) return;
    const { ginger } = this.look,
      lead = INDIGO, // as the notes on the pictures: it shows on paper and on the hill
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
    if (calm.matches) return;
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
    if (calm.matches) return;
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
    if (calm.matches) return;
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
    if (calm.matches) return;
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
    if (calm.matches) return;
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
    if (calm.matches) return;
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
    if (calm.matches) return;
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
    if (calm.matches) return;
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
    if (calm.matches) return;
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
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg"),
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
    if (calm.matches) return;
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
    if (calm.matches) return;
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
