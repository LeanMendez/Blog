import { defineCollection } from "astro:content";
import { glob } from "astro/loaders";
import { z } from "astro/zod";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";

const blogDir = path.resolve("./src/content/blog");
const wikilink = /\[\[[^\]]+\]\]/;

for (const file of readdirSync(blogDir)) {
  if (!file.endsWith(".md")) continue;
  const text = readFileSync(path.join(blogDir, file), "utf8");
  const match = text.match(wikilink);
  if (match) {
    throw new Error(
      `Wikilink de Obsidian no soportado en src/content/blog/${file}: ${match[0]}. El build falla porque el blog no acepta [[...]].`,
    );
  }
}

const blog = defineCollection({
  loader: glob({ pattern: "**/*.md", base: "./src/content/blog" }),
  schema: ({ image }) =>
    z.object({
      title: z.string(),
      date: z.coerce.date(),
      description: z.string().max(160, "description no puede superar 160 caracteres"),
      publish: z.boolean(),
      tags: z.array(z.string()).optional(),
      cover: image().optional(),
      coverCaption: z.string().optional(),
    }),
});

export const collections = { blog };
