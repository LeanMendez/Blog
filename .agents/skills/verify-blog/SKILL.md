---
name: verify-blog
description: Verifica el blog antes de abrir o actualizar un PR. Corre los gates determinísticos y deja la evidencia en ./evidence.
---
# verify-blog

Correr en orden y frenar en el primer fallo (no gastar pasos de modelo si falla un gate):

1. `pnpm install --frozen-lockfile`
2. `pnpm astro check`
3. `pnpm build`
4. `pnpm verify:shots`   → Playwright levanta `astro preview` y guarda
   `evidence/shots/{ruta}-{desktop|mobile}.png` para `/`, `/blog`, el post más reciente y `/404`.
5. `pnpm verify:links`   → `lychee --offline --root-dir dist dist` (0 rotos).
6. `pnpm verify:lh`      → `lhci autorun` con `lighthouserc.json` (umbrales de DONE.md, preset móvil).
7. `pnpm verify:slop`    → `npx impeccable detect dist/` y guarda el reporte en `evidence/impeccable.txt`.

Al final escribí `evidence/SUMMARY.md` con los gates que pasaron, los puntajes de Lighthouse, la cantidad de links chequeados,
los hallazgos de Impeccable y la lista de capturas. Pegá ese resumen en la descripción del PR.

Mapa de features (qué mirar en cada captura):
- `/`: el hero domina la primera pantalla en móvil y escritorio; grilla asimétrica; fig. numeradas.
- `/blog`: fechas en mono, títulos en display, orden descendente.
- post: medida de línea ≤ 66ch, imágenes con epígrafe, anterior/siguiente.
- `/404`: link de vuelta a la portada.
Qué suele engañar: fuentes que no cargan (capturas con Georgia), overflow horizontal en móvil por el hero,
posts con `publish: false` que se cuelan.

Topes: hasta 2 reintentos por gate. Si el mismo gate falla 2 veces por la misma causa, frená y reportá.
