/** Small numbers for things that move: the one set of them, for the hill and for the cats. */
const { atan2, cos, exp, max, min, random, sin, PI } = Math;

export const clamp = (v: number, a: number, b: number) => max(a, min(b, v));

export const clamp01 = (v: number) => clamp(v, 0, 1);

/** Degrees. */
export const rad = PI / 180;

export const mix = (a: number, b: number, t: number) => a + (b - a) * t;

/** How much of the way to go in this step, for something that eases at `rate`. */
export const toward = (dt: number, rate: number) => 1 - exp(-dt * rate);

/** An angle, the short way round. */
export const wrapAngle = (a: number) => atan2(sin(a), cos(a));

/**
 * A spring that swings past where it is going, after `dt`: where it is and how fast, solved instead of
 * stepped. Stepped, one slow frame is enough to throw a stiff one further out each time, for good.
 */
export const spring = (
  x: number,
  v: number,
  to: number,
  stiff: number,
  damp: number,
  dt: number,
): [number, number] => {
  const q = damp / 2,
    w = Math.sqrt(stiff - q * q),
    e = exp(-q * dt),
    c = cos(w * dt) * e,
    s = (sin(w * dt) * e) / w,
    d = x - to;
  return [to + d * c + (v + q * d) * s, v * c - (stiff * d + q * v) * s];
};

export const between = (a: number, b: number) => a + random() * (b - a);

export const any = <T>(all: T[]) => all[(random() * all.length) | 0];

/** The middle of several places. */
export const middle = (all: { x: number; y: number }[]) => {
  let x = 0,
    y = 0;
  for (const p of all) {
    x += p.x / all.length;
    y += p.y / all.length;
  }
  return { x, y };
};

export const ease = (t: number) => {
  const k = clamp(t, 0, 1);
  return k * k * (3 - 2 * k);
};

/** A value with stops on the way: when, how much, when, how much. It eases from one to the next. */
export const track = (t: number, ...k: number[]) => {
  let v = k[1];
  for (let i = 2; i < k.length; i += 2)
    v = mix(v, k[i + 1], ease((t - k[i - 2]) / (k[i] - k[i - 2])));
  return v;
};

/** A paw has something to do at a certain moment: it draws back, gets there fast, gives a little, and takes its time coming home. 0 is home, 1 is there. */
export const stroke = (t: number, at: number, hold = 0.07, back = 0.3) => {
  const u = t - at,
    k = (u - hold) / back;
  return u < 0
    ? 1.22 * clamp(u / 0.1 + 1, 0, 1) ** 2 - 0.22 * ease((u + 0.28) / 0.16)
    : u < hold
      ? 1 + 0.08 * sin((u / hold) * PI)
      : 1 - ease(k) - 0.07 * sin(clamp((k - 0.75) / 0.9, 0, 1) * PI);
};
