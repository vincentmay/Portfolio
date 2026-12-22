/**
 * The window, as everybody here knows it. Reading scroll position or window size makes the
 * browser bring the whole page up to date first, so it is read when it changes and not before.
 */
export const view = { x: 0, y: 0, w: 0, h: 0 };
export function look() {
  view.x = scrollX;
  view.y = scrollY;
  view.w = innerWidth;
  view.h = innerHeight;
}
look();
/** How big the cats are, and what is drawn to their measure: in step with the hill, and half as big in a window as low as a phone held sideways. */
export const catScale = () =>
  view.h <= 480 ? 0.56 : Math.min(1.12, Math.max(0.74, view.w / 1300));
for (const on of ["scroll", "resize", "pageshow"]) addEventListener(on, look, { passive: true });
