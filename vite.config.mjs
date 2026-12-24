import { appendFile, mkdir, writeFile } from "node:fs/promises";
import { defineConfig } from "vite";

/** Notes from the animation board, with their pictures, go to .preview/review. Dev server only. */
const review = () => ({
  name: "review-notes",
  apply: "serve",
  configureServer(server) {
    server.middlewares.use("/__review", (req, res) => {
      const own = `http://${req.headers.host}`;
      if (
        req.method !== "POST" ||
        req.headers.origin !== own ||
        req.headers["content-type"] !== "application/json"
      ) {
        res.statusCode = 403;
        return res.end();
      }
      const parts = [];
      let size = 0;
      req.on("data", (part) => {
        size += part.length;
        if (size > 2e7) req.destroy();
        else parts.push(part);
      });
      req.on("end", async () => {
        try {
          const { sheet, ...note } = JSON.parse(Buffer.concat(parts).toString("utf8")),
            id = new Date().toISOString().replace(/[:.]/g, "-"),
            dir = new URL("./.preview/review/", import.meta.url);
          await mkdir(dir, { recursive: true });
          if (sheet)
            await writeFile(
              new URL(`${id}.jpg`, dir),
              Buffer.from(sheet.split(",")[1] ?? "", "base64"),
            );
          await appendFile(new URL("notes.jsonl", dir), `${JSON.stringify({ id, ...note })}\n`);
          res.statusCode = 204;
        } catch {
          res.statusCode = 400;
        }
        res.end();
      });
    });
  },
});

/** /dev without the slash is the list of dev tools too, not a page of the site that does not exist. */
const tools = () => ({
  name: "dev-tools",
  apply: "serve",
  configureServer(server) {
    server.middlewares.use((req, res, next) => {
      if (req.url !== "/dev") return next();
      res.writeHead(302, { location: "/dev/" }).end();
    });
  },
});

/**
 * What more than one bundle needs, under names of its own, so that moving a file never renames a bundle:
 * scripts/performance-check.mjs looks for them. The rest is split where the code says `import()`.
 */
const shared = [
  // the pages and the scene: this one is there from the start
  ["shared", /\/src\/(cats\/mount|drawing\/(alphabet|colours|paper|sketch)|lib\/(random|season))\.ts$|vite\/preload-helper/],
  // the scene, the birds and the cats, after first paint
  ["pencil", /\/src\/(drawing\/pencil|hill\/wildlife\/canvas|lib\/(device|drag|maths|pace|slopes|view))\.ts$/],
];

export default defineConfig({
  plugins: [review(), tools()],
  build: {
    rollupOptions: {
      output: { manualChunks: (id) => shared.find(([, files]) => files.test(id))?.[0] },
      // the router marks its files for server components, which this site does not have
      onwarn: (warning, warn) => warning.code === "MODULE_LEVEL_DIRECTIVE" || warn(warning),
    },
  },
  server: { watch: { ignored: ["**/public/demos/**", "**/.preview/**"] } },
});
