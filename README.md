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

## Where everything lives

```
src/
  portfolio.ts   every word, project, picture and link on the site
  main.tsx       starts the app on the prerendered page
  styles.css     what every page shares, and print
  app/           router, document head, structured data, smooth scrolling
  pages/         Home, Case, Legal and their parts; paper.css is the paper that home.css and case.css lie on
  hill/          the landscape: scene.ts puts it together, one file for each thing in it
    wildlife/    starlings and fish, a bundle of their own
    winter/      Christmas, another one, only in season
  cats/          the two cats and Fishy
  drawing/       the pencil, letters, paper, colours and logos that pages, hill and cats draw with
  lib/           numbers, dice, the window, dragging and the clock; knows nothing about the site
dev/             tools for the dev server, never in the build
scripts/         prerendering, checks and budgets, and how the Blockwright pictures were made
```

Imports go one way: `lib`, `drawing`, then `hill` and `cats`, then `pages`, then `app`. The hill gets its
cats through `cats/mount.ts`, like every page.

### Pages

- Copy and project images: `src/portfolio.ts`. Each screenshot can carry `marks`: pencil loops
  or lines placed in percent of the picture, with an optional note. `Marked.tsx` draws
  them; on wide homepages the notes sit in the margins with arrows, elsewhere they are a numbered
  list under the picture. Notes describe only what the screenshot shows or the case study says.
  A phone cannot show a whole desktop screen: there a picture shows the part in `phone`, and on a
  case study each note brings its own part along. `Zoom.tsx` opens the picture, on a phone
  close up at the mark.
- Case studies have a previous/next switcher in the bar, the same at the end with an index of
  all projects, and the left and right arrow keys turn the pages in the first window and at the end.
- Search titles and descriptions: `words` and each project's `seo` fields in
  `src/portfolio.ts`. `src/app/head.ts` turns them into each page's head, which prerendering
  writes and client navigation keeps up to date; `src/app/schema.ts` adds schema.org structured
  data (who made the site, what each project is, a breadcrumb) to the prerendered pages only.
  Drawn headings carry their words as hidden text, so search engines read real headings. Keep
  the fallback head in `index.html` aligned with the homepage.
- Logos in each case study's "Built with" list: `src/drawing/toolLogos.ts`, one-colour paths from
  Simple Icons (CC0), Java from svgl. `brand` in `sketch.ts` draws them in pencil. A tool without a logo
  there stays a word.
- Operator details and privacy notice: `src/pages/Legal.tsx`.
- Favicon and touch icon are plain files in `public/`. Each page has a share picture in
  `public/og/`: the homepage's is the top of the real page, a case study's is drawn by
  `/dev/og.html?p=<project>` on the dev server. `dev/og.tsx` says how to capture them.

### Landscape

- `scene.ts` puts the homepage's drawing together and lays it out again when the page changes: the
  hill with its sky and tree (`land.ts`, `sky.ts`, `tree.ts`), the field at the end (`field.ts`), the
  line that leads down to it (`roots.ts`) and the star on its rope (`star.ts`).
- Before it has drawn the two hills, `home.css` shows plain ones in the same places, so that the name
  can be read from the first moment and without JavaScript. Change the shape of a hill in both.
- `wildlife/` has the starlings over the first hill (`starlings.ts`, and `roost.ts` for what they do in
  the tree) and the fish in the second (`pond.ts`, in the water and round the jetty of `water.ts`).
  `boids.ts` says where each of them would like to go, by its nearest neighbours; a starling has to
  bank and a fish has to kick and bend to get there. `birds.ts` and `fish.ts` draw them afresh for every
  frame, on the canvas and the clock they share (`canvas.ts`). `neighbours.ts` is where cats, birds and
  fish notice each other.

### Christmas

From 1 December to 6 January, by the visitor's own clock, the whole site is under snow. It goes up and
comes down by itself. `/?christmas` shows it on any other day and `/?christmas=off` shows the page without it.

- `lib/season.ts` says whether it is Christmas. Everything else is in two bundles that load only in season,
  `winter` and `festive`, so the rest of the year the site stays as light as it was.
- `hill/winter/` is the first one, and `winter.ts` lists what is in it. `snow.ts` is what all of it is drawn
  with. `hills.ts` and `visitors.ts` put snow, lights, presents, a snowman and two snow cats on the hills,
  `lamps.ts` hangs lights on the line that leads down the page, `frost.ts` lays snow on every drawn letter,
  picture and button, with icicles under the pictures, and `ice.ts` freezes the pond.
- `snowfall.ts` lets it snow, thickly over the hills and thinly behind the words. `sleigh.ts` is a sleigh that
  five of the starlings pull across the sky after about ten seconds, and then about once a minute.
- `sheet.ts` is Christmas on the pages without a hill: lights along the top and a snowy hill with a tree
  over the footer. Only case studies have falling snow too.
- `cats/rig/festive.ts` is what they wear when they are not at work: Marla is Father Christmas, Manuka is
  Rudolf and Fishy is the elf. Hat, antlers and nose stay on at work.
- On the ice (`data-slick`) nobody falls in: the cats slide, and a paw only knocks on it.
- With reduced motion the snow hangs in the air, the lights stay on and the sleigh stays at home.

### Cats

`household.ts` is both of them on a page: it reads the `data-` attributes they go by (listed at its top),
and calls everything else once a frame. `resident.ts` is what one cat knows about herself.

- `mind.ts` decides what she does next, by her character and where she is.
- `acts/` is what she can do on the spot. `facts.ts` says everything that is true of an act, and
  `perform.ts` leads to the function that moves her while she does it. A new act is a pose in
  `rig/poses.ts`, a line in `facts.ts`, a function, and a reason in `mind.ts`.
- `moves/` gets her about and turns poses into movement: `live.ts` is one moment of her life, `animate.ts`
  the steps from the pose she is in to the one she wants, `draw.ts` puts her on the page.
- `play/` has the games, one file each with its own state, and `effects/` has what is drawn beside her:
  dust, dreams, impact frames, the fly.
- `page/` measures the page for them: ledges, letters, and places worth going to.
- `rig/` is how she looks and knows nothing about pages. A pose bends a skeleton (`bones.ts`), which
  carries the flesh (`flesh.ts`, `skull.ts`, `tail.ts`) and the clothes (`outfit.ts`). Each cat's coat is
  painted once in pencil strokes, after photos of the real one (`coat.ts`, `markings.ts`), and WebGL 2
  puts it on her with a drawn outline (`stage.ts`), so what is behind is hidden whichever way she turns.
  Eyes, nose and mouth are pencil on top (`head.ts`). A browser without WebGL 2 gets the page without cats.

The numbers in poses, acts and springs were tuned by eye, over many rounds. They are the design.

`/dev` on the dev server lists the tools. The animation wall (`/dev/wall.html`) plays
nearly every cat animation at once. Click the one that looks off and type what is wrong; the
note lands in `.preview/review/` with the last four seconds as a picture. `/dev/board.html` does
the same on the real page, for games that need its headings and pictures, and `/dev/sheet.html`
shows single poses from every side.

## How it stays fast

Public images use WebP with responsive derivatives and reserved proportions.
Project pictures load lazily.

The landscape and the cats load after the page is readable and are drawn in the
browser. Sections outside the window are not painted. Everything that moves runs on
`src/lib/pace.ts`, which only asks the browser for the frames it needs: a resting cat looks up
about 30 times a second, one that leaps up to 120. The starlings and the fish only move while
they are on screen. On phones both draw at most 30 frames a second; elsewhere the fish draw about 60
and the starlings at most 100. In the tree the starlings drop to about 40 while one of them
stirs and to 8 while they sit still. Neither spends more than an eighth of the time drawing,
so a slow device draws them less often. Reduced motion keeps everything still: the cats lie down,
the starlings sit in the tree and the fish hold where they are. Wheel easing uses Lenis and stops
its frame loop at rest; touch and keyboard scrolling stay native.

Only content-hashed `/assets/` files have immutable year-long browser caching.
HTML and mutable screenshot filenames use Cloudflare Pages' default
revalidation. Font files have a one-day cache. `scripts/performance-check.mjs`
guards compressed client JavaScript, CSS, the deferred scene, cat and flock bundles, what
they share (`shared` and `pencil`), and the two for Christmas (`winter` and `festive`). It finds them by name; `vite.config.mjs` gives the shared ones theirs.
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
