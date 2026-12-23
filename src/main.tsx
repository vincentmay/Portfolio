import { StrictMode } from "react";
import { createRoot, hydrateRoot } from "react-dom/client";
import { RouterProvider } from "@tanstack/react-router";
import { router } from "./app/router.tsx";
import "./styles.css";

const root = document.getElementById("root")!;
const path = window.location.pathname.replace(/\/+$/, "") || "/";
const prerendered = root.hasChildNodes() && root.dataset.route === path;
// Tell the router this is hydration so its Suspense tree matches the server.
// Our routes have no loaders or serialized server data.
if (prerendered) router.ssr = { manifest: undefined };
const app = (
  <StrictMode>
    <RouterProvider router={router} />
  </StrictMode>
);
// An initial view transition can commit before React hydrates the server tree.
// Reserve transitions for navigation after the initial route has loaded.
router.update({ defaultViewTransition: false });
// A plain #anchor makes a history entry without a key, and the router then invents a new one
// on every visit. Write the first one down, so that Back finds the scroll position again.
router.history.subscribe(({ location }) => {
  if (!window.history.state?.__TSR_key)
    History.prototype.replaceState.call(window.history, location.state, "");
});
await router.load();
if (prerendered) hydrateRoot(root, app);
else createRoot(root).render(app);
// Hydrating, the router never resolves a first location, so leaving this page would not write
// down how far it was scrolled, and Back would start it at the top. It then puts this page where
// it was last time, too: not if somebody has been reading it already while this script loaded.
let first = true;
router.update({ scrollRestoration: () => !(first && window.scrollY > 0) });
const rendered = router.subscribe("onRendered", () => {
  first = false;
  rendered();
});
router.stores.resolvedLocation.set(router.stores.location.get());
// Without a page load a screen reader hears nothing and Tab goes on from nowhere: the focus moves
// to the new page's heading, or to the section the link pointed at. Back returns it to the link
// that was used, which is the same one of all links as before.
const used = new Map<string, number>();
let returning = false;
router.history.subscribe(({ action }) => {
  returning = action.type !== "PUSH" && action.type !== "REPLACE";
});
router.subscribe("onBeforeNavigate", ({ fromLocation }) => {
  const key = fromLocation?.state.__TSR_key,
    link = [...document.links].indexOf(document.activeElement as HTMLAnchorElement);
  if (key && link >= 0) used.set(key, link);
});
router.subscribe("onRendered", ({ pathChanged, toLocation }) => {
  if (!pathChanged) return;
  const link = returning ? used.get(toLocation.state.__TSR_key ?? "") : undefined,
    place =
      (link !== undefined && document.links[link]) ||
      (toLocation.hash && document.getElementById(toLocation.hash)) ||
      document.querySelector("h1");
  if (!place) return;
  if (link === undefined && !place.hasAttribute("tabindex")) place.tabIndex = -1;
  place.focus({ preventScroll: true });
});
// The router discards the native transition object. Consume its `ready`
// rejection when the browser skips an animation (rapid navigation, hidden tab).
// Route updates still run; callback failures are not suppressed.
router.startViewTransition = (update) => {
  const enabled = router.shouldViewTransition ?? router.options.defaultViewTransition;
  router.shouldViewTransition = undefined;
  if (
    !enabled ||
    document.hidden ||
    window.matchMedia("(prefers-reduced-motion: reduce)").matches ||
    typeof document.startViewTransition !== "function"
  ) {
    void update();
    return;
  }
  const transition = document.startViewTransition(update);
  void transition.ready.catch(() => {});
};
router.update({ defaultViewTransition: true });
