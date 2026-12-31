import { spawnSync } from "node:child_process";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

const root = process.cwd();
await mkdir(path.join(root, "evidence"), { recursive: true });

// Hallazgos exigidos por DESIGN.md. Cualquier otro hallazgo hace fallar el gate.
const justified = [
  {
    antipattern: "overused-font",
    match: /instrument serif/i,
    reason: "DESIGN.md fija Instrument Serif como fuente display.",
  },
  {
    antipattern: "cream-palette",
    match: /244,\s*241,\s*234/,
    reason: "DESIGN.md fija --paper: #F4F1EA.",
  },
  {
    antipattern: "italic-serif-display",
    match: /instrument serif/i,
    reason:
      "DESIGN.md incluye la itálica de Instrument Serif y la portada usa esa itálica solo en «procesos».",
  },
];

function runDetect(args) {
  // Mismo detector que `npx impeccable detect`. El binario local evita el warning de npx.
  return spawnSync("pnpm", ["exec", "impeccable", "detect", ...args], {
    encoding: "utf8",
    cwd: root,
    env: process.env,
  });
}

const human = runDetect(["dist/"]);
const jsonRun = runDetect(["--json", "dist/"]);

const humanOutput = `${human.stdout ?? ""}${human.stderr ?? ""}`;
let findings = [];
try {
  findings = JSON.parse(jsonRun.stdout || "[]");
} catch {
  findings = [];
}

const classified = findings.map((finding) => {
  const haystack = `${finding.snippet ?? ""} ${finding.description ?? ""}`;
  const rule = justified.find(
    (item) => item.antipattern === finding.antipattern && item.match.test(haystack),
  );
  return {
    ...finding,
    justified: Boolean(rule),
    reason: rule?.reason ?? null,
  };
});

const unjustified = classified.filter((finding) => !finding.justified);
const scanFailed =
  Boolean(human.error) ||
  Boolean(jsonRun.error) ||
  human.status === 1 ||
  jsonRun.status === 1 ||
  (jsonRun.status !== 0 && jsonRun.status !== 2) ||
  !Array.isArray(findings);

const report = [
  humanOutput.trim(),
  "",
  "## Clasificación",
  "",
  ...classified.map((finding) => {
    const tag = finding.justified ? "justificado" : "nuevo";
    return `- [${tag}] ${finding.antipattern}: ${finding.snippet ?? ""} (${finding.file})${finding.reason ? ` — ${finding.reason}` : ""}`;
  }),
  "",
  `Hallazgos: ${classified.length}. Justificados: ${classified.length - unjustified.length}. Nuevos: ${unjustified.length}.`,
  "",
].join("\n");

await writeFile(path.join(root, "evidence", "impeccable.txt"), report);
await writeFile(
  path.join(root, "evidence", "impeccable.json"),
  JSON.stringify({ findings: classified, unjustified: unjustified.length }, null, 2) + "\n",
);

process.stdout.write(report);

if (human.error || jsonRun.error) {
  console.error(human.error?.message || jsonRun.error?.message);
  process.exit(1);
}

if (scanFailed) {
  console.error("Impeccable no pudo completar el scan.");
  process.exit(1);
}

if (unjustified.length > 0) {
  console.error("Impeccable encontró hallazgos nuevos.");
  process.exit(2);
}

process.exit(0);
