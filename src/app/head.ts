import { work, words } from "../portfolio";

export const SITE = "https://vincentmay.com";

/**
 * Everything a page says about itself to search engines and link previews. The browser keeps the
 * head in step after navigation (page.ts); prerendering writes it, with structured data from
 * schema.ts, into every page.
 */
export type Head = {
  title: string;
  description: string;
  /** The missing page has no address of its own to point at. */
  canonical?: string;
  /** The share picture, 1200 × 630, from public/og (cards made by dev/og.tsx). */
  image: string;
  imageAlt: string;
  type: "website" | "article";
  noindex: boolean;
};

export const legalDescription = {
  imprint: "Contact and legal information for Vincent May’s portfolio.",
  privacy: "How Vincent May’s portfolio handles hosting data and email enquiries.",
};

const site = {
  image: `${SITE}/og/home.jpg`,
  imageAlt:
    "Vincent May written in large hand-drawn letters on a dark hill under a lavender sky, with a bare tree, a cat in its branches and a hanging star.",
  type: "website",
} as const;

/** The head for an address. Anything unknown is the missing page. */
export function headFor(pathname: string): Head {
  const path = pathname.replace(/\/+$/, "") || "/",
    canonical = `${SITE}${path === "/" ? "/" : path}`;
  if (path === "/")
    return {
      ...site,
      title: words.metaTitle,
      description: words.metaDescription,
      canonical,
      noindex: false,
    };
  if (path === "/legal-notice" || path === "/privacy") {
    const page = path === "/privacy" ? "privacy" : "imprint";
    return {
      ...site,
      title: `${page === "imprint" ? "Legal notice / Impressum" : "Privacy notice / Datenschutz"} | Vincent May`,
      description: legalDescription[page],
      canonical,
      // Operator details stay out of search results; every footer links to them.
      noindex: true,
    };
  }
  const p = work.find((p) => path === `/work/${p.id}`);
  if (p)
    return {
      title: p.seo.title,
      description: p.seo.description,
      canonical,
      image: `${SITE}/og/${p.id}.jpg`,
      imageAlt: `${p.name} drawn in pencil next to ${p.alt.replace(/^(The|A) /, (m) => m.toLowerCase()).replace(RegExp(`^${p.name}(’s)? `), "its ")}`,
      type: "article",
      noindex: false,
    };
  return {
    ...site,
    title: "Page not found | Vincent May",
    description: "There is nothing at this address. Vincent May’s projects are one click away.",
    noindex: true,
  };
}
