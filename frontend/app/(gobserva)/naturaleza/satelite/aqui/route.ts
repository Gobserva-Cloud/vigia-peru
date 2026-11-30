import { aqui } from "@/lib/naturaleza/aqui";
import { derechosEn } from "@/lib/naturaleza/derechos";

/**
 * Qué hay en un punto del mapa (el visor satelital lo pide al mover el mapa): /satelite/aqui?lon=-70.02&lat=-12.97.
 * Sólo lectura, sin cuenta. Las coordenadas se redondean a 0,01° para que la respuesta se pueda guardar en caché.
 */
export const dynamic = "force-dynamic";

export function GET(req: Request) {
  const q = new URL(req.url).searchParams;
  const lon = Number(q.get("lon"));
  const lat = Number(q.get("lat"));
  if (!q.get("lon") || !q.get("lat") || !Number.isFinite(lon) || !Number.isFinite(lat) || lon < -90 || lon > -60 || lat < -25 || lat > 6) {
    return Response.json({ error: "Faltan lon y lat (en grados) dentro del Perú." }, { status: 400 });
  }
  const x = Math.round(lon * 100) / 100;
  const y = Math.round(lat * 100) / 100;
  return Response.json({ ...aqui(x, y), derechos: derechosEn(x, y) }, { headers: { "cache-control": "public, max-age=3600", "access-control-allow-origin": "*" } });
}
