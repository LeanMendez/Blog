import { getCollection, type CollectionEntry } from "astro:content";

export type BlogPost = CollectionEntry<"blog">;

export const tipoLabels = {
  nota: "nota",
  guia: "guía",
  serie: "serie",
};

export const temaLabels = {
  ia: "IA aplicada",
  equipos: "equipos y entrega",
  codigo: "código y stack",
};

export function tipoLabel(tipo: BlogPost["data"]["tipo"]): string {
  return tipoLabels[tipo];
}

export function temaLabel(tema: BlogPost["data"]["tema"]): string {
  return temaLabels[tema];
}

const WORDS_PER_MINUTE = 200;

export function readingTimeMinutes(body: string): number {
  const words = body
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/`[^`]*`/g, " ")
    .trim()
    .split(/\s+/)
    .filter(Boolean).length;
  return Math.max(1, Math.round(words / WORDS_PER_MINUTE));
}

export function readingTimeLabel(body: string): string {
  const minutes = readingTimeMinutes(body);
  return minutes === 1 ? "1 min de lectura" : `${minutes} min de lectura`;
}

export async function getPublishedPosts(): Promise<BlogPost[]> {
  const posts = await getCollection("blog", ({ data }) => data.publish === true);
  return posts.sort((a, b) => b.data.date.valueOf() - a.data.date.valueOf());
}
