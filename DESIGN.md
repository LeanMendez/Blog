**Dirección:** revista editorial contemporánea. Un titular serif condensado enorme que domina la página, grilla asimétrica, capturas reales con epígrafe técnico y mucho aire. Hay un solo color fuerte y aparece poco.

**Tokens (en `src/styles/tokens.css`; todo lo demás usa estas variables, nunca hex sueltos):**
```css
:root {
  --paper: #F4F1EA;      /* fondo */
  --ink: #16140F;        /* texto principal */
  --ink-2: #4A463D;      /* texto secundario; verificar ≥4.5:1 sobre paper */
  --rule: #D9D3C4;       /* separadores, uso mínimo */
  --accent: #E2401C;     /* bermellón */
  --font-display: "Instrument Serif", ui-serif, Georgia, serif;
  --font-text: "Newsreader Variable", "Newsreader", ui-serif, Georgia, serif;
  --font-mono: "IBM Plex Mono", ui-monospace, monospace;
  --measure: 66ch;
  --space-1: .25rem; --space-2: .5rem; --space-3: 1rem; --space-4: 1.5rem;
  --space-5: 2.5rem; --space-6: 4rem; --space-7: 6rem; --space-8: 10rem;
  --radius: 0;
}
```

**Reglas de color:**
- `--accent` solo para texto ≥24px (o ≥18,66px en negrita), subrayados de links, numeración de «fig.», el detalle del hero y el estado hover y focus. Nunca para texto de párrafo, porque da alrededor de 3,7:1 sobre paper (verificar con un chequeador de contraste).
- Los links de lectura van en `--ink` con subrayado en `--accent` (`text-decoration-color`, `text-underline-offset: .2em`).
- El foco es visible: `outline: 2px solid var(--accent); outline-offset: 3px`.

**Fuentes (self-host con Fontsource, OFL-1.1, sin Google Fonts remoto):**
- `@fontsource/instrument-serif`: display (solo 400, normal e itálica). Va en hero, títulos de posts y números grandes.
- `@fontsource-variable/newsreader`: texto de lectura y subtítulos (usar eje `opsz`).
- `@fontsource/ibm-plex-mono`: epígrafes, fechas y metadatos, en 400 (confirmar licencia en el package antes de instalar).
- Subsets `latin` + `latin-ext`. Precargá solo el display del hero y el texto regular, con `font-display: swap`.

**Escala tipográfica (fluida con `clamp`, base de 360 a 1440px):**

| Rol | Fuente | Tamaño | line-height | Notas |
|---|---|---|---|---|
| hero | display | `clamp(3.5rem, 11vw + 1rem, 11rem)` | 0.88 | `letter-spacing: -0.02em`, puede romper la grilla |
| h1 post | display | `clamp(2.75rem, 6vw + 1rem, 6rem)` | 0.95 | |
| h2 | display | `clamp(1.75rem, 2.5vw + 1rem, 2.75rem)` | 1.05 | |
| h3 | text 600 | `1.25rem` | 1.3 | |
| body | text 400 | `clamp(1.0625rem, .3vw + 1rem, 1.25rem)` | 1.55 | máx `var(--measure)` |
| lead/intro | text 400 itálica | `clamp(1.25rem, 1vw + 1rem, 1.625rem)` | 1.4 | |
| meta/fig | mono 400 | `.8125rem` | 1.4 | minúsculas, nada de MAYÚSCULAS |

**Grilla:**
- 12 columnas en escritorio (≥1024px), con márgenes laterales de `clamp(1rem, 4vw, 4rem)`.
- Composición asimétrica: el texto de lectura ocupa las columnas 3–9 o 4–10, nunca centrado perfecto. Las capturas pueden sangrar hasta la columna 12. El hero arranca en la columna 1 y puede desbordar.
- En la portada, los posts no van en una grilla de tarjetas iguales: uno destacado grande y los otros en una lista con fecha en mono a la izquierda y título en display.
- En móvil, una columna con el hero igual de protagonista.

**Figuras:**
- `<figure>` con captura real (`astro:assets`, AVIF/WebP, `width`/`height` siempre, `loading="lazy"` excepto la primera).
- Epígrafe: `fig. 01 — descripción corta` en mono, con el número en `--accent`. La numeración se genera automáticamente por página.
- Sin sombras, sin bordes redondeados y sin mockups de navegador falsos. A lo sumo un borde de 1px en `--rule`.
- Hasta que Hopper pase capturas, va un placeholder gris marcado `TODO: captura real`, que el chequeo de terminado no permite en producción.

**Anti-slop (prohibido, se chequea en review):**
- Gradientes, glow, glassmorphism, sombras difusas, bordes laterales de color, íconos decorativos, emoji en UI.
- Etiquetas «eyebrow» en mayúsculas arriba de los títulos.
- Hero centrado con dos botones, «Hi, I'm…», grilla de 3 tarjetas iguales, badges de tecnologías.
- Líneas finas y columnas densas tipo diario (default genérico).
- Animaciones de entrada al scrollear, easing con rebote. Solo transiciones ≤150ms en hover y focus, y respetar `prefers-reduced-motion`.
- Más de 3 familias tipográficas o colores fuera de los tokens.
- Texto de relleno o lorem ipsum en producción.
- Ojo: papel crema + serif de alto contraste + acento cálido es uno de los defaults que frontend-design marca como genérico. La diferencia tiene que venir de la escala del titular, la grilla rota y las capturas reales, no de la paleta.

**Prueba de identidad:** si tapás el nombre y el texto del hero, la página igual tiene que reconocerse por la escala del titular, la grilla rota y las figuras numeradas. Si parece un tema de Astro, no está terminado.
