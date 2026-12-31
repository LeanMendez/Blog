# Fixtures de prueba

No entran al build normal. `BLOG_FIXTURES=1` carga `tests/fixtures/ok/` si existe.
Cualquier otro valor carga `tests/fixtures/<caso>/`.

Los casos inválidos de T2:

- `tipo-invalido`
- `serie-sin-orden`
- `orden-en-nota`
- `orden-repetido`
- `en-inexistente`
- `en-duplicado`
- `en-huerfano`
