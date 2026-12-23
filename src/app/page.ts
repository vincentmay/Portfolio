import { useEffect } from "react";
import { useLocation } from "@tanstack/react-router";
import { SITE, headFor } from "./head";

/** Writes a tag of the head, adds it if this page came without one, and takes it out again. */
function tag(name: "meta" | "link", key: string, id: string, value?: string) {
  let el = document.head.querySelector(`${name}[${key}="${id}"]`);
  if (value === undefined) return el?.remove();
  if (!el) {
    el = document.createElement(name);
    el.setAttribute(key, id);
    document.head.append(el);
  }
  el.setAttribute(name === "link" ? "href" : "content", value);
}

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
    tag("meta", "name", "robots", head.noindex ? "noindex,follow" : undefined);
    tag("meta", "name", "description", head.description);
    tag("link", "rel", "canonical", head.canonical);
    tag("meta", "property", "og:type", head.type);
    tag("meta", "property", "og:title", head.title);
    tag("meta", "property", "og:description", head.description);
    tag("meta", "property", "og:url", head.canonical);
    tag("meta", "property", "og:image", head.image);
    tag("meta", "property", "og:image:alt", head.imageAlt);
    // Structured data describes the page it was prerendered for: keep it there (search engines
    // read it after scripts run), take it out elsewhere and put it back on return.
    const here = head.canonical?.slice(SITE.length);
    const home = document.getElementById("root")?.dataset.route === here;
    for (const data of structured)
      if (!home) data.remove();
      else if (!data.isConnected) document.head.append(data);
  }, [pathname]);
}
