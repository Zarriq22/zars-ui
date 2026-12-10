import {
  mkdirSync,
  readdirSync,
  readFileSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { join } from "node:path";

const files = [];
const walk = (dir) => {
  for (const f of readdirSync(dir)) {
    const p = join(dir, f);
    if (statSync(p).isDirectory()) walk(p);
    else if (p.endsWith(".css")) files.push(p);
  }
};
walk("src");

// tokens selalu paling awal
files.sort(
  (a, b) => Number(b.includes("tokens")) - Number(a.includes("tokens")),
);

mkdirSync("dist", { recursive: true });
writeFileSync(
  "dist/styles.css",
  files.map((f) => readFileSync(f, "utf8")).join("\n"),
);
console.log(`styles.css: ${files.length} file digabung`);
