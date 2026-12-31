import { spawn } from "node:child_process";
import { mkdir, writeFile, access } from "node:fs/promises";
import net from "node:net";
import path from "node:path";
import { chromium } from "playwright";

const root = process.cwd();
const dist = path.join(root, "dist");
const shotsDir = path.join(root, "evidence", "shots");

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

    // El post más reciente entra siempre. T3 también captura el resto de los
    // posts publicados para revisar el largo y el que tiene imagen.
    for (const post of posts) {
      routes.push(`/blog/${post.slug}`);
    }
  }

  if (await exists(path.join(dist, "404.html"))) routes.push("/404");
  return routes;
}

function getFreePort() {
  return new Promise((resolve, reject) => {
    const server = net.createServer();
    server.unref();
    server.on("error", reject);
    server.listen(0, "127.0.0.1", () => {
      const address = server.address();
      const port = typeof address === "object" && address ? address.port : null;
      server.close((error) => {
        if (error) reject(error);
        else if (!port) reject(new Error("No se pudo obtener un puerto libre"));
        else resolve(port);
      });
    });
  });
}

function waitForServer(url, preview, timeoutMs = 30000) {
  const start = Date.now();
  return new Promise((resolve, reject) => {
    const tick = async () => {
      if (preview.exitCode != null) {
        reject(new Error(`El preview propio terminó antes de responder en ${url}`));
        return;
      }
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

function collectContrastFailures(rootSelector) {
  const MIN_RATIO = 4.5;
  const SMALL_TEXT_PX = 24;

  function parseColor(value) {
    if (!value || value === "transparent") return { r: 0, g: 0, b: 0, a: 0 };
    const comma = value.match(
      /^rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)(?:\s*,\s*([\d.]+))?\s*\)$/i,
    );
    if (comma) {
      return {
        r: Number(comma[1]),
        g: Number(comma[2]),
        b: Number(comma[3]),
        a: comma[4] == null ? 1 : Number(comma[4]),
      };
    }
    const space = value.match(
      /^rgba?\(\s*([\d.]+)\s+([\d.]+)\s+([\d.]+)(?:\s*\/\s*([\d.]+%?))?\s*\)$/i,
    );
    if (space) {
      const alphaRaw = space[4];
      const a =
        alphaRaw == null ? 1 : alphaRaw.endsWith("%") ? Number(alphaRaw.slice(0, -1)) / 100 : Number(alphaRaw);
      return { r: Number(space[1]), g: Number(space[2]), b: Number(space[3]), a };
    }
    return null;
  }

  function composite(fg, bg) {
    const a = fg.a + bg.a * (1 - fg.a);
    if (a === 0) return { r: 0, g: 0, b: 0, a: 0 };
    return {
      r: (fg.r * fg.a + bg.r * bg.a * (1 - fg.a)) / a,
      g: (fg.g * fg.a + bg.g * bg.a * (1 - fg.a)) / a,
      b: (fg.b * fg.a + bg.b * bg.a * (1 - fg.a)) / a,
      a,
    };
  }

  function channel(value) {
    const c = value / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  }

  function luminance(color) {
    return 0.2126 * channel(color.r) + 0.7152 * channel(color.g) + 0.0722 * channel(color.b);
  }

  function contrastRatio(fg, bg) {
    const lighter = Math.max(luminance(fg), luminance(bg));
    const darker = Math.min(luminance(fg), luminance(bg));
    return (lighter + 0.05) / (darker + 0.05);
  }

  function cssPath(el) {
    if (!(el instanceof Element)) return "";
    if (el.id) return `#${CSS.escape(el.id)}`;
    const parts = [];
    let node = el;
    while (node && node.nodeType === 1 && node !== document.documentElement) {
      let part = node.tagName.toLowerCase();
      if (node.classList.length > 0) {
        part += [...node.classList].map((name) => `.${CSS.escape(name)}`).join("");
      }
      const parent = node.parentElement;
      if (parent) {
        const sameTag = [...parent.children].filter((child) => child.tagName === node.tagName);
        if (sameTag.length > 1) {
          part += `:nth-of-type(${sameTag.indexOf(node) + 1})`;
        }
      }
      parts.unshift(part);
      if (node === document.body) break;
      node = parent;
    }
    return parts.join(" > ");
  }

  function isHidden(el) {
    let node = el;
    let opacity = 1;
    while (node && node.nodeType === 1) {
      const style = getComputedStyle(node);
      if (style.display === "none" || style.visibility === "hidden" || style.visibility === "collapse") {
        return true;
      }
      opacity *= Number(style.opacity);
      if (node.getAttribute("aria-hidden") === "true") return true;
      node = node.parentElement;
    }
    if (opacity === 0) return true;
    const rect = el.getBoundingClientRect();
    if (rect.width === 0 && rect.height === 0) return true;
    return false;
  }

  function ancestorOpacity(el) {
    let node = el;
    let opacity = 1;
    while (node && node.nodeType === 1) {
      opacity *= Number(getComputedStyle(node).opacity);
      node = node.parentElement;
    }
    return opacity;
  }

  function effectiveBackground(el) {
    const layers = [];
    let node = el;
    while (node && node.nodeType === 1) {
      layers.push(node);
      node = node.parentElement;
    }
    let current = { r: 255, g: 255, b: 255, a: 1 };
    for (let i = layers.length - 1; i >= 0; i -= 1) {
      const color = parseColor(getComputedStyle(layers[i]).backgroundColor);
      if (color && color.a > 0) current = composite(color, current);
    }
    return current;
  }

  function hasDirectText(el) {
    return [...el.childNodes].some(
      (child) => child.nodeType === Node.TEXT_NODE && child.textContent.trim().length > 0,
    );
  }

  const root = rootSelector ? document.querySelector(rootSelector) : document.body;
  if (!root) return [];

  const elements = [];
  if (root instanceof Element && hasDirectText(root)) elements.push(root);
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT);
  while (walker.nextNode()) {
    const el = walker.currentNode;
    if (!(el instanceof Element)) continue;
    if (["SCRIPT", "STYLE", "NOSCRIPT", "TEMPLATE"].includes(el.tagName)) continue;
    if (hasDirectText(el)) elements.push(el);
  }

  const failures = [];
  for (const el of elements) {
    if (isHidden(el)) continue;
    const style = getComputedStyle(el);
    const fontSize = Number.parseFloat(style.fontSize);
    if (!Number.isFinite(fontSize) || fontSize <= 0 || fontSize >= SMALL_TEXT_PX) continue;

    const parsed = parseColor(style.color);
    if (!parsed) continue;
    const background = effectiveBackground(el);
    const opacity = ancestorOpacity(el);
    const foreground = composite({ ...parsed, a: parsed.a * opacity }, background);
    const ratio = contrastRatio(foreground, background);
    if (ratio + 1e-6 < MIN_RATIO) {
      failures.push({
        selector: cssPath(el),
        ratio: Number(ratio.toFixed(2)),
        fontSize: Number(fontSize.toFixed(2)),
        color: style.color,
        background: `rgb(${Math.round(background.r)}, ${Math.round(background.g)}, ${Math.round(background.b)})`,
        text: (el.textContent ?? "").trim().slice(0, 80),
      });
    }
  }
  return failures;
}

async function auditContrast(page, route, viewportName) {
  const failures = [];
  const record = (state, items) => {
    for (const item of items) {
      failures.push(
        `${route} ${viewportName} ${state} ${item.selector} ${item.ratio}:1 (${item.fontSize}px, ${item.color} sobre ${item.background})`,
      );
    }
  };

  record("default", await page.evaluate(collectContrastFailures, null));

  const interactive = page.locator(
    'a[href], button, input, select, textarea, summary, [tabindex]:not([tabindex="-1"]), [aria-pressed]',
  );
  const count = await interactive.count();
  for (let index = 0; index < count; index += 1) {
    const target = interactive.nth(index);
    if (!(await target.isVisible().catch(() => false))) continue;
    const selector = await target.evaluate((el) => {
      el.setAttribute("data-contrast-audit", "1");
      return "[data-contrast-audit='1']";
    });

    try {
      await target.hover({ timeout: 2000 });
      await page.waitForTimeout(200);
      record("hover", await page.evaluate(collectContrastFailures, selector));
    } catch {
      // El elemento dejó de ser hoverable; el estado default ya se midió.
    }

    try {
      await target.focus({ timeout: 2000 });
      await page.waitForTimeout(200);
      record("focus", await page.evaluate(collectContrastFailures, selector));
    } catch {
      // El elemento no recibe foco.
    }

    await target.evaluate((el) => el.removeAttribute("data-contrast-audit")).catch(() => {});
  }

  const pressed = page.locator('[aria-pressed="true"]');
  const pressedCount = await pressed.count();
  for (let index = 0; index < pressedCount; index += 1) {
    const target = pressed.nth(index);
    if (!(await target.isVisible().catch(() => false))) continue;
    const selector = await target.evaluate((el) => {
      el.setAttribute("data-contrast-audit", "1");
      return "[data-contrast-audit='1']";
    });
    record("aria-pressed", await page.evaluate(collectContrastFailures, selector));
    await target.evaluate((el) => el.removeAttribute("data-contrast-audit")).catch(() => {});
  }

  await page.mouse.move(0, 0);
  await page.evaluate(() => {
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
  });

  return failures;
}

function killProcessGroup(pid, signal) {
  if (!pid) return;
  try {
    process.kill(-pid, signal);
  } catch {
    try {
      process.kill(pid, signal);
    } catch {
      // El grupo ya no existe.
    }
  }
}

function processGroupAlive(pid) {
  if (!pid) return false;
  try {
    process.kill(-pid, 0);
    return true;
  } catch {
    return false;
  }
}

async function stopPreview(preview) {
  if (!preview?.pid) return;
  killProcessGroup(preview.pid, "SIGTERM");
  const start = Date.now();
  while (processGroupAlive(preview.pid) && Date.now() - start < 2000) {
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
  if (processGroupAlive(preview.pid)) {
    killProcessGroup(preview.pid, "SIGKILL");
  }
}

let preview = null;
let previewLog = "";
let shuttingDown = false;

async function shutdown(signal) {
  if (shuttingDown) return;
  shuttingDown = true;
  await stopPreview(preview);
  if (signal === "SIGINT") process.exit(130);
  if (signal === "SIGTERM") process.exit(143);
}

process.on("SIGINT", () => {
  void shutdown("SIGINT");
});
process.on("SIGTERM", () => {
  void shutdown("SIGTERM");
});
process.on("exit", () => {
  if (preview?.pid) killProcessGroup(preview.pid, "SIGKILL");
});

try {
  await mkdir(shotsDir, { recursive: true });
  const port = await getFreePort();
  const base = `http://127.0.0.1:${port}`;

  preview = spawn(
    "pnpm",
    ["exec", "astro", "preview", "--host", "127.0.0.1", "--port", String(port)],
    {
      stdio: ["ignore", "pipe", "pipe"],
      cwd: root,
      detached: true,
    },
  );

  preview.stdout.on("data", (chunk) => {
    previewLog += chunk.toString();
  });
  preview.stderr.on("data", (chunk) => {
    previewLog += chunk.toString();
  });

  await waitForServer(`${base}/`, preview);
  const routes = await discoverRoutes();
  if (!routes.includes("/")) {
    throw new Error("dist/ no tiene la página /");
  }

  const browser = await chromium.launch();
  const shots = [];
  const fontReports = [];
  const contrastFailures = [];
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

      const contrast = await auditContrast(page, route, viewport.name);
      contrastFailures.push(...contrast);
      failures.push(...contrast);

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
    contrast: {
      checked: true,
      failures: contrastFailures,
    },
    failures,
    preview: { port, pid: preview.pid },
  };
  await writeFile(
    path.join(root, "evidence", "shots.json"),
    JSON.stringify(payload, null, 2) + "\n",
  );

  if (failures.length > 0) {
    console.error(failures.join("\n"));
    process.exitCode = 1;
  } else {
    console.log(`Preview propio en ${base}`);
    console.log(`Capturas: ${shots.join(", ")}`);
    console.log("Instrument Serif y Newsreader cargadas.");
    console.log("Contraste: texto <24px ≥4,5:1 en default, hover, focus y aria-pressed.");
  }
} catch (error) {
  console.error(error);
  if (previewLog) console.error(previewLog);
  process.exitCode = 1;
} finally {
  await shutdown();
}
