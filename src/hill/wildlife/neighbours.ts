/**
 * The cats and the wildlife know about each other. The cats follow the starlings with their eyes and
 * chatter at them, and one at the end of the jetty has a go at the fish. Birds and fish keep away from
 * the cats. When the pond is frozen the fish are under the ice, and she only gets as far as that.
 */
import type { Household } from "../../cats/household";
import type { Resident } from "../../cats/resident";
import type { pond } from "./pond";
import type { starlings } from "./starlings";

type Water = ReturnType<typeof pond>;
/** Where the birds' hill and the fish's field begin on the page. The window may change, so it is asked every time. */
type Where = () => { top: number; h: number; at: { x: number; y: number } };

export function neighbours(home: Household, birds: ReturnType<typeof starlings>, fish: Water, where: Where, signal: AbortSignal) {
  let swiped = 0;
  const glance = setInterval(() => {
    if (document.hidden) return;
    const { top, h, at } = where();
    for (const c of home.cats) {
      if (c.mode === "away") continue;
      if (c.moving) birds.cat(c.x, c.y - top);
      fish.cat(c.x - at.x, c.y - at.y, c.moving);
      // at the end of the jetty, or on the ice, there is only one thing to look at
      const school = (c.perch?.id === "jetty" || c.slick) && !c.moving && !c.asleep && fish.school();
      if (school) {
        const x = school.x + at.x,
          y = school.y + at.y;
        c.watch = { x, y, t: 0.5 };
        // close enough: she has a go
        if (
          !c.busy &&
          Math.abs(x - c.x) < 120 * c.size &&
          fish.out(c.x - at.x) &&
          performance.now() > swiped &&
          Math.random() < 0.3
        ) {
          swiped = performance.now() + 7000;
          c.face(x - c.x);
          goFishing(c, fish, () => where().at, signal);
        } else if (Math.random() < 0.05) c.chatter = Math.max(c.chatter, 1.2);
        continue;
      }
      const flock = !c.asleep && !c.busy && c.y < top + h && birds.look(c.x, c.y - top);
      if (!flock) continue;
      const x = flock.x,
        y = flock.y + top;
      c.watch = { x, y, t: 0.5 };
      if (Math.hypot(x - c.x, y - c.y) < 420 * c.size && Math.random() < 0.06)
        c.chatter = Math.max(c.chatter, 1.4);
    }
  }, 250);
  signal.addEventListener("abort", () => clearInterval(glance));
}

/**
 * Down on the boards, a paw into the water among them, a stir, and again, and they scatter. She never
 * gets one. Now and then she reaches too far, loses her balance and goes in, pulls herself back up over
 * the front edge and shakes the water off.
 */
function goFishing(
  c: Resident,
  water: Water,
  at: () => { x: number; y: number },
  signal: AbortSignal,
) {
  // where the field is on the page, asked again each time: the window may have changed since
  const paw = () => c.x + c.cat.facing * 34 * c.size - at().x,
    later = (ms: number, then: () => void) =>
      window.setTimeout(() => signal.aborted || then(), ms),
    // only while she is still at it: picked up, she splashes nothing
    splash = (how: "dip" | "miss" | "fall") => {
      if (c.act === "fish" || c.act === "duck") water.swipe(paw(), how);
    },
    ice = water.ice(),
    over = ice === undefined && Math.random() < 0.16;
  c.chatter = 0;
  // on ice her paw stops at the ice
  c.aim = { x: 30, y: ice === undefined ? 34 : Math.max(2, (ice + at().y - c.y) / c.size) };
  // the paw goes in at 0.75 s and again at 1.55 s, as the act draws it
  later(800, () => splash("dip"));
  if (over) {
    later(1250, () => splash("fall"));
    c.do("fish", 1.05, () =>
      c.do("duck", 0.9, () =>
        c.haulOut(at().y + (water.edge() ?? c.y - at().y + 10) + 2, () => {
          c.do("shake", 1.2);
          later(150, () => water.spray(c.x - at().x, c.y - 40 * c.size - at().y));
        }),
      ),
    );
    return;
  }
  c.do(
    "fish",
    2.4,
    // they are right there. she can see them
    ice === undefined
      ? undefined
      : () => {
          c.emote("what");
          c.do("sit", 2.6);
        },
  );
  later(1600, () => splash("miss"));
}
