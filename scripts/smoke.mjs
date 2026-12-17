import { readFile, stat } from "node:fs/promises";
import assert from "node:assert/strict";
const projectNames = {
  lemma: "Lemma",
  kiming: "Kiming",
  povline: "POVLINE",
  blockwright: "Blockwright",
  "gfos-code": "GFOS Code",
};
const ids = Object.keys(projectNames);
const paths = ["/", "/legal-notice", "/privacy", ...ids.map((id) => `/work/${id}`)];
const searchTitles = new Set();
const searchDescriptions = new Set();
for (const path of paths) {
  const filename = path === "/" ? "dist/index.html" : `dist${path}.html`;
  const html = await readFile(filename, "utf8");
  assert.doesNotMatch(
    html,
    /GFOS Build|gfos-build|build-study/,
    `${path}: no retired project or invented interface`,
  );
  assert.match(html, /<h1[^>]*>/, `${path}: prerendered heading`);
  assert.match(html, /<main[^>]*>/, `${path}: main landmark`);
  assert.equal([...html.matchAll(/<main\b/g)].length, 1, `${path}: one page body`);
  const id = ids.find((id) => path.endsWith(`/work/${id}`));
  if (id) {
    // Drawn titles are pictures; the heading carries the project name as text for everyone else.
    assert.match(
      html,
      new RegExp(`<h1[^>]*><span class="sr">${projectNames[id]} </span>`),
      `${path}: correct project heading`,
    );
    assert.match(html, /<img[^>]+alt="[^"]{20,}"/, `${path}: described screenshots`);
  }
  assert.doesNotMatch(html, /href="\/en[/"#]/, `${path}: no links into the old /en prefix`);
  if (path === "/") {
    for (const name of ["Lemma", "Kiming", "POVLINE", "Blockwright"])
      assert.ok(html.includes(name), `${path}: names ${name}`);
    assert.match(
      html,
      /href="\/work\/lemma"/,
      `${path}: links to the case studies without a prefix`,
    );
  }
  assert.ok(html.includes('<html lang="en">'), `${path}: English document language`);
  if (path === "/legal-notice" || path === "/privacy") {
    assert.match(html, /noindex,follow/, `${path}: keep operator details out of search results`);
    assert.match(html, /href="mailto:contact@vincentmay.com"/, `${path}: working contact link`);
  }
  assert.ok(!html.includes("hreflang="), `${path}: no language alternates`);
  assert.ok(!html.includes("language-link"), `${path}: no language switcher`);
  assert.doesNotMatch(
    html,
    /href="\/(?:de(?:\/|"|#)|impressum|datenschutz)/,
    `${path}: no German links`,
  );
  assert.doesNotMatch(
    html,
    /<script(?![^>]*\bsrc=)(?![^>]*ld\+json)/,
    `${path}: no inline scripts, the CSP blocks them`,
  );
  if (path !== "/")
    assert.equal(
      await stat(`dist${path}/index.html`).then(
        () => true,
        () => false,
      ),
      false,
      `${path}: one file, so ${path}/ redirects instead of answering twice`,
    );
  for (const tag of html.matchAll(/<h[1-3]\b[^>]*>/g))
    assert.doesNotMatch(tag[0], /aria-label/, `${path}: headings are named by their text`);
  const image = html.match(/<meta property="og:image" content="https:\/\/vincentmay\.com([^"]+)"/)?.[1];
  assert.ok(image && (await stat(`dist${image}`)).isFile(), `${path}: share picture ${image}`);
  if (id) assert.equal(image, `/og/${id}.jpg`, `${path}: its own share picture`);
  const data = [...html.matchAll(/<script type="application\/ld\+json">(.*?)<\/script>/gs)];
  if (path === "/" || id) {
    assert.equal(data.length, 1, `${path}: structured data`);
    const graph = JSON.parse(data[0][1])["@graph"];
    const me = graph.find((node) => node["@type"] === "Person");
    assert.equal(me?.name, "Vincent May", `${path}: says who made it`);
    assert.match(me.image, /^https:\/\/vincentmay\.com\/assets\/[^"]+\.webp$/, `${path}: built portrait URL`);
    assert.ok((await stat(`dist${new URL(me.image).pathname}`)).isFile(), `${path}: portrait exists`);
    if (id)
      assert.ok(
        graph.some((node) => node["@type"] === "BreadcrumbList"),
        `${path}: breadcrumb`,
      );
  } else assert.equal(data.length, 0, `${path}: no structured data on legal pages`);
  const canonical = `https://vincentmay.com${path}`;
  assert.ok(html.includes(`<link rel="canonical" href="${canonical}"`), `${path}: canonical URL`);
  assert.ok(
    html.includes(`<meta property="og:url" content="${canonical}"`),
    `${path}: matching social URL`,
  );
  const title = html.match(/<title>(.*?)<\/title>/s)?.[1];
  const description = html.match(/<meta\s+name="description"\s+content="([^"]*)"/)?.[1];
  assert.ok(title?.includes("Vincent May"), `${path}: identifies the author`);
  assert.ok(description && description.length > 40, `${path}: descriptive search snippet`);
  assert.equal([...html.matchAll(/<title>/g)].length, 1, `${path}: one document title`);
  assert.equal(
    [...html.matchAll(/<meta\s+name="description"/g)].length,
    1,
    `${path}: one search description`,
  );
  assert.ok(
    html.includes(`<meta property="og:title" content="${title}"`),
    `${path}: matching social title`,
  );
  assert.equal(
    html.match(/<meta\s+property="og:description"\s+content="([^"]*)"/)?.[1],
    description,
    `${path}: matching social description`,
  );
  assert.ok(!searchTitles.has(title), `${path}: distinct page title`);
  assert.ok(!searchDescriptions.has(description), `${path}: distinct page description`);
  searchTitles.add(title);
  searchDescriptions.add(description);
  assert.ok(!html.includes("/src/assets/"), `${path}: no development asset paths`);
  for (const match of html.matchAll(/<img[^>]+src="([^"]+)"/g)) {
    assert.ok(match[1].startsWith("/"), "Images should be self-hosted");
    assert.ok((await stat(`dist${match[1]}`)).isFile(), `${path}: image ${match[1]}`);
  }
  for (const match of html.matchAll(/<img[^>]+srcset="([^"]+)"/gi)) {
    for (const candidate of match[1].split(",")) {
      const src = candidate.trim().split(/\s+/)[0];
      assert.ok((await stat(`dist${src}`)).isFile(), `${path}: responsive image ${src}`);
    }
  }
  console.log(`PASS ${path}`);
}
const demo = await readFile("dist/demos/gfos-code/index.html", "utf8");
assert.match(demo, /noindex,nofollow/);
assert.match(demo, /connect-src 'none'/);
for (const m of demo.matchAll(/(?:src|href)="\.\/([^"]+)"/g))
  assert.ok((await stat(`dist/demos/gfos-code/${m[1]}`)).isFile());
for (const m of demo.matchAll(/<img[^>]+src="([^"]+)"/g))
  assert.ok((await stat(`dist${m[1]}`)).isFile(), `Walkthrough image ${m[1]}`);
for (const asset of [
  "og/home.jpg",
  "favicon.svg",
  "favicon.ico",
  "apple-touch-icon.png",
  "robots.txt",
  "sitemap.xml",
])
  assert.ok((await stat(`dist/${asset}`)).isFile());
console.log("PASS screenshot walkthrough, social assets, and search metadata");
const missing = await readFile("dist/404.html", "utf8");
// The old /en prefix and POVLINE’s old address answer with permanent redirects, nothing else.
const redirects = (await readFile("dist/_redirects", "utf8"))
  .split("\n")
  .filter((line) => line.trim() && !line.startsWith("#"))
  .map((line) => line.trim().split(/\s+/));
assert.ok(
  redirects.every(([, , status]) => status === "301"),
  "Only permanent redirects, no rewrites overriding prerendered routes or 404",
);
assert.ok(
  redirects.every(
    ([from]) => from === "/en" || from.startsWith("/en/") || /^\/work\/city-signal\/?$/.test(from),
  ),
  "Redirects cover only retired addresses",
);
assert.ok(
  redirects.every(([from]) => !from.includes("*")),
  "No wildcard: /en//host would redirect to another site",
);
const target = (path) => {
  for (const [from, to] of redirects) {
    const hit = path.match(new RegExp(`^${from.replace(/:\w+/, "([^/]+)")}$`));
    if (hit) return to.replace(/:\w+/, hit[1]);
  }
};
assert.equal(target("/en"), "/", "/en goes home");
assert.equal(target("/en/"), "/", "/en/ goes home");
for (const id of ids)
  for (const end of ["", "/"])
    assert.equal(
      target(`/en/work/${id}${end}`),
      `/work/${id}`,
      `/en/work/${id}${end} keeps its project`,
    );
assert.equal(target("/en//example.com"), undefined, "No open redirect");
for (const old of ["/en/work/city-signal", "/work/city-signal"])
  for (const end of ["", "/"])
    assert.equal(target(old + end), "/work/povline", "POVLINE’s old address");
for (const filename of [
  "dist/en",
  "dist/en.html",
  "dist/work/city-signal",
  "dist/work/city-signal.html",
])
  assert.equal(
    await stat(filename).then(
      () => true,
      (e) => {
        if (e.code === "ENOENT") return false;
        throw e;
      },
    ),
    false,
    `${filename}: retired address is not rendered`,
  );
assert.match(missing, /<h1[^>]*><span class="sr">Page not found <\/span>/);
assert.match(missing, /noindex,follow/);
assert.ok(!(await readFile("dist/sitemap.xml", "utf8")).includes("/404"));
assert.doesNotMatch(
  await readFile("dist/sitemap.xml", "utf8"),
  /\/(?:legal-notice|privacy)</,
  "Legal pages stay accessible through footer links, outside the search sitemap",
);
assert.doesNotMatch(
  await readFile("dist/sitemap.xml", "utf8"),
  /<loc>https:\/\/vincentmay\.com\/en[/<]/,
  "No /en addresses in the sitemap",
);
for (const id of ids)
  assert.ok(
    (await readFile("dist/sitemap.xml", "utf8")).includes(
      `<loc>https://vincentmay.com/work/${id}</loc>`,
    ),
    `Sitemap lists /work/${id}`,
  );
assert.doesNotMatch(
  await readFile("dist/sitemap.xml", "utf8"),
  /\/(?:de(?:\/|<)|impressum|datenschutz)/,
  "Sitemap contains no German routes",
);
for (const path of ["de", "impressum", "datenschutz"]) {
  for (const filename of [`dist/${path}`, `dist/${path}.html`]) {
    assert.equal(
      await stat(filename).then(
        () => true,
        (e) => {
          if (e.code === "ENOENT") return false;
          throw e;
        },
      ),
      false,
      `${filename}: removed German output`,
    );
  }
}
console.log("PASS prerendered Cloudflare 404 fallback");

assert.doesNotMatch(await readFile("dist/sitemap.xml", "utf8"), /gfos-build/);
for (const filename of ["dist/work/gfos-build", "dist/work/gfos-build.html"]) {
  assert.equal(
    await stat(filename).then(
      () => true,
      (e) => {
        if (e.code === "ENOENT") return false;
        throw e;
      },
    ),
    false,
    `${filename}: no retired project output`,
  );
}
console.log("PASS GFOS Build removed from pages, sitemap, and output");
