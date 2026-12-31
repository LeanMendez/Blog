import { defineCollection } from "astro:content";
import { glob } from "astro/loaders";
import { z } from "astro/zod";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";

const wikilink = /\[\[[^\]]+\]\]/;
const fixtureFlag = process.env.BLOG_FIXTURES?.trim() ?? "";

type Frontmatter = {
  tipo?: string;
  tema?: string;
  serie?: string;
  orden?: number;
  en?: string;
  publish?: boolean;
};

function fixtureRoots(): string[] {
  if (!fixtureFlag) return [];
  if (fixtureFlag === "1") {
    const valid = path.resolve("./tests/fixtures/ok");
    return existsSync(valid) ? [valid] : [];
  }
  const selected = path.resolve("./tests/fixtures", fixtureFlag);
  if (!existsSync(selected)) {
    throw new Error(`BLOG_FIXTURES=${fixtureFlag} no coincide con tests/fixtures/${fixtureFlag}.`);
  }
  return [selected];
}

function listMarkdown(dir: string): string[] {
  if (!existsSync(dir)) return [];
  const files: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) files.push(...listMarkdown(full));
    else if (entry.name.endsWith(".md")) files.push(full);
  }
  return files;
}

function contentDirs(collection: string): string[] {
  const dirs = [path.resolve("./src/content", collection)];
  for (const root of fixtureRoots()) {
    dirs.push(path.join(root, collection));
  }
  return dirs;
}

function relativeFromRoot(file: string): string {
  return path.relative(path.resolve("."), file).replaceAll("\\", "/");
}

function readFrontmatter(text: string): Frontmatter {
  const match = text.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  if (!match) return {};
  const data: Record<string, string | number | boolean> = {};
  for (const line of match[1].split(/\r?\n/)) {
    const parsed = line.match(/^([A-Za-z0-9_]+):\s*(.*)$/);
    if (!parsed) continue;
    let value: string | number | boolean = parsed[2].trim();
    if (
      (typeof value === "string" && value.startsWith('"') && value.endsWith('"')) ||
      (typeof value === "string" && value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    if (value === "true") data[parsed[1]] = true;
    else if (value === "false") data[parsed[1]] = false;
    else if (typeof value === "string" && /^-?\d+$/.test(value)) data[parsed[1]] = Number(value);
    else data[parsed[1]] = value;
  }
  return data as Frontmatter;
}

function assertWikilinks() {
  for (const collection of ["blog", "paginas", "traducciones"]) {
    for (const dir of contentDirs(collection)) {
      for (const file of listMarkdown(dir)) {
        const text = readFileSync(file, "utf8");
        const match = text.match(wikilink);
        if (match) {
          throw new Error(
            `Wikilink de Obsidian no soportado en ${relativeFromRoot(file)}: ${match[0]}. El build falla porque el blog no acepta [[...]].`,
          );
        }
      }
    }
  }
}

function assertCrossFileRules() {
  const blogFiles = contentDirs("blog").flatMap((dir) => listMarkdown(dir));
  const translationFiles = contentDirs("traducciones").flatMap((dir) => listMarkdown(dir));
  const translations = new Map(
    translationFiles.map((file) => [path.basename(file, ".md"), file]),
  );

  const ordenBySerie = new Map<string, string>();
  const enRefs = new Map<string, string>();

  for (const file of blogFiles) {
    const data = readFrontmatter(readFileSync(file, "utf8"));
    const label = relativeFromRoot(file);

    if (data.tipo === "serie" && data.serie && data.orden != null) {
      const key = `${data.serie}::${data.orden}`;
      const previous = ordenBySerie.get(key);
      if (previous) {
        throw new Error(
          `orden repetido en la serie «${data.serie}»: ${previous} y ${label} usan orden ${data.orden}.`,
        );
      }
      ordenBySerie.set(key, label);
    }

    if (typeof data.en === "string" && data.en.length > 0) {
      if (!translations.has(data.en)) {
        throw new Error(
          `Referencia en inexistente en ${label}: no existe una traducción «${data.en}».`,
        );
      }
      const previous = enRefs.get(data.en);
      if (previous) {
        throw new Error(
          `Referencia en duplicada: ${previous} y ${label} apuntan a «${data.en}».`,
        );
      }
      enRefs.set(data.en, label);
    }
  }

  for (const [id, file] of translations) {
    if (!enRefs.has(id)) {
      throw new Error(
        `Traducción huérfana en ${relativeFromRoot(file)}: ningún original referencia «${id}».`,
      );
    }
  }
}

assertWikilinks();
assertCrossFileRules();

function collectionPatterns(collection: string): string[] {
  const patterns: string[] = [];
  if (listMarkdown(path.resolve("./src/content", collection)).length > 0) {
    patterns.push(`src/content/${collection}/**/*.md`);
  }
  for (const root of fixtureRoots()) {
    const dir = path.join(root, collection);
    if (listMarkdown(dir).length === 0) continue;
    const relative = path.relative(path.resolve("."), dir).replaceAll("\\", "/");
    patterns.push(`${relative}/**/*.md`);
  }
  return patterns;
}

function entryId({ entry }: { entry: string }): string {
  return path.basename(entry, path.extname(entry));
}

function collectionLoader(collection: string) {
  const patterns = collectionPatterns(collection);
  if (patterns.length === 0) {
    return {
      name: `empty-${collection}-loader`,
      load: async () => {},
    };
  }
  return glob({
    pattern: patterns,
    base: ".",
    generateId: entryId,
  });
}

const blog = defineCollection({
  loader: collectionLoader("blog"),
  schema: ({ image }) =>
    z
      .object({
        title: z.string(),
        date: z.coerce.date(),
        description: z.string().max(160, "description no puede superar 160 caracteres"),
        publish: z.boolean(),
        tags: z.array(z.string()).optional(),
        cover: image().optional(),
        coverCaption: z.string().optional(),
        tipo: z.enum(["nota", "guia", "serie"]).default("nota"),
        tema: z.enum(["ia", "equipos", "codigo"]),
        serie: z.string().trim().min(1).optional(),
        orden: z.number().int().positive().optional(),
        en: z
          .string()
          .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "en debe ser un id en minúsculas con guiones")
          .optional(),
      })
      .superRefine((data, ctx) => {
        if (data.tipo === "serie") {
          if (!data.serie) {
            ctx.addIssue({
              code: "custom",
              path: ["serie"],
              message: "tipo serie exige serie",
            });
          }
          if (data.orden == null) {
            ctx.addIssue({
              code: "custom",
              path: ["orden"],
              message: "tipo serie exige orden",
            });
          }
          return;
        }
        if (data.serie != null) {
          ctx.addIssue({
            code: "custom",
            path: ["serie"],
            message: "solo tipo serie admite serie",
          });
        }
        if (data.orden != null) {
          ctx.addIssue({
            code: "custom",
            path: ["orden"],
            message: "solo tipo serie admite orden",
          });
        }
      }),
});

const traducciones = defineCollection({
  loader: collectionLoader("traducciones"),
  schema: ({ image }) =>
    z.object({
      title: z.string(),
      date: z.coerce.date(),
      description: z.string().max(160, "description no puede superar 160 caracteres"),
      publish: z.boolean(),
      cover: image().optional(),
      coverCaption: z.string().optional(),
    }),
});

export const collections = { blog, traducciones };
