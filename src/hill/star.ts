/**
 * The star from his necklace, hanging from the tree on a piece of rope. Pull it, throw it, or
 * leave it to the cats. The star is a weight on a pendulum; the rope is a chain of points that
 * follows it, so it sags, trails behind a swing and goes slack when the star is thrown up.
 */
import { drag } from "../lib/drag";
import { star } from "../drawing/sketch";

const { cos, sin, hypot, max, min, asin, exp, sign, abs, atan2 } = Math;
/** Points on the rope, and how much longer the rope is than the way from branch to star. */
const LINKS = 14,
  SLACK = 1;

export class Star {
  readonly el = document.createElement("button");
  /** Somebody has it in their hand. */
  held = false;
  /** Called when it is let go, with how hard it was thrown. */
  thrown?: (speed: number) => void;
  private readonly rope: SVGPathElement;
  private readonly twist: SVGPathElement;
  private readonly core: SVGPathElement;
  private readonly ghost: SVGPathElement;
  /** How far the star is turned: it follows the swing, not the last bit of rope. */
  private tilt = 0;
  private readonly knob: SVGGElement;
  private anchor = { x: 0, y: 0 };
  private length = 100;
  private x = 0;
  private y = 100;
  private vx = 0;
  private vy = 0;
  private pointer = { x: 0, y: 0 };
  private still = false;
  /** The rope: current and previous positions, relative to the branch. */
  private px = new Float32Array(LINKS + 1);
  private py = new Float32Array(LINKS + 1);
  private ox = new Float32Array(LINKS + 1);
  private oy = new Float32Array(LINKS + 1);

  constructor(
    color: string,
    private readonly calm: boolean,
    signal: AbortSignal,
    readonly size = 30,
  ) {
    const { el } = this;
    el.type = "button";
    el.className = "star";
    el.setAttribute("aria-label", "Swing the star");
    if (calm) {
      // with reduced motion it does not swing, so it is no button to offer: you can still lift it, and it hangs still again
      el.tabIndex = -1;
      el.setAttribute("aria-hidden", "true");
    }
    // Drawn like everything else: paper inside, two loose pencil edges and a fainter second pass, the twist hatched across, a knot at each end.
    const knot = (cy: number, rx: number, ry: number) =>
      `<path d="${loop(rx, ry)}" transform="translate(0 ${cy})" fill="var(--bone, #e7e5dc)" stroke="${color}" stroke-width="1.6" stroke-linejoin="round"/><path d="${loop(rx * 0.92, ry * 0.95, 1.3)}" transform="translate(.6 ${cy - 0.4})" fill="none" stroke="${color}" stroke-width=".9" opacity=".5"/>`;
    el.innerHTML = `<svg aria-hidden="true"><path class="rope" fill="none" stroke="var(--bone, #e7e5dc)" stroke-width="5.4" stroke-linecap="round" stroke-linejoin="round"/><path class="edge" fill="none" stroke="${color}" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/><path class="ghost" fill="none" stroke="${color}" stroke-width=".9" stroke-linecap="round" opacity=".45"/><path class="twist" fill="none" stroke="${color}" stroke-width="1.05" stroke-linecap="round" opacity=".85"/>${knot(0, 5.4, 3.6)}<g>${knot(-(this.size - 7), 3.8, 3.4)}<g class="shape">${star("vine", 8, 4.6)}</g></g></svg>`;
    this.rope = el.querySelector(".rope")!;
    this.core = el.querySelector(".edge")!;
    this.ghost = el.querySelector(".ghost")!;
    this.twist = el.querySelector(".twist")!;
    this.knob = el.querySelector("svg > g")!;
    const grip = document.createElement("span");
    el.append(grip);
    drag(
      grip,
      {
        start: () => {
          this.held = true;
          this.still = false;
        },
        move: (_vx, _vy, e) => {
          this.pointer = { x: e.clientX + scrollX, y: e.clientY + scrollY };
          this.still = false;
        },
        end: (vx, vy) => {
          this.held = false;
          this.vx = vx * 0.7;
          this.vy = vy * 0.7;
          this.thrown?.(hypot(vx, vy));
        },
        tap: () => undefined,
      },
      signal,
    );
    el.addEventListener(
      "click",
      () => {
        if (abs(this.vx) < this.length) this.hit(2.6);
      },
      { signal },
    );
  }

  /** Hang it from a point in the document. `host` is its positioned parent. */
  hang(host: HTMLElement, x: number, y: number, length: number) {
    const r = host.getBoundingClientRect();
    if (this.el.parentElement !== host) host.append(this.el);
    this.anchor = { x, y };
    this.length = length + this.size - 5;
    this.x = this.length * 0.12;
    this.y = this.length * 0.99;
    this.vx = this.vy = 0;
    this.still = false;
    for (let i = 0; i <= LINKS; i++) {
      const t = i / LINKS;
      this.px[i] = this.ox[i] = this.end.x * t;
      this.py[i] = this.oy[i] = this.end.y * t;
    }
    this.el.style.left = `${x - r.left - scrollX}px`;
    this.el.style.top = `${y - r.top - scrollY}px`;
    this.draw();
  }

  /** Centre of the star in the document. */
  at() {
    return { x: this.anchor.x + this.x, y: this.anchor.y + this.y };
  }
  /** Where it hangs when nobody is playing with it. */
  get rest() {
    return { x: this.anchor.x, y: this.anchor.y + this.length };
  }
  get angle() {
    return -asin(max(-1, min(1, this.x / this.length)));
  }
  /** Nothing moves: nobody has to look at it. */
  get quiet() {
    return this.still;
  }
  /** Which way it is going. */
  get heading() {
    return sign(this.vx);
  }
  get speed() {
    return hypot(this.vx, this.vy) / this.length;
  }
  /** A push in radians per second. Positive goes to the right. */
  hit(v: number) {
    this.vx = max(-3.8, min(3.8, this.vx / this.length + v)) * this.length;
    this.still = false;
  }
  /** Somebody is hanging from it and knows what she is doing. */
  pump(dt: number) {
    this.still = false;
    this.taut = 1;
    if (abs(this.angle) < 0.45) this.vx += (sign(this.vx) || 1) * 5.2 * this.length * dt;
  }

  /** A cat on the end of it, and there is no slack in the rope. */
  private taut = 0;

  /** Where the rope is tied to the star: its top point. */
  private get end() {
    const d = hypot(this.x, this.y) || 1,
      k = (d - (this.size - 5)) / d;
    return { x: this.x * k, y: this.y * k };
  }

  update(dt: number) {
    if (this.still) return;
    const { length } = this;
    if (this.held) {
      // it comes along, but the rope only gives so much
      let x = this.pointer.x - this.anchor.x,
        y = this.pointer.y - this.anchor.y;
      const d = hypot(x, y),
        most = length * 1.35;
      if (d > length) {
        const give = length + (most - length) * (1 - exp(-(d - length) / (length * 0.8)));
        x *= give / d;
        y *= give / d;
      }
      const k = 1 - exp(-dt * 26),
        was = { x: this.x, y: this.y };
      this.x += (x - this.x) * k;
      this.y += (y - this.y) * k;
      this.vx = (this.x - was.x) / max(dt, 0.001);
      this.vy = (this.y - was.y) / max(dt, 0.001);
    } else {
      for (let i = 0; i < 2; i++) {
        const h = dt / 2;
        this.vy += 11 * length * h;
        const drag = exp(-h * (abs(this.x) < 5 && abs(this.vx) < 14 ? 3 : 0.55));
        /* it does come to rest */ this.vx *= drag;
        this.vy *= drag;
        if (abs(this.x) > 0.5 * length && this.x * this.vx > 0) {
          this.vx *= exp(-h * 14);
          this.vy *= exp(-h * 14);
        } // past about 30 degrees it slows hard: the trunk is that way
        this.x += this.vx * h;
        this.y += this.vy * h;
        const d = hypot(this.x, this.y);
        if (d <= length) continue; // a rope pulls, it does not push
        const nx = this.x / d,
          ny = this.y / d,
          out = this.vx * nx + this.vy * ny,
          back = 1 - exp(-h * 30);
        this.x -= nx * (d - length) * back;
        this.y -= ny * (d - length) * back;
        if (out > 0) {
          this.vx -= nx * out;
          this.vy -= ny * out;
        }
      }
    }
    const settled = this.braid(dt),
      swing = -atan2(this.x, this.y);
    this.tilt += (swing - this.tilt) * (1 - exp(-dt * (this.held ? 10 : 16)));
    if (!this.held && (this.calm || (hypot(this.vx, this.vy) < 0.6 && abs(this.x) < 0.4))) {
      this.x = 0;
      this.y = length;
      this.vx = this.vy = 0;
      if (settled || this.calm) {
        this.still = true;
        this.tilt = 0;
      }
    }
    this.draw();
  }

  /** Move the rope along: it falls, it is pinned to the branch and the star, and no link stretches. Returns whether it has come to rest. */
  private braid(dt: number) {
    const { px, py, ox, oy } = this,
      n = LINKS,
      end = this.end,
      link = ((this.length - this.size + 5) * SLACK) / n,
      g = 11 * this.length * dt * dt,
      keep = this.calm ? 0 : 0.985;
    let moving = 0;
    for (let i = 1; i < n; i++) {
      const vx = (px[i] - ox[i]) * keep,
        vy = (py[i] - oy[i]) * keep;
      ox[i] = px[i];
      oy[i] = py[i];
      px[i] += vx;
      py[i] += vy + g;
      moving = max(moving, abs(vx) + abs(vy));
    }
    px[0] = py[0] = 0;
    px[n] = end.x;
    py[n] = end.y;
    for (let k = 0; k < 10; k++)
      for (let i = 0; i < n; i++) {
        const dx = px[i + 1] - px[i],
          dy = py[i + 1] - py[i],
          d = hypot(dx, dy) || 1,
          over = (d - link) / d;
        if (over < 0) continue; // slack is fine
        const a = i === 0 ? 0 : i + 1 === n ? 1 : 0.5,
          b = 1 - a;
        px[i] += dx * over * a * (i === 0 ? 0 : 1);
        py[i] += dy * over * a * (i === 0 ? 0 : 1);
        if (i + 1 < n) {
          px[i + 1] -= dx * over * b;
          py[i + 1] -= dy * over * b;
        }
      }
    if ((this.taut -= dt * 4) > 0)
      for (let i = 1; i < n; i++) {
        px[i] += ((end.x * i) / n - px[i]) * this.taut;
        py[i] += ((end.y * i) / n - py[i]) * this.taut;
      }
    if (this.calm)
      for (let i = 0; i <= n; i++) {
        ox[i] = px[i];
        oy[i] = py[i];
      }
    return moving < 0.02;
  }

  private draw() {
    const { x, y, px, py } = this,
      n = LINKS,
      f = (v: number) => v.toFixed(1);
    // A smooth centre line: the links, rounded off twice
    let pts: number[] = [];
    for (let i = 0; i <= n; i++) pts.push(px[i], py[i]);
    for (let k = 0; k < 2; k++) {
      const q = [pts[0], pts[1]];
      for (let i = 0; i < pts.length - 2; i += 2) {
        const ax = pts[i],
          ay = pts[i + 1],
          bx = pts[i + 2],
          by = pts[i + 3];
        q.push(
          ax * 0.75 + bx * 0.25,
          ay * 0.75 + by * 0.25,
          ax * 0.25 + bx * 0.75,
          ay * 0.25 + by * 0.75,
        );
      }
      q.push(pts[pts.length - 2], pts[pts.length - 1]);
      pts = q;
    }
    const m = pts.length / 2;
    let mid = "",
      left = "",
      right = "",
      ghost = "",
      twist = "",
      walked = 0,
      mark = 2.4;
    for (let j = 0; j < m; j++) {
      const X = pts[j * 2],
        Y = pts[j * 2 + 1],
        a = Math.max(0, j - 1),
        b = Math.min(m - 1, j + 1),
        tx0 = pts[b * 2] - pts[a * 2],
        ty0 = pts[b * 2 + 1] - pts[a * 2 + 1],
        tl = hypot(tx0, ty0) || 1,
        tx = tx0 / tl,
        ty = ty0 / tl,
        nx = -ty,
        ny = tx;
      const wob = sin(j * 2.7) * 0.28 + sin(j * 0.9 + 1) * 0.2,
        w = 2.75 + wob,
        go = j ? "L" : "M"; // a hand that is not quite steady
      mid += `${go}${f(X)} ${f(Y)}`;
      left += `${go}${f(X + nx * w)} ${f(Y + ny * w)}`;
      right += `${go}${f(X - nx * (w - wob * 0.6))} ${f(Y - ny * (w - wob * 0.6))}`;
      if (j % 2 === 0)
        ghost += `${j ? "L" : "M"}${f(X + nx * (w + 0.9) + 0.5)} ${f(Y + ny * (w + 0.9))}`;
      if (j) walked += hypot(X - pts[j * 2 - 2], Y - pts[j * 2 - 1]);
      while (walked > mark && j < m - 1) {
        // one strand over the other, as a curved stroke across
        const s0 = sin(mark * 1.3) * 0.4;
        twist += `M${f(X + nx * (w - 0.4) - tx * 1.7)} ${f(Y + ny * (w - 0.4) - ty * 1.7)}Q${f(X + nx * 0.6 + tx * (0.4 + s0))} ${f(Y + ny * 0.6 + ty * (0.4 + s0))} ${f(X - nx * (w - 0.6) + tx * 1.9)} ${f(Y - ny * (w - 0.6) + ty * 1.9)}`;
        mark += 4.3;
      }
    }
    this.rope.setAttribute("d", mid);
    this.core.setAttribute("d", left + right);
    this.ghost.setAttribute("d", ghost);
    this.twist.setAttribute("d", twist);
    const turn = this.tilt,
      c = cos(turn),
      s = sin(turn);
    this.knob.setAttribute(
      "transform",
      `matrix(${c.toFixed(3)} ${s.toFixed(3)} ${(-s).toFixed(3)} ${c.toFixed(3)} ${f(x)} ${f(y)})`,
    );
    (this.el.lastElementChild as HTMLElement).style.transform = `translate(${f(x)}px,${f(y)}px)`;
  }
}

/** A knot, drawn in one go: a little more than once round, never quite closed. */
function loop(rx: number, ry: number, from = 0) {
  let d = "";
  for (let i = 0; i <= 26; i++) {
    const a = from + (i / 22) * Math.PI * 2,
      q = 1 + sin(a * 3 + from) * 0.08;
    d += `${i ? "L" : "M"}${(cos(a) * rx * q).toFixed(2)} ${(sin(a) * ry * q).toFixed(2)}`;
  }
  return d;
}
