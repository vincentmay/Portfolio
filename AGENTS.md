# vincentmay.com

Vincent May's portfolio: a prerendered React and TypeScript site (Vite, TanStack Router) with a
hand-drawn hill, two cats drawn in the browser, and case studies under `/work/<project>`.
Cloudflare Pages publishes `main` to `https://vincentmay.com`. The [README](README.md) has the
commands, where everything lives, and where the screenshots come from.

## Ways to cause damage

These are hard rules: break one only with the user's explicit word.

1. **Publishing.** Every commit on `main` goes live on vincentmay.com. Merge or push to `main`
   only when asked; a merged PR is a release.
2. **Personal and legal details.** The operator details and privacy notice in
   `src/pages/Legal.tsx` are legally required and personal. Change them only when asked, never
   invent them, and keep `pnpm run check:release` passing.
3. **Privacy.** The site has no analytics, trackers, third-party embeds, fonts or images from other
   hosts. Adding one also changes the privacy notice: ask first.
4. **Honest work.** Screenshots come from the running products or delivered files, and captions say
   when data is sample data. Never invent users, adoption or impact figures, and never link a
   private repository.
5. **Stopping the wrong process.** Stop dev servers only by PIDs you checked (command line, start
   time, working folder), never by a name or command-line filter: other worktrees and the agent
   session itself match those too.

## How to work

From here on this file holds good defaults, not hard rules. If one fights the task, say so and ask
before breaking it.

- Build the smallest thing that makes the right behaviour unsurprising. Fight scope creep; don't
  keep complexity just because it exists.
- The user judges the site in a browser, not test counts.
- If a request is ambiguous and the work is expensive to undo, ask one question first.
- Ask before adding a dependency. Size budgets in `scripts/performance-check.mjs` are deliberate.

## Hit every surface

Before calling a change done, say which of these applied:

- **Pages.** Home (`/`), the four case studies (`/work/lemma`, `kiming`, `povline`,
  `blockwright`), `/legal-notice`, `/privacy` and the 404 page.
- **Without JavaScript.** Words, links and pictures are in the prerendered HTML; the landscape and
  cats load after it.
- **Motion.** Reduced motion keeps everything still; the cats and Lenis rest when nothing moves.
- **Sizes.** Phone (390 px) and desktop (1400 px); keyboard and touch scrolling stay native.
- **Search.** Titles and descriptions in `src/portfolio.ts`, the head and structured data in
  `src/app/head.ts` and `schema.ts`, the fallback head in `index.html`, and the share pictures in
  `public/og/` when a project's name, kind or first picture changes.
- **Docs.** Does the change make the README wrong?

## Commands

| Purpose          | Command                                                                       |
| ---------------- | ----------------------------------------------------------------------------- |
| Set up           | `pnpm install --frozen-lockfile` (Node from `.node-version`)                  |
| Dev server       | `pnpm dev`; `/dev` lists the dev tools, such as the animation wall            |
| What CI runs     | `pnpm run check` (types, build, prerender, smoke, budgets) and `pnpm run check:release` |
| Production build | `pnpm run build`, then `pnpm preview`                                         |

## Verify

- Run `pnpm run check` and `pnpm run check:release` before you push and report the result
  honestly, failures included.
- Look at visual changes in the production build (`pnpm preview`) at both sizes, with and without
  reduced motion when anything moves.
- Proof of a fix is not automatically a permanent test. Add to `scripts/smoke.mjs` only when it
  guards a realistic regression that types and the existing checks would miss. Zero new tests is
  fine; record throwaway proof (a repro, a temporary check, screenshots) in the PR instead.

## Code and docs

- The README says where everything lives. Each thing exists once, in the folder of its subject, and
  imports go one way: `lib`, `drawing`, then `hill` and `cats`, then `pages`, then `app`.
- The numbers behind the cats (poses, acts, springs, odds) were tuned by eye over many rounds. Change
  one only to change how a cat looks or behaves, never to tidy up.
- The site and accessible labels are English. Copy avoids em dashes.
- Public images are WebP with responsive sizes; capture intermediates stay in ignored `.preview/`.
- Rewrite docs when a decision changes; never append a second account of it.
- Don't commit implementation plans, scratch files or PR-only screenshots. Keep temporary material
  outside the worktree.

## Pull requests

- Push and open PRs only when asked. Branch from `origin/main` (`fix/…`, `feat/…`, `docs/…`) and
  open PRs against `main`.
- Titles follow the history: one plain sentence saying what changed, e.g.
  `Switch to pnpm and Node 26`. PRs land as squash merges, and merging publishes the site.
- The body follows `.github/pull_request_template.md`, like T3 Code's, and stays short enough to
  read in two minutes:
  - **Problem**: a sentence or two for the owner, what happened and what should happen. Not a list
    of files.
  - **Change**: how you fixed it, a short paragraph or a few bullets. Choices you made without
    asking go in a short **Decisions:** list at its end, then one **Surfaces:** line saying which of
    "Hit every surface" applied.
  - **Verification**: your proof (commands and results, repro output, captures; `Tests kept: none`
    is normal when no test clears the bar above), what you could not check, and the screenshots.
  - The last line names the model and harness that did the work. No other headings, nothing after
    that line. Detail belongs in the code, docs or commits, not in the PR.
  - `gh pr create --body`/`--body-file` and agent PR tools don't apply the template, so write its
    headings yourself.
- **Visual changes need before/after screenshots**, and a short video (Playwright `recordVideo`)
  when motion, scrolling, the cats or timing matter:
  - Take "before" from the base branch before you change anything, from the production build at the
    same size and scroll position as "after". Every "after" has its "before" (write "new" for a
    page that did not exist). Show the pages the change touches, at 390 and 1400 px when both look
    different.
  - Save the files to a folder outside the repo: your harness's browser screenshot (in T3 Code,
    `preview_snapshot` with `save=true`), or Playwright.
  - Write the body to `<folder>/body.md` with a before/after table that names the local files, in
    Verification:
    `| ![Home, 1400, before](before-home.png) | ![Home, 1400, after](after-home.png) |`
  - Upload with gh, which works from any harness (gh 2.105 or newer):
    `gh pr create --body-file <folder>/body.md --attach <folder>/before-home.png --attach <folder>/after-home.png`,
    or `gh pr edit <n> --body-file … --attach …` later. gh uploads each file and swaps the link into
    the table. A file the body does not name is appended after your last line, so name every file.
    Agent PR tools such as T3 Code's `pull_request_create` can't attach files.
  - Never commit PR-only screenshots.
- One request is one PR. Split only when asked.
- When babysitting, wait on CI and reviews with your harness's PR watcher (`watch_pull_request` in
  T3 Code) rather than polling or sleeping. Verify each bot finding against the source, fix real
  ones, dismiss false positives with a written reason.
