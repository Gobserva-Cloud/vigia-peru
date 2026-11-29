import extraJson from "@/data/naturaleza/mar_extra.json";

/**
 * Lo que la app del mar pide al abrirse, aparte de la página: la pesca de cada cuadro mes a mes, dónde el radar vio barcos
 * sin señal, las horas por mes dentro de las 200 millas y por arte de pesca (scripts/naturaleza/mar_extra.py). Sumas por
 * cuadro, bandera o arte: ningún barco con nombre. Global Fishing Watch, CC BY-NC.
 */
export const revalidate = 86400;

export function GET() {
  return Response.json(extraJson, { headers: { "cache-control": "public, max-age=3600", "access-control-allow-origin": "*" } });
}
