/**
 * A cat at the end of the jetty has a go at the fish. Mostly it is a splash and they are gone.
 * Sometimes one flips out of the water, turns over in the air and comes down out of reach.
 * And now and then she leans out too far, goes under, pulls herself back up onto the boards and
 * shakes the water off.
 */
import type { Resident } from "../cats/resident";
import type { pond } from "./pond";

export function fishing(
  c: Resident,
  water: ReturnType<typeof pond>,
  field: { x: number; y: number },
  signal: AbortSignal,
) {
  const paw = () => c.x + c.cat.facing * 34 * c.size - field.x,
    later = (ms: number, then: () => void) =>
      window.setTimeout(() => signal.aborted || then(), ms),
    roll = Math.random();
  c.chatter = 0;
  if (roll < 0.16) {
    // too far: down behind the boards, a splash, a moment under, and back up
    c.do("duck", 1.5, () =>
      c.do("emerge", 2.1, () => {
        c.do("shake", 1.2);
        later(150, () => water.spray(c.x - field.x, c.y - 40 * c.size - field.y));
      }),
    );
    later(260, () => water.swipe(paw(), "fall"));
    return;
  }
  c.do("bat", 1.3);
  later(380, () => water.swipe(paw(), roll < 0.5 ? "flick" : "miss"));
}
