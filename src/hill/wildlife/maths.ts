/** Math under its short names, and the few things it lacks, for the birds and the fish. */
export const { abs, atan2, cos, exp, hypot, max, min, PI, random, sin } = Math;

export const clamp = (v: number, a: number) => max(-a, min(a, v)),
  /** The short way round. */
  round = (a: number) => atan2(sin(a), cos(a)),
  /** How much of the way to go in this step, for something that eases at `rate`. */
  ease = (rate: number) => 1 - exp(-rate),
  between = (a: number, b: number) => a + random() * (b - a),
  any = <T>(all: T[]) => all[(random() * all.length) | 0],
  middle = (all: { x: number; y: number }[]) => {
    let x = 0,
      y = 0;
    for (const p of all) {
      x += p.x / all.length;
      y += p.y / all.length;
    }
    return { x, y };
  };
