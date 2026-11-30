/**
 * Las tarjetas para insertar en otra web (Gobserva Naturaleza v2): una página mínima, sin cabecera ni scripts, con las
 * cifras de una región o de un área protegida y el enlace a su ficha. La sirven las rutas /embeber/… como un documento
 * HTML completo (son route handlers: no pasan por el marco del sitio) y son las únicas que se dejan meter en un iframe
 * (next.config.js). Los colores siguen el modo claro u oscuro de quien la mira.
 */
const H = "https://naturaleza.gobserva.cloud";
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

export interface Tarjeta {
  titulo: string;
  bajada: string;
  cifras: { valor: string; etiqueta: string }[];
  /** La ruta de la ficha dentro del sitio. */
  ruta: string;
  fuente: string;
}

export function tarjetaHtml(t: Tarjeta): Response {
  const html = `<!doctype html>
<html lang="es-PE">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>${esc(t.titulo)} | Gobserva Naturaleza</title>
<style>
:root{--papel:#f4f7f2;--caja:#fff;--tinta:#14201a;--suave:#4a5a52;--linea:#d6dfd8;--acento:#17683a}
@media (prefers-color-scheme:dark){:root{--papel:#0d1411;--caja:#141d19;--tinta:#eaf2ed;--suave:#a9b8b0;--linea:#27332d;--acento:#5fd08c}}
*{box-sizing:border-box}
body{margin:0;padding:12px;background:var(--papel);color:var(--tinta);font:15px/1.45 system-ui,-apple-system,"Segoe UI",sans-serif}
a{color:inherit;text-decoration:none}
.t{display:block;border:1px solid var(--linea);border-radius:16px;background:var(--caja);padding:16px}
.m{display:flex;align-items:center;gap:6px;font:700 12px/1 ui-monospace,monospace;color:var(--acento)}
.m i{width:8px;height:8px;background:var(--acento);display:block}
h1{margin:10px 0 4px;font-size:22px;line-height:1.15;letter-spacing:-.02em}
p{margin:0;color:var(--suave);font-size:13px}
ul{list-style:none;margin:14px 0 0;padding:0;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}
li{border:1px solid var(--linea);border-radius:12px;padding:10px 12px}
b{display:block;font-size:20px;line-height:1.1;font-variant-numeric:tabular-nums}
li span{display:block;margin-top:3px;font-size:12px;color:var(--suave)}
.pie{display:flex;flex-wrap:wrap;justify-content:space-between;gap:6px;margin-top:12px;font-size:12px;color:var(--suave)}
.pie strong{color:var(--acento)}
.t:hover{border-color:var(--acento)}
</style>
</head>
<body>
<a class="t" href="${H}${esc(t.ruta)}" target="_blank" rel="noopener">
<span class="m"><i></i>gobserva_ naturaleza</span>
<h1>${esc(t.titulo)}</h1>
<p>${esc(t.bajada)}</p>
<ul>${t.cifras.map((c) => `<li><b>${esc(c.valor)}</b><span>${esc(c.etiqueta)}</span></li>`).join("")}</ul>
<span class="pie"><span>${esc(t.fuente)}</span><strong>Ver la ficha completa</strong></span>
</a>
</body>
</html>`;
  return new Response(html, { headers: { "content-type": "text/html; charset=utf-8", "cache-control": "public, max-age=3600" } });
}

/** El código para pegar en otra web. */
export const codigoIframe = (ruta: string, titulo: string) => `<iframe src="${H}${ruta}" title="${titulo.replace(/"/g, "")}" width="100%" height="330" style="border:0;max-width:520px" loading="lazy"></iframe>`;
