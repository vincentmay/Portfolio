/** The hill the page ends on: the mailbox, the place for the pond, and the ledges for the cats. */
import { PAPER } from "../drawing/colours";
import { seeded } from "../lib/random";
import { catScale } from "../lib/view";
import { type Curve, meadow, surface, worn } from "./earth";
import type { Winter } from "./land";
import { find, put } from "./page";
import { bank } from "./shore";
import type { Water } from "./wildlife/flock";

export type Field = ReturnType<typeof field>;

/** Draws it into `root`, under snow if it is `winter`, and says where everything is. */
export function field(root: HTMLElement, winter?: Winter) {
  const $ = (selector: string) => find(root, selector),
    { x: c, w, h } = surface(find<HTMLCanvasElement>(root, "#field")),
    r = seeded(58),
    small = w < 700,
    post = small ? w * 0.7 : w * 0.66;
  const soil = h - $(".soil").clientHeight,
    // as much as .hill .field in home.css was made taller for it: change both together
    deeper = matchMedia("(max-width: 820px)").matches ? 84 : 150,
    tilt = small ? 0.3 : 0.26;
  // The hill is deeper than the lettering needs, so that the pond fits into it.
  const top = soil - Math.max(40, h * 0.09) - deeper,
    knoll: Curve = (x) =>
      top + ((x - w * 0.56) / (w * 0.5)) ** 2 * h * (w < 700 ? 0.055 : 0.13) + Math.sin(x * 0.011 + 2) * 3;
  /** Where the snow cats are: right of the letter, if there is room between it and the end of the line. */
  const cats = winter && w > 1100 && post + 150;
  meadow(c, w, h + 2, knoll, r, (x) =>
    Math.abs(x - post) < 210 || (cats && Math.abs(x - cats - 28) < 80) ? 0 : x > w * 0.16 && x < w * 0.84 ? 1 : 2,
  );
  worn(c, w, knoll, r);
  contours(c, w * 0.56, w, knoll, tilt, soil - 16, r);
  if (winter) {
    if (cats) winter.snowcats(c, cats, knoll, 1.1);
    winter.blanket(c, w, knoll, []);
  }
  Object.assign($("#post").style, { left: `${post}px`, top: `${knoll(post) + 10}px` });
  const from = small ? 8 : w * 0.05;
  put($("#soil"), from, w * (small ? 0.96 : 0.9), 0, 2, (along) => knoll(from + along) + 2);
  // close enough to the letter to touch it. It hangs 84 of 250 in from the sign's left edge
  const beside = post - $("#post").clientWidth * (0.5 - 84 / 250) - 40 * catScale();
  put($("#ask"), beside - 30, 60, knoll(beside) + 2);
  const box = $(".field").getBoundingClientRect(),
    at = { x: box.left + scrollX, y: box.top + scrollY };
  // The pond, left of the mailbox: its far edge just under the grass, its near edge above the
  // letters. A jetty goes out over it from the left bank, far enough for a cat to sit at the end.
  const px = w * (small ? 0.36 : 0.31),
    rx = small ? w * 0.29 : Math.min(320, w * 0.21);
  let ry = Math.max(34, rx * tilt),
    py = 0,
    near = 0;
  for (;;) {
    py = near = 0;
    for (let a = 0; a < Math.PI * 2; a += 0.1) {
      const [u, y] = bank(a);
      if (y < 0) py = Math.max(py, knoll(px + u * rx) + 18 - y * ry);
      else near = Math.max(near, y * ry);
    }
    if (py + near < soil - 28 || ry < 20) break;
    ry -= 2;
  }
  const deep = Math.max(10, ry * 0.3),
    foot = px + rx * bank(Math.PI)[0] * 1.08,
    jetty = { x0: foot, x1: px - rx * (small ? 0.2 : 0.3), y: py + ry * 0.1, deep };
  const water: Water = { x: px, y: py, rx, ry, jetty };
  return {
    /** Where its top is on the page, and where the part of the page it is in begins. */
    floor: box.top + scrollY + top,
    at,
    water,
    w,
    knoll,
  };
}

/** Only once there is water is there a jetty to sit on, and at Christmas ice to stand on in front of it. */
export const layJetty = (root: HTMLElement, { x, y, rx, ry, jetty: j }: Water) => {
  put(find(root, "#jetty"), j.x0 + 8, j.x1 - j.x0 - 14, j.y - j.deep * 0.45);
  const ice = root.querySelector<HTMLElement>("#ice");
  if (ice) put(ice, x - rx * 0.8, rx * 1.6, y + ry * 0.4);
};

/**
 * The hill is round, not flat: faint rings around its top in paper colour, as if somebody had
 * felt for its shape with the side of a pencil, wider and lower the further they are from it.
 */
function contours(
  c: CanvasRenderingContext2D,
  peak: number,
  w: number,
  curve: Curve,
  tilt: number,
  bottom: number,
  r: () => number,
) {
  c.save();
  c.strokeStyle = PAPER;
  c.lineCap = "round";
  for (let i = 1; i <= 8; i++) {
    const R = w * (0.06 + 0.1 * i);
    c.globalAlpha = 0.2 - i * 0.015;
    c.lineWidth = 1.4 - i * 0.06;
    c.beginPath();
    let pen = false;
    for (let t = 0.03; t <= Math.PI - 0.03; t += 0.015) {
      const x = peak + R * Math.cos(t),
        y = curve(x) + 7 + R * tilt * Math.sin(t) + (r() - 0.5) * 1.4;
      // the pencil skips now and then
      if (y > bottom || r() < 0.03) {
        pen = false;
        continue;
      }
      if (pen) c.lineTo(x, y);
      else c.moveTo(x, y);
      pen = true;
    }
    c.stroke();
  }
  c.restore();
}
