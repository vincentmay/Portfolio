import { useEffect } from "react";

/** Keeps the document head in step with the route. */
export function useDocument(title: string, description?: string, noindex = false) {
  useEffect(() => {
    document.title = title;
    document.querySelector('meta[name="robots"]')?.remove();
    if (noindex) {
      const robots = document.createElement("meta");
      robots.name = "robots";
      robots.content = "noindex,follow";
      document.head.append(robots);
    }
    if (description) {
      document.querySelector('meta[name="description"]')?.setAttribute("content", description);
    }
    const path = window.location.pathname.replace(/\/+$/, "") || "/";
    const canonical = `https://vincentmay.com${path}`;
    document.querySelector('link[rel="canonical"]')?.setAttribute("href", canonical);
    document.querySelector('meta[property="og:title"]')?.setAttribute("content", title);
    document.querySelector('meta[property="og:url"]')?.setAttribute("content", canonical);
    if (description)
      document
        .querySelector('meta[property="og:description"]')
        ?.setAttribute("content", description);
  }, [title, description, noindex]);
}
