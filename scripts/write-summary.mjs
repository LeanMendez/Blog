import { readdir, readFile, writeFile, access } from "node:fs/promises";
import path from "node:path";

const root = process.cwd();
const evidence = path.join(root, "evidence");

async function exists(file) {
  try {
    await access(file);
    return true;
  } catch {
    return false;
  }
}

async function readJson(file) {
  if (!(await exists(file))) return null;
  return JSON.parse(await readFile(file, "utf8"));
}

async function readText(file) {
  if (!(await exists(file))) return "";
  return readFile(file, "utf8");
}

const shots = await readJson(path.join(evidence, "shots.json"));
const scores = await readJson(path.join(evidence, "lighthouse-scores.json"));
const lychee = await readText(path.join(evidence, "lychee.txt"));
const impeccable = await readText(path.join(evidence, "impeccable.txt"));
const gates = (await readJson(path.join(evidence, "gates.json"))) ?? {};

let shotFiles = [];
try {
  shotFiles = (await readdir(path.join(evidence, "shots"))).filter((file) => file.endsWith(".png"));
} catch {
  shotFiles = [];
}

const scoreLines = [];
if (scores) {
  for (const [file, value] of Object.entries(scores)) {
    scoreLines.push(
      `- ${file}: performance ${fmt(value.performance)}, accessibility ${fmt(value.accessibility)}, best-practices ${fmt(value.bestPractices)}, SEO ${fmt(value.seo)}`,
    );
  }
}

function fmt(score) {
  if (score == null) return "n/d";
  return String(Math.round(score * 100));
}

const linkCount = lychee.match(/(\d+)\s+Total/i)?.[1] ?? lychee.match(/Total:\s+(\d+)/i)?.[1] ?? "n/d";
const broken = lychee.match(/(\d+)\s+Errors/i)?.[1] ?? lychee.match(/Errors:\s+(\d+)/i)?.[1] ?? "n/d";

const fontOk =
  shots?.fonts?.every(
    (entry) =>
      entry.instrument &&
      entry.newsreader &&
      entry.instrumentLoaded &&
      entry.newsreaderLoaded &&
      /Instrument Serif/i.test(entry.display) &&
      /Newsreader/i.test(entry.text),
  ) ?? false;

const contrastFailures = shots?.contrast?.failures ?? [];
const contrastOk = Boolean(shots?.contrast?.checked) && contrastFailures.length === 0;

const lines = [
  "# Resumen de verificación",
  "",
  "## Gates",
  "",
  `- install: ${gates.install ?? "sin dato"}`,
  `- astro check: ${gates.check ?? "sin dato"}`,
  `- build: ${gates.build ?? "sin dato"}`,
  `- verify:shots: ${gates.shots ?? "sin dato"}`,
  `- verify:links: ${gates.links ?? "sin dato"}`,
  `- verify:lh: ${gates.lh ?? "sin dato"}`,
  `- verify:slop: ${gates.slop ?? "sin dato"}`,
  "",
  "## Lighthouse móvil",
  "",
  ...(scoreLines.length > 0 ? scoreLines : ["- sin puntajes"]),
  "",
  "## Links",
  "",
  `- Links chequeados: ${linkCount}`,
  `- Rotos: ${broken}`,
  "",
  "## Impeccable",
  "",
  impeccable.trim() ? "```\n" + impeccable.trim() + "\n```" : "- sin reporte",
  "",
  "## Fuentes",
  "",
  fontOk
    ? "- Instrument Serif y Newsreader cargaron. El titular usa Instrument Serif y el texto usa Newsreader."
    : "- No se pudo confirmar la carga de Instrument Serif y Newsreader.",
  "",
  "## Contraste",
  "",
  contrastOk
    ? "- Texto <24px ≥4,5:1 en default, hover, focus y aria-pressed, en escritorio y móvil."
    : contrastFailures.length > 0
      ? `- Fallos de contraste: ${contrastFailures.length}`
      : "- No se pudo confirmar el chequeo de contraste.",
  "",
  "## Capturas",
  "",
  ...(shotFiles.length > 0 ? shotFiles.map((file) => `- evidence/shots/${file}`) : ["- sin capturas"]),
  "",
];

await writeFile(path.join(evidence, "SUMMARY.md"), lines.join("\n"));
console.log(lines.join("\n"));
