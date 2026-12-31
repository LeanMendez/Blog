// @ts-check
import { defineConfig } from "astro/config";
import sitemap from "@astrojs/sitemap";
import { satteri } from "@astrojs/markdown-satteri";
import { satteriFigures } from "./src/lib/satteri-figures.mjs";

export default defineConfig({
  site: "https://blog.leanmendez.dev",
  output: "static",
  integrations: [sitemap()],
  markdown: {
    processor: satteri({
      hastPlugins: [satteriFigures()],
    }),
  },
});
