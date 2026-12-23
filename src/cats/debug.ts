/** What dev/board.html plays directly. The development build puts this on the window, next to `home`. */
import type { Household } from "./household";
import { restore } from "./play/letters";

/** Whatever they were playing, they stop, and every letter stands up again. */
export function stopPlaying(home: Household) {
  for (const g of document.querySelectorAll<HTMLElement>(".glyph[data-down]")) restore.get(g)?.();
  home.zap?.beams?.remove();
  home.hunt = home.caught = home.zap = home.teeter = home.lift = undefined;
  home.shunt = home.tag = home.tease = undefined;
  home.fly.vanish();
  home.toy.mode = "away";
  home.toy.perch = undefined;
}

export { emerge, leap, peek, place, scramble, walk } from "./moves/travel";
export { fright, zoom } from "./moves/zoom";
export { showTheWay } from "./play/cue";
export { playTogether } from "./play/together";
export { knock, playFishy, playPatter } from "./play/fishy";
export { skid } from "./play/chase";
export { forget, glyphs, leanOn, putBack, roomBeside, tipOver } from "./play/letters";
export { batAt, chaseAfter, feast, flyMark, pin } from "./play/fly";
export { fireLaser, sweepAway } from "./play/laser";
export { begin, decide, measure } from "./mind";
