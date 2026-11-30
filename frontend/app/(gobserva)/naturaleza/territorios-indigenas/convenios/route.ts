import { convenios } from "@/lib/naturaleza/convenios";

/**
 * Los convenios de conservación para el mapa de Territorios indígenas: uno por fila, con su contorno. La app los pide al
 * abrir su pestaña. Datos públicos del Programa Bosques (MINAM); sólo nombres de comunidades.
 */
export const revalidate = 86400;

export function GET() {
  return Response.json({ filas: convenios.convenios }, { headers: { "cache-control": "public, max-age=3600", "access-control-allow-origin": "*" } });
}
