/**
 * Everything on the homepage that is drawn rather than written: the hill and its tree, the
 * star on its thread, the line that leads down to the work, the second hill, and the two who
 * live here. This puts it together; each of them has a file of its own.
 */
import type { Household } from "../cats/household";
import { bringCats } from "../cats/mount";
import { paperGrain } from "../drawing/paper";
import { calm } from "../lib/device";
import { christmas } from "../lib/season";
import { catScale, view } from "../lib/view";
import { type Field, field, layJetty } from "./field";
import { type Land, land } from "./land";
import { find } from "./page";
import { rootsIn } from "./roots";
import { Star } from "./star";
import type { pond, starlings } from "./wildlife/flock";

/** Sets the scene inside `root`. It lasts until `signal` is aborted and leaves nothing behind. */
export async function mount(root: HTMLElement, signal: AbortSignal) {
  // At Christmas the snow is there from the first drawing on. Until then the plain hills in home.css stand in.
  const winter = christmas() ? await import("./winter/winter").catch(() => undefined) : undefined;
  if (signal.aborted) return;
  const still = calm.matches,
    $ = (selector: string) => find(root, selector),
    star = new Star(still, signal),
    roots = rootsIn(root, () => tall, still, signal, winter),
    snow = winter?.snowfall(root, signal, still);
  let hill: Land,
    end: Field,
    birds: ReturnType<typeof starlings> | undefined,
    fish: ReturnType<typeof pond> | undefined,
    cats: Household | undefined,
    tall = 0;

  // ------------------------------------------------------------------ where everything goes
  /**
   * What is not in the window is not painted. The browser is told exactly how tall each part is
   * before it may skip it, so nothing on the page moves when it does.
   */
  const parts = [...root.querySelectorAll<HTMLElement>("main section")],
    rest = (on: boolean) => {
      const tall = on
        ? parts.map((e) => {
            const q = getComputedStyle(e);
            return (
              e.getBoundingClientRect().height -
              parseFloat(q.paddingTop) -
              parseFloat(q.paddingBottom)
            );
          })
        : [];
      parts.forEach((e, i) => {
        e.style.containIntrinsicSize = on ? `auto 100vw auto ${tall[i].toFixed(2)}px` : "";
        e.style.contentVisibility = on ? "auto" : "";
      });
    };
  /** The pond takes its place, and only now is there a jetty to sit on. */
  const fill = () => {
    fish?.fit(end.water);
    if (fish) layJetty(root, end.water);
  };
  /** Everything below the hill moves when a picture or the lettering turns out taller. */
  const settle = () => {
    end = field(root, winter);
    fill();
    snow?.fit(hill, end);
    roots.grow(hill, end);
  };
  const layout = () => {
    if (signal.aborted) return;
    rest(false);
    hill = land(root, winter);
    birds?.fit(hill.sky);
    root.dataset.drawn = ""; // the plain hill in home.css has done its job
    const { h, hook, dome } = hill;
    // It hangs just high enough for a cat on her hind legs. Both of them know about it.
    star.hang($(".top"), hook.x, hook.y, Math.max(h < 480 ? 4 : 26, dome(hook.x) - 100 * catScale() - hook.y - 25));
    settle();
    rest(true);
  };
  layout();
  winter?.capSigns(root, signal);
  winter?.frost(root, signal, still);
  winter?.rink($(".field"), signal);
  paperGrain($(".grain"));
  // Fonts that arrive later change the measurements, and pictures the height of the page.
  if (document.fonts.status !== "loaded") void document.fonts.ready.then(layout);
  addEventListener("load", settle, { signal });
  let wide = innerWidth;
  addEventListener(
    "resize",
    () => {
      if (innerWidth !== wide || innerWidth > 820) {
        wide = innerWidth;
        layout();
      }
    },
    { signal },
  );
  tall = root.offsetHeight;
  const size = new ResizeObserver(() => {
    if (Math.abs(root.offsetHeight - tall) > 4) {
      tall = root.offsetHeight;
      settle();
    }
  });
  size.observe(root);
  signal.addEventListener("abort", () => {
    size.disconnect();
    star.el.remove();
  });

  // ------------------------------------------------------------------ who lives here
  // Without birds and fish the page is only quieter, and nobody sits on a jetty that is not there.
  const wildlife = import("./wildlife/flock")
    .then((flock) => {
      if (signal.aborted) return;
      snow?.harness(flock.flying, (x, y) => {
        // whoever has nothing better to do looks up
        for (const c of cats?.cats ?? [])
          if (c.visible && !c.busy && ["sit", "front", "loaf", "stargaze"].includes(c.act)) c.watch = { x, y: y + hill.top, t: 0.5 };
      });
      birds = flock.starlings($(".top"), signal, still);
      fish = flock.pond($(".field"), signal, still, winter);
      birds.fit(hill.sky);
      fill();
      return flock;
    })
    .catch(() => undefined);
  // The cats arrive on their own: the hill, the tree and the sign do not wait for them.
  void bringCats({
    host: root,
    signal,
    halo: (y) => (y > hill.ground && y < hill.below - 80) || y > end.floor,
    scenery: { canvas: find<HTMLCanvasElement>(root, "#land"), trunk: $("#trunk") },
  }).then(async (home) => {
    if (!home) return;
    cats = home;
    home.star = star;
    home.changed = (c) => {
      if (c.perch?.dataset.kind === "branch") star.hit(0.4);
    };
    home.start($("#crest"), $("#bough"), 900);
    /** A shooting star, now and then, for whoever is at the top of the page. */
    let next = 0;
    const later = () => {
      next = window.setTimeout(
        () => {
          const { w, h } = hill;
          if (!still && !document.hidden && view.y < h * 0.3) {
            const s = Math.random() < 0.5 ? 1 : -1,
              x = w * (s > 0 ? 0.3 + Math.random() * 0.2 : 0.7 - Math.random() * 0.2),
              y = h * (0.09 + Math.random() * 0.07);
            home.shooting(x, y, x + s * Math.min(w * 0.34, 420), y + h * 0.13);
          }
          later();
        },
        26000 + Math.random() * 30000,
      );
    };
    later();
    signal.addEventListener("abort", () => clearTimeout(next));
    // With reduced motion all of it holds still, the cats included.
    const flock = await wildlife;
    if (flock && birds && fish && !still && !signal.aborted)
      flock.neighbours(home, birds, fish, () => ({ ...hill, at: end.at }), signal);
  });
}
