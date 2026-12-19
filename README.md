# Amigo Secreto 2026

- `public/index.html`: pantalla del organizador. `public/jugar.html`: página de los invitados (mismo código, `PLAYER = true`; si cambias uno, copia el cambio al otro).
- `src/worker.js`: API mínima. Hace el sorteo en el servidor y guarda todo en Cloudflare KV (binding `AMIGO`), con borrado automático a los 180 días.
- Sin servidor (por ejemplo abriendo el archivo directo) la app funciona igual, pero guardando solo en el navegador.

## Publicar en Cloudflare
Workers & Pages → Create application → From Git repository → este repositorio.
Build command: vacío. Deploy command: `npx wrangler deploy`. Wrangler crea solo el KV `AMIGO` en el primer despliegue.
Si no lo crea: Storage & Databases → KV → Create → nombre `amigo-secreto`, y en el proyecto → Settings → Bindings → KV namespace, variable `AMIGO`.
