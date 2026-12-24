import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import { gzipSync } from "node:zlib";

// Transfer-size budgets catch accidental eager dependencies and CSS accumulation.
const assets = await readdir("dist/assets");
for (const [label, pattern, limit] of [
  ["client JavaScript", /^index-.*\.js$/, 120 * 1024],
  // The drawing code the pages share with the scene. It loads with them.
  ["shared", /^shared-.*\.js$/, 6 * 1024],
  ["styles", /^index-.*\.css$/, 9.5 * 1024],
  // The homepage scene and the cats load after first paint.
  ["scene", /^scene-.*\.js$/, 12 * 1024],
  ["cats", /^household-.*\.js$/, 114 * 1024],
  // Starlings, fish and the pond, drawn with the cats' pencil, after the scene.
  ["flock", /^flock-.*\.js$/, 16 * 1024],
  // The pencil, the canvas for whatever moves, and the helpers they share.
  ["pencil", /^pencil-.*\.js$/, 4 * 1024],
  // Christmas on every page, and what the cats wear. Both only load in season.
  ["winter", /^winter-.*\.js$/, 13 * 1024],
  ["festive", /^festive-.*\.js$/, 4 * 1024],
]) {
  const files = assets.filter((name) => pattern.test(name));
  assert.equal(files.length, 1, `Expected one ${label} bundle`);
  const content = await readFile(`dist/assets/${files[0]}`);
  const bytes = gzipSync(content).length;
  assert.ok(bytes <= limit, `${label}: ${bytes} gzip bytes exceed ${limit}`);
  console.log(`PASS ${label}: ${(bytes / 1024).toFixed(1)} KiB gzip / ${limit / 1024} KiB budget`);
}
