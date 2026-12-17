import { useEffect } from "react";
import { useLocation } from "@tanstack/react-router";
import { SITE, headFor } from "./head";

const set = (selector: string, name: string, value: string) =>
  document.querySelector(selector)?.setAttribute(name, value);

const structured =
  typeof document === "undefined"
    ? []
    : [...document.querySelectorAll('script[type="application/ld+json"]')];

/**
 * Keeps the document head in step with the route after client-side navigation. Prerendering writes
 * the same head (src/app/head.ts) into every page, structured data included.
 */
export function useDocument() {
  const pathname = useLocation({ select: (l) => l.pathname });
  useEffect(() => {
    const head = headFor(pathname);
    document.title = head.title;
    document.querySelector('meta[name="robots"]')?.remove();
    if (head.noindex) {
      const robots = document.createElement("meta");
      robots.name = "robots";
      robots.content = "noindex,follow";
      document.head.append(robots);
    }
    set('meta[name="description"]', "content", head.description);
    set('link[rel="canonical"]', "href", head.canonical);
    set('meta[property="og:type"]', "content", head.type);
    set('meta[property="og:title"]', "content", head.title);
    set('meta[property="og:description"]', "content", head.description);
    set('meta[property="og:url"]', "content", head.canonical);
    set('meta[property="og:image"]', "content", head.image);
    set('meta[property="og:image:alt"]', "content", head.imageAlt);
    // Structured data describes the page it was prerendered for: keep it there (search engines
    // read it after scripts run), take it out elsewhere and put it back on return.
    const here = head.canonical.slice(SITE.length).replace(/^$/, "/");
    const home = document.getElementById("root")?.dataset.route === here;
    for (const data of structured)
      if (!home) data.remove();
      else if (!data.isConnected) document.head.append(data);
  }, [pathname]);
}
