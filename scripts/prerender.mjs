import { mkdir, readFile, writeFile, readdir } from "node:fs/promises";
import { dirname, join } from "node:path";
import { createServer } from "vite";
import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { RouterProvider, createMemoryHistory } from "@tanstack/react-router";

// Search engines and visitors without JavaScript receive the complete portfolio.
// The same React routes are hydrated by the client, with no separate content model.
const vite = await createServer({
  server: { middlewareMode: true, watch: null },
  appType: "custom",
  logLevel: "error",
  // Nothing here runs in a browser: no need to look for packages to bundle.
  optimizeDeps: { noDiscovery: true },
});
try {
  const { router } = await vite.ssrLoadModule("/src/app/router.tsx");
  const { work, showcase } = await vite.ssrLoadModule("/src/portfolio.ts");
  const { headFor, SITE } = await vite.ssrLoadModule("/src/app/head.ts");
  const { headTags } = await vite.ssrLoadModule("/src/app/schema.ts");
  const template = (await readFile("dist/index.html", "utf8")).replace(
    /<div id="root"[^>]*>[\s\S]*?<\/div>(?=\s*<\/body>)/,
    '<div id="root"></div>',
  );
  const assets = await readdir("dist/assets");
  const portrait = assets.find((name) => name.startsWith("vincent-may-about-cutout-v3-"));
  // The homepage draws its hill as soon as the scene arrives: fetch it and what it imports alongside the app. The cats come after.
  const sceneChunk = assets.find((name) => /^scene-.*\.js$/.test(name));
  const sceneImports = sceneChunk
    ? [
        ...(await readFile(join("dist/assets", sceneChunk), "utf8")).matchAll(
          /from"\.\/([\w.-]+\.js)"/g,
        ),
      ].map((m) => m[1])
    : [];
  const scene = [sceneChunk, ...sceneImports]
    .filter((name) => name && !template.includes(`/assets/${name}"`))
    .map((name) => `<link rel="modulepreload" crossorigin href="/assets/${name}">`)
    .join("");
  const paths = ["/", "/legal-notice", "/privacy", ...work.map((p) => `/work/${p.id}`)];
  for (const path of [...paths, "/404"]) {
    const head = headFor(path);
    // Scroll restoration runs in the client. Its inline script would only be blocked by the CSP.
    router.update({
      history: createMemoryHistory({ initialEntries: [path] }),
      scrollRestoration: false,
    });
    await router.load();
    const markup = renderToString(createElement(RouterProvider, { router }));
    if (!markup.includes("<h1")) throw new Error(`Missing content at ${path}`);
    let html = template
      .replace('<div id="root"></div>', () => `<div id="root" data-route="${path}">${markup}</div>`)
      .replace(/<!-- head\b[\s\S]*?<!-- \/head -->/, () => headTags(head, path));
    if (portrait)
      html = html.replaceAll("/src/assets/vincent-may-about-cutout-v3.webp", `/assets/${portrait}`);
    if (path === "/") html = html.replace("</head>", `${scene}</head>`);
    // One file per page, /work/lemma.html: Cloudflare Pages serves it at /work/lemma and sends
    // /work/lemma/ there with a redirect, so every page has one address.
    const file = path === "/" ? "dist/index.html" : `dist${path}.html`;
    await mkdir(dirname(file), { recursive: true });
    await writeFile(file, html);
  }
  // The pages search engines should list, each with the pictures on it.
  const pictures = (path) =>
    path === "/"
      ? showcase
      : work
          .filter((p) => path === `/work/${p.id}`)
          .flatMap((p) => [p, ...(p.features ?? []), ...(p.examples ?? [])]);
  await writeFile(
    "dist/sitemap.xml",
    `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
${paths
  .filter((path) => !headFor(path).noindex)
  .map(
    (path) =>
      `<url><loc>${headFor(path).canonical}</loc>${pictures(path)
        .map((p) => `<image:image><image:loc>${SITE}${p.image}</image:loc></image:image>`)
        .join("")}</url>`,
  )
  .join("\n")}
</urlset>
`,
  );
  console.log(
    `Prerendered ${paths.length} pages, Cloudflare 404 fallback, and sitemap. /en redirects live in public/_redirects.`,
  );
} finally {
  await vite.close();
}
