import {
  Outlet,
  createRootRoute,
  createRoute,
  createRouter,
  notFound,
} from "@tanstack/react-router";
import { Home } from "../pages/Home";
import { Case, Missing } from "../pages/Case";
import { Legal } from "../pages/Legal";
import { work } from "../portfolio";
import { SmoothScroll } from "./SmoothScroll";

function Root() {
  return (
    <>
      <SmoothScroll />
      <Outlet />
    </>
  );
}

const root = createRootRoute({
  component: Root,
  notFoundComponent: Missing,
});

// Written out one by one rather than through a helper: the router derives its
// type-safe link paths from these literals.
const routeTree = root.addChildren([
  createRoute({
    getParentRoute: () => root,
    path: "/",
    component: Home,
  }),
  createRoute({
    getParentRoute: () => root,
    path: "/work/$project",
    beforeLoad: ({ params }) => {
      if (!work.some((p) => p.id === params.project)) throw notFound();
    },
    component: Case,
  }),
  createRoute({
    getParentRoute: () => root,
    path: "/legal-notice",
    component: () => <Legal page="imprint" />,
  }),
  createRoute({
    getParentRoute: () => root,
    path: "/privacy",
    component: () => <Legal page="privacy" />,
  }),
]);

export const router = createRouter({
  routeTree,
  // Published routes are already in the initial bundle and have no loaders.
  // Intent preloading adds no work to cache and can emit a render/scroll reset
  // while a project link comes under the pointer during ordinary scrolling.
  defaultPreload: false,
  defaultViewTransition: true,
  // Back from a case study, back to the place it was opened from.
  scrollRestoration: true,
  // The page scrolls smoothly to its own sections, but a new page starts where it starts.
  scrollRestorationBehavior: "instant",
  defaultHashScrollIntoView: { behavior: "instant", block: "start" },
});

declare module "@tanstack/react-router" {
  interface Register {
    router: typeof router;
  }
}
