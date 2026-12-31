**Objetivo:** un blog personal en Astro con identidad editorial propia, que publica notas del vault de Hopper y carga rápido en el celular.

**Repo / deploy:** `LeanMendez/blog`, Astro estático (sin SSR), Cloudflare Pages. Node LTS y pnpm.

**Contenido:** la fuente es `src/content/blog/*.md`. Brainy copia ahí las notas del vault con `publish: true`. El build ignora cualquier archivo con `publish` distinto de `true`. Frontmatter validado con Zod:
`title` (string), `date` (fecha), `description` (≤160 caracteres), `publish` (boolean), `tags` (string[], opcional), `cover` (imagen, opcional), `coverCaption` (opcional), `tipo` (`nota` | `guia` | `serie`, default `nota`), `tema` (`ia` | `equipos` | `codigo`, obligatorio), `serie` y `orden` (solo en `tipo: serie`), `en` (id de traducción, opcional).

**Páginas del MVP:**
1. `/`: portada con hero, intro, los últimos 3–5 posts en grilla asimétrica y un bloque de proyectos con capturas y epígrafe «fig. NN».
2. `/blog`: listado cronológico completo.
3. `/blog/[slug]`: post con título, fecha, tiempo de lectura, cuerpo y navegación anterior/siguiente.
4. `/404`.
5. `/rss.xml` y `sitemap`.

**Textos fijos:**
- Hero: «Creo cosas, mejoro procesos y lo cuento acá.»
- Intro: «Software Developer, Product Builder y Delivery Engineer desde San Rafael, Mendoza. Escribo sobre software, equipos y lo que aprendo construyendo.»
- Idioma: `lang="es-AR"`.

**Queda afuera del MVP:** modo oscuro, páginas de tags, búsqueda, comentarios, newsletter, analytics, página «sobre mí» aparte, i18n, CMS, animaciones de scroll, wikilinks de Obsidian (si un post trae `[[...]]`, el build falla con un mensaje claro), cualquier referencia a juegos.

**Reglas del agente:**
- Una tarea por PR. Hopper aprueba y mergea; el agente nunca mergea.
- Hasta 2 reintentos por tarea. Si un mismo error falla 2 veces, frená y reportá con evidencia.
- Nada de dependencias pagas ni servicios externos con cuenta.
- No agregues features fuera del alcance de la tarea. Si ves algo que falta, anotalo en el PR como follow-up.
