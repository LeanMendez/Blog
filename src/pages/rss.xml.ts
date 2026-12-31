import rss from "@astrojs/rss";
import type { APIContext } from "astro";
import { getPublishedPosts, temaLabel, tipoLabel } from "../lib/posts";

export async function GET(context: APIContext) {
  const posts = await getPublishedPosts();

  return rss({
    title: "Lean Méndez",
    description:
      "Software Developer, Product Builder y Delivery Engineer desde San Rafael, Mendoza. Escribo sobre software, equipos y lo que aprendo construyendo.",
    site: context.site ?? "https://blog.leanmendez.dev",
    items: posts.map((post) => ({
      title: post.data.title,
      description: post.data.description,
      pubDate: post.data.date,
      link: `/blog/${post.id}/`,
      categories: [tipoLabel(post.data.tipo), temaLabel(post.data.tema)],
    })),
    customData: "<language>es-ar</language>",
  });
}
