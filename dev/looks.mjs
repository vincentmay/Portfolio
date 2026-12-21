/** Packs dev/looks.html into one HTML file that needs nothing else: node dev/looks.mjs <file> */
import { mkdtemp, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { build } from "vite";

const out = process.argv[2] ?? "looks.html",
  root = new URL("..", import.meta.url),
  dir = await mkdtemp(join(tmpdir(), "looks-"));
await build({
  configFile: false,
  root: new URL("dev", root).pathname.replace(/^\/(\w:)/, "$1"),
  publicDir: false,
  logLevel: "warn",
  define: { "import.meta.env.DEV": "true" },
  build: {
    outDir: dir,
    emptyOutDir: true,
    modulePreload: false,
    lib: {
      entry: new URL("dev/looks.ts", root).pathname.replace(/^\/(\w:)/, "$1"),
      formats: ["iife"],
      name: "Looks",
      fileName: "looks",
    },
    minify: true,
  },
});
const file = (await readdir(dir)).find((f) => f.endsWith(".js")),
  js = (await readFile(join(dir, file), "utf8")).replaceAll("</script", "<\\/script"),
  html = await readFile(new URL("dev/looks.html", root), "utf8");
await writeFile(
  out,
  html.replace("<body>", '<body class="inline">').replace(/<script type="module"[^>]*><\/script>/, () => `<script>${js}</script>`),
);
await rm(dir, { recursive: true });
console.log(`${out}: ${Math.round(js.length / 1024)} KB of script`);
