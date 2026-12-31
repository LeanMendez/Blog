# Blog en modo bitácora — diseño

Estado: diseño aprobado por Hopper el 31/12/2026; este spec queda pendiente de revisión. Base: `main` en `a43cdeb`. Sitio Astro estático en Cloudflare Pages.

## Objetivo

El blog sirve para pensar en voz alta y ordenar lo que Hopper aprende, enseñar con guías útiles para otros devs y llevar un registro personal. No es un portfolio ni busca crecer audiencia. El ritmo es de notas cortas seguido y alguna guía larga, sobre IA aplicada al desarrollo, liderazgo de equipos y entrega, y código y stack. Se escribe en español; algunas piezas se traducen al inglés.

## Navegación y páginas

- **Menú** (`src/layouts/BaseLayout.astro`): Escritos (`/blog/`), Ahora (`/ahora/`) y Cómo trabajo (`/como-trabajo/`), con `aria-current="page"` en la sección activa. Se reemplaza el «Blog» actual (lo único que tiene hoy el menú en `main`) y no van «Proyectos» ni «Notas».
- **Inicio:** queda el mismo hero «Creo cosas, mejoro procesos y lo cuento acá.», la intro y el link al último post. Después, hasta 5 escritos (uno destacado y el resto en lista, como en `DESIGN.md`), con el título de sección «Escritos» en lugar de «Notas». Al final, el resumen de Ahora con su fecha y un link a `/ahora/`. Se eliminan el bloque de proyectos, sus tres placeholders `TODO: captura real` y el CSS que quede sin uso.
- **Escritos:** una sola lista, de más reciente a más antiguo (desempate por `id`). Cada pieza muestra fecha, tipo y tema. El h1 pasa a ser «Escritos».
- **Filtros:** query params, `/blog/?tipo=nota&tema=ia`. El HTML estático trae la lista completa; un script propio chico muestra los controles, filtra y actualiza la URL. Tipo y tema se combinan (intersección); «todos» limpia cada filtro. Recargar y compartir la URL mantiene el filtro, y atrás/adelante funcionan. Los valores inválidos se ignoran. Usar botones con `aria-pressed` y anunciar la cantidad de resultados con `aria-live="polite"`; si no hay resultados, mostrar un mensaje y la opción de limpiar. Sin JavaScript se ve la lista completa. Todas las variantes tienen `canonical` a `/blog/` y no se generan páginas por filtro, porque duplicarían contenido y muchas quedarían casi vacías.
- **Ahora y Cómo trabajo:** Markdown en una colección nueva `paginas` (`src/content/paginas/ahora.md` y `como-trabajo.md`). Campos: `title`, `description` (≤160), `publish` (boolean) y `updated` (fecha), todos obligatorios; `ahora` exige además `resumen` (texto, ≤280 caracteres) para el inicio. `updated` se carga a mano y se muestra como «Última actualización». Cómo trabajo cuenta el flujo con IA, las herramientas y cómo revisa código. Hopper aporta y aprueba los textos iniciales antes de mergear; sin relleno. Si una página no está publicada, no se genera ni aparece en el menú o el inicio.
- **404:** se mantiene, con su estado 404 y el link de vuelta al inicio.

## Frontmatter

`src/content.config.ts` conserva la colección `blog` y sus campos actuales: `title: z.string()`, `date: z.coerce.date()`, `description: z.string().max(160)`, `publish: z.boolean()` (todos obligatorios), `tags: z.array(z.string()).optional()`, `cover: image().optional()` y `coverCaption: z.string().optional()`. `tags` queda como estaba y no se usa para filtrar. Se agrega:

| Campo | Validación | Default | Uso |
|---|---|---|---|
| `tipo` | `z.enum(["nota", "guia", "serie"])` | `nota` | `guia` se muestra «guía»; slugs sin tildes, como `codigo` |
| `tema` | `z.enum(["ia", "equipos", "codigo"])` | ninguno, obligatorio | «IA aplicada», «equipos y entrega», «código y stack» |
| `serie` | `z.string().trim().min(1).optional()` | — | Título exacto de la serie, igual en todos sus capítulos |
| `orden` | `z.number().int().positive().optional()` | — | Número de capítulo |
| `en` | `z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).optional()` | — | Id de la traducción en la colección `traducciones` |

`tipo: serie` exige `serie` y `orden`; los otros tipos no los admiten. El build falla, nombrando el archivo, ante valores inválidos, `orden` repetido dentro de una misma serie o una referencia `en` inexistente, duplicada o huérfana (la traducción existe pero ningún original la referencia).

**Series:** entre la descripción y el cuerpo va un índice con el título de la serie y los capítulos publicados ordenados por `orden`, con el actual marcado con `aria-current="page"`. Se permiten saltos de numeración. En una serie, anterior/siguiente recorren los capítulos; en el resto, como hoy, lo cronológico. La primera serie es «Aprendiendo LangChain en público».

**Traducciones:** colección `traducciones` en `src/content/traducciones/<id>.md`, con `title`, `date`, `description` y `publish` obligatorios, y `cover` y `coverCaption` opcionales. Hereda `tipo`, `tema`, `serie` y `orden` del original. El original `/blog/<slug>/` muestra «Read in English» hacia `/en/<slug>/` solo si ambos están publicados; la versión en inglés vuelve con «Leer en español». En el índice de serie en inglés, un capítulo sin traducción enlaza al original indicando «(Spanish)».

**Migración** (solo frontmatter; se conservan cuerpos, imágenes, tags y URLs):

| Archivo en `src/content/blog/` | `tipo` | `tema` | `publish` |
|---|---|---|---|
| `ejemplo-cuando-el-proceso-deja-de-ayudar.md` | `guia` | `equipos` | `true` |
| `ejemplo-una-revision-que-se-puede-leer.md` | `nota` | `equipos` | `true` |
| `ejemplo-borrador-handoff-entre-turnos.md` | `nota` | `equipos` | `false` (sigue sin publicarse) |

Ninguno lleva `serie`, `orden` ni `en`. Hopper aplica los mismos campos en las notas correspondientes del vault.

## Publicación

No cambia el flujo: Brainy abre un PR con las notas del vault marcadas `publish: true`, copiando los campos nuevos sin alterarlos; las traducciones y las páginas vivas van a sus carpetas nuevas por el mismo camino. Hopper revisa y mergea. Solo `publish === true` se publica. Extender el chequeo de wikilinks a las tres carpetas.

## URLs, redirects, RSS y sitemap

- **Se mantienen** `/blog/` y `/blog/<slug>/`, con barra final como hoy. Ya están publicados y conservarlos deja intactos los links y los identificadores del RSS. La colección también conserva su nombre.
- En `public/_redirects`, agregar aliases 301: `/escritos` y `/escritos/` → `/blog/`, y `/escritos/*` → `/blog/:splat`. Verificar en el preview de Cloudflare Pages que conserven los query params y terminen en la URL canónica. Proyectos y Notas no tuvieron URLs propias, así que no llevan redirects. Los links internos usan las URLs canónicas.
- **SEO:** `BaseLayout.astro` agrega el `canonical` propio de cada página. Un par publicado emite en ambas páginas `hreflang` `es-AR`, `en` y `x-default` (al español), con URLs absolutas. La traducción usa `<html lang="en">`; el resto, `es-AR`. Las piezas sin traducción no emiten alternates.
- **RSS:** `/rss.xml` sigue en español y lista solo originales publicados, con los mismos links. Agregar `categories` con el tipo y el tema (etiquetas visibles). Las traducciones no duplican entradas y no se crea un feed aparte. Ahora y Cómo trabajo no entran al RSS.
- **Sitemap:** incluye las páginas publicadas, originales y traducciones. No incluye borradores, aliases de redirects ni URLs con filtros. Los borradores tampoco aparecen en `dist/`, índices de serie, links de traducción ni RSS.

## Pendientes de la ronda 1

Resolverlos en un PR de verificación previo a la implementación funcional.

1. **Contraste:** todo texto de menos de 24px necesita ≥4,5:1 sobre su fondo, también en hover, focus y filtro activo. Los metadatos de tipo y tema usan `--ink-2` o `--ink`; `--accent` (≈3,7:1) queda para texto ≥24px y decoración. Sacar de `DESIGN.md` la excepción para negrita ≥18,66px. Agregar a `verify:shots` un chequeo automático de estilos calculados en escritorio y móvil que falle indicando ruta y elemento.
2. **Impeccable:** antes de cambiar la interfaz, correr el detector sobre `main` y versionar la línea base de hallazgos justificados (regla, página y contenido, más el motivo) partiendo de `overused-font`, `cream-palette` e `italic-serif-display` de `scripts/verify-slop.mjs`. `verify:slop` falla ante cualquier hallazgo nuevo y no actualiza la línea base solo; cada excepción nueva se justifica en el PR. Una salida JSON inválida tiene que hacer fallar el chequeo, en vez de tomarse como lista vacía.
3. **Puerto 4321:** `verify-shots.mjs` elige un puerto libre en lugar del 4321 fijo, arranca su propio `astro preview` y baja solo ese proceso (grupo completo) al terminar, fallar o recibir SIGINT/SIGTERM. No reutiliza ni mata servidores ajenos.

## Aceptación

- Cumplir `docs/DONE.md`: `pnpm astro check`, `pnpm build`, `verify:shots`, `verify:links`, `verify:lh` y `verify:slop`. Agregar a las capturas `/ahora/`, `/como-trabajo/`, un capítulo de serie y una traducción si existen; Lighthouse móvil apunta a 100 y respeta como mínimo los umbrales de DONE.md. Sin overflow en 390px.
- Pruebas con fixtures temporales (no se publican) para filtros combinados, URL compartida, filtros inválidos, estado vacío y navegación sin JavaScript; series con un capítulo en borrador; traducción publicada, en borrador y referencia inválida; frontmatter inválido.
- Revisar `dist/`, RSS y sitemap: los borradores y las traducciones no aparecen en inicio, lista principal ni RSS; comprobar hreflang recíprocos.
- En el preview de Cloudflare Pages, comprobar que las URLs existentes responden 200 y que los aliases 301 llevan a su destino, incluido un link con filtros.
- Verificación: con un servidor ocupando el 4321, `verify:shots` pasa sin tocarlo; un texto chico en `--accent` hace fallar el chequeo de contraste; un hallazgo nuevo de Impeccable hace fallar `verify:slop`.
- Actualizar `docs/BRIEF.md`, `DESIGN.md` y `.agents/skills/verify-blog/SKILL.md` junto con la implementación.

## Fuera de alcance

Sitio bilingüe completo, traducción automática, páginas independientes por tipo, tema, serie o tag, búsqueda, paginación, comentarios, newsletter, analytics, modo oscuro, CMS, SSR y dependencias o servicios pagos nuevos.
