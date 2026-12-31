import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdir, readdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";

const root = process.cwd();
const lighthouseDir = path.join(root, "evidence", "lighthouse");
await rm(lighthouseDir, { recursive: true, force: true });
await mkdir(lighthouseDir, { recursive: true });

const chrome =
  process.env.CHROME_PATH ||
  ["/usr/local/bin/google-chrome", "/usr/bin/google-chrome", "/usr/bin/chromium", "/usr/bin/chromium-browser"].find(
    (candidate) => existsSync(candidate),
  );

const env = { ...process.env };
if (chrome) env.CHROME_PATH = chrome;

const result = spawnSync("pnpm", ["exec", "lhci", "autorun"], {
  encoding: "utf8",
  env,
  cwd: root,
});

const output = `${result.stdout ?? ""}${result.stderr ?? ""}`;
await writeFile(path.join(root, "evidence", "lighthouse.txt"), output);
process.stdout.write(output);

const scores = {};
try {
  const dir = path.join(root, "evidence", "lighthouse");
  const files = (await readdir(dir)).filter((file) => file.endsWith(".json") && file !== "manifest.json");
  for (const file of files) {
    const json = JSON.parse(await readFile(path.join(dir, file), "utf8"));
    if (!json.categories) continue;
    scores[file] = {
      performance: json.categories.performance?.score ?? null,
      accessibility: json.categories.accessibility?.score ?? null,
      bestPractices: json.categories["best-practices"]?.score ?? null,
      seo: json.categories.seo?.score ?? null,
    };
  }
} catch {
  // scores stay empty if reports were not written
}

await writeFile(
  path.join(root, "evidence", "lighthouse-scores.json"),
  JSON.stringify(scores, null, 2) + "\n",
);

if (result.error) {
  console.error(`No se pudo ejecutar lhci: ${result.error.message}`);
  process.exit(1);
}

process.exit(result.status ?? 1);
