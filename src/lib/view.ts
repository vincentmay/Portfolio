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
for (const on of ["scroll", "resize", "pageshow"]) addEventListener(on, look, { passive: true });
