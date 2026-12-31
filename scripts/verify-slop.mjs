import { spawnSync } from "node:child_process";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

const root = process.cwd();
const baselinePath = path.join(root, "scripts", "slop-baseline.json");
await mkdir(path.join(root, "evidence"), { recursive: true });

function runDetect(args) {
  // Mismo detector que `npx impeccable detect`. El binario local evita el warning de npx.
  return spawnSync("pnpm", ["exec", "impeccable", "detect", ...args], {
    encoding: "utf8",
    cwd: root,
    env: process.env,
  });
}

function normalizePage(file) {
  const unix = String(file ?? "").replaceAll("\\", "/");
  const marker = "/dist/";
  const index = unix.lastIndexOf(marker);
  let relative = index >= 0 ? unix.slice(index + marker.length) : unix.replace(/^\.\//, "");
  relative = relative.replace(/^dist\//, "");
  // El hash de Astro cambia si cambia el CSS; la página se compara sin ese hash.
  relative = relative.replace(/\/_astro\/([^/]+)\.[A-Za-z0-9_-]+\.(css|js|mjs)$/, "/_astro/$1.$2");
  relative = relative.replace(/^_astro\/([^/]+)\.[A-Za-z0-9_-]+\.(css|js|mjs)$/, "_astro/$1.$2");
  return relative;
}

function findingKey(rule, page, content) {
  return `${rule}\n${page}\n${content}`;
}

function fail(message, code = 1) {
  console.error(message);
  process.exit(code);
}

let baseline;
try {
  baseline = JSON.parse(await readFile(baselinePath, "utf8"));
} catch (error) {
  fail(`No se pudo leer la línea base ${baselinePath}: ${error.message}`);
}

if (!baseline || !Array.isArray(baseline.findings)) {
  fail("La línea base de Impeccable es inválida: falta findings[].");
}

const baselineIndex = new Map();
for (const entry of baseline.findings) {
  if (!entry?.rule || !entry?.page || entry.content == null || !entry.reason) {
    fail("Cada hallazgo de la línea base necesita rule, page, content y reason.");
  }
  baselineIndex.set(findingKey(entry.rule, entry.page, entry.content), entry);
}

const human = runDetect(["dist/"]);
const jsonRun = runDetect(["--json", "dist/"]);

if (human.error || jsonRun.error) {
  fail(human.error?.message || jsonRun.error?.message);
}

const jsonStdout = jsonRun.stdout ?? "";
if (!jsonStdout.trim()) {
  fail("La salida JSON de Impeccable está vacía.");
}

let findings;
try {
  findings = JSON.parse(jsonStdout);
} catch {
  fail("La salida JSON de Impeccable es inválida.");
}

if (!Array.isArray(findings)) {
  fail("La salida JSON de Impeccable no es una lista de hallazgos.");
}

const operationalFailure =
  human.status === 1 ||
  jsonRun.status === 1 ||
  (jsonRun.status !== 0 && jsonRun.status !== 2) ||
  (human.status !== 0 && human.status !== 2);

if (operationalFailure) {
  const details = `${human.stderr ?? ""}${jsonRun.stderr ?? ""}`.trim();
  fail(`Impeccable no pudo completar el scan.${details ? `\n${details}` : ""}`);
}

const classified = findings.map((finding) => {
  const page = normalizePage(finding.file);
  const content = finding.snippet ?? "";
  const match = baselineIndex.get(findingKey(finding.antipattern, page, content));
  return {
    ...finding,
    page,
    justified: Boolean(match),
    reason: match?.reason ?? null,
  };
});

const unjustified = classified.filter((finding) => !finding.justified);
const humanOutput = `${human.stdout ?? ""}${human.stderr ?? ""}`;

const report = [
  humanOutput.trim(),
  "",
  "## Clasificación",
  "",
  ...classified.map((finding) => {
    const tag = finding.justified ? "justificado" : "nuevo";
    return `- [${tag}] ${finding.antipattern}: ${finding.snippet ?? ""} (${finding.page})${finding.reason ? ` — ${finding.reason}` : ""}`;
  }),
  "",
  `Hallazgos: ${classified.length}. Justificados: ${classified.length - unjustified.length}. Nuevos: ${unjustified.length}.`,
  "La línea base no se reescribe sola: scripts/slop-baseline.json.",
  "",
].join("\n");

await writeFile(path.join(root, "evidence", "impeccable.txt"), report);
await writeFile(
  path.join(root, "evidence", "impeccable.json"),
  JSON.stringify({ findings: classified, unjustified: unjustified.length }, null, 2) + "\n",
);

process.stdout.write(report);

if (unjustified.length > 0) {
  console.error("Impeccable encontró hallazgos nuevos.");
  process.exit(2);
}

process.exit(0);
