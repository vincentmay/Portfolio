/**
 * Christmas on the pages without hills: lights along the top of the sheet, snow on whatever is drawn on it,
 * and snow on the ground it ends on, with a fir, presents and the two who live here. `snows` is for
 * the case studies: behind their words it comes down as well.
 */
import { frost } from "./frost";
import { Pencil, type Pt } from "../../drawing/pencil";
import { type Bulb, SNOW, string, twinkle } from "./snow";
import { seeded } from "../../lib/random";
import { drift } from "./snowfall";
import { stage } from "../wildlife/canvas";
import { blanket } from "./hills";
import { fir, presents, snowcats } from "./visitors";

const { ceil, max, min, PI, sin } = Math;

/** Something that lies there, `w` by `h`, and lights in it that do not. `draw` draws it for the width it has and gives back the lights. */
function lit(under: Element, still: boolean, signal: AbortSignal, place: () => [y: number, h: number], draw: (c: CanvasRenderingContext2D, w: number) => Bulb[]) {
  let lights: Bulb[] = [],
    clock = 0,
    wide = 0;
  const drawn = document.createElement("canvas"),
    on = stage(under, signal, still, {
      every: () => 110,
      step: (dt) => void (clock += dt),
      paint(boil) {
        on.c.drawImage(drawn, 0, 0);
        on.c.setTransform(on.d, 0, 0, on.d, 0, 0);
        twinkle(on.c, lights, clock, boil, still);
      },
      poke() {},
    }),
    fit = () => {
      const w = under.closest(".case")!.clientWidth;
      if (w === wide) return;
      wide = w;
      const [y, h] = place();
      on.place(0, y, w, h);
      [drawn.width, drawn.height] = [on.c.canvas.width, on.c.canvas.height];
      const c = drawn.getContext("2d")!;
      c.setTransform(on.d, 0, 0, on.d, 0, 0);
      lights = draw(c, w);
      on.paint();
      on.wake();
    };
  fit();
  addEventListener("resize", fit, { signal });
}

export function sheet(root: HTMLElement, signal: AbortSignal, still: boolean, snows: boolean) {
  frost(root, signal, still);
  if (snows) drift(root, signal, still, () => [0, 1e9]);
  // from nail to nail along the top edge, above whatever is in the bar
  lit(root.querySelector(".bar")!, still, signal, () => [0, 44], (c, w) => {
    const k = new Pencil(c, SNOW),
      r = seeded(12),
      small = w < 700,
      n = ceil(w / (small ? 130 : 230)),
      nails = Array.from({ length: n + 1 }, (_, i): Pt => [(w * (i + (i && i < n ? (r() - 0.5) * 0.3 : 0))) / n, -2]),
      bulbs: Bulb[] = [];
    k.seed(14);
    string(k, nails, small ? 3 : 4, 1.3, small ? 0.055 : 0.05, bulbs, small ? 26 : 34);
    return bulbs;
  });
  const ground = root.querySelector(".ground")!,
    /** Room for the fir above the ground. */
    ROOM = 150,
    tall = () => ground.getBoundingClientRect().height;
  lit(ground, still, signal, () => [-ROOM, ROOM + tall()], (c, w) => {
    const deep = tall(),
      size = max(0.62, min(0.95, w / 1300)),
      // as `ground` in pages/Sheet.tsx draws it
      curve = (x: number) => ROOM + ((46 - sin((x / w) * PI) * 30) / 120) * deep,
      at = w < 700 ? w * 0.72 : w * 0.8;
    const lights = fir(c, at, curve(at) + 2, size);
    presents(c, at - 18 * size, curve, size * 0.8);
    snowcats(c, w < 700 ? w * 0.13 : w * 0.16, curve, size * 0.86);
    blanket(c, w, curve, [{ x: at, wide: 26 * size, high: 6 * size }]);
    return lights;
  });
}
