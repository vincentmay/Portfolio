/** Putting her on the page. */
import { BOX, OX, OY, type Resident } from "../resident";
import { view } from "../../lib/view";
import { calm, small } from "../../lib/device";
import { brisk, still } from "../acts";
import { kindOf, ledge, under } from "../page/ledges";
import { drawBrawl } from "../rig/extras";
import { stage } from "../rig/stage";

const { abs, max, min } = Math;

/** Whatever the landscape covers is gone, down to the last twig. Between two lines, or everywhere. */
export function carve(resident: Resident, c: CanvasRenderingContext2D, from = -1e5, to = 1e5) {
  const land = resident.world.options.scenery?.canvas;
  if (!land) return;
  const { dpr, size } = resident,
    r = land.getBoundingClientRect(),
    x = resident.x - OX * size,
    y = resident.y - resident.oy * size;
  c.save();
  c.setTransform(dpr, 0, 0, dpr, -x * dpr, -y * dpr);
  c.beginPath();
  c.rect(from, y, to - from, BOX * size);
  c.clip();
  c.globalCompositeOperation = "destination-out";
  for (let i = 0; i < 2; i++) c.drawImage(land, r.left + view.x, r.top + view.y, r.width, r.height);
  c.restore(); // twice, for the soft edge
}

const rooms = new WeakMap<HTMLElement, { top: number; bottom: number; at: number }>();
/** Whether her feet are in a part of the page marked `data-dress`. Measured twice a second at most. */
function atWork(resident: Resident) {
  const now = performance.now();
  return resident.world.office.some((el) => {
    let r = rooms.get(el);
    if (!r || now - r.at > 500) {
      const b = el.getBoundingClientRect();
      r = { top: b.top + view.y, bottom: b.bottom + view.y, at: now };
      rooms.set(el, r);
    }
    return resident.y > r.top && resident.y < r.bottom + 4;
  });
}

export function drawResident(resident: Resident, dt: number) {
  const { ctx, size, dpr, cat } = resident,
    sy = resident.y - view.y,
    shown = resident.mode !== "away" && resident.sink < 0.995 && sy > -150 && sy < view.h + 200,
    loose = resident.mode !== "ground",
    working = resident.mode === "away" || (shown && loose) ? cat.dressed : atWork(resident); // she changes once she has landed, never in mid-air
  if (working !== cat.dressed) {
    cat.dressed = working;
    resident.frame = 1;
    if (shown) resident.world.fx.puff(resident.x, resident.y - 70 * size, size, 0, true);
  } // a puff of smoke, and she is dressed for it; out of sight she just changes
  resident.canvas.style.visibility = shown ? "visible" : "hidden";
  resident.handle.style.visibility =
    shown && resident.sink < 0.1 && !resident.veil ? "visible" : "hidden";
  if (!shown) return;
  // She is drawn as often as she needs it: every frame when she moves, a few times a second when she sleeps.
  // Where she is changes every frame; how she looks is drawn as often as the device can afford.
  resident.canvas.style.transform = `translate3d(${resident.x - OX * size}px,${resident.y - resident.oy * size}px,0)`;
  resident.handle.style.transform = `translate3d(${resident.x - 39 * size}px,${resident.y - (resident.asleep || resident.act === "loaf" || resident.act === "flop" || resident.act === "kick" ? 66 : resident.act === "hang" ? 40 : 92) * size}px,0)`;
  if (resident.zoomies > 0 && resident.cat.pose.blur > 0.5 && (resident.ghosted -= dt) < 0) {
    resident.ghosted = small ? 0.14 : 0.1; // a few faint ones: more look like a fault in the picture
    resident.world.fx.ghost(resident.canvas, resident.canvas.style.transform, resident.cat.facing);
  } // too fast for one picture
  // Fishy leaves her paws and the picture of her at the same moment, or there are two of him
  if (cat.prop && resident.world.toy.mode !== "lap") resident.frame = 1;
  resident.frame +=
    dt *
    (calm.matches
      ? resident.mode === "ground"
        ? 0 // one still picture, see the loop in household.ts
        : 2
      : resident.cat.pose.blur > 0.5
        ? small
          ? 24
          : 30
        : loose ||
            brisk.has(resident.act) ||
            cat.pose.purr > 0.5 ||
            abs(resident.squash) > 0.015 ||
            resident.since < 1.4 ||
            resident.thud < 1
          ? small
            ? 30
            : 40
          : still.has(resident.act)
            ? 10
            : small
              ? 12
              : 18);
  if (resident.frame < 1 || stage().lost) return; // the last picture of her stays
  resident.frame %= 1;
  const oy = min(OY, BOX - 26 - cat.below);
  if (oy !== resident.oy) {
    resident.oy = oy;
    resident.canvas.style.transform = `translate3d(${resident.x - OX * size}px,${resident.y - oy * size}px,0)`;
  }
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, resident.canvas.width, resident.canvas.height);
  ctx.setTransform(size * dpr, 0, 0, size * dpr, OX * size * dpr, resident.oy * size * dpr);
  const halo =
      resident.perch?.dataset.halo !== undefined ||
      (resident.world.options.halo?.(resident.y) ?? false),
    over = resident.sink > 0;
  ctx.save();
  if (over) {
    ctx.beginPath();
    ctx.rect(-OX, -resident.oy, BOX, resident.oy + 1);
    ctx.clip();
  }
  // out of the water once she is up on the boards, however she got there
  if (resident.wade && resident.mode === "ground" && resident.act !== "hang" && resident.act !== "sit")
    resident.wade = 0; // still climbing up while she sits
  if (resident.wade) {
    ctx.beginPath();
    ctx.rect(-OX, -resident.oy, BOX, (resident.wade - resident.y) / size + resident.oy);
    ctx.clip();
  }
  const v = resident.veil;
  if (v) {
    const x = (v.x - resident.x) / size;
    ctx.beginPath();
    if (v.side > 0) ctx.rect(x, -resident.oy, BOX, BOX);
    else ctx.rect(x - BOX, -resident.oy, BOX, BOX);
    ctx.clip();
  }
  resident.cat.cover =
    resident.mode === "ground" && resident.act === "drape" && resident.perch
      ? kindOf(resident.perch) === "branch"
        ? (c) => carve(resident, c)
        : (c) => c.clearRect(-OX, 0, BOX, BOX)
      : undefined;
  ctx.translate(0, resident.sink * 108);
  resident.cat.riding = resident.mode === "swing";
  const on = resident.mode === "ground" && !resident.low && !resident.sink ? resident.perch : undefined;
  resident.cat.ground =
    on && ledge(on).tops ? (x) => under(on, resident.x + x * size - ledge(on).left) / size : undefined;
  resident.cat.prop = resident.world.toy.mode === "lap" && resident.world.toy.holder === resident;
  if (resident.act === "brawl" && resident.clock > 0.07)
    drawBrawl(resident.cat, ctx, resident.clock + 0.1);
  else resident.cat.draw(ctx, halo);
  ctx.restore();
  if (v) carve(resident, ctx, v.x - v.half * 2, v.x + v.half * 2);
  if (over && resident.sink < 0.75) resident.cat.clutch(ctx);
  // the trunk stays in front of her until the last of her tail is out from behind it
  if (v?.out) {
    const past = (resident.x - v.x) * v.side,
      reach = max(...(resident.cat.laid?.line.map(([x]) => abs(x)) ?? [0])) + 14;
    if (past > v.half + reach * size || (past > 80 * size && !resident.moving && resident.since > 1))
      resident.veil = undefined;
  }
}
