/** What the birds and the fish are drawn with: soft lead on paper. */
import { grain, poly, type Pencil, type Pt } from "../cats/rig/pencil";

export const LEAD = "#14120f",
  PAPER = "#e7e5dc";
let lead: CanvasPattern | undefined;
/** Black with the paper's tooth in it. */
const soft = () => {
  if (lead) return lead;
  const q = document.createElement("canvas"),
    x = q.getContext("2d")!;
  q.width = q.height = 192;
  x.fillStyle = LEAD;
  x.fillRect(0, 0, 192, 192);
  x.globalAlpha = 0.2;
  x.drawImage(grain(PAPER), 0, 0);
  return (lead = x.createPattern(q, "repeat")!);
};
/** One stroke. */
export const stroke = (k: Pencil, pts: Pt[], width = 1.1, alpha = 1, closed = false) =>
  k.line(pts, width, LEAD, { closed, passes: 1, wobble: closed ? 0.5 : 0.25, alpha });
/** Filled in, then gone over once so the edge is not too clean. Paper covers whatever is behind it, however faint the outline. */
export const blot = (k: Pencil, pts: Pt[], alpha = 1, width = 1.2, paper = false) => {
  k.c.globalAlpha = paper ? 1 : k.fade * alpha;
  k.c.fillStyle = paper ? PAPER : soft();
  k.c.fill(poly(pts));
  stroke(k, pts, width, alpha, true);
};
export const dot = (k: Pencil, [x, y]: Pt, r: number, color = LEAD) => {
  k.c.globalAlpha = k.fade;
  k.c.fillStyle = color;
  k.c.beginPath();
  k.c.arc(x, y, r, 0, 7);
  k.c.fill();
};
