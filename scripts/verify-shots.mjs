import { spawn } from "node:child_process";
import { mkdir, writeFile, access } from "node:fs/promises";
import path from "node:path";
import { chromium } from "playwright";

const root = process.cwd();
const dist = path.join(root, "dist");
const shotsDir = path.join(root, "evidence", "shots");
const port = 4321;
const base = `http://127.0.0.1:${port}`;

const viewports = [
  { name: "desktop", width: 1440, height: 900 },
  { name: "mobile", width: 390, height: 844 },
];

function routeToSlug(route) {
  if (route === "/") return "index";
  return route.replace(/^\//, "").replace(/\/$/, "").replaceAll("/", "-");
}

async function exists(file) {
  try {
    await access(file);
    return true;
  } catch {
    return false;
  }
}

async function discoverRoutes() {
  const routes = [];
  if (await exists(path.join(dist, "index.html"))) routes.push("/");

  const blogDir = path.join(dist, "blog");
  if (await exists(blogDir)) {
    const { readdir, readFile } = await import("node:fs/promises");
    if (await exists(path.join(blogDir, "index.html"))) {
      routes.push("/blog");
    }

    const entries = await readdir(blogDir, { withFileTypes: true });
    const posts = [];
    for (const entry of entries) {
      if (!entry.isDirectory()) continue;
      const htmlPath = path.join(blogDir, entry.name, "index.html");
      if (!(await exists(htmlPath))) continue;
      const html = await readFile(htmlPath, "utf8");
      const date = html.match(/datetime="([^"]+)"/)?.[1] ?? "";
      posts.push({ slug: entry.name, date });
    }
    posts.sort((a, b) => b.date.localeCompare(a.date));

    if (await exists(path.join(blogDir, "index.html"))) {
      const listing = await (await fetch(`${base}/blog`)).text();
      const match = listing.match(/href="(\/blog\/[^"]+)"/);
      if (match) routes.push(match[1].replace(/\/$/, ""));
      else if (posts[0]) routes.push(`/blog/${posts[0].slug}`);
    } else if (posts[0]) {
      // T2 genera rutas mínimas de post para que RSS y sitemap tengan URL válida.
      routes.push(`/blog/${posts[0].slug}`);
    }
  }

  if (await exists(path.join(dist, "404.html"))) routes.push("/404");
  return routes;
}

function waitForServer(url, timeoutMs = 30000) {
  const start = Date.now();
  return new Promise((resolve, reject) => {
    const tick = async () => {
      try {
        const res = await fetch(url);
        if (res.ok || res.status === 404) {
          resolve();
          return;
        }
      } catch {
        // retry
      }
      if (Date.now() - start > timeoutMs) {
        reject(new Error(`Preview server did not start at ${url}`));
        return;
      }
      setTimeout(tick, 200);
    };
    tick();
  });
}

async function assertFonts(page, route) {
  await page.evaluate(() => document.fonts.ready);
  const report = await page.evaluate(() => {
    const families = [...document.fonts].map((font) => ({
      family: font.family.replaceAll('"', ""),
      status: font.status,
      weight: font.weight,
      style: font.style,
    }));
    const display = getComputedStyle(document.querySelector("h1") ?? document.body).fontFamily;
    const text = getComputedStyle(document.body).fontFamily;
    const instrument = document.fonts.check('16px "Instrument Serif"');
    const newsreader =
      document.fonts.check('16px "Newsreader Variable"') ||
      document.fonts.check('16px "Newsreader"');
    const newsreaderLoaded = families.some(
      (font) => /Newsreader/i.test(font.family) && font.status === "loaded" && font.style === "normal",
    );
    const instrumentLoaded = families.some(
      (font) => /Instrument Serif/i.test(font.family) && font.status === "loaded" && font.style === "normal",
    );
    return { families, display, text, instrument, newsreader, newsreaderLoaded, instrumentLoaded };
  });

  const problems = [];
  if (!report.instrument || !report.instrumentLoaded) problems.push("Instrument Serif no cargó");
  if (!report.newsreader || !report.newsreaderLoaded) problems.push("Newsreader no cargó");
  if (!/Instrument Serif/i.test(report.display)) {
    problems.push(`El titular usa ${report.display}, no Instrument Serif`);
  }
  if (!/Newsreader/i.test(report.text)) {
    problems.push(`El texto usa ${report.text}, no Newsreader`);
  }
  if (/Georgia/i.test(report.display) && !/Instrument Serif/i.test(report.display)) {
    problems.push("El titular cayó al fallback Georgia");
  }

  return { report, problems, route };
}

const preview = spawn(
  "pnpm",
  ["exec", "astro", "preview", "--host", "127.0.0.1", "--port", String(port)],
  { stdio: ["ignore", "pipe", "pipe"], cwd: root },
);

let previewLog = "";
preview.stdout.on("data", (chunk) => {
  previewLog += chunk.toString();
});
preview.stderr.on("data", (chunk) => {
  previewLog += chunk.toString();
});

const shutdown = () => {
  if (!preview.killed) preview.kill("SIGTERM");
};

try {
  await mkdir(shotsDir, { recursive: true });
  await waitForServer(`${base}/`);
  const routes = await discoverRoutes();
  if (!routes.includes("/")) {
    throw new Error("dist/ no tiene la página /");
  }

  const browser = await chromium.launch();
  const shots = [];
  const fontReports = [];
  const failures = [];

  for (const route of routes) {
    for (const viewport of viewports) {
      const page = await browser.newPage({
        viewport: { width: viewport.width, height: viewport.height },
      });
      const response = await page.goto(`${base}${route === "/404" ? "/esta-ruta-no-existe" : route}`, {
        waitUntil: "networkidle",
      });
      if (route === "/404") {
        if (!response || response.status() !== 404) {
          failures.push(`/404 no devolvió estado 404`);
        }
      } else if (!response || !response.ok()) {
        failures.push(`${route} respondió ${response?.status() ?? "sin respuesta"}`);
      }

      const overflow = await page.evaluate(() => {
        const doc = document.documentElement;
        return doc.scrollWidth > doc.clientWidth + 1;
      });
      if (overflow) failures.push(`${route} tiene overflow horizontal en ${viewport.name}`);

      const fontCheck = await assertFonts(page, route);
      fontReports.push({ route, viewport: viewport.name, ...fontCheck.report });
      failures.push(...fontCheck.problems.map((problem) => `${route} ${viewport.name}: ${problem}`));

      const file = `${routeToSlug(route)}-${viewport.name}.png`;
      await page.screenshot({
        path: path.join(shotsDir, file),
        fullPage: true,
      });
      shots.push(`evidence/shots/${file}`);
      await page.close();
    }
  }

  await browser.close();

  const payload = {
    routes,
    shots,
    fonts: fontReports,
    failures,
  };
  await writeFile(
    path.join(root, "evidence", "shots.json"),
    JSON.stringify(payload, null, 2) + "\n",
  );

  if (failures.length > 0) {
    console.error(failures.join("\n"));
    process.exitCode = 1;
  } else {
    console.log(`Capturas: ${shots.join(", ")}`);
    console.log("Instrument Serif y Newsreader cargadas.");
  }
} catch (error) {
  console.error(error);
  if (previewLog) console.error(previewLog);
  process.exitCode = 1;
} finally {
  shutdown();
}
