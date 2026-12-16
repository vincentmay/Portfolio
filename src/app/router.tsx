import {
  Outlet,
  createRootRoute,
  createRoute,
  createRouter,
  notFound,
  redirect,
} from "@tanstack/react-router";
import { Home } from "../pages/Home.tsx";
import { Case, Missing } from "../pages/Case.tsx";
import { Legal } from "../pages/Legal.tsx";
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

/** Case studies that moved to a new address. public/_redirects says the same to static hosting. */
const moved = new Map([["city-signal", "povline"]]);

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
      const project = moved.get(params.project);
      if (project) throw redirect({ to: "/work/$project", params: { project }, replace: true });
      if (!work.some((p) => p.id === params.project)) throw notFound();
    },
    component: Case,
  }),
  createRoute({
    getParentRoute: () => root,
    path: "/legal-notice",
    component: () => <Legal page="imprint" locale="en" />,
  }),
  createRoute({
    getParentRoute: () => root,
    path: "/privacy",
    component: () => <Legal page="privacy" locale="en" />,
  }),
  // English is the only language, so the old /en prefix leads to the same pages without it.
  createRoute({
    getParentRoute: () => root,
    path: "/en",
    beforeLoad: () => {
      throw redirect({ to: "/", replace: true });
    },
  }),
  createRoute({
    getParentRoute: () => root,
    path: "/en/work/$project",
    beforeLoad: ({ params }) => {
      throw redirect({
        to: "/work/$project",
        params: { project: moved.get(params.project) ?? params.project },
        replace: true,
      });
    },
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
});

declare module "@tanstack/react-router" {
  interface Register {
    router: typeof router;
  }
}
