/** What the birds and the fish are drawn with: soft lead on paper. */
import { grain, poly, type Pencil, type Pt } from "../../drawing/pencil";
import { cos, sin } from "./maths";

export const LEAD = "#14120f",
  PAPER = "#e7e5dc";
let soft: CanvasPattern | null;
/** Soft lead: black with the paper's tooth in it. Mixed once, or every blot would have to be filled in twice. */
const lead = (c: CanvasRenderingContext2D) => {
  if (soft) return soft;
  const x = document.createElement("canvas").getContext("2d")!;
  x.canvas.width = x.canvas.height = 192;
  x.fillStyle = LEAD;
  x.fillRect(0, 0, 192, 192);
  x.globalAlpha = 0.2;
  x.drawImage(grain(PAPER), 0, 0);
  return (soft = c.createPattern(x.canvas, "repeat")!);
};
/** One stroke. */
export const stroke = (k: Pencil, pts: Pt[], width = 1.1, alpha = 1) =>
  k.line(pts, width, LEAD, { passes: 1, wobble: 0.25, alpha });
/**
 * Filled in with soft lead, all of it in one go, and once round the edge, which is never quite
 * where it was the last time. Corners come out round; one that is there twice stays sharp.
 */
export const ink = (k: Pencil, alpha: number, ...shapes: Pt[][]) => {
  const { c } = k;
  c.beginPath();
  for (const pts of shapes) {
    const n = pts.length;
    // all the same way round, or two on top of each other would leave a hole
    if (pts.reduce((sum, [x, y], i) => sum + x * pts[(i + 1) % n][1] - y * pts[(i + 1) % n][0], 0) < 0)
      pts.reverse();
    for (let i = 0; i <= n; i++) {
      const [x, y] = pts[i % n],
        [u, v] = pts[(i + 1) % n],
        to = [(x + u) / 2, (y + v) / 2] as const;
      if (i) c.quadraticCurveTo(x + k.r() * 0.6 - 0.3, y + k.r() * 0.6 - 0.3, ...to);
      else c.moveTo(...to);
    }
  }
  c.globalAlpha = k.fade * alpha;
  c.fillStyle = lead(c);
  c.strokeStyle = LEAD;
  c.lineWidth = 1;
  c.lineJoin = "round";
  c.fill();
  c.stroke();
};
/** Something round to be filled in with the rest. */
export const ring = ([x, y]: Pt, r: number) =>
  [0, 1, 2, 3, 4, 5].map((i): Pt => [x + r * cos(i * 1.05), y + r * sin(i * 1.05)]);
/** Paper with an outline. It covers whatever is behind it, however faint the outline is. */
export const cut = (k: Pencil, pts: Pt[], alpha: number, width: number) => {
  k.c.globalAlpha = 1;
  k.c.fillStyle = PAPER;
  k.c.fill(poly(pts));
  k.line(pts, width, LEAD, { closed: true, passes: 1, wobble: 0.5, alpha });
};
/** A speck of paper: an eye. */
export const eye = (k: Pencil, [x, y]: Pt, width: number) =>
  k.line([[x, y], [x + 0.1, y]], width, PAPER, { passes: 1, wobble: 0, alpha: 1 });
