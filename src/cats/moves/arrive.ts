/** How she turns up where the reader is: which way in, and that it is not the same one twice. The ways themselves are in travel.ts. */
import { calm, small } from "../../lib/device";
import { between } from "../../lib/maths";
import { view } from "../../lib/view";
import type { Household } from "../household";
import { settle } from "../mind";
import { kindOf, ledge, level } from "../page/ledges";
import { choosePerch, perchAhead } from "../page/places";
import type { Resident } from "../resident";
import { cling, doze, drop, emerge, freeSpot, peek, place, scramble, stroll } from "./travel";

const { abs, random } = Math;

/** A feint is an emerge for its first second: to the reader, they are the same way in. */
const family = (way: string) => (way === "feint" ? "emerge" : way);

/** The reader saw her turn up this way: the next one does it differently. */
export function arrived(world: Household, way: string) {
  world.appeared = { at: performance.now(), kinds: [family(way), world.appeared.kinds[0] ?? ""] };
}

/** A way to turn up that neither of the last two arrivals the reader saw used, if there is one. */
function fresh<K extends string>(world: Household, can: Record<K, boolean>, pending = "") {
  const all = (Object.keys(can) as K[]).filter((k) => can[k]),
    seen = [...world.appeared.kinds, family(pending)],
    unused = all.filter((k) => !seen.includes(family(k))),
    from = unused.length ? unused : all.filter((k) => family(k) !== seen[0] && family(k) !== seen[2]);
  return from[Math.floor(random() * from.length)] ?? all[0];
}

/** Keep up with the reader: be on the next ledge before they are, or climb up where they stopped. */
export function keepUp(resident: Resident, dt: number) {
  if (resident.fetching) return;
  if (resident.visible) {
    resident.gone = 0;
    return;
  }
  resident.gone += dt;
  if (resident.gone < (resident.marla ? 0.25 : 0.4)) return;
  if (calm.matches) lieThere(resident);
  else if (resident.world.scrolled < 1.3) waitAhead(resident);
  else join(resident);
}

/** With reduced motion she is simply there. */
function lieThere(resident: Resident) {
  const to = choosePerch(resident.world, resident, resident.other.perch, true);
  if (!to) return;
  place(resident, to);
  resident.along = freeSpot(resident, to, ledge(to).width * (resident.marla ? 0.4 : 0.68));
  resident.do("loaf", 1e9);
}

/** She went back for him. */
function bringFishy({ marla, cat, world: { toy } }: Resident) {
  if (
    marla &&
    !cat.carrying &&
    toy.reachable &&
    !toy.visible &&
    (toy.mode === "away" || random() < 0.35)
  ) {
    toy.mode = "mouth";
    cat.carrying = true;
  }
}

/** The page is on its way: from below when it scrolls down, from above when it scrolls up, always from where the reader is going. */
function waitAhead(resident: Resident) {
  const { world } = resident,
    s = resident.y - view.y,
    down = world.heading > 0;
  if (
    resident.mode !== "away" &&
    (down ? s > view.h && s < view.h * 2.1 : s < 0 && s > -view.h * 1.1)
  )
    return; // already waiting there
  const to = perchAhead(world, resident);
  if (!to) return;
  bringFishy(resident);
  const width = ledge(to).width / resident.size,
    kind = kindOf(to),
    free = !resident.cat.carrying,
    hides = kind !== "text" || width <= 160,
    roomy = ["project", "ground"].includes(kind),
    can = {
      cling: down && free && width > 160 && ["project", "text"].includes(kind),
      drop: !down,
      emerge: hides,
      feint: hides,
      doze: free && roomy,
      stroll: roomy && width > 360 && resident.other.perch !== to,
      settle: true,
    },
    way = fresh(world, can, resident.other.waits?.way);
  if (way === "cling") cling(resident, to);
  else if (way === "drop") drop(resident, to);
  else if (way === "doze") doze(resident, to);
  else if (way === "stroll") stroll(resident, to);
  else if (way === "settle") {
    place(resident, to);
    settle(resident);
  } else {
    emerge(resident, to);
    resident.feint = way === "feint";
    resident.waits = { act: "emerge", hold: 0 };
  }
  if (resident.waits) resident.waits.way = way; // it only counts once somebody sees it
  else arrived(world, way);
}

/** The page has stopped somewhere without her. */
function join(resident: Resident) {
  const { world } = resident;
  if (resident.gone < (resident.marla ? 1 : 1.8)) return;
  if (performance.now() - world.appeared.at < between(900, 1600)) return; // never both at once
  const to = choosePerch(world, resident, undefined, true);
  if (!to) return;
  bringFishy(resident);
  resident.gone = 0;
  const tree = world.tree(),
    l = ledge(to),
    kind = kindOf(to),
    hides = kind !== "branch" && kind !== "text"; // letters have gaps: nobody can hide behind them
  const can = {
    peek:
      !!tree &&
      kind === "ground" &&
      abs(level(to) - tree.y) < 80 &&
      tree.x > l.left + 200 &&
      tree.x < l.left + l.width - 200 &&
      abs(resident.other.x - tree.x) > 230 * resident.size,
    climb: ["project", "text"].includes(kind) && l.width > 160 * resident.size,
    emerge: hides,
    feint: hides,
    drop: level(to) - view.y < view.h * (small ? 0.3 : 0.5), // not all the way down the window
    bound: true,
  };
  const way = fresh(world, can, resident.other.waits?.way);
  arrived(world, way);
  if (way === "peek") peek(resident, to, resident.other.x > tree!.x ? -1 : 1);
  else if (way === "climb") scramble(resident, to);
  else if (way === "drop" || way === "bound") drop(resident, to, way === "bound");
  else {
    emerge(resident, to);
    resident.feint = way === "feint";
  }
}
