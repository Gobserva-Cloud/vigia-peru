// @ts-nocheck
/**
 * gobserva-borde: la caché de borde delante de `vigia-web` para los productos abiertos de Gobserva (2026-12-01; el
 * usuario: «optimiza queries, consultas, lógicas para hacer 10x más rápida la página»).
 *
 * Por qué: `vigia-web` es un Worker de 58 MB (Vigía y todos los productos) ubicado junto a la base, en us-east-2. Casi
 * cada pedido cae en una instancia fría que tarda de 1 a 2,5 s en cargarlo, antes de correr una sola línea (medido el
 * 2026-12-01: hasta su redirección más barata tardaba eso; un Worker chico responde en 25 ms). Este Worker es chico y
 * corre en el punto de Cloudflare del visitante (Lima): sirve desde la caché de ese punto (Cache API) lo que ya armó
 * `vigia-web`, y sólo le pide lo que no tiene.
 *
 *   · Qué se guarda: GET de páginas (HTML y los trozos RSC de la navegación de Next), JSON, XML, imágenes de Open Graph y
 *     archivos públicos, con respuesta 200 y sin Set-Cookie. Nunca: /_next/image (depende de Accept), /mcp, /api, /v1,
 *     /entrar, /cuenta, /salir, pedidos con Authorization.
 *   · Cuánto: FRESCO_S se sirve tal cual; pasado eso y hasta VIDA_S, se sirve lo guardado y se refresca por detrás
 *     (stale-while-revalidate), un refresco a la vez por clave e instancia.
 *   · La clave lleva GENERACION (el commit del último deploy de `vigia-web`, que el CI pasa al desplegar este Worker):
 *     un deploy nuevo empieza con la caché vacía, y nunca se sirve HTML que apunte a JavaScript de un build que ya no
 *     existe. Los trozos RSC varían por las cabeceras del enrutador de Next: van en la clave (`__rsc`).
 *   · Lo que no está en caché pasa a `vigia-web` por service binding con la misma petición (su límite de páginas por IP
 *     y su trampa siguen igual). Lo que sale de caché no le cuesta nada a `vigia-web` y no pasa por ese límite.
 *
 * Cabeceras para revisar: `x-borde: HIT | STALE | MISS | PASA` y `server-timing: borde;desc=…;dur=…`.
 */

const FRESCO_S = 600;
// Un día como máximo: los datos sólo cambian con un deploy (y la generación), pero hay textos con la fecha de hoy («hace 3 días»).
const VIDA_S = 86400;
const ESTATICO_VIDA_S = 30 * 86400;

/** Hosts de prueba que se sirven como otro (el destino ve el host real del producto). Vacío en producción; para probar un
 * cambio, un custom domain de prueba apuntado aquí y su línea («borde-prueba.gobserva.cloud»: «naturaleza.gobserva.cloud»). */
const ALIAS = {};

const NUNCA = /^\/(?:_next\/image|mcp|api|v1|entrar|cuenta|salir|admin|app)(?:\/|$)/;
const CABECERAS_RSC = ["rsc", "next-router-prefetch", "next-router-segment-prefetch", "next-router-state-tree", "next-url"];
const TIPOS = /^(?:text\/html|text\/x-component|application\/(?:json|xml|atom\+xml|rss\+xml|manifest\+json|javascript)|text\/(?:plain|xml|css|javascript|csv)|image\/|font\/)/;

const enCurso = new Set();

function destinoDe(req, url) {
  const host = ALIAS[url.hostname];
  if (!host) return req;
  const u = new URL(url);
  u.hostname = host;
  const h = new Headers(req.headers);
  h.set("host", host);
  return new Request(u, { method: req.method, headers: h, body: req.body, redirect: "manual" });
}

function sePuedeGuardar(req, url) {
  if (req.method !== "GET") return false;
  if (req.headers.has("authorization")) return false;
  if (NUNCA.test(url.pathname)) return false;
  return true;
}

async function huella(texto) {
  const d = await crypto.subtle.digest("SHA-1", new TextEncoder().encode(texto));
  return [...new Uint8Array(d)].slice(0, 10).map((b) => b.toString(16).padStart(2, "0")).join("");
}

async function claveDe(req, url, gen) {
  const k = new URL(url);
  // Lo de /_next/static lleva el hash de su contenido en el nombre: sin generación, sobrevive a los deploys y una página
  // guardada justo antes de uno sigue encontrando su JavaScript.
  if (!esEstatico(url)) k.searchParams.set("__gen", gen);
  if (req.headers.get("rsc") === "1") k.searchParams.set("__rsc", await huella(CABECERAS_RSC.map((n) => req.headers.get(n) ?? "").join("|")));
  return new Request(k.toString(), { method: "GET" });
}

const esEstatico = (url) => url.pathname.startsWith("/_next/static/");

function guardable(r) {
  if (r.status !== 200 || r.headers.has("set-cookie")) return false;
  return TIPOS.test(r.headers.get("content-type") ?? "");
}

/** La copia que va a la caché: con su vida, sin Vary (la clave ya separa lo que varía) y con la hora en que se guardó. */
function paraGuardar(r, url) {
  const h = new Headers(r.headers);
  h.set("cache-control", `public, max-age=${esEstatico(url) ? ESTATICO_VIDA_S : VIDA_S}`);
  h.delete("vary");
  h.set("x-borde-fecha", String(Date.now()));
  return new Response(r.body, { status: r.status, statusText: r.statusText, headers: h });
}

/** Lo que recibe el navegador: lo guardado, con su estado y sin que el navegador lo guarde por su cuenta (salvo lo estático). */
function entregar(r, estado, inicio, url, edadS) {
  const h = new Headers(r.headers);
  if (estado !== "PASA") {
    h.set("cache-control", esEstatico(url) ? "public, max-age=31536000, immutable" : "public, max-age=0, must-revalidate");
    h.delete("x-borde-fecha");
  }
  h.set("x-borde", estado);
  h.append("server-timing", `borde;desc="${estado}${edadS != null ? ` ${Math.round(edadS)}s` : ""}";dur=${Date.now() - inicio}`);
  return new Response(r.body, { status: r.status, statusText: r.statusText, headers: h });
}

async function pedirYGuardar(req, clave, url, env) {
  const r = await env.WEB.fetch(destinoDe(req, url));
  if (guardable(r)) {
    const [a, b] = r.body ? r.body.tee() : [null, null];
    const guardar = caches.default.put(clave, paraGuardar(new Response(b, r), url));
    return { r: new Response(a, r), guardar };
  }
  return { r, guardar: null };
}

export default {
  async fetch(req, env, ctx) {
    const inicio = Date.now();
    const url = new URL(req.url);
    if (!sePuedeGuardar(req, url)) return entregar(await env.WEB.fetch(destinoDe(req, url)), "PASA", inicio, url);

    const gen = env.GENERACION || "sin-generacion";
    const clave = await claveDe(req, url, gen);
    const guardada = await caches.default.match(clave);
    if (guardada) {
      const edadS = (Date.now() - Number(guardada.headers.get("x-borde-fecha") || 0)) / 1000;
      const vieja = !esEstatico(url) && edadS > FRESCO_S;
      if (vieja && !enCurso.has(clave.url)) {
        enCurso.add(clave.url);
        ctx.waitUntil(
          pedirYGuardar(new Request(req.url, { headers: req.headers }), clave, url, env)
            .then(async ({ r, guardar }) => {
              await guardar;
              await r.body?.cancel();
            })
            .catch(() => undefined)
            .finally(() => enCurso.delete(clave.url)),
        );
      }
      return entregar(guardada, vieja ? "STALE" : "HIT", inicio, url, edadS);
    }

    const { r, guardar } = await pedirYGuardar(req, clave, url, env);
    if (guardar) ctx.waitUntil(guardar.catch(() => undefined));
    return entregar(r, "MISS", inicio, url);
  },
};
