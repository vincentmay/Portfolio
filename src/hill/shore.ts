/**
 * The pond's outline, as a radius for each angle around its middle: lopsided, with a bay at the
 * front, and blunt at the ends rather than pointed. The scene fits the water into the hill with
 * it and the pond draws its edge with it, so both agree on where the bank is.
 */
export const shore = (a: number) =>
  1 + 0.07 * Math.sin(2 * a + 2.4) + 0.06 * Math.sin(3 * a + 0.3) + 0.03 * Math.sin(5 * a + 0.9);
/** A point on the bank for angle `a`, in units of the pond's two radii. */
export const bank = (a: number): [number, number] => {
  const q = shore(a),
    s = Math.sin(a);
  return [q * Math.cos(a), q * Math.sign(s) * Math.abs(s) ** 0.7];
};
