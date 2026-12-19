# Amigo Secreto 2026

App de amigo secreto en un solo archivo (`index.html`). Sin servidor, sin build.

## Publicar en Cloudflare Pages
Workers & Pages → Create application → From Git repository → este repositorio.
Build command: vacío. Deploy command: `npx wrangler deploy` (usa `wrangler.jsonc`; el sitio está en `public/`).

## Persistencia
El sorteo, los borradores y el estado «Enviado» se guardan en el navegador del organizador (localStorage).
Cada participante recuerda en su navegador que ya se identificó.
