# gobserva-borde: la caché de borde de los productos abiertos

Desde el 2026-12-01, `naturaleza.gobserva.cloud` entra por este Worker y no directo a `vigia-web`.

## Por qué

`vigia-web` es un Worker de 58 MB (11 MB comprimido: Vigía y todos los productos), ubicado junto a la base en
us-east-2. Medido el 2026-12-01 desde Lima:

| Qué | Tiempo hasta el primer byte |
|-----|-----------------------------|
| Un archivo estático de Naturaleza (lo sirve Cloudflare) | 30 ms |
| `gobserva.cloud` (un Worker chico) | 25–40 ms |
| La redirección más barata de `vigia-web` (no corre nada de Next) | 1 000–2 300 ms |
| Cualquier página de Naturaleza, incluso las que salían de la caché ISR | 1 300–3 600 ms |

Casi cada pedido cae en una instancia fría de `vigia-web`, que tarda eso en cargar el paquete antes de correr una línea.
Encima, las páginas de Naturaleza leían `headers()` en su layout y se armaban de cero en cada pedido (400–900 ms de CPU).

Este Worker pesa 5 KB y corre en el punto de Cloudflare del visitante: sirve desde la caché de ese punto (Cache API) lo
que `vigia-web` ya armó. Con la caché llena, las páginas responden en **30–60 ms** y el LCP de las secciones bajó de
2–3 s a 0,2–0,3 s.

## Cómo funciona

Todo está en `worker.js`:

- **Qué guarda:** GET con respuesta 200, sin `Set-Cookie`, de HTML, trozos RSC de la navegación de Next, JSON, XML,
  imágenes, fuentes y lo de `/_next/static`. Nunca `/_next/image`, `/mcp`, `/api`, `/v1`, `/entrar`, `/cuenta`, `/salir`,
  `/admin`, `/app` ni pedidos con `Authorization`; eso pasa directo (`x-borde: PASA`).
- **Cuánto:** 10 minutos tal cual (`HIT`); hasta un día se sirve lo guardado y se refresca por detrás (`STALE`), un
  refresco a la vez por clave e instancia.
- **La generación:** la clave lleva `GENERACION`, el commit del deploy de `vigia-web`. El job `deploy:web:prod`
  (`.gitlab-ci.yml`) vuelve a desplegar este Worker con `--var GENERACION:$CI_COMMIT_SHORT_SHA` después de `vigia-web`:
  la caché empieza de cero y nunca se sirve HTML que apunte a JavaScript de un build que ya no existe. Lo de
  `/_next/static` lleva el hash en el nombre: va sin generación y sobrevive a los deploys.
- **Lo que no está en caché** pasa a `vigia-web` por service binding con la misma petición: su límite de páginas por IP,
  su trampa y su bloqueo de rastreadores siguen igual. Lo que sale de caché no le cuesta nada a `vigia-web`.
- **Para revisar:** las cabeceras `x-borde` (`HIT`, `STALE`, `MISS`, `PASA`) y `server-timing: borde;desc=…;dur=…`.

## Operación

- **El dominio** se asigna por la API, no en `wrangler.jsonc` (así el deploy del CI no necesita permisos sobre la zona):
  `PUT /accounts/:id/workers/domains` con `{hostname, service: "gobserva-borde", zone_id, environment: "production",
  override_existing_origin: true}`.
- **Volver atrás:** la misma llamada con `service: "vigia-web"`. Nada más cambia.
- **Desplegar a mano** (desde `frontend/`, con `CLOUDFLARE_API_TOKEN` y `CLOUDFLARE_ACCOUNT_ID`):
  `node_modules/.bin/wrangler deploy --config ../infrastructure/deploy/cloudflare/gobserva-borde/wrangler.jsonc --var GENERACION:<commit>`.
- **Calentar** después de un deploy (la primera visita a cada página en cada punto paga 1–3 s):
  `GOBSERVA_PRUEBA=… python calentar.py naturaleza.gobserva.cloud`.
- **Otro producto abierto** (Car, Salud): sólo si su HTML no cambia con la sesión (sin «Mi cuenta» armado en el servidor).
  Se le asigna el dominio a este Worker; la lista de exclusiones vale para todos.
