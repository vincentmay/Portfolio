/**
 * A cat at the end of the jetty has a go at the fish: down on the boards, a paw into the water
 * among them, a stir, and again, and they scatter. She never gets one. Now and then she reaches
 * too far, loses her balance and goes in, pulls herself back up over the front edge and shakes
 * the water off.
 */
import type { Resident } from "../../cats/resident";
import type { pond } from "./pond";

export function fishing(
  c: Resident,
  water: ReturnType<typeof pond>,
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
    over = Math.random() < 0.16;
  c.chatter = 0;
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
  c.do("fish", 2.4);
  later(1600, () => splash("miss"));
}
