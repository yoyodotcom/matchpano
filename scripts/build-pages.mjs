import { copyFileSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const output = join(root, "_site");

const files = [
  ["index.html", "index.html"],
  ["styles.css", "styles.css"],
  ["app.js", "app.js"],
  [join("data", "galleries-data.js"), join("data", "galleries-data.js")],
];

rmSync(output, { recursive: true, force: true });
mkdirSync(join(output, "data"), { recursive: true });

for (const [source, destination] of files) {
  copyFileSync(join(root, source), join(output, destination));
}

writeFileSync(join(output, ".nojekyll"), "");
