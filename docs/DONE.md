Un PR está terminado solo si adjunta la evidencia (en la descripción del PR o como artifact de CI):

1. `pnpm build` sin errores ni warnings de contenido.
2. `astro check` en 0 errores.
3. Capturas de Playwright de cada página tocada, en escritorio 1440×900 y móvil 390×844, página completa. `verify:shots` elige un puerto libre, levanta su propio `astro preview` y lo baja al terminar. Un texto de menos de 24px necesita ≥4,5:1 contra su fondo efectivo, también en hover, focus y `aria-pressed="true"`.
4. Lighthouse móvil (`@lhci/cli`) contra el build local: performance ≥95, accessibility = 100, best-practices ≥95, SEO ≥95.
5. Links: 0 rotos internos con `lychee --offline` sobre `dist/` (externos solo como warning).
6. Impeccable: `npx impeccable detect dist/` sin hallazgos fuera de `scripts/slop-baseline.json`. Si uno queda justificado, se explica en el PR y se agrega a la línea base a mano. El chequeo no reescribe la línea base. Una salida JSON inválida o vacía por error hace fallar el gate.
7. Criterio de aceptación propio de la tarea, cumplido y mostrado.
8. Sin `TODO: captura real` en páginas de producción (permitido solo en la tanda 1).

Revisión: quien revisa no es quien escribió. Hopper mira las capturas. Un pase de `/impeccable critique` con LLM se hace una sola vez al final de la tanda, no por PR, para cuidar la cuota.
