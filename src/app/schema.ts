/**
 * The head as markup, with schema.org structured data: who made the site, and what each project
 * is. Prerendering only (scripts/prerender.mjs), so none of it ships to the browser.
 */
import portrait from "../assets/vincent-may-about-cutout-v3.webp";
import { showcase, work } from "../portfolio";
import { SITE, headFor, type Head } from "./head";

const person = { "@id": `${SITE}/#person` };
const website = { "@id": `${SITE}/#website` };

const me = {
  "@type": "Person",
  ...person,
  name: "Vincent May",
  url: `${SITE}/`,
  image: `${SITE}${portrait}`,
  jobTitle: "Full-stack developer",
  description:
    "Product engineer and full-stack developer who designs and builds software products end to end.",
  email: "mailto:contact@vincentmay.com",
  worksFor: { "@type": "Organization", name: "GFOS mbH", url: "https://www.gfos.com" },
  address: { "@type": "PostalAddress", addressLocality: "Hattingen", addressCountry: "DE" },
  knowsAbout: [
    "Product engineering",
    "Full-stack development",
    "TypeScript",
    "React",
    "Java",
    "Coding agents",
  ],
  sameAs: ["https://github.com/vincentmay", "https://www.linkedin.com/in/vincent-may/"],
};

const site = {
  "@type": "WebSite",
  ...website,
  url: `${SITE}/`,
  name: "Vincent May",
  inLanguage: "en",
  publisher: person,
};

/** Structured data for an address, if it is a page search engines should list. */
export function schemaFor(path: string) {
  const head = headFor(path);
  if (head.noindex) return undefined;
  if (head.canonical === `${SITE}/`)
    return [
      site,
      {
        "@type": "ProfilePage",
        "@id": `${head.canonical}#page`,
        url: head.canonical,
        name: head.title,
        description: head.description,
        inLanguage: "en",
        isPartOf: website,
        mainEntity: person,
        hasPart: showcase.map((p) => ({ "@id": `${SITE}/work/${p.id}#work` })),
      },
      me,
    ];
  const p = work.find((p) => head.canonical === `${SITE}/work/${p.id}`);
  if (!p) return undefined;
  return [
    {
      "@type": "WebPage",
      "@id": `${head.canonical}#page`,
      url: head.canonical,
      name: head.title,
      description: head.description,
      inLanguage: "en",
      isPartOf: website,
      about: { "@id": `${head.canonical}#work` },
      author: person,
      primaryImageOfPage: `${SITE}${p.image}`,
      breadcrumb: { "@id": `${head.canonical}#breadcrumb` },
    },
    {
      "@type": "BreadcrumbList",
      "@id": `${head.canonical}#breadcrumb`,
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Vincent May", item: `${SITE}/` },
        { "@type": "ListItem", position: 2, name: p.name, item: head.canonical },
      ],
    },
    {
      // CreativeWork, not SoftwareApplication: Google wants prices and ratings for those.
      "@type": "CreativeWork",
      "@id": `${head.canonical}#work`,
      name: p.name,
      description: p.summary,
      ...(p.demo?.startsWith("https://") ? { url: p.demo } : {}),
      ...(p.source ? { sameAs: [p.source] } : {}),
      image: [p, ...(p.features ?? []), ...(p.examples ?? [])].map((s) => `${SITE}${s.image}`),
      creator: person,
    },
    me,
    site,
  ];
}

const attr = (value: string) =>
  value.replaceAll("&", "&amp;").replaceAll('"', "&quot;").replaceAll("<", "&lt;");

/** The head of a prerendered page. JSON-LD is data, not script, so the CSP leaves it alone. */
export function headTags(head: Head, path: string) {
  const graph = schemaFor(path),
    lost = path === "/404";
  return [
    `<title>${attr(head.title)}</title>`,
    `<meta name="description" content="${attr(head.description)}" />`,
    head.noindex && `<meta name="robots" content="noindex,follow" />`,
    // The missing page has no address of its own to point at.
    !lost && `<link rel="canonical" href="${head.canonical}" />`,
    `<meta property="og:type" content="${head.type}" />`,
    `<meta property="og:site_name" content="Vincent May" />`,
    `<meta property="og:locale" content="en_GB" />`,
    `<meta property="og:title" content="${attr(head.title)}" />`,
    `<meta property="og:description" content="${attr(head.description)}" />`,
    !lost && `<meta property="og:url" content="${head.canonical}" />`,
    `<meta property="og:image" content="${head.image}" />`,
    `<meta property="og:image:type" content="image/jpeg" />`,
    `<meta property="og:image:width" content="1200" />`,
    `<meta property="og:image:height" content="630" />`,
    `<meta property="og:image:alt" content="${attr(head.imageAlt)}" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
    graph &&
      `<script type="application/ld+json">${JSON.stringify({
        "@context": "https://schema.org",
        "@graph": graph,
      }).replaceAll("<", "\\u003c")}</script>`,
  ]
    .filter(Boolean)
    .join("\n    ");
}
