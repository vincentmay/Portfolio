/**
 * A canvas of their own for the birds and for the fish, over the drawing they live in. Nothing
 * runs while it is off screen, and time passes at its own pace however far apart the frames are.
 * A slow device draws less often, so that the page and the cats still get their turn.
 */
import { Pencil } from "../../drawing/pencil";
import { PAPER } from "../../drawing/colours";
import { pace } from "../../lib/pace";

const { hypot, max, min } = Math;

type Show = {
  /** Milliseconds from one drawing to the next. */
  every(): number;
  step(dt: number): void;
  /** `boil` is which of three hands draws the lines just now. */
  paint(boil: number): void;
  /** The pointer at (x, y) on the canvas: in no hurry, in a hurry, or pressed. */
  poke(x: number, y: number, fast: boolean, press: boolean): void;
};

export function stage(under: Element, signal: AbortSignal, calm: boolean, show: Show) {
  const canvas = document.createElement("canvas"),
    c = canvas.getContext("2d")!;
  canvas.setAttribute("aria-hidden", "true");
  under.after(canvas);
  let seen = false,
    running = false,
    last = 0,
    /** Milliseconds one drawing takes here, more or less. */
    took = 0,
    clock = 0,
    px = 0,
    py = 0;
  const paint = () => {
      c.setTransform(1, 0, 0, 1, 0, 0);
      c.globalAlpha = 1;
      c.clearRect(0, 0, canvas.width, canvas.height);
      show.paint(((clock * 5) | 0) % 3);
    },
    /** Starts it, once there is something to see. */
    wake = () => {
      if (running || calm || !seen || !on.d) return;
      running = true;
      last = performance.now();
      next();
    },
    /** Until the next drawing. Seven eighths of the time are for everybody else. */
    pause = () => max(show.every(), took * 8),
    next = pace((now) => {
      running = seen && !signal.aborted;
      if (!running) return;
      if (now - last < pause()) return last + pause();
      // in steps short enough to steer by
      const dt = min(0.2, (now - last) / 1000),
        n = (dt / 0.034 + 1) | 0;
      last = now;
      clock += dt;
      const began = performance.now();
      for (let i = 0; i < n; i++) show.step(dt / n);
      paint();
      took += (min(20, performance.now() - began) - took) * 0.1;
      return last + pause();
    }),
    on = {
      c,
      k: new Pencil(c, PAPER),
      /** Device pixels per CSS pixel; 0 until it has a place. */
      d: 0,
      paint,
      wake,
      /** Where it goes, in CSS pixels. Says whether it has to be drawn again. */
      place(x: number, y: number, w: number, h: number) {
        const d = (on.d = min(2, devicePixelRatio || 1)),
          [pw, ph] = [(w * d) | 0, (h * d) | 0],
          fresh = pw !== canvas.width || ph !== canvas.height;
        canvas.style.cssText = `position:absolute;pointer-events:none;z-index:1;left:${x}px;top:${y}px;width:${w}px;height:${h}px`;
        if (fresh) [canvas.width, canvas.height] = [pw, ph];
        return fresh;
      },
    },
    watch = new IntersectionObserver(([e]) => {
      seen = e.isIntersecting;
      wake();
    }),
    poke = ({ clientX: x, clientY: y, type }: PointerEvent) => {
      if (seen) {
        const r = canvas.getBoundingClientRect();
        show.poke(x - r.left, y - r.top, hypot(x - px, y - py) > 35, type === "pointerdown");
      }
      [px, py] = [x, y];
    };
  watch.observe(canvas);
  if (!calm)
    for (const type of ["pointermove", "pointerdown"] as const)
      addEventListener(type, poke, { signal });
  signal.addEventListener("abort", () => {
    watch.disconnect();
    canvas.remove();
  });
  return on;
}
