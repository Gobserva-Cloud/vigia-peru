import { paraMapa } from "@/lib/naturaleza-territorios";

/**
 * Las comunidades para el mapa de Territorios indígenas: una por fila, compactas. La app las pide al abrirse, para que la
 * página no cargue seis mil filas de entrada. Datos públicos del Ministerio de Cultura; sólo nombres colectivos.
 */
export const revalidate = 86400;

export function GET() {
  return Response.json(paraMapa(), { headers: { "cache-control": "public, max-age=3600", "access-control-allow-origin": "*" } });
}
