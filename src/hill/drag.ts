const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
type Hand = {
  start(): void;
  move?(vx: number, vy: number, e: PointerEvent): void;
  end(vx: number, vy: number): void;
  tap(): void;
};

/**
 * Pick something up with mouse or finger. Screenshots, alt-tab and lost pointers all
 * swallow the release, so every one of them counts as letting go.
 */
export function drag(el: HTMLElement, on: Hand, signal: AbortSignal) {
  let down: { id: number; x: number; y: number; moved: boolean } | undefined,
    last = { x: 0, y: 0, t: 0 },
    vx = 0,
    vy = 0;
  const finish = () => {
    if (!down) return;
    const { moved, id } = down,
      idle = performance.now() - last.t > 90;
    down = undefined;
    el.style.cursor = "grab";
    if (el.hasPointerCapture(id)) el.releasePointerCapture(id);
    if (moved) on.end(idle ? 0 : clamp(vx, -1500, 1500), idle ? 0 : clamp(vy, -1500, 1100));
  };
  el.addEventListener(
    "pointerdown",
    (e) => {
      if (e.button || down) return;
      down = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: false };
      last = { x: e.clientX, y: e.clientY, t: performance.now() };
      vx = vy = 0;
      el.setPointerCapture(e.pointerId);
    },
    { signal },
  );
  addEventListener(
    "pointermove",
    (e) => {
      if (!down || e.pointerId !== down.id) return;
      if (e.buttons === 0) return finish();
      if (!down.moved && Math.hypot(e.clientX - down.x, e.clientY - down.y) > 7) {
        down.moved = true;
        el.style.cursor = "grabbing";
        on.start();
      }
      const now = performance.now(),
        dt = Math.max(8, now - last.t) / 1000;
      vx = vx * 0.6 + ((e.clientX - last.x) / dt) * 0.4;
      vy = vy * 0.6 + ((e.clientY - last.y) / dt) * 0.4;
      last = { x: e.clientX, y: e.clientY, t: now };
      if (down.moved) on.move?.(vx, vy, e);
    },
    { signal },
  );
  addEventListener(
    "pointerup",
    (e) => {
      if (!down || e.pointerId !== down.id) return;
      if (!down.moved) on.tap();
      finish();
    },
    { signal },
  );
  for (const type of ["pointercancel", "blur"]) addEventListener(type, finish, { signal });
  el.addEventListener("lostpointercapture", finish, { signal });
  for (const type of ["visibilitychange", "mouseleave"])
    document.addEventListener(type, finish, { signal });
}
