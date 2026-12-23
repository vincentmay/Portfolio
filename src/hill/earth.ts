/** What both hills are made of: grass, worn print, and a pencil that is never quite steady. */
import { INK, PAPER } from "../drawing/colours";

export type Curve = (x: number) => number;

/** A canvas on the page, sharp and as large as it is laid out. */
export function surface(c: HTMLCanvasElement) {
  const r = c.getBoundingClientRect(),
    d = Math.min(2, devicePixelRatio || 1);
  c.width = r.width * d;
  c.height = r.height * d;
  const x = c.getContext("2d")!;
  x.setTransform(d, 0, 0, d, 0, 0);
  return { x, w: r.width, h: r.height };
}

/** A pencil line that never quite closes or stays put. */
export const wobbly = (
  c: CanvasRenderingContext2D,
  pts: [number, number][],
  r: () => number,
  wob = 0.8,
) => {
  c.beginPath();
  pts.forEach(([x, y], i) =>
    i ? c.lineTo(x + (r() - 0.5) * wob, y + (r() - 0.5) * wob) : c.moveTo(x, y),
  );
  c.stroke();
};

const blade = (c: CanvasRenderingContext2D, x: number, y: number, len: number, lean: number) => {
  c.beginPath();
  c.moveTo(x - 1.2, y);
  c.quadraticCurveTo(x + lean * 0.3, y - len * 0.6, x + lean, y - len);
  c.quadraticCurveTo(x + lean * 0.3 + 1.4, y - len * 0.5, x + 1.6, y);
  c.fill();
};

/** Ink with grass on it. Tall grass grows where `wild` says so. */
export function meadow(
  c: CanvasRenderingContext2D,
  w: number,
  bottom: number,
  curve: Curve,
  r: () => number,
  wild: (x: number) => number,
) {
  c.fillStyle = INK;
  c.beginPath();
  c.moveTo(0, bottom);
  for (let x = 0; x <= w + 6; x += 6) c.lineTo(x, curve(x) + (r() - 0.5) * 2.4);
  c.lineTo(w, bottom);
  c.fill();
  for (let i = 0; i < w * 0.9; i++) {
    const x = r() * w;
    blade(c, x, curve(x) + 3, 4 + r() * 10, (r() - 0.5) * 9);
  }
  for (let n = 0; n < w / 95; n++) {
    const x = r() * w;
    if (wild(x) < 1) continue;
    for (let i = 0; i < 9; i++) {
      const q = x + (r() - 0.5) * 34;
      blade(c, q, curve(q) + 3, 20 + r() * 44, (r() - 0.5) * 30);
    }
  }
  for (let n = 0; n < w / 170; n++) {
    // seed heads, like tall weeds
    const x = r() * w,
      top = 48 + r() * 52;
    if (wild(x) < 2) continue;
    blade(c, x, curve(x) + 3, top, 3);
    for (let q = 0.4; q < 1; q += 0.1)
      for (const s of [-1, 1]) {
        c.beginPath();
        c.ellipse(x + 3 * q + s * 3.4, curve(x) - top * q, 3.6, 1.3, s * -0.7, 0, 7);
        c.fill();
      }
  }
}

/** Worn print: fleck the ink with paper. */
export function worn(c: CanvasRenderingContext2D, w: number, curve: Curve, r: () => number) {
  c.globalCompositeOperation = "source-atop";
  c.fillStyle = PAPER;
  for (let i = 0; i < w * 2; i++) {
    const x = r() * w;
    c.globalAlpha = r() * 0.24;
    c.fillRect(x, curve(x) + r() * r() * 240, r() * 2, r() * 2);
  }
  c.globalAlpha = 1;
  c.globalCompositeOperation = "source-over";
}
