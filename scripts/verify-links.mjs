import { spawnSync } from "node:child_process";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

const root = process.cwd();
const dist = path.join(root, "dist");

await mkdir(path.join(root, "evidence"), { recursive: true });

// El skill pide `--root-dir dist`. lychee resuelve mejor una ruta absoluta.
const result = spawnSync(
  "lychee",
  ["--offline", "--root-dir", dist, dist],
  { encoding: "utf8" },
);

const output = `${result.stdout ?? ""}${result.stderr ?? ""}`;
await writeFile(path.join(root, "evidence", "lychee.txt"), output);

if (result.error) {
  console.error(`No se pudo ejecutar lychee: ${result.error.message}`);
  process.exit(1);
}

process.stdout.write(output);
process.exit(result.status ?? 1);
