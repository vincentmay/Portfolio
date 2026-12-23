/** What bothers the cats, in pencil: a fly, and a firefly with a lamp hanging underneath it. Both look to the right. */
const { cos, sin, PI } = Math;

/** Pixels per unit of the drawings. */
const SCALE = 1.7;
const AMBER = "#dc8f0c";

export function bug(lead: string, paper: string, firefly: boolean) {
  const line = (d: string, w = 0.45, more = "") => `<path d="${d}" stroke-width="${w}" ${more}/>`,
    /** Gone over twice, the second time not quite on the first, with a rim of paper where it is dark behind it. */
    shape = (d: string, w = 0.55) =>
      line(d, 1.9, `stroke="${paper}"`) +
      line(d, w, `fill="${paper}"`) +
      line(d, 0.3, 'opacity=".7" transform="translate(.35 -.25) rotate(3)"'),
    wing = (turn: number, dim: number) =>
      `<g transform="translate(-.4 -1.8) rotate(${turn})" opacity="${dim}">${shape("M0 0C-2.5 -2.2 -3.8 -7 -2 -9.1C.2 -9.9 1.7 -4.4 0 0Z", 0.42)}${line("M-.3 -1.2C-1.5 -3.8 -1.9 -5.8 -1.7 -7.9M-.8 -3.2L.4 -4.6", 0.28)}</g>`,
    eye = (x: number, y: number, r: number) =>
      `<circle cx="${x}" cy="${y}" r="${r}" fill="${lead}" stroke="none"/><circle cx="${x + 0.4}" cy="${y - 0.4}" r="${r / 3}" fill="${paper}" stroke="none"/>`,
    leg = (d: string, more = "") => line(d, 1.3, `stroke="${paper}" ${more}`) + line(d, 0.45, more),
    layer = (inner: string, turn = 0) =>
      `<svg viewBox="-7 -8 14 14" fill="none" stroke="${lead}" stroke-linecap="round" stroke-linejoin="round" style="position:absolute;left:${-7 * SCALE}px;top:${-8 * SCALE}px;width:${14 * SCALE}px;height:${14 * SCALE}px;overflow:visible;transform-origin:${6.6 * SCALE}px ${6.2 * SCALE}px"><g transform="rotate(${turn})">${inner}</g></svg>`;
  if (!firefly)
    return (
      layer(wing(-58, 0.75) + wing(-26, 1)) +
      layer(
        leg("M-1.8 2L-3.6 3.1L-4.6 4.8M-.2 2.4L-1 3.9L-.6 5.4") +
          leg("M1 2.2L1.9 3.5L1.4 5", 'style="transform-origin:1px 2.2px"') +
          leg("M1.8 2L3 3.1L2.8 4.8", 'style="transform-origin:1.8px 2px"') +
          shape("M1.4 -1.9C-1 -3.2 -5.6 -2.6 -6.6 .1C-6.4 2.6 -1.6 3 1.2 2Z") +
          line("M-5.8 .9L-4.4 -1.7M-5 1.7L-3 -2.1M-3.9 2.1L-1.7 -2.3M-2.7 2.3L-.4 -2.3M-1.5 2.4L.7 -2M-.4 2.2L1.2 -1.1M-1 -1.9L1 1.4M-2 -1.8L.4 2", 0.5) +
          `<circle cx="3" cy="-.4" r="2.2" fill="${paper}" stroke-width=".55"/>${eye(3.6, -0.8, 1.2)}` +
          line("M4.2 1.4L4.7 2.7M3.6 -2.6L4.3 -3.6", 0.4),
      )
    );
  let rays = "";
  for (let i = 0; i < 11; i++) {
    const a = (i / 11) * PI * 2 + 0.2,
      p = (r: number, b = a) => `${(cos(b) * r).toFixed(1)} ${(sin(b) * r).toFixed(1)}`;
    rays += `M${p(9 + (i % 2) * 1.2)}L${p(12 + (i % 2) * 1.2 + (i % 3) * 1.4, a + 0.05)}`;
  }
  // the lamp has nothing inside it but the light behind it
  return (
    `<i style="position:absolute;left:${-4.4 * SCALE - 60}px;top:${4.2 * SCALE - 60}px;width:120px;height:120px;border-radius:50%;background:radial-gradient(circle,#fff3b0 0 7%,rgba(255,210,80,.62) 14%,rgba(255,190,50,.27) 34%,rgba(255,180,40,0) 68%)"><svg viewBox="-20 -20 40 40" style="position:absolute;inset:${60 - 20 * SCALE}px;overflow:visible" fill="none" stroke-linecap="round">${line(rays, 0.55, `stroke="${AMBER}"`)}</svg></i>` +
    layer(wing(-10, 0.75) + wing(18, 1), -34) +
    layer(
      line("M-2.6 -1.4C-5 -1.8 -8.6 -1 -9.2 1C-8.8 3 -5 3.2 -2.6 2.2Z", 0.55, `stroke="${AMBER}"`) +
        line("M-8.3 1.8L-7.3 -.6M-7.3 2.3L-6 -.9M-6.1 2.5L-4.8 -1M-4.9 2.4L-3.7 -1", 0.4, `stroke="${AMBER}"`) +
        leg("M-1.2 2.2L-2 3.5L-1.4 4.6M.4 2.3L.2 3.6L1 4.6M1.6 1.8L2.6 2.7L2.6 3.9") +
        shape("M-2.8 -1.5C-1 -2.5 1.2 -2.6 2.2 -1.8L2.2 1.8C.8 2.8 -1.4 2.8 -2.8 2.2Z") +
        line("M-2.6 1.6L-.8 -2M-1.6 2.3L.2 -2.2M-.6 2.4L1.2 -2.2M.4 2.4L2 -1.6M1.3 2.2L2.3 -.2", 0.5) +
        shape("M1.8 -2.2C4 -2.9 5.8 -1.6 5.8 .1C5.8 1.8 4 2.6 1.9 2Z") +
        eye(4.3, -0.2, 1.05) +
        line("M4.6 -2C6 -3.4 7.6 -3.6 8.8 -2.8M3.6 -2.4C4.6 -4.4 6.2 -5.4 7.6 -5", 0.35),
      -34,
    )
  );
}

/** What each of them leaves behind it: dashes from a pencil, or the light itself for a moment. Colour, thickness, dash, gap to the next, and how long it stays. */
export const trailOf = (lead: string, firefly: boolean): [string, number, number, number, number] =>
  firefly ? ["#efa92a", 2, 7, 10, 1500] : [lead, 1, 2.5, 6, 450];
