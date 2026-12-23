# vincentmay.com

Vincent May's portfolio: React, TypeScript, Vite, and TanStack Router.
Cloudflare Pages publishes `main` from `vincentmay/Portfolio` to
`https://vincentmay.com`. All fonts and images are local; the app has no analytics
or third-party embeds. Wheel easing uses Lenis.

## Development and release

Use the Node version in `.node-version` and pnpm (the version named by
`packageManager` in `package.json`) with the committed `pnpm-lock.yaml`.

```sh
pnpm install
pnpm dev
pnpm run check           # TypeScript, build, prerendering, assets, budgets
pnpm run check:release   # Reject legal publication placeholders
pnpm preview             # Inspect the production build
```

Cloudflare's build command is `pnpm run build`, with output directory `dist`.
GitHub Actions runs both checks on pushes to `main` and pull requests.
The build prerenders seven public pages and a static 404 fallback, one file each
(`/work/lemma.html`), so Cloudflare Pages serves `/work/lemma` and redirects `/work/lemma/` to it.
The sitemap lists the indexable pages with their pictures. Complete
content and legal pages work without JavaScript; the browser hydrates the same
React components. The site is English-only, with home at `/`, project studies at
`/work/<project>`, and legal pages linked in each footer.

## Maintenance

- Copy and project images: `src/portfolio.ts`. Each screenshot can carry `marks`: pencil loops
  or lines placed in percent of the picture, with an optional note. `src/pages/Marked.tsx` draws
  them; on wide homepages the notes sit in the margins with arrows, elsewhere they are a numbered
  list under the picture. Notes describe only what the screenshot shows or the case study says.
  A phone cannot show a whole desktop screen: there a picture shows the part in `phone`, and on a
  case study each note brings its own part along. `src/pages/Zoom.tsx` opens the picture, on a phone
  close up at the mark.
- Case studies have a previous/next switcher in the bar, the same at the end with an index of
  all projects, and the left and right arrow keys turn the pages in the first window and at the end.
- Before `scene.ts` has drawn the two hills, `home.css` shows plain ones in the same places, so
  that the name can be read from the first moment and without JavaScript. Change the shape of the
  hill in both. Print styles are at the end of `src/styles.css`.
- Search titles and descriptions: `words` and each project's `seo` fields in
  `src/portfolio.ts`. `src/app/head.ts` turns them into each page's head, which prerendering
  writes and client navigation keeps up to date; `src/app/schema.ts` adds schema.org structured
  data (who made the site, what each project is, a breadcrumb) to the prerendered pages only.
  Drawn headings carry their words as hidden text, so search engines read real headings. Keep
  the fallback head in `index.html` aligned with the homepage.
- Pages: `src/pages/`, with `home.css` and `case.css` beside them. `src/styles.css` is what
  every page shares, `src/app/` is the router and the document head.
- Landscape: `src/hill/`. `scene.ts` draws it, `sketch.ts`, `letters.ts` and `grain.ts` are
  the pencil, the lettering and the paper. `flock.ts` is a separate bundle with what lives
  there: starlings over the first hill (`starlings.ts`) and fish in the pond with its jetty
  on the second (`pond.ts`, its outline in `shore.ts`). `boids.ts` says where each of them
  would like to go, by its nearest neighbours; a starling has to bank and a fish has to kick
  and bend to get there. `roost.ts` is what a starling does in the tree. `birds.ts` and
  `fish.ts` draw them afresh for every frame (`doodle.ts`), and `stage.ts` is the canvas and
  the clock they share. A `data-lure` on a ledge makes the cats prefer it: the jetty has one,
  so they go and watch the fish and have a go at them (`fishing.ts`); `data-walk` means they
  only get there on foot and never hang off it.
- Cats: `src/cats/`. `household.ts` runs the two of them and reads their `data-` attributes
  from the page. `resident.ts` is one cat, `mind/` decides what she does, `moves/` carries it
  out, `play/` holds the games, and `rig/` is the drawing. There a pose (`poses.ts`) bends a
  skeleton (`bones.ts`), which carries the flesh (`flesh.ts`, `skull.ts`, `tail.ts`) and the
  clothes (`outfit.ts`). Each cat's coat is painted once in pencil strokes, after photos of the
  real one (`coat.ts`, `markings.ts`), and WebGL 2 puts it on her with a drawn outline
  (`stage.ts`), so what is behind is hidden whichever way she turns. Eyes, nose and mouth are
  pencil on top (`head.ts`). A browser without WebGL 2 gets the page without the cats.
- What both share: `src/lib/`.
- Logos in each case study's "Built with" list: `src/hill/logos.ts`, one-colour paths from
  Simple Icons (CC0), Java from svgl. `brand` in `src/hill/sketch.ts` draws them in pencil. A tool
  without a logo there stays a word.
- Dev tools: `/dev` on the dev server lists them all. The animation wall (`/dev/wall.html`) plays
  nearly every cat animation at once. Click the one that looks off and type what is wrong; the
  note lands in `.preview/review/` with the last four seconds as a picture. `/dev/board.html` does
  the same on the real page, for games that need its headings and pictures, and `/dev/sheet.html`
  shows single poses from every side. None of them is part of the build.
- Operator details and privacy notice: `src/pages/Legal.tsx`.
- Favicon and touch icon are plain files in `public/`. Each page has a share picture in
  `public/og/`: the homepage's is the top of the real page, a case study's is drawn by
  `/dev/og.html?p=<project>` on the dev server. `dev/og.tsx` says how to capture them.

Public images use WebP with responsive derivatives and reserved proportions.
Project pictures load lazily.

The landscape and the cats load after the page is readable and are drawn in the
browser. Sections outside the window are not painted, and the drawing loop slows
down when nothing moves. The starlings and the fish only move while they are on
screen. On phones both draw at most 30 frames a second; elsewhere the fish draw about 60
and the starlings at most 100. In the tree the starlings drop to about 40 while one of them
stirs and to 8 while they sit still. Neither spends more than an eighth of the time drawing,
so a slow device draws them less often. Reduced motion keeps everything still: the starlings
sit in the tree and the fish hold where they are. Wheel easing uses Lenis and stops its frame
loop at rest; touch and keyboard scrolling stay native.

Only content-hashed `/assets/` files have immutable year-long browser caching.
HTML and mutable screenshot filenames use Cloudflare Pages' default
revalidation. Font files have a one-day cache. `scripts/performance-check.mjs`
guards compressed client JavaScript, CSS, and the deferred scene, cat and flock
bundles and the pencil they share.
These are build budgets, not claims about real-user Core Web Vitals.

## Screenshot sources

Lemma, Kiming and POVLINE screenshots come from the running applications. Lemma's show a
sample semester, and POVLINE's captions name the month, because it shows live data and keeps
changing. Blockwright images render actual
delivered schematics in a portfolio studio with presentation lighting. They
are not Minecraft gameplay screenshots. No adoption or impact metrics are
invented; private repositories do not have broken public source links.

The Python tools in `scripts/` prepare Blockwright schematics and responsive
captures using the sibling checkout's environment; `three` is a dev dependency for their
studio page only. Capture intermediates and
provenance stay in ignored `.preview/`; only selected WebPs are published.
Keep font license files with their assets. Recheck the privacy notice before
introducing third-party services or changing the hosting setup.
