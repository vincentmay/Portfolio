/** Faster than she has any right to be, and frightened. */
import type { Resident } from "../resident";
import { leap, snap, walk } from "./travel";
import { between, clamp } from "../../lib/maths";
import { ledge } from "../page/ledges";
import { view } from "../../lib/view";
import { gust, skid } from "../play/chase";

const { sign, random, min } = Math;

/** A fright: straight up, and twice the size when she comes down. */
export function fright(resident: Resident, from: number) {
  if (!resident.perch) return;
  const away = sign(resident.x - from) || 1;
  resident.spook = 16;
  resident.face(-away);
  resident.emote("wow");
  resident.world.fx.pop(resident.x - away * 48 * resident.size, resident.y - 56 * resident.size, resident.size * 0.8); // on the side it came from, not through her as she goes
  leap(
    resident,
    resident.perch,
    "big",
    clamp(resident.along + away * 30 * resident.size, 30, ledge(resident.perch).width - 30),
    true,
    true,
    1.6,
  );
}

/** Full speed to both ends of the ledge, then sit down as if nothing happened. On a ledge as wide as the window there is nothing to stop her at the end of it. */
export function zoom(resident: Resident, mach = random() < 0.5) {
  const { world } = resident,
    l = ledge(resident.perch!),
    wide = l.width,
    home = resident.along,
    stop = min(120 * resident.size, wide * 0.2),
    far = home < wide / 2 ? wide - stop : stop,
    d = sign(far - home) || 1;
  resident.zoomies = 12;
  resident.face(d);
  if (
    mach &&
    (resident.perch!.id === "crest" ||
      (l.left < view.x + 20 && l.left + wide > view.x + view.w - 20))
  )
    return resident.do("rev", 1.1, () => {
      gust(world, resident, d);
      resident.do("run", 1e9);
      resident.bolt = { d, laps: 3, home, wait: 0 };
    });
  resident.do("rev", 0.8, () =>
    walk(resident, far, "run", () => {
      skid(world, resident);
      walk(resident, wide - far, "run", () => {
        skid(world, resident);
        walk(resident, home, "run", () => halt(resident));
      });
    }),
  );
}

/** And stop. And nothing happened. */
export function halt(resident: Resident) {
  skid(resident.world, resident);
  resident.zoomies = 0;
  resident.loose = false;
  resident.do("crouch", 0.5, () =>
    resident.do("shake", 0.9, () => resident.do("front", 1.1, () => resident.do("groom", 3.4))),
  );
}

/** Out on one side of the page, in again on the other, three times. */
export function hurtle(resident: Resident, dt: number, left: number) {
  const b = resident.bolt!,
    s = resident.size,
    out = 190 * s;
  resident.zoomies = 3;
  if (b.wait > 0) {
    if ((b.wait -= dt) > 0) return;
    resident.along = (b.d > 0 ? view.x - out : view.x + view.w + out) - left;
    resident.veil = undefined;
    snap(resident);
    if (--b.laps <= 0) {
      const { home } = b;
      resident.bolt = undefined;
      resident.loose = true;
      walk(resident, home, "run", () => halt(resident));
      resident.pace = 900;
      return;
    }
    gust(resident.world, resident, b.d);
  }
  resident.along += b.d * 3500 * s * dt;
  resident.phase += dt * 5;
  const x = left + resident.along;
  if (b.d > 0 ? x > view.x + view.w + out : x < view.x - out)
    b.wait = b.laps > 1 ? between(0.18, 0.5) : 0.8;
}
